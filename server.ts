import 'dotenv/config';
import cookieParser from 'cookie-parser';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Stripe from 'stripe';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const APP_URL = process.env.APP_URL || `http://localhost:${PORT}`;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const ALLOW_LOCAL_ORIGINS = process.env.ALLOW_LOCAL_ORIGINS === 'true';

const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY)
  : null;

interface PlanLimits {
  maxRoutes: number;
  monthlyRequests: number;
  maxRpm: number;
}

const PLANS: Record<'free' | 'pro', PlanLimits> = {
  free: { maxRoutes: 1, monthlyRequests: 10_000, maxRpm: 60 },
  pro: { maxRoutes: 10, monthlyRequests: 1_000_000, maxRpm: 1000 },
};

interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  plan: 'free' | 'pro';
  usageMonth: string;
  monthlyRequests: number;
  stripeCustomerId: string | null;
  createdAt: string;
}

interface RouteStats {
  forwarded: number;
  blocked: number;
  errors: number;
}

interface RouteRecord {
  id: string;
  userId: string;
  slug: string;
  originUrl: string;
  rateLimitRpm: number;
  blockedIps: string[];
  gatewayKey: string;
  stats: RouteStats;
  createdAt: string;
}

interface ProxyLogEntry {
  id: string;
  routeId: string;
  routeSlug: string;
  ts: string;
  method: string;
  path: string;
  status: number;
  ms: number;
  ip: string;
  note: string;
}

interface DatabaseSchema {
  users: UserRecord[];
  routes: RouteRecord[];
}

interface AuthedRequest extends Request {
  user?: UserRecord;
}

// --- Persistent Store with Batched Writes ---
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(DB_PATH)) {
  fs.writeFileSync(DB_PATH, JSON.stringify({ users: [], routes: [] }, null, 2));
}

function loadDatabase(): DatabaseSchema {
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      routes: Array.isArray(parsed.routes) ? parsed.routes : [],
    };
  } catch {
    return { users: [], routes: [] };
  }
}

const db: DatabaseSchema = loadDatabase();
let dbDirty = false;

function saveNow(): void {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
  dbDirty = false;
}

const flushTimer = setInterval(() => {
  if (dbDirty) saveNow();
}, 4000);
flushTimer.unref();

// --- In-Memory Rate Limit & Live Logs ---
interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();
const routeLogs = new Map<string, ProxyLogEntry[]>();

// Periodically prune expired rate-limit buckets to bound memory usage
const pruneTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of rateBuckets.entries()) {
    if (now > bucket.resetAt + 60_000) {
      rateBuckets.delete(key);
    }
  }
}, 60_000);
pruneTimer.unref();

// --- SSRF Protection Helpers ---
function isPrivateIP(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/i, '');
  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // Cloud metadata / link-local
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    return false;
  }
  if (net.isIPv6(clean)) {
    const lower = clean.toLowerCase();
    return (
      lower === '::1' ||
      lower === '::' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80')
    );
  }
  return true;
}

interface ResolvedOrigin {
  parsed: URL;
  address: string;
  family: 4 | 6;
}

async function resolveSafeOrigin(originUrl: unknown): Promise<ResolvedOrigin> {
  if (typeof originUrl !== 'string' || originUrl.trim().length === 0 || originUrl.length > 2048) {
    throw new Error('Invalid origin URL.');
  }
  let parsed: URL;
  try {
    parsed = new URL(originUrl.trim());
  } catch {
    throw new Error('Invalid origin URL.');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Origin must use http:// or https://');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Origin URL must not contain embedded credentials.');
  }

  if (net.isIP(parsed.hostname)) {
    if (!ALLOW_LOCAL_ORIGINS && isPrivateIP(parsed.hostname)) {
      throw new Error('Private or loopback origin IPs are blocked for security.');
    }
    return {
      parsed,
      address: parsed.hostname,
      family: net.isIPv6(parsed.hostname) ? 6 : 4,
    };
  }

  const records = await dns.lookup(parsed.hostname, { all: true });
  if (!records.length) {
    throw new Error('Could not resolve origin hostname.');
  }

  for (const rec of records) {
    if (!ALLOW_LOCAL_ORIGINS && isPrivateIP(rec.address)) {
      throw new Error('Origin resolves to a private or internal IP address.');
    }
  }

  return {
    parsed,
    address: records[0].address,
    family: records[0].family === 6 ? 6 : 4,
  };
}

