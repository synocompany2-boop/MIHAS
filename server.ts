import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import type {
  AdminProduct,
  Coupon,
  EmployeeRole,
  ExpenseCategory,
  IntegrationStatus,
  InventoryMovementType,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from './src/types/mihas.ts';
import {
  extractBearer,
  hasModulePermission,
  rateLimit,
  requireCustomerAuth,
  requireEmployeeAuth,
  ROLE_PERMISSIONS,
  signAuthToken,
  verifyAuthToken,
  type AuthedRequest,
} from './server/auth.ts';
import {
  computeTotalStock,
  hashPassword,
  loadDb,
  resetDbCache,
  sanitizeCustomer,
  sanitizeEmployee,
  saveDb,
  stripOrderCosts,
  toPublicProduct,
  verifyPassword,
  type MihasDatabase,
} from './server/db.ts';
import {
  collectAdminPanelFiles,
  collectProjectFiles,
  collectStaticWebsiteBundle,
  createZipBuffer,
} from './server/zipBuilder.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;

function normalizeMobile(raw: string): string {
  const digits = String(raw || '').replace(/[^\d+]/g, '').replace(/^\+/, '');
  if (digits.startsWith('8801') && digits.length === 13) {
    return digits.slice(2); // e.g. 88017... -> 017...
  }
  return digits;
}

function isValidMobile(raw: string): boolean {
  const norm = normalizeMobile(raw);
  return norm.length >= 10 && norm.length <= 15;
}

function isSafeUrl(url: string | undefined): boolean {
  if (!url) return true;
  if (url.startsWith('/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function getIntegrationStatus(): IntegrationStatus {
  return {
    bkashConfigured: Boolean(
      process.env.BKASH_APP_KEY &&
        process.env.BKASH_APP_SECRET &&
        process.env.BKASH_USERNAME &&
        process.env.BKASH_PASSWORD
    ),
    nagadConfigured: Boolean(
      process.env.NAGAD_MERCHANT_ID &&
        process.env.NAGAD_PUBLIC_KEY &&
        process.env.NAGAD_PRIVATE_KEY
    ),
    sslcommerzConfigured: Boolean(
      process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASSWD
    ),
    pathaoConfigured: Boolean(
      process.env.PATHAO_CLIENT_ID && process.env.PATHAO_CLIENT_SECRET
    ),
    steadfastConfigured: Boolean(
      process.env.STEADFAST_API_KEY && process.env.STEADFAST_SECRET_KEY
    ),
    smsConfigured: Boolean(process.env.SMS_API_KEY && process.env.SMS_SENDER_ID),
    whatsappConfigured: Boolean(
      process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
    ),
    adminPasscodeEnvSet: Boolean(
      process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0
    ),
  };
}

function recordAudit(
  db: MihasDatabase,
  actorId: string,
  actorName: string,
  actorRole: string,
  module: string,
  action: string,
  details: string
): void {
  db.auditLogs.unshift({
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    actorId,
    actorName,
    actorRole,
    module,
    action,
    details,
    timestamp: new Date().toISOString(),
  });
  if (db.auditLogs.length > 500) {
    db.auditLogs = db.auditLogs.slice(0, 500);
  }
}

function queueNotification(
  db: MihasDatabase,
  channel: 'SMS' | 'WhatsApp' | 'Email',
  recipient: string,
  template: string,
  message: string
): void {
  const statusInfo = getIntegrationStatus();
  const isConfigured =
    (channel === 'SMS' && statusInfo.smsConfigured) ||
    (channel === 'WhatsApp' && statusInfo.whatsappConfigured);
  db.notifications.unshift({
    id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
    channel,
    recipient,
    template,
    message,
    status: isConfigured ? 'Sent' : 'Awaiting Credentials',
    createdAt: new Date().toISOString(),
  });
  if (db.notifications.length > 300) {
    db.notifications = db.notifications.slice(0, 300);
  }
}

function getReservedStockMap(db: MihasDatabase, excludeOrderId?: string): Record<string, number> {
  const reserved: Record<string, number> = {};
  for (const order of db.orders) {
    if (order.id === excludeOrderId) continue;
    if (order.status === 'Pending' && !order.stockDeducted) {
      for (const item of order.items) {
        const key = `${item.productId}::${item.size}__${item.color}`;
        reserved[key] = (reserved[key] || 0) + item.quantity;
      }
    }
  }
  return reserved;
}

function deductOrderStock(db: MihasDatabase, order: Order, actor: string): void {
  if (order.stockDeducted) return;
  const primaryWarehouse = db.warehouses.find((w) => w.isPrimary) || db.warehouses[0];
  for (const item of order.items) {
    const product = db.products.find((p) => p.id === item.productId);
    if (!product) continue;
    const key = `${item.size}__${item.color}`;
    const prev = product.variantStock[key] || 0;
    const next = Math.max(0, prev - item.quantity);
    product.variantStock[key] = next;
    product.totalStock = computeTotalStock(product.variantStock);
    if (primaryWarehouse) {
      product.warehouseStock[primaryWarehouse.id] = Math.max(
        0,
        (product.warehouseStock[primaryWarehouse.id] || prev) - item.quantity
      );
    }
    product.updatedAt = new Date().toISOString();
    db.inventoryMovements.unshift({
      id: `mov-${crypto.randomUUID().slice(0, 8)}`,
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      size: item.size,
      color: item.color,
      warehouseId: primaryWarehouse?.id || 'wh-dhk-central',
      warehouseName: primaryWarehouse?.name || 'Dhaka Central Atelier & Hub',
      type: 'Stock Out',
      quantityChange: -item.quantity,
      previousStock: prev,
      newStock: next,
      referenceId: order.orderNumber,
      notes: `Auto-deducted for order ${order.orderNumber}`,
      performedBy: actor,
      createdAt: new Date().toISOString(),
    });
  }
  order.stockDeducted = true;
}

function restoreOrderStock(db: MihasDatabase, order: Order, actor: string, reason: string): void {
  if (!order.stockDeducted || order.stockRestored) return;
  const primaryWarehouse = db.warehouses.find((w) => w.isPrimary) || db.warehouses[0];
  for (const item of order.items) {
    const product = db.products.find((p) => p.id === item.productId);
    if (!product) continue;
    const key = `${item.size}__${item.color}`;
    const prev = product.variantStock[key] || 0;
    const next = prev + item.quantity;
    product.variantStock[key] = next;
    product.totalStock = computeTotalStock(product.variantStock);
    if (primaryWarehouse) {
      product.warehouseStock[primaryWarehouse.id] =
        (product.warehouseStock[primaryWarehouse.id] || 0) + item.quantity;
    }
    product.updatedAt = new Date().toISOString();
    db.inventoryMovements.unshift({
      id: `mov-${crypto.randomUUID().slice(0, 8)}`,
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      size: item.size,
      color: item.color,
      warehouseId: primaryWarehouse?.id || 'wh-dhk-central',
      warehouseName: primaryWarehouse?.name || 'Dhaka Central Atelier & Hub',
      type: 'Product Return',
      quantityChange: item.quantity,
      previousStock: prev,
      newStock: next,
      referenceId: order.orderNumber,
      notes: reason,
      performedBy: actor,
      createdAt: new Date().toISOString(),
    });
  }
  order.stockRestored = true;
}

function computeCustomerSegment(totalOrders: number, totalSpending: number): 'New' | 'Repeat' | 'VIP' | 'At-Risk' {
  if (totalSpending >= 15000 || totalOrders >= 4) return 'VIP';
  if (totalOrders >= 2) return 'Repeat';
  return 'New';
}

function validateCoupon(coupon: Coupon, subtotal: number): { valid: boolean; discount: number; error?: string } {
  if (!coupon.active) return { valid: false, discount: 0, error: 'This coupon is currently inactive.' };
  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
    return { valid: false, discount: 0, error: 'This coupon has expired.' };
  }
  if (subtotal < coupon.minSpend) {
    return {
      valid: false,
      discount: 0,
      error: `Minimum order of ৳${coupon.minSpend.toLocaleString()} required for ${coupon.code}.`,
    };
  }
  let discount =
    coupon.type === 'percentage' ? Math.round((subtotal * coupon.value) / 100) : coupon.value;
  if (coupon.maxDiscount && discount > coupon.maxDiscount) {
    discount = coupon.maxDiscount;
  }
  discount = Math.min(discount, subtotal);
  return { valid: true, discount };
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '6mb' }));

  const sseClients = new Set<express.Response>();
  const notifyStorefrontClients = (reason = 'update') => {
    const payload = `data: ${JSON.stringify({ reason, ts: Date.now() })}\n\n`;
    for (const client of sseClients) {
      try {
        client.write(payload);
      } catch {
        sseClients.delete(client);
      }
    }
  };

  const uploadsDir = path.resolve(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  app.use('/uploads', express.static(uploadsDir));

  const ADMIN_COOKIE_NAME = 'mihas_admin_session';
  const CUSTOMER_COOKIE_NAME = 'mihas_customer_session';

  function parseCookieValue(req: express.Request, name: string): string | null {
    const header = req.headers.cookie;
    if (!header) return null;
    for (const part of header.split(';')) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      if (part.slice(0, idx).trim() === name) {
        try {
          return decodeURIComponent(part.slice(idx + 1).trim());
        } catch {
          return null;
        }
      }
    }
    return null;
  }

  function setSessionCookie(
    req: express.Request,
    res: express.Response,
    name: string,
    token: string,
    maxAgeSeconds: number
  ): void {
    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
    const attrs = isHttps
      ? `HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${maxAgeSeconds}`
      : `HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}`;
    res.append('Set-Cookie', `${name}=${encodeURIComponent(token)}; ${attrs}`);
  }

  function clearSessionCookie(req: express.Request, res: express.Response, name: string): void {
    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
    const attrs = isHttps
      ? 'HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0'
      : 'HttpOnly; SameSite=Lax; Path=/; Max-Age=0';
    res.append('Set-Cookie', `${name}=; ${attrs}`);
  }

  function setAdminSessionCookie(req: express.Request, res: express.Response, token: string): void {
    setSessionCookie(req, res, ADMIN_COOKIE_NAME, token, 2592000);
  }

  function clearAdminSessionCookie(req: express.Request, res: express.Response): void {
    clearSessionCookie(req, res, ADMIN_COOKIE_NAME);
  }

  function isSameOriginMutation(req: express.Request): boolean {
    if (req.headers['x-requested-with'] === 'XMLHttpRequest') return true;
    const origin = req.headers.origin;
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim();
    if (origin && host) {
      try {
        return new URL(origin).host === host;
      } catch {
        return false;
      }
    }
    return false;
  }

  // Health & SEO routes
  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/admin\nSitemap: ${process.env.APP_URL || ''}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (_req, res) => {
    const db = loadDb();
    const base = (process.env.APP_URL || 'https://mihas.com.bd').replace(/\/$/, '');
    const staticRoutes = ['', '/shop', '/track-order', '/about', '/contact', '/faq', '/return-policy', '/privacy-policy', '/terms'];
    const urls = [
      ...staticRoutes.map((r) => `<url><loc>${base}${r}</loc><changefreq>weekly</changefreq></url>`),
      ...db.products
        .filter((p) => p.status === 'active')
        .map((p) => `<url><loc>${base}/product/${p.slug}</loc><changefreq>daily</changefreq></url>`),
    ];
    res
      .type('application/xml')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`
      );
  });

  // ---------------- PUBLIC STOREFRONT ROUTES ----------------

  function buildPublicStorefrontSnapshot(db: MihasDatabase) {
    const reservedMap = getReservedStockMap(db);
    const activeProducts = db.products
      .filter((p) => p.status === 'active')
      .map((p) => {
        const pub = toPublicProduct(p);
        // Expose available stock (subtracting pending reservations) without exposing purchase cost
        const availableVariantStock: Record<string, number> = {};
        for (const [key, qty] of Object.entries(pub.variantStock)) {
          const rQty = reservedMap[`${p.id}::${key}`] || 0;
          availableVariantStock[key] = Math.max(0, qty - rQty);
        }
        return {
          ...pub,
          variantStock: availableVariantStock,
          totalStock: computeTotalStock(availableVariantStock),
        };
      });

    return {
      settings: {
        ...db.settings,
        enabledPaymentMethods: ['Cash on Delivery'],
      },
      products: activeProducts,
      campaigns: db.campaigns.filter((c) => c.active),
    };
  }

  app.get('/api/storefront/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    res.write(`data: ${JSON.stringify({ reason: 'connected', ts: Date.now() })}\n\n`);
    sseClients.add(res);
    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25_000);
    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  app.get('/api/storefront/init', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    const db = loadDb();
    const snapshot = buildPublicStorefrontSnapshot(db);
    const integrations = getIntegrationStatus();
    res.json({
      ...snapshot,
      integrations: {
        bkashConfigured: integrations.bkashConfigured,
        nagadConfigured: integrations.nagadConfigured,
        sslcommerzConfigured: integrations.sslcommerzConfigured,
      },
    });
  });

  app.post('/api/coupons/validate', (req, res) => {
    const { code, subtotal } = req.body as { code?: string; subtotal?: number };
    if (!code || typeof code !== 'string') {
      res.status(400).json({ error: 'Please enter a coupon code.' });
      return;
    }
    const db = loadDb();
    const coupon = db.coupons.find((c) => c.code.toUpperCase() === code.trim().toUpperCase());
    if (!coupon) {
      res.status(404).json({ error: 'Coupon code not found.' });
      return;
    }
    const result = validateCoupon(coupon, Number(subtotal) || 0);
    if (!result.valid) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({
      code: coupon.code,
      discountAmount: result.discount,
      description: coupon.description,
    });
  });

  app.post('/api/newsletter', (req, res) => {
    const { email } = req.body as { email?: string };
    if (!email || typeof email !== 'string' || !email.includes('@') || email.length > 160) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    const db = loadDb();
    const clean = email.trim().toLowerCase();
    if (!db.newsletter.some((n) => n.email === clean)) {
      db.newsletter.unshift({
        id: `sub-${crypto.randomUUID().slice(0, 8)}`,
        email: clean,
        subscribedAt: new Date().toISOString(),
      });
      saveDb(db);
    }
    res.json({ success: true, message: 'Thank you for joining the MIHAS heritage list.' });
  });

  app.post('/api/inquiries', rateLimit(10, 60_000), (req, res) => {
    const { name, mobile, email, subject, message } = req.body as Record<string, string>;
    if (!name || !mobile || !message) {
      res.status(400).json({ error: 'Name, mobile number, and message are required.' });
      return;
    }
    const db = loadDb();
    db.inquiries.unshift({
      id: `inq-${crypto.randomUUID().slice(0, 8)}`,
      name: String(name).slice(0, 120),
      mobile: String(mobile).slice(0, 30),
      email: email ? String(email).slice(0, 140) : undefined,
      subject: String(subject || 'Client Inquiry').slice(0, 140),
      message: String(message).slice(0, 2000),
      createdAt: new Date().toISOString(),
    });
    // Also attach complaint/ticket to matching customer if mobile matches
    const normInquiryMobile = normalizeMobile(mobile);
    const customer = db.customers.find((c) => normalizeMobile(c.mobile) === normInquiryMobile);
    if (customer) {
      customer.complaints.unshift({
        id: `cmp-${crypto.randomUUID().slice(0, 8)}`,
        subject: String(subject || 'Client Inquiry').slice(0, 140),
        message: String(message).slice(0, 2000),
        status: 'Open',
        createdAt: new Date().toISOString(),
      });
    }
    saveDb(db);
    res.json({ success: true, message: 'Your message has been received by our Banani concierge.' });
  });

  app.post('/api/abandoned-carts', (req, res) => {
    const { sessionId, customerName, mobile, itemsCount, cartValue } = req.body as {
      sessionId?: string;
      customerName?: string;
      mobile?: string;
      itemsCount?: number;
      cartValue?: number;
    };
    if (!sessionId || !itemsCount || itemsCount <= 0) {
      res.json({ ok: true });
      return;
    }
    const db = loadDb();
    const existing = db.abandonedCarts.find((a) => a.id === sessionId);
    if (existing) {
      existing.customerName = customerName || existing.customerName;
      existing.mobile = mobile || existing.mobile;
      existing.itemsCount = itemsCount;
      existing.cartValue = Number(cartValue) || 0;
      existing.updatedAt = new Date().toISOString();
    } else {
      db.abandonedCarts.unshift({
        id: String(sessionId).slice(0, 64),
        customerName: customerName?.slice(0, 100),
        mobile: mobile?.slice(0, 25),
        itemsCount,
        cartValue: Number(cartValue) || 0,
        recovered: false,
        updatedAt: new Date().toISOString(),
      });
      if (db.abandonedCarts.length > 100) {
        db.abandonedCarts = db.abandonedCarts.slice(0, 100);
      }
    }
    saveDb(db);
    res.json({ ok: true });
  });

  // ---------------- CUSTOMER AUTH & ACCOUNT ----------------

  app.get('/api/auth/customer-session', (req, res) => {
    const cookieToken = parseCookieValue(req, CUSTOMER_COOKIE_NAME);
    if (!cookieToken) {
      res.json({ authenticated: false });
      return;
    }
    const payload = verifyAuthToken(cookieToken);
    if (!payload || payload.kind !== 'customer') {
      clearSessionCookie(req, res, CUSTOMER_COOKIE_NAME);
      res.json({ authenticated: false });
      return;
    }
    const db = loadDb();
    const customer = db.customers.find((c) => c.id === payload.sub);
    if (!customer) {
      clearSessionCookie(req, res, CUSTOMER_COOKIE_NAME);
      res.json({ authenticated: false });
      return;
    }
    const freshToken = signAuthToken({
      sub: customer.id,
      kind: 'customer',
      name: customer.name,
      email: customer.email || customer.mobile,
    });
    const refreshedCookie = signAuthToken(
      {
        sub: customer.id,
        kind: 'customer',
        name: customer.name,
        email: customer.email || customer.mobile,
      },
      24 * 365
    );
    setSessionCookie(req, res, CUSTOMER_COOKIE_NAME, refreshedCookie, 31536000);
    const normMob = normalizeMobile(customer.mobile);
    const orders = db.orders
      .filter((o) => o.customerId === customer.id || normalizeMobile(o.mobile) === normMob)
      .map(stripOrderCosts);
    res.json({
      authenticated: true,
      token: freshToken,
      customer: sanitizeCustomer(customer),
      orders,
    });
  });

  app.post('/api/auth/customer-logout', (req, res) => {
    if (!isSameOriginMutation(req)) {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
    clearSessionCookie(req, res, CUSTOMER_COOKIE_NAME);
    res.json({ success: true });
  });

  app.post('/api/auth/customer-signin', rateLimit(20, 60_000), (req, res) => {
    const { name, mobile, email, district, thana, address, referralSource } = req.body as Record<
      string,
      string | undefined
    >;
    const cleanName = String(name || '').trim();
    const rawMobile = String(mobile || '').trim();
    if (cleanName.length < 2 || cleanName.length > 120) {
      res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (!isValidMobile(rawMobile)) {
      res.status(400).json({ error: 'Please enter a valid mobile number (e.g. 017XXXXXXXX).' });
      return;
    }

    const db = loadDb();
    const normMobile = normalizeMobile(rawMobile);
    const nowIso = new Date().toISOString();
    const cleanEmail = email?.trim() ? email.trim().toLowerCase().slice(0, 140) : undefined;
    const safeRef =
      referralSource && /^[a-zA-Z0-9_-]{1,40}$/.test(referralSource.trim())
        ? referralSource.trim()
        : undefined;

    let customer = db.customers.find((c) => normalizeMobile(c.mobile) === normMobile);
    if (!customer) {
      customer = {
        id: `cust-${crypto.randomUUID().slice(0, 8)}`,
        name: cleanName,
        mobile: normMobile,
        email: cleanEmail,
        district: district?.trim().slice(0, 60) || undefined,
        thana: thana?.trim().slice(0, 60) || undefined,
        address: address?.trim().slice(0, 300) || undefined,
        hasAccount: true,
        signInMethod: 'name_mobile',
        referralSource: safeRef,
        wishlist: [],
        totalOrders: 0,
        totalSpending: 0,
        segment: 'New',
        notes: [],
        complaints: [],
        lastLoginAt: nowIso,
        loginCount: 1,
        createdAt: nowIso,
      };
      db.customers.unshift(customer);
    } else {
      customer.name = cleanName;
      customer.mobile = normMobile;
      customer.hasAccount = true;
      if (!customer.signInMethod || customer.signInMethod === 'guest_order') {
        customer.signInMethod = 'name_mobile';
      }
      if (safeRef) customer.referralSource = safeRef;
      if (cleanEmail) customer.email = cleanEmail;
      if (district?.trim()) customer.district = district.trim().slice(0, 60);
      if (thana?.trim()) customer.thana = thana.trim().slice(0, 60);
      if (address?.trim()) customer.address = address.trim().slice(0, 300);
      customer.lastLoginAt = nowIso;
      customer.loginCount = (customer.loginCount || 0) + 1;
    }

    saveDb(db);
    const token = signAuthToken({
      sub: customer.id,
      kind: 'customer',
      name: customer.name,
      email: customer.email || customer.mobile,
    });
    const cookieToken = signAuthToken(
      {
        sub: customer.id,
        kind: 'customer',
        name: customer.name,
        email: customer.email || customer.mobile,
      },
      24 * 365
    );
    setSessionCookie(req, res, CUSTOMER_COOKIE_NAME, cookieToken, 31536000);
    res.json({ token, customer: sanitizeCustomer(customer) });
  });

  app.post('/api/auth/register', rateLimit(10, 60_000), (req, res) => {
    const { name, mobile, email, password, district, thana, address } = req.body as Record<
      string,
      string
    >;
    if (!name || !mobile || !email || !password || password.length < 6) {
      res.status(400).json({
        error: 'Name, mobile number, valid email, and password (min 6 characters) are required.',
      });
      return;
    }
    const db = loadDb();
    const cleanEmail = email.trim().toLowerCase();
    const normMobile = normalizeMobile(mobile);
    const existingAccount = db.customers.find(
      (c) =>
        c.hasAccount &&
        c.passwordHash &&
        (c.email?.toLowerCase() === cleanEmail || normalizeMobile(c.mobile) === normMobile)
    );
    if (existingAccount) {
      res.status(409).json({ error: 'An account with this email or mobile number already exists.' });
      return;
    }

    const nowIso = new Date().toISOString();
    let customer = db.customers.find((c) => normalizeMobile(c.mobile) === normMobile);
    if (customer) {
      customer.name = name.trim();
      customer.email = cleanEmail;
      customer.district = district || customer.district;
      customer.thana = thana || customer.thana;
      customer.address = address || customer.address;
      customer.hasAccount = true;
      customer.signInMethod = 'account';
      customer.lastLoginAt = nowIso;
      customer.loginCount = (customer.loginCount || 0) + 1;
      customer.passwordHash = hashPassword(password);
    } else {
      customer = {
        id: `cust-${crypto.randomUUID().slice(0, 8)}`,
        name: name.trim(),
        mobile: normMobile,
        email: cleanEmail,
        district,
        thana,
        address,
        hasAccount: true,
        signInMethod: 'account',
        passwordHash: hashPassword(password),
        wishlist: [],
        totalOrders: 0,
        totalSpending: 0,
        segment: 'New',
        notes: [],
        complaints: [],
        lastLoginAt: nowIso,
        loginCount: 1,
        createdAt: nowIso,
      };
      db.customers.unshift(customer);
    }
    saveDb(db);
    const token = signAuthToken({
      sub: customer.id,
      kind: 'customer',
      name: customer.name,
      email: cleanEmail,
    });
    const cookieToken = signAuthToken(
      {
        sub: customer.id,
        kind: 'customer',
        name: customer.name,
        email: cleanEmail,
      },
      24 * 365
    );
    setSessionCookie(req, res, CUSTOMER_COOKIE_NAME, cookieToken, 31536000);
    res.status(201).json({ token, customer: sanitizeCustomer(customer) });
  });

  app.post('/api/auth/login', rateLimit(15, 60_000), (req, res) => {
    const { identifier, password } = req.body as { identifier?: string; password?: string };
    if (!identifier || !password) {
      res.status(400).json({ error: 'Email or mobile number and password are required.' });
      return;
    }
    const db = loadDb();
    const clean = identifier.trim().toLowerCase();
    const normMob = normalizeMobile(identifier);
    const customer = db.customers.find(
      (c) =>
        c.hasAccount &&
        (c.email?.toLowerCase() === clean || normalizeMobile(c.mobile) === normMob)
    );
    if (!customer || !customer.passwordHash || !verifyPassword(password, customer.passwordHash)) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }
    customer.lastLoginAt = new Date().toISOString();
    customer.loginCount = (customer.loginCount || 0) + 1;
    saveDb(db);
    const token = signAuthToken({
      sub: customer.id,
      kind: 'customer',
      name: customer.name,
      email: customer.email || customer.mobile,
    });
    const cookieToken = signAuthToken(
      {
        sub: customer.id,
        kind: 'customer',
        name: customer.name,
        email: customer.email || customer.mobile,
      },
      24 * 365
    );
    setSessionCookie(req, res, CUSTOMER_COOKIE_NAME, cookieToken, 31536000);
    res.json({ token, customer: sanitizeCustomer(customer) });
  });

  app.get('/api/account/me', requireCustomerAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const customer = db.customers.find((c) => c.id === req.auth!.sub);
    if (!customer) {
      res.status(404).json({ error: 'Customer profile not found.' });
      return;
    }
    const normMob = normalizeMobile(customer.mobile);
    const orders = db.orders
      .filter((o) => o.customerId === customer.id || normalizeMobile(o.mobile) === normMob)
      .map(stripOrderCosts);
    res.json({ customer: sanitizeCustomer(customer), orders });
  });

  app.put('/api/account/profile', requireCustomerAuth, (req: AuthedRequest, res) => {
    const { name, email, district, thana, address } = req.body as Record<string, string | undefined>;
    const db = loadDb();
    const customer = db.customers.find((c) => c.id === req.auth!.sub);
    if (!customer) {
      res.status(404).json({ error: 'Customer profile not found.' });
      return;
    }
    if (name && name.trim().length >= 2) customer.name = name.trim().slice(0, 120);
    if (email !== undefined) {
      customer.email = email.trim() ? email.trim().toLowerCase().slice(0, 140) : undefined;
    }
    if (district !== undefined) customer.district = district.trim().slice(0, 60) || undefined;
    if (thana !== undefined) customer.thana = thana.trim().slice(0, 60) || undefined;
    if (address !== undefined) customer.address = address.trim().slice(0, 300) || undefined;
    saveDb(db);
    res.json({ customer: sanitizeCustomer(customer) });
  });

  app.put('/api/account/wishlist', requireCustomerAuth, (req: AuthedRequest, res) => {
    const { wishlist } = req.body as { wishlist?: string[] };
    if (!Array.isArray(wishlist)) {
      res.status(400).json({ error: 'Invalid wishlist payload.' });
      return;
    }
    const db = loadDb();
    const customer = db.customers.find((c) => c.id === req.auth!.sub);
    if (!customer) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    customer.wishlist = wishlist.slice(0, 100);
    saveDb(db);
    res.json({ wishlist: customer.wishlist });
  });

  // ---------------- ORDERS & GUEST CHECKOUT ----------------

  app.post('/api/orders', rateLimit(12, 60_000), (req, res) => {
    const body = req.body as {
      idempotencyKey?: string;
      abandonedCartSessionId?: string;
      customerName?: string;
      mobile?: string;
      email?: string;
      district?: string;
      thana?: string;
      address?: string;
      instructions?: string;
      items?: { productId: string; size: string; color: string; quantity: number }[];
      couponCode?: string;
      deliveryMethod?: 'Inside Dhaka' | 'Outside Dhaka' | 'Express Courier';
      paymentMethod?: PaymentMethod;
      transactionId?: string;
    };

    const { customerName, mobile, district, thana, address, items, paymentMethod } = body;
    if (!customerName || !mobile || !district || !thana || !address) {
      res.status(400).json({ error: 'Please complete all required delivery address fields.' });
      return;
    }
    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Your shopping bag is empty.' });
      return;
    }

    const db = loadDb();

    // Prevent duplicate order submissions
    if (body.idempotencyKey) {
      const existingDup = db.orders.find((o) => o.idempotencyKey === body.idempotencyKey);
      if (existingDup) {
        res.status(200).json({ order: stripOrderCosts(existingDup), duplicatePrevented: true });
        return;
      }
    }

    // Payment policy: Cash on Delivery only
    const chosenPayment: PaymentMethod = paymentMethod || 'Cash on Delivery';
    if (chosenPayment !== 'Cash on Delivery') {
      res.status(400).json({
        error: 'Only Cash on Delivery is accepted on this store.',
      });
      return;
    }

    // Validate stock availability against reserved + physical stock
    const reservedMap = getReservedStockMap(db);
    const verifiedItems: Order['items'] = [];
    let subtotal = 0;

    for (const reqItem of items) {
      const qty = Math.floor(Number(reqItem.quantity));
      if (!qty || qty <= 0 || qty > 50) {
        res.status(400).json({ error: 'Invalid item quantity.' });
        return;
      }
      const product = db.products.find((p) => p.id === reqItem.productId && p.status === 'active');
      if (!product) {
        res.status(404).json({ error: 'One or more products in your bag are no longer available.' });
        return;
      }
      const key = `${reqItem.size}__${reqItem.color}`;
      const physical = product.variantStock[key] || 0;
      const reserved = reservedMap[`${product.id}::${key}`] || 0;
      const available = physical - reserved;
      if (qty > available) {
        res.status(409).json({
          error: `Insufficient stock for ${product.name} (${reqItem.size} / ${reqItem.color}). Available: ${Math.max(0, available)}.`,
        });
        return;
      }
      const unitPrice = product.discountPrice && product.discountPrice < product.sellingPrice
        ? product.discountPrice
        : product.sellingPrice;
      subtotal += unitPrice * qty;
      verifiedItems.push({
        productId: product.id,
        sku: product.sku,
        name: product.name,
        image: product.images[0] || '',
        size: reqItem.size,
        color: reqItem.color,
        quantity: qty,
        unitPrice,
        unitCost: product.purchasePrice,
      });
    }

    // Coupon calculation
    let discountAmount = 0;
    let appliedCoupon: string | undefined;
    if (body.couponCode) {
      const coupon = db.coupons.find(
        (c) => c.code.toUpperCase() === body.couponCode!.trim().toUpperCase()
      );
      if (coupon) {
        const cRes = validateCoupon(coupon, subtotal);
        if (cRes.valid) {
          discountAmount = cRes.discount;
          appliedCoupon = coupon.code;
          coupon.usageCount += 1;
        }
      }
    }

    const isDhaka = district.trim().toLowerCase() === 'dhaka';
    const deliveryMethod =
      body.deliveryMethod || (isDhaka ? 'Inside Dhaka' : 'Outside Dhaka');
    let deliveryCharge = isDhaka ? db.settings.insideDhakaCharge : db.settings.outsideDhakaCharge;
    if (deliveryMethod === 'Express Courier') {
      deliveryCharge = isDhaka ? db.settings.insideDhakaCharge + 60 : db.settings.outsideDhakaCharge + 80;
    }
    if (subtotal - discountAmount >= db.settings.freeDeliveryThreshold) {
      deliveryCharge = 0;
    }

    const taxAmount = Math.round(((subtotal - discountAmount) * db.settings.taxRatePercent) / 100);
    const totalAmount = Math.max(0, subtotal - discountAmount + deliveryCharge + taxAmount);

    // Upsert customer CRM record automatically
    const cleanMobile = normalizeMobile(mobile) || mobile.trim();
    const authed = extractBearer(req);
    let customer =
      (authed?.kind === 'customer' ? db.customers.find((c) => c.id === authed.sub) : undefined) ||
      db.customers.find((c) => normalizeMobile(c.mobile) === cleanMobile);

    const nowIso = new Date().toISOString();
    if (!customer) {
      customer = {
        id: `cust-${crypto.randomUUID().slice(0, 8)}`,
        name: customerName.trim().slice(0, 120),
        mobile: cleanMobile.slice(0, 25),
        email: body.email?.trim().toLowerCase(),
        district: district.trim(),
        thana: thana.trim(),
        address: address.trim(),
        hasAccount: false,
        signInMethod: 'guest_order',
        wishlist: [],
        totalOrders: 1,
        totalSpending: totalAmount,
        segment: 'New',
        notes: [],
        complaints: [],
        lastOrderAt: nowIso,
        createdAt: nowIso,
      };
      db.customers.unshift(customer);
    } else {
      customer.name = customerName.trim().slice(0, 120);
      customer.district = district.trim();
      customer.thana = thana.trim();
      customer.address = address.trim();
      if (body.email) customer.email = body.email.trim().toLowerCase();
      customer.totalOrders += 1;
      customer.totalSpending += totalAmount;
      customer.segment = computeCustomerSegment(customer.totalOrders, customer.totalSpending);
      customer.lastOrderAt = nowIso;
    }

    // Mark abandoned cart recovered if matched
    if (body.abandonedCartSessionId) {
      const ac = db.abandonedCarts.find((a) => a.id === body.abandonedCartSessionId);
      if (ac) ac.recovered = true;
    }

    const dateTag = nowIso.slice(0, 10).replace(/-/g, '');
    const orderNumber = `MIHAS-${dateTag}-${db.orderSequence++}`;

    const newOrder: Order = {
      id: `ord-${crypto.randomUUID().slice(0, 10)}`,
      orderNumber,
      idempotencyKey: body.idempotencyKey,
      customerId: customer.id,
      customerName: customerName.trim().slice(0, 120),
      mobile: cleanMobile.slice(0, 25),
      email: body.email?.trim().toLowerCase(),
      district: district.trim(),
      thana: thana.trim(),
      address: address.trim().slice(0, 500),
      instructions: body.instructions?.trim().slice(0, 400),
      items: verifiedItems,
      subtotal,
      discountAmount,
      couponCode: appliedCoupon,
      deliveryCharge,
      taxAmount,
      totalAmount,
      deliveryMethod,
      paymentMethod: chosenPayment,
      paymentStatus: chosenPayment === 'Cash on Delivery' ? 'Unpaid' : 'Pending Verification',
      transactionId: body.transactionId,
      courierCharge: 0,
      status: 'Pending',
      stockDeducted: false,
      stockRestored: false,
      auditHistory: [
        {
          id: `oa-${crypto.randomUUID().slice(0, 8)}`,
          action: 'Order Placed',
          newStatus: 'Pending',
          note: `Order submitted via ${chosenPayment} (${deliveryMethod}).`,
          actor: customerName.trim(),
          timestamp: nowIso,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (db.settings.stockDeductionTrigger === 'on_order_placed') {
      deductOrderStock(db, newOrder, 'System (On Order Placed)');
    }

    db.orders.unshift(newOrder);
    queueNotification(
      db,
      'SMS',
      cleanMobile,
      'Order Confirmation',
      `Dear ${customer.name}, your MIHAS order ${orderNumber} for ৳${totalAmount.toLocaleString()} has been received.`
    );
    saveDb(db);
    notifyStorefrontClients('order');

    res.status(201).json({ order: stripOrderCosts(newOrder) });
  });

  app.get('/api/orders/track', (req, res) => {
    const orderNumber = String(req.query.orderNumber || '').trim().toUpperCase();
    const mobile = normalizeMobile(String(req.query.mobile || ''));
    if (!orderNumber || !mobile) {
      res.status(400).json({ error: 'Order ID and mobile number are both required.' });
      return;
    }
    const db = loadDb();
    const order = db.orders.find(
      (o) => o.orderNumber.toUpperCase() === orderNumber && normalizeMobile(o.mobile) === mobile
    );
    if (!order) {
      res.status(404).json({ error: 'No matching order found. Please verify Order ID and mobile number.' });
      return;
    }
    res.json({ order: stripOrderCosts(order) });
  });

  // ---------------- ADMIN AUTHENTICATION & SEAMLESS SESSION ----------------

  app.get('/api/admin/auth-status', (_req, res) => {
    const db = loadDb();
    const integrations = getIntegrationStatus();
    const hasSuperAdmin = db.employees.some((e) => e.role === 'Super Admin' && e.active);
    res.json({
      needsBootstrap: !hasSuperAdmin && !integrations.adminPasscodeEnvSet,
      envPasscodeConfigured: integrations.adminPasscodeEnvSet,
      accessKeyConfigured: Boolean(
        process.env.ADMIN_ACCESS_KEY && process.env.ADMIN_ACCESS_KEY.trim().length > 0
      ),
    });
  });

  app.get('/api/admin/session', (req, res) => {
    const cookieToken = parseCookieValue(req, ADMIN_COOKIE_NAME);
    if (!cookieToken) {
      res.json({ authenticated: false });
      return;
    }
    const payload = verifyAuthToken(cookieToken);
    if (!payload || payload.kind !== 'employee' || !payload.role) {
      clearAdminSessionCookie(req, res);
      res.json({ authenticated: false });
      return;
    }
    const db = loadDb();
    if (payload.sub === 'env-super-admin' || payload.sub === 'env-access-key') {
      const freshBearer = signAuthToken({
        sub: payload.sub,
        kind: 'employee',
        role: 'Super Admin',
        name: payload.name,
        email: payload.email,
      });
      res.json({
        authenticated: true,
        token: freshBearer,
        employee: {
          id: payload.sub,
          name: payload.name,
          email: payload.email,
          role: 'Super Admin',
          phone: db.settings.contactPhone,
          active: true,
          permissions: ['*'],
          createdAt: new Date().toISOString(),
        },
      });
      return;
    }

    const emp = db.employees.find((e) => e.id === payload.sub && e.active);
    if (!emp) {
      clearAdminSessionCookie(req, res);
      res.json({ authenticated: false });
      return;
    }
    const freshBearer = signAuthToken({
      sub: emp.id,
      kind: 'employee',
      role: emp.role,
      name: emp.name,
      email: emp.email,
    });
    res.json({ authenticated: true, token: freshBearer, employee: sanitizeEmployee(emp) });
  });

  app.post('/api/admin/key-login', rateLimit(12, 60_000), (req, res) => {
    const { key } = req.body as { key?: string };
    const configuredKey = process.env.ADMIN_ACCESS_KEY?.trim() || '';
    if (!configuredKey || !key) {
      res.status(401).json({ error: 'Invalid or unconfigured admin access key.' });
      return;
    }
    const a = Buffer.from(key.trim(), 'utf8');
    const b = Buffer.from(configuredKey, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({ error: 'Invalid admin access key.' });
      return;
    }
    const db = loadDb();
    const bearerToken = signAuthToken({
      sub: 'env-access-key',
      kind: 'employee',
      role: 'Super Admin',
      name: 'MIHAS Super Admin',
      email: 'admin@mihas.com.bd',
    });
    const cookieToken = signAuthToken(
      {
        sub: 'env-access-key',
        kind: 'employee',
        role: 'Super Admin',
        name: 'MIHAS Super Admin',
        email: 'admin@mihas.com.bd',
      },
      24 * 30
    );
    setAdminSessionCookie(req, res, cookieToken);
    recordAudit(db, 'env-access-key', 'MIHAS Super Admin', 'Super Admin', 'auth', 'Direct Link Entry', 'Entered /admin via private access key.');
    saveDb(db);
    res.json({
      token: bearerToken,
      employee: {
        id: 'env-access-key',
        name: 'MIHAS Super Admin',
        email: 'admin@mihas.com.bd',
        role: 'Super Admin',
        phone: db.settings.contactPhone,
        active: true,
        permissions: ['*'],
        createdAt: new Date().toISOString(),
      },
    });
  });

  app.post('/api/admin/logout', (req, res) => {
    if (!isSameOriginMutation(req)) {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
    clearAdminSessionCookie(req, res);
    res.json({ success: true });
  });

  app.post('/api/admin/bootstrap', rateLimit(5, 60_000), (req, res) => {
    const db = loadDb();
    const integrations = getIntegrationStatus();
    const hasSuperAdmin = db.employees.some((e) => e.role === 'Super Admin' && e.active);
    if (hasSuperAdmin || integrations.adminPasscodeEnvSet) {
      res.status(403).json({ error: 'Super Admin access has already been initialized.' });
      return;
    }
    const { name, email, password, phone } = req.body as Record<string, string>;
    if (!password || password.length < 8) {
      res.status(400).json({
        error: 'A passcode/password of at least 8 characters is required.',
      });
      return;
    }
    const nowIso = new Date().toISOString();
    const emp = {
      id: `emp-${crypto.randomUUID().slice(0, 8)}`,
      name: name?.trim() || 'MIHAS Owner',
      email: (email?.trim() || 'admin@mihas.com.bd').toLowerCase(),
      role: 'Super Admin' as EmployeeRole,
      phone: phone?.trim() || db.settings.contactPhone || '+880 1700-000000',
      active: true,
      permissions: ['*'],
      passwordHash: hashPassword(password),
      createdAt: nowIso,
      lastLoginAt: nowIso,
    };
    db.employees.push(emp);
    recordAudit(db, emp.id, emp.name, emp.role, 'employees', 'Super Admin Claimed', 'Initialized primary Super Admin access.');
    saveDb(db);
    const token = signAuthToken({
      sub: emp.id,
      kind: 'employee',
      role: emp.role,
      name: emp.name,
      email: emp.email,
    });
    const cookieToken = signAuthToken(
      {
        sub: emp.id,
        kind: 'employee',
        role: emp.role,
        name: emp.name,
        email: emp.email,
      },
      24 * 30
    );
    setAdminSessionCookie(req, res, cookieToken);
    res.status(201).json({ token, employee: sanitizeEmployee(emp) });
  });

  app.post('/api/admin/login', rateLimit(12, 60_000), (req, res) => {
    const { email, password, passcode } = req.body as {
      email?: string;
      password?: string;
      passcode?: string;
    };
    const db = loadDb();

    // Support ADMIN_PASSCODE from server env OR single-passcode unlock for Super Admin
    if (passcode && process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0) {
      const a = Buffer.from(passcode, 'utf8');
      const b = Buffer.from(process.env.ADMIN_PASSCODE.trim(), 'utf8');
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        const token = signAuthToken({
          sub: 'env-super-admin',
          kind: 'employee',
          role: 'Super Admin',
          name: 'MIHAS Super Admin',
          email: 'admin@mihas.com.bd',
        });
        const cookieToken = signAuthToken(
          {
            sub: 'env-super-admin',
            kind: 'employee',
            role: 'Super Admin',
            name: 'MIHAS Super Admin',
            email: 'admin@mihas.com.bd',
          },
          24 * 30
        );
        setAdminSessionCookie(req, res, cookieToken);
        res.json({
          token,
          employee: {
            id: 'env-super-admin',
            name: 'MIHAS Super Admin',
            email: 'admin@mihas.com.bd',
            role: 'Super Admin',
            phone: db.settings.contactPhone,
            active: true,
            permissions: ['*'],
            createdAt: new Date().toISOString(),
          },
        });
        return;
      }
    }

    if (passcode && !email) {
      const superAdmin = db.employees.find((e) => e.role === 'Super Admin' && e.active);
      if (superAdmin && verifyPassword(passcode, superAdmin.passwordHash)) {
        superAdmin.lastLoginAt = new Date().toISOString();
        recordAudit(db, superAdmin.id, superAdmin.name, superAdmin.role, 'auth', 'Passcode Unlock', 'Unlocked /admin console.');
        saveDb(db);
        const token = signAuthToken({
          sub: superAdmin.id,
          kind: 'employee',
          role: superAdmin.role,
          name: superAdmin.name,
          email: superAdmin.email,
        });
        const cookieToken = signAuthToken(
          {
            sub: superAdmin.id,
            kind: 'employee',
            role: superAdmin.role,
            name: superAdmin.name,
            email: superAdmin.email,
          },
          24 * 30
        );
        setAdminSessionCookie(req, res, cookieToken);
        res.json({ token, employee: sanitizeEmployee(superAdmin) });
        return;
      }
    }

    if (!email || !password) {
      res.status(400).json({ error: 'Passcode or staff credentials are required.' });
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    const emp = db.employees.find((e) => e.email.toLowerCase() === cleanEmail);
    if (!emp || !emp.active || !verifyPassword(password, emp.passwordHash)) {
      res.status(401).json({ error: 'Invalid credentials or account disabled.' });
      return;
    }
    emp.lastLoginAt = new Date().toISOString();
    recordAudit(db, emp.id, emp.name, emp.role, 'auth', 'Staff Login', `Signed in to /admin console.`);
    saveDb(db);
    const token = signAuthToken({
      sub: emp.id,
      kind: 'employee',
      role: emp.role,
      name: emp.name,
      email: emp.email,
    });
    const cookieToken = signAuthToken(
      {
        sub: emp.id,
        kind: 'employee',
        role: emp.role,
        name: emp.name,
        email: emp.email,
      },
      24 * 30
    );
    setAdminSessionCookie(req, res, cookieToken);
    res.json({ token, employee: sanitizeEmployee(emp) });
  });

  app.get('/api/admin/me', requireEmployeeAuth(), (req: AuthedRequest, res) => {
    const db = loadDb();
    if (req.auth!.sub === 'env-super-admin') {
      res.json({
        employee: {
          id: 'env-super-admin',
          name: 'MIHAS Super Admin',
          email: 'admin@mihas.com.bd',
          role: 'Super Admin',
          phone: db.settings.contactPhone,
          active: true,
          permissions: ['*'],
          createdAt: new Date().toISOString(),
        },
      });
      return;
    }
    const emp = db.employees.find((e) => e.id === req.auth!.sub && e.active);
    if (!emp) {
      res.status(401).json({ error: 'Staff session no longer valid.' });
      return;
    }
    res.json({ employee: sanitizeEmployee(emp) });
  });

  // ---------------- ADMIN OVERVIEW & ANALYTICS ----------------

  app.get('/api/admin/dashboard', requireEmployeeAuth('overview'), (req, res) => {
    const db = loadDb();
    const range = String(req.query.range || 'all');
    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const filterByDate = (iso: string): boolean => {
      const ts = new Date(iso).getTime();
      if (range === 'today') return ts >= startOfToday.getTime();
      if (range === '7d') return ts >= now - 7 * 86400_000;
      if (range === '30d') return ts >= now - 30 * 86400_000;
      return true;
    };

    const filteredOrders = db.orders.filter((o) => filterByDate(o.createdAt));
    const todayOrders = db.orders.filter((o) => new Date(o.createdAt).getTime() >= startOfToday.getTime());

    const countByStatus = (status: OrderStatus) =>
      filteredOrders.filter((o) => o.status === status).length;

    const validSalesOrders = filteredOrders.filter(
      (o) => o.status !== 'Cancelled' && o.status !== 'Refunded' && o.status !== 'Returned'
    );
    const totalSales = validSalesOrders.reduce((s, o) => s + o.subtotal - o.discountAmount, 0);
    const totalRevenue = validSalesOrders.reduce((s, o) => s + o.totalAmount, 0);
    const totalCogs = validSalesOrders.reduce(
      (s, o) =>
        s + o.items.reduce((is, item) => is + (item.unitCost || 0) * item.quantity, 0),
      0
    );
    const filteredExpenses = db.expenses
      .filter((e) => filterByDate(e.date))
      .reduce((s, e) => s + e.amount, 0);
    const estimatedProfit = totalSales - totalCogs - filteredExpenses;

    const lowStockProducts = db.products.filter(
      (p) => computeTotalStock(p.variantStock) <= p.lowStockThreshold
    );

    const pendingCodCollections = db.orders
      .filter(
        (o) =>
          o.paymentMethod === 'Cash on Delivery' &&
          o.paymentStatus === 'Unpaid' &&
          o.status !== 'Cancelled' &&
          o.status !== 'Returned' &&
          o.status !== 'Refunded'
      )
      .reduce((s, o) => s + o.totalAmount, 0);

    // Group daily series (last 7 days)
    const dailySeries: { date: string; sales: number; orders: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now - i * 86400_000);
      const key = d.toISOString().slice(0, 10);
      const dayOrders = db.orders.filter(
        (o) => o.createdAt.slice(0, 10) === key && o.status !== 'Cancelled'
      );
      dailySeries.push({
        date: key.slice(5),
        orders: dayOrders.length,
        sales: dayOrders.reduce((s, o) => s + o.totalAmount, 0),
      });
    }

    res.json({
      kpis: {
        totalOrders: filteredOrders.length,
        todaysOrders: todayOrders.length,
        pendingOrders: countByStatus('Pending'),
        confirmedOrders: countByStatus('Confirmed'),
        shippedOrders: countByStatus('Shipped'),
        deliveredOrders: countByStatus('Delivered'),
        cancelledOrders: countByStatus('Cancelled'),
        totalSales,
        totalRevenue,
        estimatedProfit,
        totalProducts: db.products.length,
        lowStockAlerts: lowStockProducts.length,
        totalCustomers: db.customers.length,
        pendingCodCollections,
      },
      lowStockProducts: lowStockProducts.map((p) => ({
        id: p.id,
        sku: p.sku,
        name: p.name,
        totalStock: computeTotalStock(p.variantStock),
        threshold: p.lowStockThreshold,
      })),
      dailySeries,
      integrations: getIntegrationStatus(),
    });
  });

  // ---------------- ADMIN PRODUCTS ----------------

  app.get('/api/admin/products', requireEmployeeAuth('products'), (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const db = loadDb();
    res.json({
      products: db.products.map((p) => ({
        ...p,
        totalStock: computeTotalStock(p.variantStock),
      })),
      suppliers: db.suppliers,
      warehouses: db.warehouses,
    });
  });

  app.post('/api/admin/products', requireEmployeeAuth('products'), (req: AuthedRequest, res) => {
    const body = req.body as Partial<AdminProduct>;
    if (!body.name || !body.sku || !body.category || !body.sellingPrice || body.purchasePrice === undefined) {
      res.status(400).json({ error: 'Product name, SKU, category, purchase price, and selling price are required.' });
      return;
    }
    if (body.images?.some((img) => !isSafeUrl(img)) || !isSafeUrl(body.videoUrl)) {
      res.status(400).json({ error: 'Invalid media URL scheme.' });
      return;
    }
    const db = loadDb();
    if (db.products.some((p) => p.sku.toLowerCase() === body.sku!.trim().toLowerCase())) {
      res.status(409).json({ error: 'A product with this SKU already exists.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const supplier = db.suppliers.find((s) => s.id === body.supplierId) || db.suppliers[0];
    const variantStock = body.variantStock || {};
    const total = computeTotalStock(variantStock);
    const primaryWh = db.warehouses.find((w) => w.isPrimary) || db.warehouses[0];

    const baseSlug = body.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || body.sku.trim().toLowerCase();
    const slugExists = db.products.some((p) => p.slug === baseSlug);

    const newProduct: AdminProduct = {
      id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      name: body.name.trim(),
      nameBn: body.nameBn?.trim() || body.name.trim(),
      sku: body.sku.trim().toUpperCase(),
      slug: slugExists ? `${baseSlug}-${crypto.randomUUID().slice(0, 4)}` : baseSlug,
      images: body.images && body.images.length > 0 ? body.images : ['/src/assets/images/product_shirt_ivory_1797006531433.jpg'],
      videoUrl: body.videoUrl?.trim() || undefined,
      description: body.description?.trim() || '',
      descriptionBn: body.descriptionBn?.trim() || body.description?.trim() || '',
      category: body.category,
      collections: body.collections || ['New Arrivals'],
      purchasePrice: Math.max(0, Number(body.purchasePrice)),
      sellingPrice: Math.max(1, Number(body.sellingPrice)),
      discountPrice: body.discountPrice && Number(body.discountPrice) > 0 ? Math.max(1, Number(body.discountPrice)) : undefined,
      sizes: body.sizes && body.sizes.length > 0 ? body.sizes : ['M', 'L', 'XL'],
      colors: body.colors && body.colors.length > 0 ? body.colors : ['Forest Green'],
      variantStock,
      totalStock: total,
      status: body.status || 'active',
      supplierId: supplier?.id || '',
      supplierName: supplier?.name || 'MIHAS Partner Mill',
      warehouseStock: body.warehouseStock || (primaryWh ? { [primaryWh.id]: total } : {}),
      fabric: body.fabric?.trim() || '100% Combed Cotton',
      care: body.care?.trim() || 'Gentle cold wash; dry flat.',
      lowStockThreshold: Number(body.lowStockThreshold) || 8,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.products.unshift(newProduct);
    recordAudit(
      db,
      req.auth!.sub,
      req.auth!.name,
      req.auth!.role || '',
      'products',
      'Create Product',
      `Created ${newProduct.sku} (${newProduct.name})`
    );
    saveDb(db);
    notifyStorefrontClients('products');
    res.status(201).json({ product: newProduct });
  });

  app.put('/api/admin/products/:id', requireEmployeeAuth('products'), (req: AuthedRequest, res) => {
    const db = loadDb();
    const idx = db.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const existing = db.products[idx];
    const body = req.body as Partial<AdminProduct> & { discountPrice?: number | null };
    if (body.images?.some((img) => !isSafeUrl(img)) || !isSafeUrl(body.videoUrl)) {
      res.status(400).json({ error: 'Invalid media URL scheme.' });
      return;
    }
    const supplier = body.supplierId
      ? db.suppliers.find((s) => s.id === body.supplierId)
      : undefined;

    const resolvedDiscount =
      'discountPrice' in body
        ? body.discountPrice && Number(body.discountPrice) > 0
          ? Math.max(1, Number(body.discountPrice))
          : undefined
        : existing.discountPrice;

    const nextSizes = body.sizes && body.sizes.length > 0 ? body.sizes : existing.sizes;
    const nextColors = body.colors && body.colors.length > 0 ? body.colors : existing.colors;
    const rawVariantStock = body.variantStock || existing.variantStock;
    const cleanedVariantStock: Record<string, number> = {};
    for (const sz of nextSizes) {
      for (const cl of nextColors) {
        const key = `${sz}__${cl}`;
        cleanedVariantStock[key] = Math.max(0, Number(rawVariantStock[key] ?? existing.variantStock[key] ?? 0));
      }
    }

    const updated: AdminProduct = {
      ...existing,
      ...body,
      id: existing.id,
      sku: existing.sku,
      sizes: nextSizes,
      colors: nextColors,
      variantStock: cleanedVariantStock,
      discountPrice: resolvedDiscount,
      nameBn: body.nameBn !== undefined ? body.nameBn.trim() || body.name?.trim() || existing.nameBn : existing.nameBn,
      descriptionBn:
        body.descriptionBn !== undefined
          ? body.descriptionBn.trim() || body.description?.trim() || existing.descriptionBn
          : existing.descriptionBn,
      supplierName: supplier ? supplier.name : existing.supplierName,
      totalStock: computeTotalStock(cleanedVariantStock),
      updatedAt: new Date().toISOString(),
    };
    db.products[idx] = updated;
    recordAudit(
      db,
      req.auth!.sub,
      req.auth!.name,
      req.auth!.role || '',
      'products',
      'Update Product',
      `Updated ${updated.sku} (${updated.name})`
    );
    saveDb(db);
    notifyStorefrontClients('products');
    res.json({ product: updated });
  });

  app.delete('/api/admin/products/:id', requireEmployeeAuth('products'), (req: AuthedRequest, res) => {
    const db = loadDb();
    const idx = db.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const [removed] = db.products.splice(idx, 1);
    recordAudit(
      db,
      req.auth!.sub,
      req.auth!.name,
      req.auth!.role || '',
      'products',
      'Delete Product',
      `Deleted ${removed.sku} (${removed.name})`
    );
    saveDb(db);
    notifyStorefrontClients('products');
    res.json({ success: true, id: removed.id });
  });

  // ---------------- ADMIN ORDERS & AUTOMATION ----------------

  app.get('/api/admin/orders', requireEmployeeAuth('orders'), (_req, res) => {
    const db = loadDb();
    res.json({ orders: db.orders, settings: db.settings });
  });

  app.patch('/api/admin/orders/:id/status', requireEmployeeAuth('orders'), (req: AuthedRequest, res) => {
    const { status, note, paymentStatus, courierProvider, consignmentId, courierCharge } =
      req.body as {
        status?: OrderStatus;
        note?: string;
        paymentStatus?: PaymentStatus;
        courierProvider?: Order['courierProvider'];
        consignmentId?: string;
        courierCharge?: number;
      };

    const db = loadDb();
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const prevStatus = order.status;
    const actor = `${req.auth!.name} (${req.auth!.role})`;
    const nowIso = new Date().toISOString();

    if (status && status !== prevStatus) {
      order.status = status;

      // Automation: Deduct stock on Confirmed (if not already deducted)
      if (
        (status === 'Confirmed' || status === 'Processing' || status === 'Ready to Ship' || status === 'Shipped' || status === 'Delivered') &&
        !order.stockDeducted
      ) {
        deductOrderStock(db, order, actor);
      }

      // Automation: Restore stock on eligible Cancellation or Return
      if ((status === 'Cancelled' || status === 'Returned') && order.stockDeducted && !order.stockRestored) {
        restoreOrderStock(db, order, actor, `Auto-restored upon status change to ${status}`);
      }

      // Payment status sync on Delivery for COD
      if (status === 'Delivered' && order.paymentMethod === 'Cash on Delivery' && order.paymentStatus === 'Unpaid') {
        order.paymentStatus = 'COD Collected';
      }
      if (status === 'Refunded') {
        order.paymentStatus = 'Refunded';
      }

      order.auditHistory.unshift({
        id: `oa-${crypto.randomUUID().slice(0, 8)}`,
        action: `Status Changed to ${status}`,
        previousStatus: prevStatus,
        newStatus: status,
        note: note?.trim() || `Updated status from ${prevStatus} to ${status}.`,
        actor,
        timestamp: nowIso,
      });

      queueNotification(
        db,
        'WhatsApp',
        order.mobile,
        `Order ${status}`,
        `MIHAS Update: Order ${order.orderNumber} is now ${status}.${consignmentId ? ` Consignment: ${consignmentId}` : ''}`
      );
    }

    if (paymentStatus) order.paymentStatus = paymentStatus;
    if (courierProvider) order.courierProvider = courierProvider;
    if (consignmentId !== undefined) order.consignmentId = consignmentId.trim();
    if (courierCharge !== undefined) order.courierCharge = Math.max(0, Number(courierCharge));

    order.updatedAt = nowIso;
    recordAudit(
      db,
      req.auth!.sub,
      req.auth!.name,
      req.auth!.role || '',
      'orders',
      'Update Order',
      `${order.orderNumber}: ${prevStatus} -> ${order.status}`
    );
    saveDb(db);
    notifyStorefrontClients('orders');
    res.json({ order });
  });

  app.put('/api/admin/orders/:id', requireEmployeeAuth('orders'), (req: AuthedRequest, res) => {
    const { customerName, mobile, district, thana, address, instructions, deliveryCharge, discountAmount, editReason } =
      req.body as Partial<Order> & { editReason?: string };
    const db = loadDb();
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (customerName) order.customerName = customerName.trim();
    if (mobile) order.mobile = mobile.trim();
    if (district) order.district = district.trim();
    if (thana) order.thana = thana.trim();
    if (address) order.address = address.trim();
    if (instructions !== undefined) order.instructions = instructions.trim();
    if (deliveryCharge !== undefined) order.deliveryCharge = Math.max(0, Number(deliveryCharge));
    if (discountAmount !== undefined) order.discountAmount = Math.max(0, Number(discountAmount));
    order.totalAmount = Math.max(
      0,
      order.subtotal - order.discountAmount + order.deliveryCharge + order.taxAmount
    );
    order.updatedAt = new Date().toISOString();
    order.auditHistory.unshift({
      id: `oa-${crypto.randomUUID().slice(0, 8)}`,
      action: 'Order Edited',
      note: editReason?.trim() || 'Delivery or billing details updated by staff.',
      actor: `${req.auth!.name} (${req.auth!.role})`,
      timestamp: order.updatedAt,
    });
    recordAudit(db, req.auth!.sub, req.auth!.name, req.auth!.role || '', 'orders', 'Edit Order', `Edited ${order.orderNumber}`);
    saveDb(db);
    res.json({ order });
  });

  // ---------------- COURIER BOOKING (HONEST API vs MANUAL) ----------------

  app.post('/api/admin/courier/book', requireEmployeeAuth('courier'), (req: AuthedRequest, res) => {
    const { orderId, provider, mode, consignmentId, courierCharge } = req.body as {
      orderId?: string;
      provider?: 'Pathao Courier' | 'Steadfast Courier' | 'Manual Courier' | 'RedX' | 'Sundarban';
      mode?: 'api' | 'manual';
      consignmentId?: string;
      courierCharge?: number;
    };
    const db = loadDb();
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const integrations = getIntegrationStatus();
    if (mode === 'api') {
      if (provider === 'Pathao Courier' && !integrations.pathaoConfigured) {
        res.status(412).json({
          requiresCredentials: true,
          error:
            'Pathao Courier API credentials (PATHAO_CLIENT_ID, PATHAO_CLIENT_SECRET) are not configured on the server. Use Manual Courier Booking to record an authentic consignment ID.',
        });
        return;
      }
      if (provider === 'Steadfast Courier' && !integrations.steadfastConfigured) {
        res.status(412).json({
          requiresCredentials: true,
          error:
            'Steadfast Courier API credentials (STEADFAST_API_KEY, STEADFAST_SECRET_KEY) are not configured on the server. Use Manual Courier Booking to record an authentic consignment ID.',
        });
        return;
      }
    }

    if (!consignmentId || consignmentId.trim().length < 3) {
      res.status(400).json({ error: 'Please provide a valid Consignment / Parcel ID.' });
      return;
    }

    order.courierProvider = provider || 'Manual Courier';
    order.consignmentId = consignmentId.trim();
    order.courierBookingMode = mode || 'manual';
    order.courierCharge = Math.max(0, Number(courierCharge) || 0);
    order.trackingStatus = 'Booked & Ready for Pickup';
    if (order.status === 'Pending' || order.status === 'Confirmed' || order.status === 'Processing') {
      if (!order.stockDeducted) deductOrderStock(db, order, req.auth!.name);
      order.status = 'Ready to Ship';
    }
    order.updatedAt = new Date().toISOString();
    order.auditHistory.unshift({
      id: `oa-${crypto.randomUUID().slice(0, 8)}`,
      action: 'Courier Booked',
      note: `${order.courierProvider} (${order.courierBookingMode}) · Consignment: ${order.consignmentId}`,
      actor: req.auth!.name,
      timestamp: order.updatedAt,
    });
    recordAudit(
      db,
      req.auth!.sub,
      req.auth!.name,
      req.auth!.role || '',
      'courier',
      'Book Courier',
      `${order.orderNumber} via ${order.courierProvider} (${order.consignmentId})`
    );
    saveDb(db);
    res.json({ order });
  });

  // ---------------- INVENTORY & WAREHOUSE ----------------

  app.get('/api/admin/inventory', requireEmployeeAuth('inventory'), (_req, res) => {
    const db = loadDb();
    res.json({
      products: db.products,
      warehouses: db.warehouses,
      suppliers: db.suppliers,
      movements: db.inventoryMovements.slice(0, 200),
    });
  });

  app.post('/api/admin/inventory/movement', requireEmployeeAuth('inventory'), (req: AuthedRequest, res) => {
    const { productId, size, color, warehouseId, targetWarehouseId, type, quantity, notes } =
      req.body as {
        productId?: string;
        size?: string;
        color?: string;
        warehouseId?: string;
        targetWarehouseId?: string;
        type?: InventoryMovementType;
        quantity?: number;
        notes?: string;
      };

    const qty = Math.floor(Number(quantity));
    if (!productId || !size || !color || !warehouseId || !type || !qty || qty <= 0) {
      res.status(400).json({ error: 'Product, variant, warehouse, movement type, and positive quantity are required.' });
      return;
    }

    const db = loadDb();
    const product = db.products.find((p) => p.id === productId);
    const warehouse = db.warehouses.find((w) => w.id === warehouseId);
    if (!product || !warehouse) {
      res.status(404).json({ error: 'Product or warehouse not found.' });
      return;
    }

    const key = `${size}__${color}`;
    const prev = product.variantStock[key] || 0;
    let delta = 0;

    if (type === 'Stock In' || type === 'Product Return') {
      delta = qty;
    } else if (type === 'Stock Out' || type === 'Damaged') {
      if (qty > prev) {
        res.status(409).json({ error: `Cannot deduct ${qty}; only ${prev} units in variant stock.` });
        return;
      }
      delta = -qty;
    } else if (type === 'Stock Adjustment') {
      delta = qty - prev; // Set absolute count
    } else if (type === 'Stock Transfer') {
      const targetWh = db.warehouses.find((w) => w.id === targetWarehouseId);
      if (!targetWh || targetWh.id === warehouse.id) {
        res.status(400).json({ error: 'Please select a different destination warehouse for transfer.' });
        return;
      }
      const sourceWhQty = product.warehouseStock[warehouse.id] || 0;
      if (qty > sourceWhQty) {
        res.status(409).json({ error: `Insufficient stock in ${warehouse.name} (${sourceWhQty} available).` });
        return;
      }
      product.warehouseStock[warehouse.id] = sourceWhQty - qty;
      product.warehouseStock[targetWh.id] = (product.warehouseStock[targetWh.id] || 0) + qty;
      delta = 0;
    }

    const next = Math.max(0, prev + delta);
    if (type !== 'Stock Transfer') {
      product.variantStock[key] = next;
      product.warehouseStock[warehouse.id] = Math.max(0, (product.warehouseStock[warehouse.id] || 0) + delta);
      product.totalStock = computeTotalStock(product.variantStock);
    }
    product.updatedAt = new Date().toISOString();

    const movement = {
      id: `mov-${crypto.randomUUID().slice(0, 8)}`,
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      size,
      color,
      warehouseId: warehouse.id,
      warehouseName: warehouse.name,
      targetWarehouseId,
      type,
      quantityChange: type === 'Stock Transfer' ? qty : delta,
      previousStock: prev,
      newStock: next,
      notes: notes?.trim() || type,
      performedBy: req.auth!.name,
      createdAt: new Date().toISOString(),
    };
    db.inventoryMovements.unshift(movement);
    recordAudit(
      db,
      req.auth!.sub,
      req.auth!.name,
      req.auth!.role || '',
      'inventory',
      type,
      `${product.sku} (${size}/${color}): ${prev} -> ${next}`
    );
    saveDb(db);
    notifyStorefrontClients('inventory');
    res.status(201).json({ movement, product });
  });

  app.post('/api/admin/suppliers', requireEmployeeAuth('inventory'), (req: AuthedRequest, res) => {
    const { name, contactPerson, phone, email, specialty, address } = req.body as Record<string, string>;
    if (!name || !contactPerson || !phone) {
      res.status(400).json({ error: 'Supplier name, contact person, and phone are required.' });
      return;
    }
    const db = loadDb();
    const supplier = {
      id: `sup-${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      contactPerson: contactPerson.trim(),
      phone: phone.trim(),
      email: email?.trim() || '',
      specialty: specialty?.trim() || 'Menswear Textile',
      address: address?.trim() || 'Dhaka, Bangladesh',
    };
    db.suppliers.unshift(supplier);
    recordAudit(db, req.auth!.sub, req.auth!.name, req.auth!.role || '', 'inventory', 'Add Supplier', supplier.name);
    saveDb(db);
    res.status(201).json({ supplier });
  });

  // ---------------- ACCOUNTING & FINANCIAL REPORTS ----------------

  app.get('/api/admin/accounting', requireEmployeeAuth('accounting'), (req, res) => {
    const db = loadDb();
    const period = String(req.query.period || 'monthly');
    const now = Date.now();

    const inPeriod = (iso: string): boolean => {
      const ts = new Date(iso).getTime();
      if (period === 'daily') return ts >= now - 86400_000;
      if (period === 'weekly') return ts >= now - 7 * 86400_000;
      if (period === 'monthly') return ts >= now - 30 * 86400_000;
      if (period === 'yearly') return ts >= now - 365 * 86400_000;
      return true;
    };

    const periodOrders = db.orders.filter((o) => inPeriod(o.createdAt));
    const periodExpenses = db.expenses.filter((e) => inPeriod(e.date));

    const activeOrders = periodOrders.filter(
      (o) => o.status !== 'Cancelled' && o.status !== 'Refunded' && o.status !== 'Returned'
    );
    const productSales = activeOrders.reduce((s, o) => s + o.subtotal - o.discountAmount, 0);
    const productPurchaseCost = activeOrders.reduce(
      (s, o) => s + o.items.reduce((is, i) => is + (i.unitCost || 0) * i.quantity, 0),
      0
    );
    const grossProfit = productSales - productPurchaseCost;

    const expensesByCategory: Record<ExpenseCategory, number> = {
      Packaging: 0,
      Courier: 0,
      Advertising: 0,
      'Employee Salaries': 0,
      Office: 0,
      'Return Losses': 0,
      Other: 0,
    };
    for (const exp of periodExpenses) {
      expensesByCategory[exp.category] = (expensesByCategory[exp.category] || 0) + exp.amount;
    }
    const loggedCourierExpenses = activeOrders.reduce((s, o) => s + (o.courierCharge || 0), 0);
    const totalOperatingExpenses =
      Object.values(expensesByCategory).reduce((s, v) => s + v, 0) + loggedCourierExpenses;

    const refundsTotal = periodOrders
      .filter((o) => o.status === 'Refunded' || o.paymentStatus === 'Refunded')
      .reduce((s, o) => s + o.totalAmount, 0);
    const returnLosses =
      expensesByCategory['Return Losses'] +
      periodOrders
        .filter((o) => o.status === 'Returned')
        .reduce((s, o) => s + (o.courierCharge || 0), 0);

    const netProfit = grossProfit - totalOperatingExpenses;

    // Cashflow separation across real transactions
    const pendingCod = db.orders
      .filter(
        (o) =>
          o.paymentMethod === 'Cash on Delivery' &&
          o.paymentStatus === 'Unpaid' &&
          o.status !== 'Cancelled' &&
          o.status !== 'Returned' &&
          o.status !== 'Refunded'
      )
      .reduce((s, o) => s + o.totalAmount, 0);
    const collectedCod = db.orders
      .filter((o) => o.paymentStatus === 'COD Collected')
      .reduce((s, o) => s + o.totalAmount, 0);
    const onlinePayments = db.orders
      .filter((o) => o.paymentMethod !== 'Cash on Delivery' && o.paymentStatus === 'Paid')
      .reduce((s, o) => s + o.totalAmount, 0);
    const outstandingReceivables = db.orders
      .filter(
        (o) =>
          (o.paymentStatus === 'Unpaid' || o.paymentStatus === 'Pending Verification') &&
          o.status !== 'Cancelled' &&
          o.status !== 'Refunded'
      )
      .reduce((s, o) => s + o.totalAmount, 0);

    res.json({
      period,
      summary: {
        productSales,
        productPurchaseCost,
        grossProfit,
        totalOperatingExpenses,
        loggedCourierExpenses,
        expensesByCategory,
        refundsTotal,
        returnLosses,
        netProfit,
        pendingCod,
        collectedCod,
        onlinePayments,
        outstandingReceivables,
      },
      expenses: db.expenses,
      paymentTransactions: db.orders.map((o) => ({
        orderNumber: o.orderNumber,
        customerName: o.customerName,
        paymentMethod: o.paymentMethod,
        paymentStatus: o.paymentStatus,
        transactionId: o.transactionId || '-',
        amount: o.totalAmount,
        status: o.status,
        createdAt: o.createdAt,
      })),
    });
  });

  app.post('/api/admin/expenses', requireEmployeeAuth('accounting'), (req: AuthedRequest, res) => {
    const { category, title, amount, date, reference, notes } = req.body as {
      category?: ExpenseCategory;
      title?: string;
      amount?: number;
      date?: string;
      reference?: string;
      notes?: string;
    };
    const numericAmount = Number(amount);
    if (!category || !title || !numericAmount || numericAmount <= 0) {
      res.status(400).json({ error: 'Category, title, and positive amount are required.' });
      return;
    }
    const db = loadDb();
    const expense = {
      id: `exp-${crypto.randomUUID().slice(0, 8)}`,
      category,
      title: title.trim().slice(0, 160),
      amount: numericAmount,
      date: date || new Date().toISOString().slice(0, 10),
      reference: reference?.trim(),
      notes: notes?.trim(),
      recordedBy: req.auth!.name,
      createdAt: new Date().toISOString(),
    };
    db.expenses.unshift(expense);
    recordAudit(
      db,
      req.auth!.sub,
      req.auth!.name,
      req.auth!.role || '',
      'accounting',
      'Log Expense',
      `${expense.category}: ${expense.title} (৳${expense.amount})`
    );
    saveDb(db);
    res.status(201).json({ expense });
  });

  // ---------------- CRM & CUSTOMER SUPPORT ----------------

  app.get('/api/admin/crm', requireEmployeeAuth('crm'), (_req, res) => {
    const db = loadDb();
    res.json({
      customers: db.customers.map(sanitizeCustomer),
      orders: db.orders,
      inquiries: db.inquiries,
      notifications: db.notifications.slice(0, 100),
      integrations: getIntegrationStatus(),
    });
  });

  app.post('/api/admin/crm/customers/:id/note', requireEmployeeAuth('crm'), (req: AuthedRequest, res) => {
    const { text, followUpDate } = req.body as { text?: string; followUpDate?: string };
    const db = loadDb();
    const customer = db.customers.find((c) => c.id === req.params.id);
    if (!customer) {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }
    if (text && text.trim()) {
      customer.notes.unshift({
        id: `note-${crypto.randomUUID().slice(0, 8)}`,
        text: text.trim().slice(0, 1000),
        author: req.auth!.name,
        createdAt: new Date().toISOString(),
      });
    }
    if (followUpDate !== undefined) {
      customer.followUpDate = followUpDate || undefined;
    }
    saveDb(db);
    res.json({ customer: sanitizeCustomer(customer) });
  });

  app.post('/api/admin/crm/notify', requireEmployeeAuth('crm'), (req: AuthedRequest, res) => {
    const { channel, recipient, message } = req.body as {
      channel?: 'SMS' | 'WhatsApp' | 'Email';
      recipient?: string;
      message?: string;
    };
    if (!channel || !recipient || !message) {
      res.status(400).json({ error: 'Channel, recipient, and message are required.' });
      return;
    }
    const db = loadDb();
    queueNotification(db, channel, recipient.trim(), 'Manual Dispatch', message.trim().slice(0, 500));
    recordAudit(
      db,
      req.auth!.sub,
      req.auth!.name,
      req.auth!.role || '',
      'crm',
      `Queue ${channel}`,
      `Queued ${channel} message to ${recipient}`
    );
    saveDb(db);
    res.json({ notification: db.notifications[0] });
  });

  // ---------------- MARKETING AUTOMATION ----------------

  app.get('/api/admin/marketing', requireEmployeeAuth('marketing'), (_req, res) => {
    const db = loadDb();
    res.json({
      coupons: db.coupons,
      campaigns: db.campaigns,
      abandonedCarts: db.abandonedCarts,
      newsletter: db.newsletter,
      pixelId: db.settings.facebookPixelId,
      gaId: db.settings.googleAnalyticsId,
    });
  });

  app.post('/api/admin/coupons', requireEmployeeAuth('marketing'), (req: AuthedRequest, res) => {
    const body = req.body as Partial<Coupon>;
    if (!body.code || !body.value || !body.type) {
      res.status(400).json({ error: 'Coupon code, type, and value are required.' });
      return;
    }
    const db = loadDb();
    const cleanCode = body.code.trim().toUpperCase();
    if (db.coupons.some((c) => c.code === cleanCode)) {
      res.status(409).json({ error: 'Coupon code already exists.' });
      return;
    }
    const coupon: Coupon = {
      id: `cpn-${crypto.randomUUID().slice(0, 8)}`,
      code: cleanCode,
      type: body.type,
      value: Math.max(1, Number(body.value)),
      minSpend: Math.max(0, Number(body.minSpend) || 0),
      maxDiscount: body.maxDiscount ? Number(body.maxDiscount) : undefined,
      expiresAt: body.expiresAt || '2027-12-31',
      active: body.active !== false,
      usageCount: 0,
      description: body.description?.trim() || `${cleanCode} promotional code`,
    };
    db.coupons.unshift(coupon);
    recordAudit(db, req.auth!.sub, req.auth!.name, req.auth!.role || '', 'marketing', 'Create Coupon', cleanCode);
    saveDb(db);
    res.status(201).json({ coupon });
  });

  app.post('/api/admin/campaigns', requireEmployeeAuth('marketing'), (req: AuthedRequest, res) => {
    const { name, type, discountText, startDate, endDate } = req.body as Record<string, string>;
    if (!name || !discountText) {
      res.status(400).json({ error: 'Campaign name and offer details are required.' });
      return;
    }
    const db = loadDb();
    const campaign = {
      id: `cmp-${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      type: (type as 'Festival Offer' | 'Flash Sale' | 'Promotional' | 'Referral') || 'Promotional',
      discountText: discountText.trim(),
      startDate: startDate || new Date().toISOString().slice(0, 10),
      endDate: endDate || '2027-12-31',
      active: true,
      clicks: 0,
      conversions: 0,
    };
    db.campaigns.unshift(campaign);
    recordAudit(db, req.auth!.sub, req.auth!.name, req.auth!.role || '', 'marketing', 'Create Campaign', campaign.name);
    saveDb(db);
    notifyStorefrontClients('marketing');
    res.status(201).json({ campaign });
  });

  // ---------------- EMPLOYEES & AUDIT LOGS ----------------

  app.get('/api/admin/employees', requireEmployeeAuth('employees'), (_req, res) => {
    const db = loadDb();
    res.json({
      employees: db.employees.map(sanitizeEmployee),
      auditLogs: db.auditLogs.slice(0, 200),
      rolePermissions: ROLE_PERMISSIONS,
    });
  });

  app.post('/api/admin/employees', requireEmployeeAuth('employees'), (req: AuthedRequest, res) => {
    const { name, email, role, phone, password } = req.body as {
      name?: string;
      email?: string;
      role?: EmployeeRole;
      phone?: string;
      password?: string;
    };
    if (!name || !email || !role || !password || password.length < 8) {
      res.status(400).json({ error: 'Name, email, role, and password (min 8 chars) are required.' });
      return;
    }
    const db = loadDb();
    const cleanEmail = email.trim().toLowerCase();
    if (db.employees.some((e) => e.email.toLowerCase() === cleanEmail)) {
      res.status(409).json({ error: 'An employee with this email already exists.' });
      return;
    }
    const emp = {
      id: `emp-${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      email: cleanEmail,
      role,
      phone: phone?.trim() || '+880 1700-000000',
      active: true,
      permissions: ROLE_PERMISSIONS[role] || ['overview'],
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    db.employees.push(emp);
    recordAudit(
      db,
      req.auth!.sub,
      req.auth!.name,
      req.auth!.role || '',
      'employees',
      'Create Employee',
      `Added ${emp.name} (${emp.role})`
    );
    saveDb(db);
    res.status(201).json({ employee: sanitizeEmployee(emp) });
  });

  app.patch('/api/admin/employees/:id', requireEmployeeAuth('employees'), (req: AuthedRequest, res) => {
    const { active, role } = req.body as { active?: boolean; role?: EmployeeRole };
    const db = loadDb();
    const emp = db.employees.find((e) => e.id === req.params.id);
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }
    if (active !== undefined) emp.active = Boolean(active);
    if (role) {
      emp.role = role;
      emp.permissions = ROLE_PERMISSIONS[role] || ['overview'];
    }
    recordAudit(
      db,
      req.auth!.sub,
      req.auth!.name,
      req.auth!.role || '',
      'employees',
      'Update Employee',
      `Updated ${emp.email} (active=${emp.active}, role=${emp.role})`
    );
    saveDb(db);
    res.json({ employee: sanitizeEmployee(emp) });
  });

  // ---------------- SUPER ADMIN SETTINGS ----------------

  app.get('/api/admin/settings', requireEmployeeAuth(), (req: AuthedRequest, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const db = loadDb();
    if (!hasModulePermission(req.auth!.role || 'Warehouse Staff', [], 'overview')) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    res.json({
      settings: db.settings,
      integrations: getIntegrationStatus(),
      appUrl: process.env.APP_URL || '',
    });
  });

  app.put('/api/admin/settings', requireEmployeeAuth(), (req: AuthedRequest, res) => {
    if (req.auth!.role !== 'Super Admin' && req.auth!.role !== 'Admin') {
      res.status(403).json({ error: 'Only Super Admin or Admin can modify store configuration.' });
      return;
    }
    const db = loadDb();
    const incoming = req.body as Partial<typeof db.settings>;
    if (!isSafeUrl(incoming.logoUrl) || !isSafeUrl(incoming.heroBannerUrl)) {
      res.status(400).json({ error: 'Invalid URL in brand media settings.' });
      return;
    }
    db.settings = {
      ...db.settings,
      ...incoming,
      enabledPaymentMethods: ['Cash on Delivery'],
      cms: {
        ...db.settings.cms,
        ...(incoming.cms || {}),
      },
      insideDhakaCharge: Math.max(0, Number(incoming.insideDhakaCharge ?? db.settings.insideDhakaCharge)),
      outsideDhakaCharge: Math.max(0, Number(incoming.outsideDhakaCharge ?? db.settings.outsideDhakaCharge)),
      freeDeliveryThreshold: Math.max(0, Number(incoming.freeDeliveryThreshold ?? db.settings.freeDeliveryThreshold)),
      taxRatePercent: Math.max(0, Math.min(30, Number(incoming.taxRatePercent ?? db.settings.taxRatePercent))),
    };
    recordAudit(db, req.auth!.sub, req.auth!.name, req.auth!.role || '', 'settings', 'Update Settings', 'Updated MIHAS store configuration & website CMS.');
    saveDb(db);
    notifyStorefrontClients('settings');
    res.json({ settings: db.settings });
  });

  // Upload custom brand/product/banner images cleanly to /uploads
  app.post('/api/admin/upload-image', requireEmployeeAuth(), (req: AuthedRequest, res) => {
    if (req.auth!.role !== 'Super Admin' && req.auth!.role !== 'Admin' && req.auth!.role !== 'Manager') {
      res.status(403).json({ error: 'Only Super Admin, Admin, or Manager can upload images.' });
      return;
    }
    const { filename, dataUrl } = req.body as { filename?: string; dataUrl?: string };
    if (!dataUrl || typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'Image data is required.' });
      return;
    }
    const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only PNG, JPG, or WEBP image uploads are permitted.' });
      return;
    }
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 4 * 1024 * 1024) {
      res.status(400).json({ error: 'Image exceeds 4MB limit.' });
      return;
    }
    const safeBase = String(filename || 'asset')
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);
    const outName = `${safeBase || 'mihas'}_${Date.now()}.${ext}`;
    const targetPath = path.resolve(uploadsDir, outName);
    if (!targetPath.startsWith(uploadsDir + path.sep)) {
      res.status(400).json({ error: 'Invalid file destination.' });
      return;
    }
    fs.writeFileSync(targetPath, buffer);
    const db = loadDb();
    recordAudit(db, req.auth!.sub, req.auth!.name, req.auth!.role || '', 'settings', 'Upload Media', outName);
    saveDb(db);
    res.status(201).json({ url: `/uploads/${outName}` });
  });

  // Short-lived download tickets for native HTTP browser downloads (works reliably in iframes)
  type DownloadTarget = 'website' | 'admin-panel' | 'admin-launcher' | 'static-site';
  const downloadTickets = new Map<
    string,
    {
      target: DownloadTarget;
      actorName: string;
      actorId: string;
      actorRole: string;
      exp: number;
      usesLeft: number;
    }
  >();

  app.post('/api/admin/download-ticket', requireEmployeeAuth(), (req: AuthedRequest, res) => {
    if (req.auth!.role !== 'Super Admin' && req.auth!.role !== 'Admin') {
      res.status(403).json({ error: 'Only Super Admin or Admin can download website or admin packages.' });
      return;
    }
    const { target } = req.body as { target?: DownloadTarget };
    if (
      target !== 'website' &&
      target !== 'admin-panel' &&
      target !== 'admin-launcher' &&
      target !== 'static-site'
    ) {
      res.status(400).json({ error: 'Invalid download package target.' });
      return;
    }
    const now = Date.now();
    for (const [k, v] of downloadTickets.entries()) {
      if (v.exp < now || v.usesLeft <= 0) downloadTickets.delete(k);
    }
    const ticket = crypto.randomBytes(24).toString('hex');
    downloadTickets.set(ticket, {
      target,
      actorId: req.auth!.sub,
      actorName: req.auth!.name,
      actorRole: req.auth!.role || '',
      exp: now + 120_000,
      usesLeft: 3,
    });
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename =
      target === 'admin-launcher'
        ? 'MIHAS-Admin-Panel.html'
        : target === 'static-site'
          ? `mihas-static-website-${dateStamp}.zip`
          : target === 'admin-panel'
            ? `mihas-admin-panel-${dateStamp}.zip`
            : `mihas-website-${dateStamp}.zip`;
    res.json({
      ticket,
      downloadUrl: `/api/admin/download/${ticket}`,
      filename,
    });
  });

  app.get('/api/admin/download/:ticket', async (req, res) => {
    const ticket = String(req.params.ticket || '');
    if (!/^[a-f0-9]{48}$/.test(ticket)) {
      res.status(400).type('text/plain').send('Invalid download ticket.');
      return;
    }
    const entry = downloadTickets.get(ticket);
    if (!entry || Date.now() > entry.exp || entry.usesLeft <= 0) {
      downloadTickets.delete(ticket);
      res.status(410).type('text/plain').send('Download link expired. Please click Download again in Admin.');
      return;
    }
    entry.usesLeft -= 1;
    if (entry.usesLeft <= 0) {
      downloadTickets.delete(ticket);
    }

    try {
      const db = loadDb();
      recordAudit(
        db,
        entry.actorId,
        entry.actorName,
        entry.actorRole,
        'settings',
        entry.target === 'admin-launcher'
          ? 'Download Admin Shortcut HTML'
          : entry.target === 'static-site'
            ? 'Export Static HTML/CSS/Assets ZIP'
            : entry.target === 'admin-panel'
              ? 'Download Admin Panel ZIP'
              : 'Download Website ZIP',
        `Downloaded ${entry.target} package.`
      );
      saveDb(db);

      if (entry.target === 'admin-launcher') {
        const launcherPath = path.resolve(process.cwd(), 'public', 'MIHAS-Admin-Panel.html');
        if (!launcherPath.startsWith(path.resolve(process.cwd(), 'public') + path.sep) || !fs.existsSync(launcherPath)) {
          res.status(404).type('text/plain').send('Admin shortcut file not found.');
          return;
        }
        const htmlBuf = fs.readFileSync(launcherPath);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="MIHAS-Admin-Panel.html"');
        res.setHeader('Content-Length', String(htmlBuf.length));
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'no-store');
        res.end(htmlBuf);
        return;
      }

      const entries =
        entry.target === 'static-site'
          ? await collectStaticWebsiteBundle(process.cwd(), buildPublicStorefrontSnapshot(db))
          : entry.target === 'admin-panel'
            ? collectAdminPanelFiles(process.cwd())
            : collectProjectFiles(process.cwd());
      const zipBuffer = createZipBuffer(entries);
      const dateStamp = new Date().toISOString().slice(0, 10);
      const filename =
        entry.target === 'static-site'
          ? `mihas-static-website-${dateStamp}.zip`
          : entry.target === 'admin-panel'
            ? `mihas-admin-panel-${dateStamp}.zip`
            : `mihas-website-${dateStamp}.zip`;

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', String(zipBuffer.length));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
      res.end(zipBuffer);
    } catch (err) {
      console.error('Failed to generate export archive:', err);
      if (!res.headersSent) {
        res.status(500).type('text/plain').send('Failed to build export package. Please try again.');
      }
    }
  });

  // Direct API endpoint for Static Website HTML/CSS/Assets ZIP
  app.get('/api/admin/export-static-site', requireEmployeeAuth(), async (req: AuthedRequest, res) => {
    if (req.auth!.role !== 'Super Admin' && req.auth!.role !== 'Admin') {
      res.status(403).json({ error: 'Only Super Admin or Admin can export the static website bundle.' });
      return;
    }
    try {
      const db = loadDb();
      recordAudit(
        db,
        req.auth!.sub,
        req.auth!.name,
        req.auth!.role || '',
        'settings',
        'Export Static HTML/CSS/Assets ZIP',
        'Packaged compiled MIHAS HTML, CSS & assets ZIP.'
      );
      saveDb(db);
      const entries = await collectStaticWebsiteBundle(process.cwd(), buildPublicStorefrontSnapshot(db));
      const zipBuffer = createZipBuffer(entries);
      const dateStamp = new Date().toISOString().slice(0, 10);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="mihas-static-website-${dateStamp}.zip"`);
      res.setHeader('Content-Length', String(zipBuffer.length));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
      res.end(zipBuffer);
    } catch (err) {
      console.error('Failed to build static export:', err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to package static website bundle.' });
      }
    }
  });

  // Download Complete Website Source Code + Assets + Database as ZIP
  app.get('/api/admin/export-project', requireEmployeeAuth(), (req: AuthedRequest, res) => {
    if (req.auth!.role !== 'Super Admin' && req.auth!.role !== 'Admin') {
      res.status(403).json({ error: 'Only Super Admin or Admin can download the full website package.' });
      return;
    }
    const db = loadDb();
    recordAudit(db, req.auth!.sub, req.auth!.name, req.auth!.role || '', 'settings', 'Download Website ZIP', 'Exported complete MIHAS website package.');
    saveDb(db);
    const entries = collectProjectFiles(process.cwd());
    const zipBuffer = createZipBuffer(entries);
    const dateStamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="mihas-website-${dateStamp}.zip"`);
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.end(zipBuffer);
  });

  // Download Standalone Admin Panel Package as ZIP
  app.get('/api/admin/export-admin-panel', requireEmployeeAuth(), (req: AuthedRequest, res) => {
    if (req.auth!.role !== 'Super Admin' && req.auth!.role !== 'Admin') {
      res.status(403).json({ error: 'Only Super Admin or Admin can download the Admin Panel ZIP.' });
      return;
    }
    const db = loadDb();
    recordAudit(
      db,
      req.auth!.sub,
      req.auth!.name,
      req.auth!.role || '',
      'settings',
      'Download Admin Panel ZIP',
      'Exported standalone MIHAS Admin Panel ZIP archive.'
    );
    saveDb(db);
    const entries = collectAdminPanelFiles(process.cwd());
    const zipBuffer = createZipBuffer(entries);
    const dateStamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="mihas-admin-panel-${dateStamp}.zip"`);
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.end(zipBuffer);
  });

  // Download Full Database Backup (.json)
  app.get('/api/admin/export-database', requireEmployeeAuth(), (req: AuthedRequest, res) => {
    if (req.auth!.role !== 'Super Admin' && req.auth!.role !== 'Admin') {
      res.status(403).json({ error: 'Only Super Admin or Admin can export database backups.' });
      return;
    }
    const db = loadDb();
    const dateStamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="mihas-db-backup-${dateStamp}.json"`);
    res.send(JSON.stringify(db, null, 2));
  });

  // Restore Database Backup (.json)
  app.post('/api/admin/restore-database', requireEmployeeAuth(), (req: AuthedRequest, res) => {
    if (req.auth!.role !== 'Super Admin') {
      res.status(403).json({ error: 'Only Super Admin can restore a full database backup.' });
      return;
    }
    const incoming = req.body as Partial<MihasDatabase>;
    if (!incoming || !Array.isArray(incoming.products) || !incoming.settings) {
      res.status(400).json({ error: 'Invalid MIHAS backup JSON format.' });
      return;
    }
    const current = loadDb();
    const restored: MihasDatabase = {
      ...current,
      ...incoming,
      employees: incoming.employees && incoming.employees.length > 0 ? incoming.employees : current.employees,
    };
    saveDb(restored);
    resetDbCache();
    notifyStorefrontClients('restore');
    res.json({ success: true, message: 'Database backup restored cleanly.' });
  });

  // ---------------- VITE / STATIC SERVING ----------------

  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist'));
  if (isProd) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MIHAS Commerce & Operations server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MIHAS server:', err);
  process.exit(1);
});
