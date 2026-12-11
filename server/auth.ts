import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import type { EmployeeRole } from '../src/types/mihas.ts';

const RUNTIME_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : RUNTIME_SECRET;
}

export interface TokenPayload {
  sub: string;
  kind: 'customer' | 'employee';
  role?: EmployeeRole;
  name: string;
  email: string;
  exp: number;
}

export function signAuthToken(payload: Omit<TokenPayload, 'exp'>, ttlHours = 24): string {
  const fullPayload: TokenPayload = {
    ...payload,
    exp: Date.now() + ttlHours * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAuthToken(token: string): TokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(encoded)
      .digest('base64url');
    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export const ROLE_PERMISSIONS: Record<EmployeeRole, string[]> = {
  'Super Admin': ['*'],
  Admin: [
    'overview',
    'orders',
    'products',
    'inventory',
    'accounting',
    'courier',
    'crm',
    'marketing',
    'employees',
    'audit',
  ],
  Manager: ['overview', 'orders', 'products', 'inventory', 'accounting', 'courier', 'crm', 'marketing'],
  'Sales Officer': ['overview', 'orders', 'courier', 'crm'],
  'Inventory Officer': ['overview', 'products', 'inventory'],
  Accountant: ['overview', 'accounting', 'orders'],
  'Customer Support': ['overview', 'orders', 'crm', 'courier'],
  'Warehouse Staff': ['overview', 'orders', 'inventory', 'courier'],
};

export function hasModulePermission(role: EmployeeRole, customPerms: string[], module: string): boolean {
  if (role === 'Super Admin') return true;
  const defaults = ROLE_PERMISSIONS[role] || [];
  return defaults.includes('*') || defaults.includes(module) || customPerms.includes(module);
}

export interface AuthedRequest extends Request {
  auth?: TokenPayload;
}

export function extractBearer(req: Request): TokenPayload | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  return verifyAuthToken(token);
}

export function requireCustomerAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const payload = extractBearer(req);
  if (!payload || payload.kind !== 'customer') {
    res.status(401).json({ error: 'Customer authentication required.' });
    return;
  }
  req.auth = payload;
  next();
}

export function requireEmployeeAuth(requiredModule?: string) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const payload = extractBearer(req);
    if (!payload || payload.kind !== 'employee' || !payload.role) {
      res.status(401).json({ error: 'Staff authentication required.' });
      return;
    }
    if (requiredModule && !hasModulePermission(payload.role, [], requiredModule)) {
      res.status(403).json({ error: `Role "${payload.role}" does not have permission for ${requiredModule}.` });
      return;
    }
    req.auth = payload;
    next();
  };
}

// Simple in-memory rate limiter for sensitive endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }
    bucket.count += 1;
    next();
  };
}