// --- Auth & Cookie Helpers ---
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, key] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(key, 'hex');
  if (storedBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(storedBuf, derived);
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const aDigest = crypto.createHash('sha256').update(a).digest();
  const bDigest = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(aDigest, bDigest);
}

interface SessionPayload {
  userId: string;
  exp: number;
}

function signToken(userId: string): string {
  const payload: SessionPayload = {
    userId,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: unknown): SessionPayload | null {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.userId || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function isRequestHttps(req: Request): boolean {
  const proto = req.headers['x-forwarded-proto'];
  const origin = req.headers.origin;
  return (
    req.secure ||
    (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') ||
    (typeof origin === 'string' && origin.startsWith('https://'))
  );
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const secureAttrs = isRequestHttps(req) ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax';
  res.setHeader('Set-Cookie', `session=${token}; Path=/; HttpOnly; Max-Age=604800; ${secureAttrs}`);
}

function clearSessionCookie(req: Request, res: Response): void {
  const secureAttrs = isRequestHttps(req) ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax';
  res.setHeader('Set-Cookie', `session=; Path=/; HttpOnly; Max-Age=0; ${secureAttrs}`);
}

function getClientIP(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  const raw = fwd ? String(fwd).split(',')[0].trim() : req.socket.remoteAddress || '0.0.0.0';
  return raw.replace(/^::ffff:/i, '');
}

function getCurrentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

function ensureMonthReset(user: UserRecord): void {
  const m = getCurrentMonth();
  if (user.usageMonth !== m) {
    user.usageMonth = m;
    user.monthlyRequests = 0;
    dbDirty = true;
  }
}

function logProxyEvent(route: RouteRecord, entry: Omit<ProxyLogEntry, 'id' | 'routeId' | 'routeSlug'>): void {
  const fullEntry: ProxyLogEntry = {
    id: crypto.randomUUID(),
    routeId: route.id,
    routeSlug: route.slug,
    ...entry,
  };
  const list = routeLogs.get(route.id) || [];
  list.unshift(fullEntry);
  if (list.length > 50) list.length = 50;
  routeLogs.set(route.id, list);
}

function stripSessionCookieHeader(cookieHeader: string | undefined): string | undefined {
  if (!cookieHeader) return undefined;
  const kept = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && !part.toLowerCase().startsWith('session='));
  return kept.length > 0 ? kept.join('; ') : undefined;
}

function verifyCsrf(req: Request, res: Response, next: NextFunction): void {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    next();
    return;
  }
  if (req.headers['x-requested-with'] === 'EdgeShield') {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  if (origin && host) {
    try {
      const parsedOrigin = new URL(origin);
      if (parsedOrigin.host === host) {
        next();
        return;
      }
    } catch {
      // Invalid origin falls through to 403
    }
  }
  res.status(403).json({ error: 'Cross-site request rejected.' });
}

function sanitizeUserResponse(user: UserRecord) {
  return {
    id: user.id,
    email: user.email,
    plan: user.plan,
    usageMonth: user.usageMonth,
    monthlyRequests: user.monthlyRequests,
    limits: PLANS[user.plan],
    hasStripeCustomer: Boolean(user.stripeCustomerId),
  };
}

function parseBlockedIps(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map((item) => String(item).trim())
      .filter((ip) => ip.length > 0 && net.isIP(ip) !== 0)
      .slice(0, 100);
  }
  if (typeof raw === 'string') {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter((ip) => ip.length > 0 && net.isIP(ip) !== 0)
      .slice(0, 100);
  }
  return [];
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);

  // =========================================================================
  // 1. TRAFFIC ROUTING ENGINE (/r/:slug/*) — Mounted BEFORE body parsers
  // =========================================================================
  app.use('/r/:slug', async (req: Request, res: Response) => {
    const start = Date.now();
    const clientIp = getClientIP(req);
    const slug = String(req.params.slug || '').toLowerCase();
    const route = db.routes.find((r) => r.slug === slug);

    if (!route) {
      res.status(404).json({ error: 'Proxy route not found.' });
      return;
    }

    const owner = db.users.find((u) => u.id === route.userId);
    if (!owner) {
      res.status(404).json({ error: 'Route owner not found.' });
      return;
    }

    ensureMonthReset(owner);
    const planLimits = PLANS[owner.plan] || PLANS.free;

    // Monthly Quota Check
    if (owner.monthlyRequests >= planLimits.monthlyRequests) {
      route.stats.blocked++;
      dbDirty = true;
      logProxyEvent(route, {
        ts: new Date().toISOString(),
        method: req.method,
        path: req.url,
        status: 429,
        ms: Date.now() - start,
        ip: clientIp,
        note: 'Monthly quota exceeded',
      });
      res.status(429).json({ error: 'Gateway monthly quota exceeded.' });
      return;
    }

    // Pro Feature: IP Blocklist
    if (owner.plan === 'pro' && route.blockedIps?.includes(clientIp)) {
      route.stats.blocked++;
      dbDirty = true;
      logProxyEvent(route, {
        ts: new Date().toISOString(),
        method: req.method,
        path: req.url,
        status: 403,
        ms: Date.now() - start,
        ip: clientIp,
        note: 'IP blocked',
      });
      res.status(403).json({ error: 'Access denied by gateway firewall.' });
      return;
    }

    // Pro Feature: Required Gateway API Key
    if (owner.plan === 'pro' && route.gatewayKey) {
      const provided = typeof req.headers['x-gateway-key'] === 'string' ? req.headers['x-gateway-key'] : '';
      if (!provided || !timingSafeStringEqual(provided, route.gatewayKey)) {
        route.stats.blocked++;
        dbDirty = true;
        logProxyEvent(route, {
          ts: new Date().toISOString(),
          method: req.method,
          path: req.url,
          status: 401,
          ms: Date.now() - start,
          ip: clientIp,
          note: 'Missing or invalid x-gateway-key',
        });
        res.status(401).json({ error: 'Missing or invalid x-gateway-key header.' });
        return;
      }
    }

    // Per-IP Sliding 60s Rate Limit
    const now = Date.now();
    const limitRpm = Math.min(route.rateLimitRpm || 60, planLimits.maxRpm);
    const bucketKey = `${route.id}:${clientIp}`;
    let bucket = rateBuckets.get(bucketKey);
    if (!bucket || now > bucket.resetAt) {
      bucket = { count: 0, resetAt: now + 60_000 };
      rateBuckets.set(bucketKey, bucket);
    }
    bucket.count++;

    res.setHeader('X-RateLimit-Limit', String(limitRpm));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, limitRpm - bucket.count)));

    if (bucket.count > limitRpm) {
      route.stats.blocked++;
      dbDirty = true;
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))));
      logProxyEvent(route, {
        ts: new Date().toISOString(),
        method: req.method,
        path: req.url,
        status: 429,
        ms: Date.now() - start,
        ip: clientIp,
        note: 'Rate limited',
      });
      res.status(429).json({ error: 'Rate limit exceeded. Slow down.' });
      return;
    }

    // Resolve and verify Origin at request time (defeats DNS rebinding)
    let target: ResolvedOrigin;
    try {
      target = await resolveSafeOrigin(route.originUrl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Origin validation failed.';
      route.stats.errors++;
      dbDirty = true;
      logProxyEvent(route, {
        ts: new Date().toISOString(),
        method: req.method,
        path: req.url,
        status: 502,
        ms: Date.now() - start,
        ip: clientIp,
        note: msg,
      });
      res.status(502).json({ error: msg });
      return;
    }

    const basePath = target.parsed.pathname === '/' ? '' : target.parsed.pathname.replace(/\/$/, '');
    const suffix = req.url === '/' ? '' : req.url;
    const forwardPath = basePath + suffix || '/';

    const headers: Record<string, string | string[] | undefined> = { ...req.headers };
    delete headers['host'];
    delete headers['connection'];
    delete headers['content-length'];
    delete headers['x-gateway-key'];
    delete headers['x-requested-with'];

    const cleanedCookie = stripSessionCookieHeader(
      typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined
    );
    if (cleanedCookie) {
      headers['cookie'] = cleanedCookie;
    } else {
      delete headers['cookie'];
    }

    headers['host'] = target.parsed.host;
    headers['x-forwarded-for'] = clientIp;
    headers['x-forwarded-proto'] = req.protocol;
    if (req.headers['content-length']) {
      headers['content-length'] = req.headers['content-length'];
    }

    const client = target.parsed.protocol === 'https:' ? https : http;
    const proxyReq = client.request(
      {
        hostname: target.parsed.hostname,
        port: target.parsed.port ? Number(target.parsed.port) : target.parsed.protocol === 'https:' ? 443 : 80,
        path: forwardPath,
        method: req.method,
        headers,
        timeout: 15_000,
        lookup: (_host, opts, cb) => {
          if (opts && opts.all) {
            cb(null, [{ address: target.address, family: target.family }]);
            return;
          }
          cb(null, target.address, target.family);
        },
      },
      (proxyRes) => {
        owner.monthlyRequests++;
        route.stats.forwarded++;
        dbDirty = true;

        const outHeaders: Record<string, string | string[] | undefined> = { ...proxyRes.headers };
        delete outHeaders['transfer-encoding'];
        outHeaders['x-proxied-by'] = 'EdgeShield';

        res.writeHead(proxyRes.statusCode || 502, outHeaders);
        proxyRes.pipe(res);

        logProxyEvent(route, {
          ts: new Date().toISOString(),
          method: req.method,
          path: req.url,
          status: proxyRes.statusCode || 502,
          ms: Date.now() - start,
          ip: clientIp,
          note: 'Forwarded',
        });
      }
    );

    proxyReq.on('timeout', () => {
      proxyReq.destroy(new Error('Origin timeout'));
    });

    proxyReq.on('error', (err) => {
      route.stats.errors++;
      dbDirty = true;
      logProxyEvent(route, {
        ts: new Date().toISOString(),
        method: req.method,
        path: req.url,
        status: 502,
        ms: Date.now() - start,
        ip: clientIp,
        note: err.message,
      });
      if (!res.headersSent) {
        res.status(502).json({ error: 'Bad Gateway: Origin unreachable.' });
      }
    });

    req.pipe(proxyReq);
  });

  // =========================================================================
  // 2. STRIPE WEBHOOK — Mounted BEFORE JSON parser
  // =========================================================================
  app.post('/api/webhook', express.raw({ type: 'application/json' }), (req: Request, res: Response) => {
    if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) {
      res.status(400).send('Stripe webhook not configured.');
      return;
    }

    const sig = req.headers['stripe-signature'];
    if (typeof sig !== 'string') {
      res.status(400).send('Missing stripe-signature header.');
      return;
    }

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid signature';
      res.status(400).send(`Webhook Error: ${msg}`);
      return;
    }

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      const user = db.users.find((u) => u.id === session.metadata?.userId);
      if (user) {
        user.plan = 'pro';
        user.stripeCustomerId = typeof session.customer === 'string' ? session.customer : null;
        saveNow();
      }
    } else if (
      event.type === 'customer.subscription.updated' ||
      event.type === 'customer.subscription.deleted'
    ) {
      const sub = event.data.object as Stripe.Subscription;
      const customerId = typeof sub.customer === 'string' ? sub.customer : '';
      const user = db.users.find((u) => u.stripeCustomerId === customerId);
      if (user) {
        user.plan = ['active', 'trialing'].includes(sub.status) ? 'pro' : 'free';
        saveNow();
      }
    }

    res.json({ received: true });
  });

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  // --- Auth Middleware ---
  function extractTokenFromRequest(req: Request): string | undefined {
    const authHeader = req.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7).trim();
    }
    return typeof req.cookies?.session === 'string' ? req.cookies.session : undefined;
  }

  function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
    const payload = verifyToken(extractTokenFromRequest(req));
    if (!payload) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const user = db.users.find((u) => u.id === payload.userId);
    if (!user) {
      res.status(401).json({ error: 'User not found.' });
      return;
    }
    ensureMonthReset(user);
    req.user = user;
    next();
  }

  // --- Auth & Account APIs ---
  app.get('/api/auth/session', (req: Request, res: Response) => {
    const payload = verifyToken(extractTokenFromRequest(req));
    if (!payload) {
      res.json({ user: null });
      return;
    }
    const user = db.users.find((u) => u.id === payload.userId);
    if (!user) {
      res.json({ user: null });
      return;
    }
    ensureMonthReset(user);
    res.json({ user: sanitizeUserResponse(user) });
  });

  app.post('/api/auth/register', verifyCsrf, (req: Request, res: Response) => {
    const { email, password } = req.body ?? {};
    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      password.length < 8 ||
      password.length > 128
    ) {
      res.status(400).json({ error: 'Valid email and password (8–128 characters) required.' });
      return;
    }

    const normalized = email.trim().toLowerCase();
    if (db.users.some((u) => u.email === normalized)) {
      res.status(409).json({ error: 'Email already registered.' });
      return;
    }

    const user: UserRecord = {
      id: crypto.randomUUID(),
      email: normalized,
      passwordHash: hashPassword(password),
      plan: 'free',
      usageMonth: getCurrentMonth(),
      monthlyRequests: 0,
      stripeCustomerId: null,
      createdAt: new Date().toISOString(),
    };

    db.users.push(user);
    saveNow();

    const token = signToken(user.id);
    setSessionCookie(req, res, token);
    res.status(201).json({ ...sanitizeUserResponse(user), token });
  });

  app.post('/api/auth/login', verifyCsrf, (req: Request, res: Response) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = db.users.find((u) => u.email === email.trim().toLowerCase());
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    ensureMonthReset(user);
    const token = signToken(user.id);
    setSessionCookie(req, res, token);
    res.json({ ...sanitizeUserResponse(user), token });
  });

  app.post('/api/auth/logout', verifyCsrf, (req: Request, res: Response) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/me', requireAuth, (req: AuthedRequest, res: Response) => {
    res.json(sanitizeUserResponse(req.user!));
  });

  // --- Proxy Route Management APIs ---
  app.get('/api/routes', requireAuth, (req: AuthedRequest, res: Response) => {
    const routes = db.routes
      .filter((r) => r.userId === req.user!.id)
      .map((r) => ({ ...r, logs: routeLogs.get(r.id) || [] }));
    res.json(routes);
  });

  app.get('/api/logs', requireAuth, (req: AuthedRequest, res: Response) => {
    const userRoutes = db.routes.filter((r) => r.userId === req.user!.id);
    const logs = userRoutes
      .flatMap((r) => routeLogs.get(r.id) || [])
      .sort((a, b) => (a.ts < b.ts ? 1 : -1))
      .slice(0, 100);
    res.json(logs);
  });

  app.post('/api/routes', requireAuth, verifyCsrf, async (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const limits = PLANS[user.plan];
    const existing = db.routes.filter((r) => r.userId === user.id);

    if (existing.length >= limits.maxRoutes) {
      res.status(403).json({
        error: `Route limit reached (${limits.maxRoutes}). Upgrade to Pro for up to ${PLANS.pro.maxRoutes} routes.`,
      });
      return;
    }

    const rawSlug = typeof req.body?.slug === 'string' ? req.body.slug : '';
    const slug = rawSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (slug.length < 3 || slug.length > 40) {
      res.status(400).json({ error: 'Route slug must be 3–40 lowercase letters, numbers, or hyphens.' });
      return;
    }
    if (db.routes.some((r) => r.slug === slug)) {
      res.status(409).json({ error: 'That route slug is already taken.' });
      return;
    }

    try {
      await resolveSafeOrigin(req.body?.originUrl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid origin URL.';
      res.status(400).json({ error: msg });
      return;
    }

    const rawRpm = Number(req.body?.rateLimitRpm);
    const rpm = Number.isFinite(rawRpm)
      ? Math.max(1, Math.min(Math.floor(rawRpm), limits.maxRpm))
      : 60;

    const blockedIps = user.plan === 'pro' ? parseBlockedIps(req.body?.blockedIps) : [];
    const gatewayKey =
      user.plan === 'pro' && typeof req.body?.gatewayKey === 'string'
        ? req.body.gatewayKey.trim().slice(0, 128)
        : '';

    const route: RouteRecord = {
      id: crypto.randomUUID(),
      userId: user.id,
      slug,
      originUrl: String(req.body.originUrl).trim(),
      rateLimitRpm: rpm,
      blockedIps,
      gatewayKey,
      stats: { forwarded: 0, blocked: 0, errors: 0 },
      createdAt: new Date().toISOString(),
    };

    db.routes.push(route);
    saveNow();
    res.status(201).json({ ...route, logs: [] });
  });

  app.patch('/api/routes/:id', requireAuth, verifyCsrf, async (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const route = db.routes.find((r) => r.id === req.params.id && r.userId === user.id);
    if (!route) {
      res.status(404).json({ error: 'Route not found.' });
      return;
    }

    const limits = PLANS[user.plan];

    if (typeof req.body?.originUrl === 'string') {
      try {
        await resolveSafeOrigin(req.body.originUrl);
        route.originUrl = req.body.originUrl.trim();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Invalid origin URL.';
        res.status(400).json({ error: msg });
        return;
      }
    }

    if (req.body?.rateLimitRpm !== undefined) {
      const rawRpm = Number(req.body.rateLimitRpm);
      if (!Number.isFinite(rawRpm) || rawRpm < 1) {
        res.status(400).json({ error: 'Rate limit must be a positive number.' });
        return;
      }
      route.rateLimitRpm = Math.min(Math.floor(rawRpm), limits.maxRpm);
    }

    if (user.plan === 'pro') {
      if (req.body?.blockedIps !== undefined) {
        route.blockedIps = parseBlockedIps(req.body.blockedIps);
      }
      if (typeof req.body?.gatewayKey === 'string') {
        route.gatewayKey = req.body.gatewayKey.trim().slice(0, 128);
      }
    }

    saveNow();
    res.json({ ...route, logs: routeLogs.get(route.id) || [] });
  });

  app.delete('/api/routes/:id', requireAuth, verifyCsrf, (req: AuthedRequest, res: Response) => {
    const idx = db.routes.findIndex((r) => r.id === req.params.id && r.userId === req.user!.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Route not found.' });
      return;
    }
    const [removed] = db.routes.splice(idx, 1);
    routeLogs.delete(removed.id);
    saveNow();
    res.json({ ok: true });
  });

  // --- Stripe Billing ---
  app.post('/api/create-checkout-session', requireAuth, verifyCsrf, async (req: AuthedRequest, res: Response) => {
    if (!stripe || !process.env.STRIPE_PRICE_ID) {
      res.status(503).json({
        error: 'Add STRIPE_SECRET_KEY and STRIPE_PRICE_ID in Settings -> Secrets to enable live Stripe checkout.',
      });
      return;
    }
    try {
      const user = req.user!;
      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        line_items: [{ price: process.env.STRIPE_PRICE_ID, quantity: 1 }],
        success_url: `${APP_URL}/?checkout=success`,
        cancel_url: `${APP_URL}/?checkout=canceled`,
        metadata: { userId: user.id },
        ...(user.stripeCustomerId ? { customer: user.stripeCustomerId } : { customer_email: user.email }),
      });
      res.json({ url: session.url });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start checkout session.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/create-portal-session', requireAuth, verifyCsrf, async (req: AuthedRequest, res: Response) => {
    if (!stripe || !req.user!.stripeCustomerId) {
      res.status(400).json({ error: 'No active Stripe customer record found for this account.' });
      return;
    }
    try {
      const portal = await stripe.billingPortal.sessions.create({
        customer: req.user!.stripeCustomerId,
        return_url: APP_URL,
      });
      res.json({ url: portal.url });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to open billing portal.';
      res.status(500).json({ error: msg });
    }
  });

  // --- Health check ---
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', billingConfigured: Boolean(stripe && process.env.STRIPE_PRICE_ID) });
  });

  // --- Frontend Serving (Vite Dev Middleware vs Production Build) ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/r/')) {
        res.status(404).json({ error: 'Not found.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`EdgeShield Gateway listening on http://0.0.0.0:${PORT}`);
  });

  const shutdown = () => {
    if (dbDirty) saveNow();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start EdgeShield server:', err);
  process.exit(1);
});
