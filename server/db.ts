import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  AbandonedCartRecord,
  AdminProduct,
  AuditLogEntry,
  Campaign,
  Coupon,
  CustomerRecord,
  EmployeeAccount,
  ExpenseRecord,
  InventoryMovement,
  NotificationLog,
  Order,
  PublicProduct,
  StoreSettings,
  Supplier,
  Warehouse,
} from '../src/types/mihas.ts';
import {
  DEFAULT_SETTINGS,
  INITIAL_CAMPAIGNS,
  INITIAL_COUPONS,
  INITIAL_PRODUCTS,
  INITIAL_SUPPLIERS,
  INITIAL_WAREHOUSES,
} from './seed.ts';

export interface StoredEmployee extends EmployeeAccount {
  passwordHash: string;
}

export interface StoredCustomer extends CustomerRecord {
  passwordHash?: string;
}

export interface ContactInquiry {
  id: string;
  name: string;
  mobile: string;
  email?: string;
  subject: string;
  message: string;
  createdAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  subscribedAt: string;
}

export interface MihasDatabase {
  products: AdminProduct[];
  orders: Order[];
  warehouses: Warehouse[];
  suppliers: Supplier[];
  inventoryMovements: InventoryMovement[];
  expenses: ExpenseRecord[];
  customers: StoredCustomer[];
  employees: StoredEmployee[];
  auditLogs: AuditLogEntry[];
  coupons: Coupon[];
  campaigns: Campaign[];
  abandonedCarts: AbandonedCartRecord[];
  notifications: NotificationLog[];
  inquiries: ContactInquiry[];
  newsletter: NewsletterSubscriber[];
  settings: StoreSettings;
  orderSequence: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'mihas-db.json');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  const originalBuf = Buffer.from(originalHex, 'hex');
  if (derivedBuf.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, originalBuf);
}

function createInitialDb(): MihasDatabase {
  return {
    products: INITIAL_PRODUCTS,
    orders: [],
    warehouses: INITIAL_WAREHOUSES,
    suppliers: INITIAL_SUPPLIERS,
    inventoryMovements: [],
    expenses: [],
    customers: [],
    employees: [],
    auditLogs: [],
    coupons: INITIAL_COUPONS,
    campaigns: INITIAL_CAMPAIGNS,
    abandonedCarts: [],
    notifications: [],
    inquiries: [],
    newsletter: [],
    settings: DEFAULT_SETTINGS,
    orderSequence: 1001,
  };
}

let dbCache: MihasDatabase | null = null;

export function loadDb(): MihasDatabase {
  if (dbCache) return dbCache;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialDb();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    dbCache = initial;
    return dbCache;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<MihasDatabase>;
    const defaults = createInitialDb();
    dbCache = {
      ...defaults,
      ...parsed,
      settings: {
        ...defaults.settings,
        ...(parsed.settings || {}),
        cms: {
          ...defaults.settings.cms,
          ...(parsed.settings?.cms || {}),
        },
      },
    };
    return dbCache;
  } catch {
    const fallback = createInitialDb();
    dbCache = fallback;
    return dbCache;
  }
}

export function resetDbCache(): void {
  dbCache = null;
}

export function saveDb(db: MihasDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
  dbCache = db;
}

export function computeTotalStock(variantStock: Record<string, number>): number {
  return Object.values(variantStock).reduce((sum, qty) => sum + Math.max(0, Number(qty) || 0), 0);
}

export function toPublicProduct(product: AdminProduct): PublicProduct {
  return {
    id: product.id,
    name: product.name,
    nameBn: product.nameBn,
    sku: product.sku,
    slug: product.slug,
    images: product.images,
    videoUrl: product.videoUrl,
    description: product.description,
    descriptionBn: product.descriptionBn,
    category: product.category,
    collections: product.collections,
    sellingPrice: product.sellingPrice,
    discountPrice: product.discountPrice,
    sizes: product.sizes,
    colors: product.colors,
    variantStock: product.variantStock,
    totalStock: computeTotalStock(product.variantStock),
    status: product.status,
    fabric: product.fabric,
    care: product.care,
    lowStockThreshold: product.lowStockThreshold,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

export function stripOrderCosts(order: Order): Order {
  return {
    ...order,
    items: order.items.map(({ unitCost: _omitted, ...rest }) => rest),
  };
}

export function sanitizeCustomer(customer: StoredCustomer): CustomerRecord {
  const { passwordHash: _omitted, ...safe } = customer;
  return safe;
}

export function sanitizeEmployee(emp: StoredEmployee): EmployeeAccount {
  const { passwordHash: _omitted, ...safe } = emp;
  return safe;
}
