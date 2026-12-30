import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { z } from 'zod';
import { db, audit } from './db.js';
import { hashPassword, verifyPassword, randomToken, sha256, encryptSecret, decryptSecret, generateTotpSecret, verifyTotp, totpUri, scryptSlowDummy } from './security.js';
import { CATALOG, envHint, resolveConfig, maskConfig, mergeConfig, encryptConfig, missingRequired, oauthUrl, testConnection, sendWhatsApp, sendEmail, aiChat, exchangeOAuth } from './integrations.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 8787;
const IS_PROD = process.env.NODE_ENV === 'production';
const DEMO_MODE = process.env.DEMO_MODE !== 'false';
const SESSION_DAYS = 7;

app.set('trust proxy', 1);
app.disable('x-powered-by');

/* ============================ Seguridad base ============================ */
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'blob:'],
      fontSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
      workerSrc: ["'self'"],
      manifestSrc: ["'self'"],
      frameAncestors: ["'none'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
    },
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'same-origin' },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  hsts: IS_PROD ? { maxAge: 15552000, includeSubDomains: true } : false,
}));
app.use(compression());
app.use(express.json({ limit: '800kb' }));
app.use(express.urlencoded({ extended: false, limit: '200kb' }));
app.use(cookieParser());

const globalLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 2500, standardHeaders: 'draft-7', legacyHeaders: false });
const authLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 25, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Demasiados intentos. Espera unos minutos.' } });
app.use('/api/', globalLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/demo-login', rateLimit({ windowMs: 10 * 60 * 1000, limit: 80, standardHeaders: 'draft-7', legacyHeaders: false }));

/* ============================ Helpers ============================ */
const nowIso = () => new Date().toISOString();
const all = (sql, ...p) => db.prepare(sql).all(...p);
const get = (sql, ...p) => db.prepare(sql).get(...p);
const run = (sql, ...p) => db.prepare(sql).run(...p);
const getSetting = (key, fallback = null) => { const r = get('SELECT value FROM settings WHERE key = ?', key); return r ? r.value : fallback; };
const setSetting = (key, value) => run("INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", key, value);
const clientIp = (req) => (req.headers['x-forwarded-for'] ? String(req.headers['x-forwarded-for']).split(',')[0].trim() : req.socket.remoteAddress);
const safeUser = (u) => u && ({ id: u.id, name: u.name, email: u.email, role: u.role, title: u.title, phone: u.phone, active: !!u.active, totpEnabled: !!u.totp_enabled });
const ROLE_LABEL = { admin: 'Administrador', marketing: 'Marketing', gerencia: 'Gerencia', direccion: 'Dirección', vendedor: 'Vendedor' };
const canViewAllLeads = (role) => role !== 'vendedor';
const canExport = (role) => ['admin', 'marketing', 'gerencia', 'direccion'].includes(role);

function normalizePhone(raw) {
  let d = String(raw || '').replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = '+' + d.slice(1).replace(/\+/g, '');
  else d = d.replace(/\+/g, '');
  const digits = d.replace(/\D/g, '');
  if (digits.length === 10) return '+52' + digits;
  if (digits.length === 12 && digits.startsWith('52')) return '+' + digits;
  if (digits.length === 13 && digits.startsWith('521')) return '+52' + digits.slice(3);
  if (digits.length >= 10) return '+' + digits;
  return raw ? String(raw).trim() : null;
}
const normalizeEmail = (e) => (e ? String(e).trim().toLowerCase() : null);

function setSessionCookie(res, token) {
  res.cookie('tayco_session', token, { httpOnly: true, sameSite: 'lax', secure: IS_PROD && process.env.COOKIE_SECURE !== 'false', maxAge: SESSION_DAYS * 86400000, path: '/' });
}
function createSession(userId, req) {
  const token = randomToken(32);
  const csrf = randomToken(24);
  const created = new Date();
  const expires = new Date(created.getTime() + SESSION_DAYS * 86400000);
  run('INSERT INTO sessions (token_hash,user_id,csrf_token,created_at,expires_at,ip,user_agent) VALUES (?,?,?,?,?,?,?)', sha256(token), userId, csrf, created.toISOString(), expires.toISOString(), clientIp(req), String(req.headers['user-agent'] || '').slice(0, 200));
  return { token, csrf };
}

/* ============================ Sesión + CSRF ============================ */
app.use((req, res, next) => {
  req.user = null; req.session = null;
  const token = req.cookies?.tayco_session;
  if (token) {
    const s = get('SELECT * FROM sessions WHERE token_hash = ?', sha256(token));
    if (s && new Date(s.expires_at) > new Date()) {
      const u = get('SELECT * FROM users WHERE id = ?', s.user_id);
      if (u && u.active) { req.session = s; req.user = u; }
    } else if (s) { run('DELETE FROM sessions WHERE token_hash = ?', s.token_hash); }
  }
  next();
});

const CSRF_EXEMPT = [/^\/api\/auth\/login$/, /^\/api\/auth\/demo-login$/, /^\/api\/webhooks\//, /^\/api\/oauth\//, /^\/api\/auth\/google/];
app.use('/api', (req, res, next) => {
  const mutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);
  if (!mutating) return next();
  const fullPath = req.originalUrl.split('?')[0];
  if (CSRF_EXEMPT.some(re => re.test(fullPath))) return next();
  if (!req.session) return res.status(401).json({ error: 'No autenticado' });
  const header = req.headers['x-csrf-token'];
  if (!header || header !== req.session.csrf_token) return res.status(403).json({ error: 'Token CSRF inválido. Recarga la página.' });
  next();
});

const requireAuth = (req, res, next) => req.user ? next() : res.status(401).json({ error: 'No autenticado' });
const requireRole = (...roles) => (req, res, next) => (req.user && roles.includes(req.user.role)) ? next() : res.status(403).json({ error: 'No tienes permiso para esta acción' });
const asyncH = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function auditReq(req, action, entity, entityId, detail) { audit(req.user?.id, action, entity, entityId, detail, clientIp(req)); }

/* ============================ Auth ============================ */
app.get('/api/health', (req, res) => res.json({ ok: true, service: 'tayco-crm', time: nowIso() }));

app.get('/api/auth/providers', (req, res) => {
  const google = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  const row = get("SELECT status, config_enc FROM integrations WHERE provider = 'google_oauth'");
  let cfg = null; if (row?.config_enc) { try { cfg = JSON.parse(decryptSecret(row.config_enc) || '{}'); } catch {} }
  const googleConfigured = google || Boolean(cfg?.client_id && cfg?.client_secret);
  res.json({ password: true, google: googleConfigured, googleStartUrl: googleConfigured ? '/api/oauth/google_oauth/start?mode=login' : null });
});

const loginSchema = z.object({ email: z.string().email().max(120), password: z.string().min(1).max(200), totp: z.string().max(12).optional() });
app.post('/api/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Correo o contraseña inválidos.' });
  const { email, password, totp } = parsed.data;
  const u = get('SELECT * FROM users WHERE lower(email) = lower(?)', email);
  if (!u || !u.active) { scryptSlowDummy(); return res.status(401).json({ error: 'Credenciales incorrectas.' }); }
  if (u.locked_until && new Date(u.locked_until) > new Date()) {
    const mins = Math.ceil((new Date(u.locked_until) - new Date()) / 60000);
    return res.status(423).json({ error: `Cuenta bloqueada temporalmente por intentos fallidos. Reintenta en ${mins} min.` });
  }
  if (!verifyPassword(password, u.password_hash)) {
    const fails = (u.failed_attempts || 0) + 1;
    const lock = fails >= 5 ? new Date(Date.now() + 15 * 60000).toISOString() : null;
    run('UPDATE users SET failed_attempts = ?, locked_until = ? WHERE id = ?', lock ? 0 : fails, lock, u.id);
    audit(u.id, 'login_failed', 'user', u.id, { fails }, clientIp(req));
    return res.status(401).json({ error: lock ? 'Demasiados intentos fallidos. Cuenta bloqueada 15 minutos.' : 'Credenciales incorrectas.' });
  }
  if (u.totp_enabled) {
    if (!totp) return res.status(200).json({ twoFactorRequired: true });
    const secret = decryptSecret(u.totp_secret_enc);
    if (!secret || !verifyTotp(secret, totp)) return res.status(401).json({ error: 'Código 2FA inválido o expirado.' });
  }
  run('UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = ?', u.id);
  const { token, csrf } = createSession(u.id, req);
  setSessionCookie(res, token);
  audit(u.id, 'login', 'user', u.id, { method: 'password', role: u.role }, clientIp(req));
  res.json({ user: safeUser(u), csrfToken: csrf });
});

const DEMO_ROLES = { admin: 'admin@tayco.mx', marketing: 'marketing@tayco.mx', gerencia: 'gerencia@tayco.mx', direccion: 'direccion@tayco.mx', vendedor: 'vendedor@tayco.mx' };
app.post('/api/auth/demo-login', (req, res) => {
  if (!DEMO_MODE) return res.status(403).json({ error: 'El acceso demo está deshabilitado.' });
  const role = String(req.body?.role || '');
  const email = DEMO_ROLES[role];
  if (!email) return res.status(400).json({ error: 'Rol demo inválido.' });
  const u = get('SELECT * FROM users WHERE email = ? AND active = 1', email);
  if (!u) return res.status(404).json({ error: 'Usuario demo no encontrado. Ejecuta el seed.' });
  const { token, csrf } = createSession(u.id, req);
  setSessionCookie(res, token);
  audit(u.id, 'login', 'user', u.id, { method: 'demo', role }, clientIp(req));
  res.json({ user: safeUser(u), csrfToken: csrf });
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  run('DELETE FROM sessions WHERE token_hash = ?', req.session.token_hash);
  res.clearCookie('tayco_session', { path: '/' });
  auditReq(req, 'logout', 'user', req.user.id, null);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  if (!req.user) return res.json({ user: null, csrfToken: null, demoMode: DEMO_MODE });
  res.json({ user: safeUser(req.user), csrfToken: req.session.csrf_token, roleLabel: ROLE_LABEL[req.user.role], demoMode: DEMO_MODE });
});

app.post('/api/auth/2fa/setup', requireAuth, asyncH(async (req, res) => {
  const secret = generateTotpSecret();
  run('UPDATE users SET totp_secret_enc = ?, totp_enabled = 0 WHERE id = ?', encryptSecret(secret), req.user.id);
  const uri = totpUri(secret, req.user.email);
  const qr = await QRCode.toDataURL(uri, { margin: 1, width: 220, color: { dark: '#07252B', light: '#FFFFFF' } });
  auditReq(req, '2fa_setup_started', 'user', req.user.id, null);
  res.json({ secret, uri, qr });
}));
app.post('/api/auth/2fa/enable', requireAuth, (req, res) => {
  const code = String(req.body?.code || '');
  const secret = decryptSecret(req.user.totp_secret_enc);
  if (!secret) return res.status(400).json({ error: 'Primero genera el código QR.' });
  if (!verifyTotp(secret, code)) return res.status(400).json({ error: 'Código inválido. Verifica la hora de tu teléfono e intenta de nuevo.' });
  run('UPDATE users SET totp_enabled = 1 WHERE id = ?', req.user.id);
  auditReq(req, '2fa_enabled', 'user', req.user.id, null);
  res.json({ ok: true, user: safeUser(get('SELECT * FROM users WHERE id = ?', req.user.id)) });
});
app.post('/api/auth/2fa/disable', requireAuth, (req, res) => {
  if (!req.user.totp_enabled) return res.json({ ok: true });
  const secret = decryptSecret(req.user.totp_secret_enc);
  if (!secret || !verifyTotp(secret, String(req.body?.code || ''))) return res.status(400).json({ error: 'Código 2FA inválido.' });
  run('UPDATE users SET totp_enabled = 0, totp_secret_enc = NULL WHERE id = ?', req.user.id);
  auditReq(req, '2fa_disabled', 'user', req.user.id, null);
  res.json({ ok: true, user: safeUser(get('SELECT * FROM users WHERE id = ?', req.user.id)) });
});

/* ============================ Meta / bootstrap ============================ */
const rolePerms = (role) => ({
  viewAllLeads: canViewAllLeads(role), exportLeads: canExport(role),
  editAllLeads: role === 'admin', reassignLeads: ['admin', 'gerencia'].includes(role),
  editCampaigns: ['admin', 'marketing'].includes(role), editGuardias: ['admin', 'gerencia'].includes(role),
  editUsers: role === 'admin', editIntegrations: role === 'admin', editAutomations: ['admin', 'marketing'].includes(role),
  viewDashboards: role !== 'vendedor', manageLibrary: ['admin', 'marketing'].includes(role), viewTeam: ['admin', 'gerencia', 'marketing'].includes(role),
});

function getBrandSettings() {
  const s = Object.fromEntries(all("SELECT key, value FROM settings WHERE key LIKE 'brand_%'").map(r => [r.key, r.value]));
  return {
    name: s.brand_name || 'Tayco CRM', description: s.brand_description || '', contactEmail: s.brand_contact_email || '', contactPhone: s.brand_contact_phone || '',
    primary: s.brand_primary || '#0B7A75', accent: s.brand_accent || '#F4B860', logoUrl: s.brand_logo_url || '',
  };
}

app.get('/api/meta', requireAuth, (req, res) => {
  const todayWd = ((new Date().getDay() + 6) % 7) + 1;
  const channels = all('SELECT * FROM channels ORDER BY sort');
  const stages = all('SELECT * FROM stages ORDER BY position');
  const tags = all('SELECT * FROM tags ORDER BY category, sort');
  const developments = all('SELECT * FROM developments ORDER BY id');
  const usersAll = all('SELECT id,name,email,role,title,phone,active,totp_enabled FROM users ORDER BY id');
  const users = req.user.role === 'vendedor' ? usersAll.filter(u => u.id === req.user.id) : usersAll.map(u => ({ ...u, active: !!u.active, totp_enabled: !!u.totp_enabled }));
  const groups = all("SELECT g.id,g.name,g.color, GROUP_CONCAT(u.name, ', ') AS members FROM groups g LEFT JOIN group_members gm ON gm.group_id=g.id LEFT JOIN users u ON u.id=gm.user_id GROUP BY g.id");
  const myGuardToday = all('SELECT * FROM guardias WHERE user_id = ? AND weekday = ? ORDER BY start_time', req.user.id, todayWd);
  const unread = get('SELECT COUNT(*) AS c FROM notifications WHERE (user_id = ? OR user_id IS NULL) AND read = 0', req.user.id).c;
  res.json({ user: safeUser(req.user), roleLabel: ROLE_LABEL[req.user.role], perms: rolePerms(req.user.role), channels, stages, tags, developments, users, groups, myGuardToday, todayWd, unread: Number(unread), demoMode: DEMO_MODE, brand: getBrandSettings() });
});

/* ============================ Leads helpers ============================ */
function tagsForLeads(leadIds) {
  if (!leadIds.length) return new Map();
  const map = new Map();
  const rows = all(`SELECT lt.lead_id, t.id, t.category, t.label, t.color, lt.origin, lt.confidence, lt.confirmed FROM lead_tags lt JOIN tags t ON t.id = lt.tag_id WHERE lt.lead_id IN (${leadIds.map(() => '?').join(',')}) ORDER BY t.sort`, ...leadIds);
  for (const r of rows) { if (!map.has(r.lead_id)) map.set(r.lead_id, []); map.get(r.lead_id).push({ id: r.id, category: r.category, label: r.label, color: r.color, origin: r.origin, confidence: r.confidence, confirmed: !!r.confirmed }); }
  return map;
}
const STALE_HOURS = 4;
function enrich(rows) {
  const ids = rows.map(r => r.id);
  const tmap = tagsForLeads(ids);
  const stageEventAt = new Map(); const dupInfo = new Map();
  if (ids.length) {
    const ph = ids.map(() => '?').join(',');
    for (const e of all(`SELECT lead_id, MAX(created_at) AS at FROM events WHERE type = 'stage_change' AND lead_id IN (${ph}) GROUP BY lead_id`, ...ids)) stageEventAt.set(e.lead_id, e.at);
    for (const e of all(`SELECT lead_id, COUNT(*) AS c, MAX(created_at) AS at FROM events WHERE type = 'duplicate' AND lead_id IN (${ph}) GROUP BY lead_id`, ...ids)) dupInfo.set(e.lead_id, { count: Number(e.c), at: e.at });
  }
  const now = Date.now();
  return rows.map(r => {
    const last = r.last_contact_at ? new Date(r.last_contact_at).getTime() : new Date(r.created_at).getTime();
    const inactiveH = Math.max(0, (now - last) / 3600000);
    const tags = tmap.get(r.id) || [];
    const stageSince = stageEventAt.get(r.id) || r.created_at;
    const stageDays = Math.max(0, Math.floor((now - new Date(stageSince).getTime()) / 86400000));
    const dup = dupInfo.get(r.id);
    return {
      id: r.id, name: r.name, phone: r.phone, email: r.email, score: r.score, priority: r.priority, value: r.value,
      sourceDetail: r.source_detail, aiActive: !!r.ai_active, aiSummary: r.ai_summary, lostReason: r.lost_reason, wonAt: r.won_at, archived: !!r.archived,
      createdAt: r.created_at, updatedAt: r.updated_at, lastContactAt: r.last_contact_at, lastMessage: r.last_message,
      stageDays, returnedCount: dup ? dup.count : 0, returnedAt: dup ? dup.at : null,
      stage: { id: r.stage_id, name: r.stage_name, position: r.stage_position, kind: r.stage_kind, color: r.stage_color },
      channel: { id: r.channel_id, code: r.channel_code, name: r.channel_name, iconKey: r.channel_icon, color: r.channel_color },
      campaign: r.campaign_id ? { id: r.campaign_id, name: r.campaign_name } : null,
      development: r.development_id ? { id: r.development_id, name: r.development_name } : null,
      owner: r.owner_id ? { id: r.owner_id, name: r.owner_name } : null,
      tags, staleHours: inactiveH, isNew: inactiveH < 1 && r.last_contact_at === null,
    };
  });
}
const baseLeadSelect = `SELECT l.*, s.name AS stage_name, s.position AS stage_position, s.kind AS stage_kind, s.color AS stage_color,
  ch.code AS channel_code, ch.name AS channel_name, ch.icon_key AS channel_icon, ch.color AS channel_color,
  c.name AS campaign_name, d.name AS development_name, u.name AS owner_name
  FROM leads l JOIN stages s ON s.id = l.stage_id JOIN channels ch ON ch.id = l.channel_id
  LEFT JOIN campaigns c ON c.id = l.campaign_id LEFT JOIN developments d ON d.id = l.development_id LEFT JOIN users u ON u.id = l.owner_id`;

function leadWhereForUser(user) { return canViewAllLeads(user.role) ? { sql: '1=1', params: [] } : { sql: 'l.owner_id = ?', params: [user.id] }; }

function buildLeadFilters(req, user) {
  const scope = leadWhereForUser(user);
  const conds = [scope.sql]; const params = [...scope.params];
  const q = String(req.query.search || req.query.q || '').trim();
  if (q) { conds.push('(l.name LIKE ? OR l.phone LIKE ? OR l.email LIKE ? OR l.last_message LIKE ?)'); const like = `%${q}%`; params.push(like, like, like, like); }
  if (req.query.stage) { conds.push('l.stage_id = ?'); params.push(Number(req.query.stage)); }
  if (req.query.channel) { conds.push('l.channel_id = ?'); params.push(Number(req.query.channel)); }
  if (req.query.campaign) { conds.push('l.campaign_id = ?'); params.push(Number(req.query.campaign)); }
  if (req.query.owner && canViewAllLeads(user.role)) { conds.push(req.query.owner === 'none' ? 'l.owner_id IS NULL' : 'l.owner_id = ?'); if (req.query.owner !== 'none') params.push(Number(req.query.owner)); }
  if (req.query.status === 'open') conds.push("s.kind = 'open'");
  if (req.query.status === 'new') conds.push("s.name = 'Prospecto' AND l.last_contact_at IS NULL");
  if (req.query.status === 'stale') conds.push("s.kind = 'open' AND l.last_contact_at IS NULL AND l.created_at < ?"); if (req.query.status === 'stale') params.push(new Date(Date.now() - 4 * 3600000).toISOString());
  if (req.query.tag) { conds.push('EXISTS (SELECT 1 FROM lead_tags lt WHERE lt.lead_id = l.id AND lt.tag_id = ?)'); params.push(Number(req.query.tag)); }
  if (req.query.interest) { conds.push('l.interest = ?'); params.push(String(req.query.interest)); }
  if (req.query.development) { conds.push('l.development_id = ?'); params.push(Number(req.query.development)); }
  if (req.query.archived === '1') conds.push('l.archived = 1'); else conds.push('l.archived = 0');
  return { where: conds.join(' AND '), params };
}
function getLeadDetail(id) {
  const row = get(`${baseLeadSelect} WHERE l.id = ?`, id);
  if (!row) return null;
  const [lead] = enrich([row]);
  lead.events = all(`SELECT e.*, u.name AS actor_name FROM events e LEFT JOIN users u ON u.id = e.actor_id WHERE e.lead_id = ? ORDER BY e.created_at DESC, e.id DESC LIMIT 80`, id);
  lead.messages = all('SELECT m.*, u.name AS author_name FROM messages m LEFT JOIN users u ON u.id = m.author_id WHERE m.lead_id = ? ORDER BY m.created_at ASC, m.id ASC', id);
  lead.appointments = all('SELECT * FROM appointments WHERE lead_id = ? ORDER BY start_at ASC', id);
  return lead;
}

/* ============================ Leads endpoints ============================ */
app.get('/api/leads', requireAuth, (req, res) => {
  const { where, params } = buildLeadFilters(req, req.user);
  const limit = Math.min(Math.max(Number(req.query.limit) || 120, 1), 300);
  const rows = all(`${baseLeadSelect} WHERE ${where} ORDER BY CASE WHEN s.kind='open' THEN 0 ELSE 1 END, l.created_at DESC LIMIT ?`, ...params, limit);
  const total = get(`SELECT COUNT(*) AS c FROM leads l JOIN stages s ON s.id = l.stage_id WHERE ${where}`, ...params).c;
  res.json({ leads: enrich(rows), total: Number(total) });
});

app.get('/api/leads/:id', requireAuth, (req, res) => {
  const lead = getLeadDetail(Number(req.params.id));
  if (!lead) return res.status(404).json({ error: 'Lead no encontrado' });
  if (!canViewAllLeads(req.user.role) && lead.owner?.id !== req.user.id) return res.status(403).json({ error: 'Este lead no está en tu cartera.' });
  res.json({ lead });
});

const newLeadSchema = z.object({ name: z.string().min(2).max(120), phone: z.string().max(30).optional().or(z.literal('')), email: z.string().email().optional().or(z.literal('')), channel_id: z.coerce.number().int().positive(), campaign_id: z.coerce.number().int().positive().nullable().optional(), development_id: z.coerce.number().int().positive().nullable().optional(), owner_id: z.coerce.number().int().positive().nullable().optional(), priority: z.enum(['Alta', 'Media', 'Baja']).optional(), note: z.string().max(500).optional() });

function currentGuardiaOwner(developmentId) {
  const now = new Date(); const wd = ((now.getDay() + 6) % 7) + 1; const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const g = get('SELECT * FROM guardias WHERE weekday = ? AND ((kind = \'full\') OR (start_time <= ? AND end_time >= ?)) ORDER BY (kind = \'full\') ASC LIMIT 1', wd, hm, hm);
  if (g) return g.user_id;
  const any = get('SELECT * FROM guardias WHERE weekday = ? ORDER BY start_time LIMIT 1', wd);
  return any ? any.user_id : null;
}

function ingestLead({ name, phone, email, channelCode = 'web', campaignId = null, developmentId = 1, sourceDetail = null, message = null, score = 3, originMeta = null }) {
  const cleanPhone = normalizePhone(phone); const cleanEmail = normalizeEmail(email);
  let dup = null;
  if (cleanPhone) dup = get('SELECT * FROM leads WHERE phone = ?', cleanPhone);
  if (!dup && cleanEmail) dup = get('SELECT * FROM leads WHERE lower(email) = lower(?)', cleanEmail);
  const now = nowIso();
  const channel = get('SELECT * FROM channels WHERE code = ?', channelCode) || get('SELECT * FROM channels ORDER BY id LIMIT 1');
  if (dup) {
    if (message) { run('INSERT INTO messages (lead_id,direction,author_type,body,status,channel,created_at) VALUES (?,?,?,?,?,?,?)', dup.id, 'in', 'lead', message, 'delivered', channelCode === 'whatsapp' ? 'whatsapp' : 'web', now); run('UPDATE leads SET last_message = ?, updated_at = ?, last_contact_at = ? WHERE id = ?', message, now, now, dup.id); }
    run('INSERT INTO events (lead_id,type,title,description,created_at) VALUES (?,?,?,?,?)', dup.id, 'duplicate', 'Toque duplicado fusionado', sourceDetail || channel.name, now);
    return { leadId: dup.id, duplicate: true, ownerId: dup.owner_id };
  }
  const dev = developmentId || 1;
  const camp = campaignId || get('SELECT id FROM campaigns WHERE channel_id = ? AND active = 1 ORDER BY id LIMIT 1', channel.id)?.id || null;
  const owner = currentGuardiaOwner(dev);
  const r = run(`INSERT INTO leads (name,phone,email,channel_id,campaign_id,development_id,stage_id,owner_id,score,priority,source_detail,created_at,updated_at,last_message,ai_active) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)`,
    name.trim(), cleanPhone, cleanEmail, channel.id, camp, dev, 1, owner, score, 'Media', sourceDetail || channel.name, now, now, message || 'Nuevo lead recibido');
  const leadId = Number(r.lastInsertRowid);
  run('INSERT INTO events (lead_id,type,title,description,created_at) VALUES (?,?,?,?,?)', leadId, 'lead_created', 'Lead creado', sourceDetail || channel.name, now);
  if (owner) {
    run('INSERT INTO events (lead_id,type,title,description,actor_id,created_at) VALUES (?,?,?,?,?,?)', leadId, 'assigned', 'Asignado a ' + (get('SELECT name FROM users WHERE id = ?', owner)?.name || 'vendedor'), 'Guardia activa', null, now);
    run('INSERT INTO events (lead_id,type,title,description,created_at) VALUES (?,?,?,?,?)', leadId, 'notification', 'Notificación al vendedor — entregada', 'WhatsApp + in-app (modo demo)', now);
    run('INSERT INTO notifications (user_id,lead_id,title,body,type,created_at) VALUES (?,?,?,?,?,?)', owner, leadId, 'Nuevo lead asignado', `${name} · ${sourceDetail || channel.name}`, 'new_lead', now);
  } else {
    run('INSERT INTO events (lead_id,type,title,description,created_at) VALUES (?,?,?,?,?)', leadId, 'queued', 'Lead en cola · sin guardia', 'La IA lo atiende mientras entra el siguiente turno', now);
  }
  if (message) run('INSERT INTO messages (lead_id,direction,author_type,body,status,channel,created_at) VALUES (?,?,?,?,?,?,?)', leadId, 'in', 'lead', message, 'delivered', channelCode === 'whatsapp' ? 'whatsapp' : 'web', now);
  return { leadId, duplicate: false, ownerId: owner };
}

app.post('/api/leads', requireAuth, (req, res) => {
  const parsed = newLeadSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos', details: parsed.error.flatten().fieldErrors });
  const d = parsed.data;
  const cleanPhone = normalizePhone(d.phone); const cleanEmail = normalizeEmail(d.email);
  if (cleanPhone) { const dup = get('SELECT id, name FROM leads WHERE phone = ?', cleanPhone); if (dup) return res.status(409).json({ error: `Ya existe un lead con ese teléfono: ${dup.name} (#${dup.id}).`, duplicateId: dup.id }); }
  if (cleanEmail) { const dup = get('SELECT id, name FROM leads WHERE lower(email) = lower(?)', cleanEmail); if (dup) return res.status(409).json({ error: `Ya existe un lead con ese correo: ${dup.name} (#${dup.id}).`, duplicateId: dup.id }); }
  const owner = req.user.role === 'vendedor' ? req.user.id : (d.owner_id || currentGuardiaOwner(d.development_id || 1));
  const now = nowIso();
  const channel = get('SELECT * FROM channels WHERE id = ?', d.channel_id);
  const r = run(`INSERT INTO leads (name,phone,email,channel_id,campaign_id,development_id,stage_id,owner_id,score,priority,source_detail,created_at,updated_at,last_message,ai_active) VALUES (?,?,?,?,?,?,1,?,4,?,?,?,?,?,1)`,
    d.name.trim(), cleanPhone, cleanEmail, d.channel_id, d.campaign_id || null, d.development_id || 1, owner, d.priority || 'Media', 'Alta manual', now, now, d.note || 'Lead creado manualmente');
  const id = Number(r.lastInsertRowid);
  run('INSERT INTO events (lead_id,type,title,description,actor_id,created_at) VALUES (?,?,?,?,?,?)', id, 'lead_created', 'Lead creado', `Alta manual · ${channel?.name || 'Canal'}`, req.user.id, now);
  if (owner) { run('INSERT INTO events (lead_id,type,title,description,actor_id,created_at) VALUES (?,?,?,?,?,?)', id, 'assigned', 'Asignado a ' + (get('SELECT name FROM users WHERE id = ?', owner)?.name || 'vendedor'), 'Asignación manual / guardia activa', req.user.id, now); }
  if (d.note) run('INSERT INTO events (lead_id,type,title,description,actor_id,created_at) VALUES (?,?,?,?,?,?)', id, 'note', 'Nota', d.note, req.user.id, now);
  auditReq(req, 'lead_created', 'lead', id, { name: d.name });
  res.status(201).json({ lead: getLeadDetail(id) });
});

app.patch('/api/leads/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id); const lead = getLeadDetail(id);
  if (!lead) return res.status(404).json({ error: 'Lead no encontrado' });
  const role = req.user.role; const isOwner = lead.owner?.id === req.user.id;
  if (role === 'marketing' || role === 'direccion') return res.status(403).json({ error: 'Tu rol es de solo lectura sobre leads.' });
  if (role === 'vendedor' && !isOwner) return res.status(403).json({ error: 'Este lead no está en tu cartera.' });
  const allowedBase = role === 'admin' ? ['name', 'phone', 'email', 'priority', 'score', 'value', 'ai_active', 'development_id', 'campaign_id', 'archived'] : role === 'gerencia' ? ['priority', 'owner_id', 'value', 'archived'] : ['priority', 'ai_active'];
  const now = nowIso(); const sets = []; const params = [];
  for (const f of allowedBase) if (req.body[f] !== undefined) { sets.push(`${f} = ?`); params.push(['ai_active', 'archived'].includes(f) ? (req.body[f] ? 1 : 0) : req.body[f]); }
  let stageChange = null;
  if (req.body.stage_id !== undefined) {
    const newStage = get('SELECT * FROM stages WHERE id = ?', Number(req.body.stage_id));
    if (!newStage) return res.status(400).json({ error: 'Etapa inválida' });
    if (newStage.id !== lead.stage.id) {
      if (newStage.kind === 'lost' && !req.body.lost_reason && !lead.lostReason) return res.status(400).json({ error: 'Para marcar como perdido indica el motivo.' });
      sets.push('stage_id = ?'); params.push(newStage.id);
      stageChange = { from: lead.stage, to: newStage };
      if (newStage.kind === 'won') { sets.push('won_at = ?'); params.push(now); }
      if (newStage.kind === 'lost') { sets.push('lost_reason = ?'); params.push(String(req.body.lost_reason || lead.lostReason || 'Otro')); }
    }
  }
  let ownerChanged = null;
  if (req.body.owner_id !== undefined && ['admin', 'gerencia'].includes(role)) {
    const newOwnerId = req.body.owner_id === null ? null : Number(req.body.owner_id);
    if (newOwnerId !== (lead.owner?.id || null)) {
      ownerChanged = { from: lead.owner, to: newOwnerId ? get('SELECT id,name FROM users WHERE id = ?', newOwnerId) : null };
      sets.push('owner_id = ?'); params.push(newOwnerId);
    }
  }
  if (!sets.length) return res.json({ lead });
  sets.push('updated_at = ?'); params.push(now); params.push(id);
  run(`UPDATE leads SET ${sets.join(', ')} WHERE id = ?`, ...params);
  if (stageChange) {
    const desc = stageChange.to.kind === 'lost' ? `Motivo: ${req.body.lost_reason || lead.lostReason || 'Otro'}` : null;
    run('INSERT INTO events (lead_id,type,title,description,actor_id,created_at) VALUES (?,?,?,?,?,?)', id, 'stage_change', `Etapa: ${stageChange.from.name} → ${stageChange.to.name}`, desc, req.user.id, now);
    run('UPDATE leads SET last_contact_at = ? WHERE id = ?', now, id);
    if (stageChange.to.kind === 'won') run('INSERT INTO events (lead_id,type,title,description,actor_id,created_at) VALUES (?,?,?,?,?,?)', id, 'won', 'Oportunidad ganada', 'Venta cerrada', req.user.id, now);
  }
  if (ownerChanged) {
    run('INSERT INTO events (lead_id,type,title,description,actor_id,created_at) VALUES (?,?,?,?,?,?)', id, 'assigned', `Reasignado a ${ownerChanged.to?.name || 'Sin asignar'}`, ownerChanged.from ? `Antes: ${ownerChanged.from.name}` : 'Estaba sin asignar', req.user.id, now);
    if (ownerChanged.to) run('INSERT INTO notifications (user_id,lead_id,title,body,type,created_at) VALUES (?,?,?,?,?,?)', ownerChanged.to.id, id, 'Lead reasignado', `${lead.name} ahora está en tu cartera.`, 'reassign', now);
  }
  auditReq(req, 'lead_updated', 'lead', id, { fields: Object.keys(req.body) });
  res.json({ lead: getLeadDetail(id) });
});

app.post('/api/leads/:id/tags', requireAuth, (req, res) => {
  const id = Number(req.params.id); const lead = getLeadDetail(id);
  if (!lead) return res.status(404).json({ error: 'Lead no encontrado' });
  if (req.user.role === 'vendedor' && lead.owner?.id !== req.user.id) return res.status(403).json({ error: 'Lead fuera de tu cartera.' });
  if (['marketing', 'direccion'].includes(req.user.role)) return res.status(403).json({ error: 'Solo lectura.' });
  const tagId = Number(req.body.tag_id); const action = String(req.body.action || 'add');
  const tag = get('SELECT * FROM tags WHERE id = ?', tagId); if (!tag) return res.status(400).json({ error: 'Etiqueta inválida' });
  const now = nowIso();
  if (action === 'remove') { run('DELETE FROM lead_tags WHERE lead_id = ? AND tag_id = ?', id, tagId); run('INSERT INTO events (lead_id,type,title,description,actor_id,created_at) VALUES (?,?,?,?,?,?)', id, 'tag_removed', 'Etiqueta eliminada', `${tag.category} · ${tag.label}`, req.user.id, now); }
  else if (action === 'confirm') { run('UPDATE lead_tags SET confirmed = 1, origin = \'manual\' WHERE lead_id = ? AND tag_id = ?', id, tagId); run('INSERT INTO events (lead_id,type,title,description,actor_id,created_at) VALUES (?,?,?,?,?,?)', id, 'tag_confirmed', 'Etiqueta confirmada', `${tag.category} · ${tag.label}`, req.user.id, now); }
  else {
    const existing = get('SELECT * FROM lead_tags WHERE lead_id = ? AND tag_id = ?', id, tagId);
    if (!existing) {
      // coherencia: una sola opción por categoría (interés / presupuesto / crédito / terreno), salvo que sea multi
      run('DELETE FROM lead_tags WHERE lead_id = ? AND tag_id IN (SELECT id FROM tags WHERE category = ? AND id != ?)', id, tag.category, tagId);
      run('INSERT INTO lead_tags (lead_id,tag_id,origin,confirmed,created_at) VALUES (?,?,?,?,?)', id, tagId, 'manual', 1, now);
      run('INSERT INTO events (lead_id,type,title,description,actor_id,created_at) VALUES (?,?,?,?,?,?)', id, 'tag_added', 'Etiqueta agregada', `${tag.category} · ${tag.label}`, req.user.id, now);
      const col = tag.category === 'interes' ? 'interest' : tag.category === 'presupuesto' ? 'budget' : tag.category === 'credito' ? 'credit' : null;
      if (col) run(`UPDATE leads SET ${col} = ? WHERE id = ?`, tag.category === 'interes' ? tag.label : (tag.category === 'presupuesto' ? tag.label : tag.label), id);
    }
  }
  run('UPDATE leads SET updated_at = ? WHERE id = ?', now, id);
  auditReq(req, 'lead_tag', 'lead', id, { tag: `${tag.category}:${tag.label}`, action });
  res.json({ lead: getLeadDetail(id) });
});

app.post('/api/leads/:id/notes', requireAuth, (req, res) => {
  const id = Number(req.params.id); const lead = getLeadDetail(id);
  if (!lead) return res.status(404).json({ error: 'Lead no encontrado' });
  if (req.user.role === 'vendedor' && lead.owner?.id !== req.user.id) return res.status(403).json({ error: 'Lead fuera de tu cartera.' });
  const body = String(req.body?.body || '').trim().slice(0, 1000); if (!body) return res.status(400).json({ error: 'Escribe la nota.' });
  const now = nowIso();
  run('INSERT INTO events (lead_id,type,title,description,actor_id,created_at) VALUES (?,?,?,?,?,?)', id, 'note', 'Nota', body, req.user.id, now);
  run('UPDATE leads SET last_contact_at = ?, updated_at = ? WHERE id = ?', now, now, id);
  auditReq(req, 'lead_note', 'lead', id, null);
  res.json({ lead: getLeadDetail(id) });
});

app.post('/api/leads/:id/activities', requireAuth, (req, res) => {
  const id = Number(req.params.id); const lead = getLeadDetail(id);
  if (!lead) return res.status(404).json({ error: 'Lead no encontrado' });
  if (req.user.role === 'vendedor' && lead.owner?.id !== req.user.id) return res.status(403).json({ error: 'Lead fuera de tu cartera.' });
  if (['marketing', 'direccion'].includes(req.user.role)) return res.status(403).json({ error: 'Solo lectura.' });
  const type = ['call', 'whatsapp', 'email', 'visit', 'note'].includes(req.body?.type) ? req.body.type : 'call';
  const labels = { call: 'Llamada registrada', whatsapp: 'Contacto por WhatsApp', email: 'Correo enviado', visit: 'Visita registrada', note: 'Actividad' };
  const now = nowIso();
  run('INSERT INTO events (lead_id,type,title,description,actor_id,created_at) VALUES (?,?,?,?,?,?)', id, type, labels[type], String(req.body?.note || '').slice(0, 500) || null, req.user.id, now);
  run('UPDATE leads SET last_contact_at = ?, updated_at = ? WHERE id = ?', now, now, id);
  auditReq(req, 'lead_activity', 'lead', id, { type });
  res.json({ lead: getLeadDetail(id) });
});

app.post('/api/leads/:id/messages', requireAuth, (req, res) => {
  const id = Number(req.params.id); const lead = getLeadDetail(id);
  if (!lead) return res.status(404).json({ error: 'Lead no encontrado' });
  if (req.user.role === 'vendedor' && lead.owner?.id !== req.user.id) return res.status(403).json({ error: 'Lead fuera de tu cartera.' });
  if (['marketing', 'direccion'].includes(req.user.role)) return res.status(403).json({ error: 'Solo lectura.' });
  let body = String(req.body?.body || '').trim().slice(0, 2000);
  const fileId = req.body?.file_id ? Number(req.body.file_id) : null;
  if (fileId) { const f = get('SELECT * FROM files WHERE id = ?', fileId); if (!f) return res.status(400).json({ error: 'Archivo inválido' }); body = body ? `${body}\n📎 ${f.name}` : `Te comparto ${f.name}`; run('UPDATE files SET sent_count = sent_count + 1 WHERE id = ?', fileId); }
  if (!body) return res.status(400).json({ error: 'Escribe un mensaje.' });
  const now = nowIso();
  run('INSERT INTO messages (lead_id,direction,author_type,author_id,body,status,channel,created_at) VALUES (?,?,?,?,?,?,?,?)', id, 'out', 'human', req.user.id, body, 'delivered', 'whatsapp', now);
  run('UPDATE leads SET last_message = ?, last_contact_at = ?, updated_at = ? WHERE id = ?', body.slice(0, 160), now, now, id);
  auditReq(req, 'lead_message', 'lead', id, { fileId });
  res.json({ lead: getLeadDetail(id) });
});

app.post('/api/leads/:id/appointments', requireAuth, (req, res) => {
  const id = Number(req.params.id); const lead = getLeadDetail(id);
  if (!lead) return res.status(404).json({ error: 'Lead no encontrado' });
  if (req.user.role === 'vendedor' && lead.owner?.id !== req.user.id) return res.status(403).json({ error: 'Lead fuera de tu cartera.' });
  if (['marketing', 'direccion'].includes(req.user.role)) return res.status(403).json({ error: 'Solo lectura.' });
  const title = String(req.body?.title || 'Visita a El Condado').slice(0, 120);
  const startAt = req.body?.start_at ? new Date(req.body.start_at) : new Date(Date.now() + 86400000);
  if (Number.isNaN(startAt.getTime())) return res.status(400).json({ error: 'Fecha inválida' });
  const now = nowIso();
  run('INSERT INTO appointments (lead_id,owner_id,title,start_at,status,notes) VALUES (?,?,?,?,?,?)', id, lead.owner?.id || req.user.id, title, startAt.toISOString(), 'programada', String(req.body?.notes || '').slice(0, 400));
  run('INSERT INTO events (lead_id,type,title,description,actor_id,created_at) VALUES (?,?,?,?,?,?)', id, 'appointment', 'Cita agendada', `${title} · ${startAt.toLocaleString('es-MX')}`, req.user.id, now);
  run('UPDATE leads SET last_contact_at = ?, updated_at = ? WHERE id = ?', now, now, id);
  auditReq(req, 'lead_appointment', 'lead', id, { title });
  res.json({ lead: getLeadDetail(id) });
});

app.post('/api/leads/:id/ai-summary', requireAuth, asyncH(async (req, res) => {
  const id = Number(req.params.id); const lead = getLeadDetail(id);
  if (!lead) return res.status(404).json({ error: 'Lead no encontrado' });
  if (req.user.role === 'vendedor' && lead.owner?.id !== req.user.id) return res.status(403).json({ error: 'Lead fuera de tu cartera.' });
  const integ = get("SELECT config_enc FROM integrations WHERE provider = 'openrouter'");
  const cfg = resolveConfig('openrouter', integ?.config_enc);
  const convo = lead.messages.slice(-10).map(m => `${m.author_type}: ${m.body}`).join('\n');
  const prompt = `Resume en 3 bullets accionables para un asesor inmobiliario el lead "${lead.name}" (etapa ${lead.stage.name}, interés ${lead.interest || 'n/d'}, presupuesto ${lead.budget || 'n/d'}). Conversación:\n${convo || lead.lastMessage || 'sin mensajes'}`;
  let out = await aiChat(cfg, [{ role: 'system', content: 'Eres un asistente inmobiliario breve, claro y en español. No inventes precios.' }, { role: 'user', content: prompt }]);
  if (out.demo) {
    const tags = lead.tags.map(t => t.label).join(', ') || 'sin etiquetas';
    out.content = `• ${lead.name} está en etapa ${lead.stage.name} con interés ${lead.interest || 'por definir'} y presupuesto ${lead.budget || 'por confirmar'}.\n• Etiquetas: ${tags}. ${lead.lastMessage ? `Último mensaje: “${lead.lastMessage}”.` : ''}\n• Siguiente paso: ${lead.lastContactAt ? 'confirmar visita y forma de pago.' : 'contactar hoy y enviar brochure oficial.'}`;
  }
  const now = nowIso();
  run('UPDATE leads SET ai_summary = ?, updated_at = ? WHERE id = ?', out.content, now, id);
  run('INSERT INTO events (lead_id,type,title,description,actor_id,created_at) VALUES (?,?,?,?,?,?)', id, 'ai_summary', 'Resumen IA generado', out.demo ? 'Modo demo (sin costo)' : `OpenRouter · ${out.model || 'modelo'}`, req.user.id, now);
  auditReq(req, 'ai_summary', 'lead', id, { demo: out.demo });
  res.json({ summary: out.content, demo: out.demo, lead: getLeadDetail(id) });
}));

/* ============================ Export CSV ============================ */
app.get('/api/export/leads.csv', requireAuth, (req, res) => {
  if (!canExport(req.user.role)) return res.status(403).json({ error: 'Tu rol no tiene permiso de exportar.' });
  const { where, params } = buildLeadFilters(req, req.user);
  const rows = enrich(all(`${baseLeadSelect} WHERE ${where} ORDER BY l.created_at DESC LIMIT 5000`, ...params));
  const esc = (v) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const header = ['ID', 'Nombre', 'Teléfono', 'Email', 'Canal', 'Campaña', 'Desarrollo', 'Etapa', 'Vendedor', 'Score IA', 'Prioridad', 'Valor', 'Etiquetas', 'Creado'];
  const lines = [header.join(',')];
  for (const l of rows) lines.push([l.id, l.name, l.phone, l.email, l.channel.name, l.campaign?.name, l.development?.name, l.stage.name, l.owner?.name, l.score, l.priority, l.value, l.tags.map(t => `${t.category}:${t.label}`).join(' | '), l.createdAt].map(esc).join(','));
  auditReq(req, 'export_leads', 'lead', null, { rows: rows.length, filters: req.query });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="tayco-leads-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send('\uFEFF' + lines.join('\r\n'));
});

/* ============================ Campañas ============================ */
app.get('/api/campaigns', requireAuth, (req, res) => {
  const month = new Date().toISOString().slice(0, 7);
  const rows = all(`SELECT c.*, ch.name AS channel_name, ch.icon_key AS channel_icon, ch.color AS channel_color, d.name AS development_name,
    (SELECT COUNT(*) FROM leads l WHERE l.campaign_id = c.id) AS leads_total,
    (SELECT COUNT(*) FROM leads l WHERE l.campaign_id = c.id AND substr(l.created_at,1,7) = ?) AS leads_month,
    (SELECT COALESCE(SUM(amount),0) FROM campaign_budgets b WHERE b.campaign_id = c.id AND b.month = ?) AS budget_month
    FROM campaigns c JOIN channels ch ON ch.id = c.channel_id LEFT JOIN developments d ON d.id = c.development_id ORDER BY c.active DESC, c.id`, month, month);
  res.json({ campaigns: rows.map(r => ({ id: r.id, name: r.name, channel: { id: r.channel_id, name: r.channel_name, iconKey: r.channel_icon, color: r.channel_color }, development: r.development_name, developmentId: r.development_id, monthlyBudget: r.monthly_budget, budgetMonth: r.budget_month, active: !!r.active, type: r.type, leadsTotal: r.leads_total, leadsMonth: r.leads_month, cpl: r.leads_month ? Math.round(r.budget_month / r.leads_month) : null })) });
});
app.post('/api/campaigns', requireAuth, requireRole('admin', 'marketing'), (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 120); const channelId = Number(req.body?.channel_id); const budget = Math.max(0, Number(req.body?.monthly_budget) || 0);
  if (!name || !channelId) return res.status(400).json({ error: 'Nombre y canal son obligatorios.' });
  const r = run('INSERT INTO campaigns (name,channel_id,development_id,monthly_budget,active,type) VALUES (?,?,?,?,?,?)', name, channelId, Number(req.body?.development_id) || 1, budget, req.body?.active === false ? 0 : 1, String(req.body?.type || 'formulario'));
  const id = Number(r.lastInsertRowid); const month = new Date().toISOString().slice(0, 7);
  run('INSERT OR REPLACE INTO campaign_budgets (campaign_id,month,amount) VALUES (?,?,?)', id, month, budget);
  auditReq(req, 'campaign_created', 'campaign', id, { name });
  res.status(201).json({ ok: true, id });
});
app.patch('/api/campaigns/:id', requireAuth, requireRole('admin', 'marketing'), (req, res) => {
  const id = Number(req.params.id); const c = get('SELECT * FROM campaigns WHERE id = ?', id); if (!c) return res.status(404).json({ error: 'Campaña no encontrada' });
  const name = req.body?.name !== undefined ? String(req.body.name).trim().slice(0, 120) : c.name;
  const budget = req.body?.monthly_budget !== undefined ? Math.max(0, Number(req.body.monthly_budget) || 0) : c.monthly_budget;
  const active = req.body?.active !== undefined ? (req.body.active ? 1 : 0) : c.active;
  const channelId = req.body?.channel_id !== undefined ? Number(req.body.channel_id) : c.channel_id;
  run('UPDATE campaigns SET name=?, channel_id=?, monthly_budget=?, active=? WHERE id=?', name, channelId, budget, active, id);
  const month = new Date().toISOString().slice(0, 7); run('INSERT OR REPLACE INTO campaign_budgets (campaign_id,month,amount) VALUES (?,?,?)', id, month, budget);
  auditReq(req, 'campaign_updated', 'campaign', id, { fields: Object.keys(req.body || {}) });
  res.json({ ok: true });
});

/* ============================ Guardias ============================ */
app.get('/api/guardias', requireAuth, (req, res) => {
  if (req.user.role === 'vendedor') return res.json({ guardias: all('SELECT g.* FROM guardias g WHERE g.user_id = ?', req.user.id) });
  const rows = all('SELECT g.*, u.name AS user_name FROM guardias g JOIN users u ON u.id = g.user_id ORDER BY g.weekday, g.start_time');
  res.json({ guardias: rows });
});
app.put('/api/guardias', requireAuth, requireRole('admin', 'gerencia'), (req, res) => {
  const list = Array.isArray(req.body?.guardias) ? req.body.guardias : null;
  if (!list) return res.status(400).json({ error: 'Formato inválido' });
  db.exec('BEGIN');
  try {
    run('DELETE FROM guardias');
    const group = get("SELECT id FROM groups WHERE name = 'El Condado'")?.id || null;
    for (const g of list) {
      const uid = Number(g.user_id), wd = Number(g.weekday);
      if (!uid || !(wd >= 1 && wd <= 7)) continue;
      const kind = g.kind === 'full' ? 'full' : 'shift';
      const start = kind === 'full' ? '00:00' : String(g.start_time || '00:00').slice(0, 5);
      const end = kind === 'full' ? '23:59' : String(g.end_time || '23:59').slice(0, 5);
      run('INSERT INTO guardias (user_id,weekday,start_time,end_time,kind,group_id) VALUES (?,?,?,?,?,?)', uid, wd, start, end, kind, group);
    }
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  auditReq(req, 'guardias_updated', 'guardias', null, { count: list.length });
  res.json({ ok: true, guardias: all('SELECT g.*, u.name AS user_name FROM guardias g JOIN users u ON u.id = g.user_id ORDER BY g.weekday, g.start_time') });
});

/* ============================ Biblioteca ============================ */
app.get('/api/files', requireAuth, (req, res) => { res.json({ files: all('SELECT f.*, u.name AS uploaded_by_name FROM files f LEFT JOIN users u ON u.id = f.uploaded_by ORDER BY f.id DESC') }); });
app.post('/api/files', requireAuth, requireRole('admin', 'marketing'), (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 160); if (!name) return res.status(400).json({ error: 'Nombre requerido' });
  const type = ['Imagen', 'PDF', 'Video', 'Documento'].includes(req.body?.type) ? req.body.type : 'Documento';
  const r = run('INSERT INTO files (name,type,mime,size_label,description,uploaded_by,created_at) VALUES (?,?,?,?,?,?,?)', name, type, req.body?.mime || 'application/octet-stream', String(req.body?.size_label || '1.2 MB'), String(req.body?.description || 'Archivo de Biblioteca').slice(0, 300), req.user.id, nowIso());
  auditReq(req, 'file_uploaded', 'file', Number(r.lastInsertRowid), { name });
  res.status(201).json({ ok: true });
});

/* ============================ Notificaciones ============================ */
app.get('/api/notifications', requireAuth, (req, res) => {
  const rows = all('SELECT n.*, l.name AS lead_name FROM notifications n LEFT JOIN leads l ON l.id = n.lead_id WHERE (n.user_id = ? OR n.user_id IS NULL) ORDER BY n.created_at DESC LIMIT 30', req.user.id);
  res.json({ notifications: rows.map(r => ({ ...r, read: !!r.read })), unread: rows.filter(r => !r.read).length });
});
app.post('/api/notifications/read-all', requireAuth, (req, res) => {
  run('UPDATE notifications SET read = 1 WHERE user_id = ? OR user_id IS NULL', req.user.id);
  res.json({ ok: true });
});

/* ============================ Automatizaciones ============================ */
const DEFAULT_AUTOMATIONS = {
  sequence: [
    { id: 't0', label: 'Mensaje 1 · bienvenida', timing: 'T0', channel: 'whatsapp', template: 'bienvenida_el_condado', description: 'Plantilla utility de bienvenida + brochure del desarrollo.', enabled: true },
    { id: 't10', label: 'Mensaje 1.1 · engagement', timing: '+10 min', channel: 'whatsapp', template: 'seguimiento_10min', description: 'Si no contesta: imágenes del desarrollo y pregunta “¿Lo buscas para vivir o invertir?”.', enabled: true },
    { id: 't24', label: 'Recordatorio 24 h', timing: '+24 h', channel: 'whatsapp', template: 'recordatorio_24h', description: '“Si no nos has contestado, seguimos aquí…” con enlace a WhatsApp.', enabled: true },
  ],
  rules: {
    assignMode: 'guardia_titular', stopOnReply: true, assignFrom: 'primer_mensaje', aiReplies: true, aiAutoTagThreshold: 0.8, staleHours: 4, notifySeller: 'whatsapp+inapp',
  },
};
app.get('/api/automations', requireAuth, (req, res) => {
  if (req.user.role === 'vendedor') return res.status(403).json({ error: 'No disponible para vendedores.' });
  const row = get("SELECT value FROM settings WHERE key = 'automations'");
  res.json({ automations: row ? JSON.parse(row.value) : DEFAULT_AUTOMATIONS });
});
app.put('/api/automations', requireAuth, requireRole('admin', 'marketing'), (req, res) => {
  const next = req.body?.automations || DEFAULT_AUTOMATIONS;
  run("INSERT INTO settings (key,value) VALUES ('automations',?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(next));
  auditReq(req, 'automations_updated', 'settings', 'automations', null);
  res.json({ ok: true, automations: next });
});

/* ============================ Gastos fijos de marketing ============================ */
const marketingCostsSchema = z.array(z.object({
  concept: z.string().trim().min(1).max(80),
  amount: z.coerce.number().min(0).max(100000000),
})).max(30);
function getMarketingFixedCosts() {
  try {
    const parsed = marketingCostsSchema.safeParse(JSON.parse(getSetting('marketing_fixed_costs', '[]')));
    return parsed.success ? parsed.data : [];
  } catch { return []; }
}
app.get('/api/marketing-costs', requireAuth, (req, res) => {
  if (req.user.role === 'vendedor') return res.status(403).json({ error: 'No disponible para vendedores.' });
  const costs = getMarketingFixedCosts();
  res.json({ costs, total: costs.reduce((s, c) => s + Number(c.amount || 0), 0) });
});
app.put('/api/marketing-costs', requireAuth, requireRole('admin', 'marketing'), (req, res) => {
  const raw = Array.isArray(req.body?.costs) ? req.body.costs : Array.isArray(req.body) ? req.body : null;
  const parsed = marketingCostsSchema.safeParse(raw);
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos', details: parsed.error.flatten() });
  const costs = parsed.data.map(c => ({ concept: c.concept.trim(), amount: Math.round(Number(c.amount) || 0) }));
  setSetting('marketing_fixed_costs', JSON.stringify(costs));
  auditReq(req, 'marketing_costs_updated', 'settings', 'marketing_fixed_costs', { count: costs.length, total: costs.reduce((s, c) => s + c.amount, 0) });
  res.json({ ok: true, costs, total: costs.reduce((s, c) => s + c.amount, 0) });
});

/* ============================ Configuración general / marca ============================ */
const hexColor = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, 'Color hex inválido (usa #RRGGBB)');
const generalSettingsSchema = z.object({
  businessName: z.string().trim().min(1).max(80),
  description: z.string().trim().max(300).optional().default(''),
  contactEmail: z.union([z.literal(''), z.string().trim().email().max(120)]).optional().default(''),
  contactPhone: z.string().trim().max(30).optional().default(''),
  primaryColor: hexColor,
  accentColor: hexColor,
  logoUrl: z.string().trim().max(500).optional().default('').refine(v => !v || /^(\/|data:image\/)/i.test(v), 'Usa una ruta relativa (/logo.png) o un data URI de imagen'),
});
app.get('/api/settings/general', requireAuth, requireRole('admin'), (req, res) => {
  const b = getBrandSettings();
  res.json({ general: { businessName: b.name, description: b.description, contactEmail: b.contactEmail, contactPhone: b.contactPhone, primaryColor: b.primary, accentColor: b.accent, logoUrl: b.logoUrl } });
});
app.put('/api/settings/general', requireAuth, requireRole('admin'), (req, res) => {
  const parsed = generalSettingsSchema.safeParse(req.body?.general ?? req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos', details: parsed.error.flatten().fieldErrors });
  const d = parsed.data;
  setSetting('brand_name', d.businessName.trim());
  setSetting('brand_description', d.description.trim());
  setSetting('brand_contact_email', d.contactEmail.trim());
  setSetting('brand_contact_phone', d.contactPhone.trim());
  setSetting('brand_primary', d.primaryColor.toLowerCase());
  setSetting('brand_accent', d.accentColor.toLowerCase());
  setSetting('brand_logo_url', d.logoUrl.trim());
  auditReq(req, 'general_settings_updated', 'settings', 'general', { businessName: d.businessName });
  const b = getBrandSettings();
  res.json({ ok: true, general: { businessName: b.name, description: b.description, contactEmail: b.contactEmail, contactPhone: b.contactPhone, primaryColor: b.primary, accentColor: b.accent, logoUrl: b.logoUrl }, brand: b });
});

/* ============================ Equipo / Usuarios ============================ */
app.get('/api/users', requireAuth, requireRole('admin', 'gerencia', 'marketing'), (req, res) => {
  const rows = all('SELECT id,name,email,role,title,phone,active,totp_enabled,created_at,locked_until FROM users ORDER BY id');
  res.json({ users: rows.map(u => ({ ...u, active: !!u.active, totp_enabled: !!u.totp_enabled })) });
});
const userSchema = z.object({ name: z.string().min(2).max(100), email: z.string().email().max(120), role: z.enum(['admin', 'marketing', 'gerencia', 'direccion', 'vendedor']), phone: z.string().max(30).optional(), title: z.string().max(80).optional(), password: z.string().min(8).max(100).optional(), active: z.boolean().optional() });
app.post('/api/users', requireAuth, requireRole('admin'), (req, res) => {
  const p = userSchema.safeParse(req.body); if (!p.success) return res.status(400).json({ error: 'Datos inválidos', details: p.error.flatten().fieldErrors });
  const d = p.data; if (get('SELECT id FROM users WHERE lower(email) = lower(?)', d.email)) return res.status(409).json({ error: 'Ese correo ya existe.' });
  const temp = d.password || ('Tayco-' + randomToken(3));
  const r = run('INSERT INTO users (name,email,role,phone,title,password_hash,active) VALUES (?,?,?,?,?,?,?)', d.name, d.email.toLowerCase(), d.role, d.phone || null, d.title || ROLE_LABEL[d.role], hashPassword(temp), d.active === false ? 0 : 1);
  auditReq(req, 'user_created', 'user', Number(r.lastInsertRowid), { email: d.email, role: d.role });
  res.status(201).json({ ok: true, id: Number(r.lastInsertRowid), temporaryPassword: d.password ? undefined : temp });
});
app.patch('/api/users/:id', requireAuth, requireRole('admin'), (req, res) => {
  const id = Number(req.params.id); const u = get('SELECT * FROM users WHERE id = ?', id); if (!u) return res.status(404).json({ error: 'Usuario no encontrado' });
  const role = ['admin', 'marketing', 'gerencia', 'direccion', 'vendedor'].includes(req.body?.role) ? req.body.role : u.role;
  const active = req.body?.active !== undefined ? (req.body.active ? 1 : 0) : u.active;
  const name = req.body?.name ? String(req.body.name).slice(0, 100) : u.name;
  const title = req.body?.title !== undefined ? String(req.body.title).slice(0, 80) : u.title;
  if (id === req.user.id && !active) return res.status(400).json({ error: 'No puedes desactivar tu propio usuario.' });
  run('UPDATE users SET name=?, role=?, active=?, title=? WHERE id=?', name, role, active, title, id);
  if (!active) run('DELETE FROM sessions WHERE user_id = ?', id);
  auditReq(req, 'user_updated', 'user', id, { role, active });
  res.json({ ok: true });
});

/* ============================ Dashboards ============================ */
function monthKeyOf(d) { return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; }
function monthBounds(offset = 0) {
  const now = new Date(); const y = now.getUTCFullYear(), m = now.getUTCMonth();
  const start = new Date(Date.UTC(y, m + offset, 1)); const end = new Date(Date.UTC(y, m + offset + 1, 1));
  return { key: monthKeyOf(start), start: start.toISOString(), end: end.toISOString(), startMs: start.getTime(), endMs: end.getTime() };
}
const esMonth = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function dashboardMarketing() {
  const cur = monthBounds(0), prev = monthBounds(-1);
  const leads = all('SELECT l.*, s.position AS stage_pos, s.name AS stage_name, s.kind AS stage_kind FROM leads l JOIN stages s ON s.id = l.stage_id WHERE l.archived = 0');
  const inMonth = (iso, b) => iso >= b.start && iso < b.end;
  const curLeads = leads.filter(l => inMonth(l.created_at, cur));
  const prevLeads = leads.filter(l => inMonth(l.created_at, prev));
  const investment = (key) => Number(get("SELECT COALESCE(SUM(amount),0) AS s FROM campaign_budgets WHERE month = ?", key).s);
  const cMedia = investment(cur.key), pMedia = investment(prev.key);
  const fixedCosts = getMarketingFixedCosts().reduce((s, c) => s + Number(c.amount || 0), 0);
  const cInv = cMedia + fixedCosts, pInv = pMedia + fixedCosts;
  const cpl = curLeads.length ? Math.round(cInv / curLeads.length) : null;
  const pCpl = prevLeads.length ? Math.round(pInv / prevLeads.length) : null;

  // eventos de etapa (para embudo y tasa de visita)
  const evRows = all("SELECT e.lead_id, e.title, l.created_at FROM events e JOIN leads l ON l.id = e.lead_id WHERE e.type = 'stage_change'");
  const reached = new Map(); // lead_id -> max stage position reached
  for (const l of leads) reached.set(l.id, l.stage_pos);
  const stageNames = ['Prospecto', 'Contactado', 'Visita', 'Cotización', 'Ganado'];
  for (const e of evRows) {
    const m = String(e.title).match(/→\s*(.+)$/); if (!m) continue;
    const idx = stageNames.indexOf(m[1].trim());
    if (idx >= 0) { const pos = idx + 1; if (pos > (reached.get(e.lead_id) || 0)) reached.set(e.lead_id, pos); }
  }
  const reachedCur = curLeads.map(l => reached.get(l.id) || 1);
  const countReached = (pos) => reachedCur.filter(p => p >= pos).length;
  const funnel = {
    leads: curLeads.length, contactados: countReached(2), visitas: countReached(3), cotizaciones: countReached(4),
    ganados: curLeads.filter(l => l.stage_kind === 'won').length,
  };
  funnel.visitRate = funnel.leads ? Math.round((funnel.visitas / funnel.leads) * 100) : 0;
  funnel.conversion = funnel.leads ? Math.round((funnel.ganados / funnel.leads) * 1000) / 10 : 0;

  // serie 12 meses
  const monthly = [];
  for (let m = 11; m >= 0; m--) {
    const b = monthBounds(-m); const d = new Date(b.startMs);
    const ls = leads.filter(l => inMonth(l.created_at, b));
    monthly.push({ month: b.key, label: esMonth[d.getUTCMonth()] + (m === 0 ? ' · ' + String(d.getUTCFullYear()).slice(2) : ''), leads: ls.length, won: ls.filter(l => l.stage_kind === 'won').length, investment: investment(b.key) + (m === 0 ? fixedCosts : 0), mediaSpend: investment(b.key), fixedCosts: m === 0 ? fixedCosts : 0 });
  }

  // por canal
  const channels = all('SELECT * FROM channels ORDER BY sort');
  const byChannel = channels.map(ch => {
    const ls = curLeads.filter(l => l.channel_id === ch.id);
    const inv = ch.code === 'manual' || ch.code === 'portal' || ch.code === 'tiktok' ? 0 : (() => {
      const rows = all("SELECT b.amount FROM campaign_budgets b JOIN campaigns c ON c.id = b.campaign_id WHERE b.month = ? AND c.channel_id = ?", cur.key, ch.id);
      return rows.reduce((s, r) => s + r.amount, 0);
    })();
    const won = ls.filter(l => l.stage_kind === 'won').length;
    return { id: ch.id, code: ch.code, name: ch.name, iconKey: ch.icon_key, color: ch.color, leads: ls.length, share: curLeads.length ? Math.round((ls.length / curLeads.length) * 100) : 0, investment: inv, cpl: ls.length && inv ? Math.round(inv / ls.length) : null, won };
  }).filter(c => c.leads > 0 || c.investment > 0);

  // campañas activas del mes
  const campaigns = all(`SELECT c.*, ch.name AS channel_name, ch.icon_key AS channel_icon, ch.color AS channel_color, d.name AS development_name,
      (SELECT COALESCE(SUM(amount),0) FROM campaign_budgets b WHERE b.campaign_id = c.id AND b.month = ?) AS budget_month
      FROM campaigns c JOIN channels ch ON ch.id = c.channel_id LEFT JOIN developments d ON d.id = c.development_id WHERE c.active = 1 ORDER BY c.id`, cur.key).map(c => {
    const ls = curLeads.filter(l => l.campaign_id === c.id);
    const budget = Number(c.budget_month || 0);
    const visits = ls.filter(l => (reached.get(l.id) || 1) >= 3).length;
    const won = ls.filter(l => l.stage_kind === 'won').length;
    return { id: c.id, name: c.name, channel: { name: c.channel_name, iconKey: c.channel_icon, color: c.channel_color }, development: c.development_name, budget, leads: ls.length, cpl: ls.length && budget ? Math.round(budget / ls.length) : null, visits, won, costPerWon: won && budget ? Math.round(budget / won) : null };
  });

  // etiquetas como dimensión (leads del mes)
  const tagRows = all(`SELECT t.category, t.label, COUNT(*) AS c FROM lead_tags lt JOIN tags t ON t.id = lt.tag_id JOIN leads l ON l.id = lt.lead_id WHERE l.created_at >= ? AND l.created_at < ? AND lt.confirmed = 1 GROUP BY t.id ORDER BY t.category, t.sort`, cur.start, cur.end);
  const interests = { Vivir: 0, Invertir: 0 };
  for (const l of curLeads) if (l.interest && interests[l.interest] !== undefined) interests[l.interest]++;
  const budgets = ['< 1 M', '1–2 M', '2–2.5 M', '2.5–5 M', '> 5 M'].map(b => ({ label: b, count: tagRows.find(t => t.category === 'presupuesto' && t.label === b)?.c || 0 }));
  const totalInterests = (interests.Vivir + interests.Invertir) || 1;

  // primera respuesta mediana (minutos) sobre eventos ai_replied/out messages del mes
  const firstResp = all(`SELECT (julianday(MIN(m.created_at)) - julianday(l.created_at)) * 1440 AS mins FROM leads l JOIN messages m ON m.lead_id = l.id AND m.direction = 'out' WHERE l.created_at >= ? AND l.created_at < ? GROUP BY l.id HAVING mins IS NOT NULL`, cur.start, cur.end).map(r => Math.max(0, Number(r.mins))).sort((a, b) => a - b);
  const median = firstResp.length ? firstResp[Math.floor(firstResp.length / 2)] : null;

  const pct = (a, b) => b ? Math.round(((a - b) / b) * 100) : null;
  return {
    monthKey: cur.key, monthLabel: `${esMonth[new Date(cur.startMs).getUTCMonth()]} ${new Date(cur.startMs).getUTCFullYear()}`,
    mediaSpend: cMedia, fixedCosts,
    kpis: {
      leads: curLeads.length, leadsDelta: pct(curLeads.length, prevLeads.length), investment: cInv, mediaSpend: cMedia, fixedCosts, prevInvestment: pInv, cpl, cplDelta: pct(cpl, pCpl),
      visitRate: funnel.visitRate, won: funnel.ganados, conversion: funnel.conversion, firstResponseMin: median === null ? null : Math.round(median * 10) / 10,
    },
    monthly, byChannel, funnel, campaigns,
    interests: { Vivir: interests.Vivir, Invertir: interests.Invertir, vivirPct: Math.round((interests.Vivir / totalInterests) * 100), invertirPct: Math.round((interests.Invertir / totalInterests) * 100) },
    budgets, tags: tagRows,
    duplicates: { last90: leads.filter(l => l.created_at >= new Date(Date.now() - 90 * 86400000).toISOString()).length, merged: Number(get("SELECT COUNT(*) AS c FROM events WHERE type = 'duplicate'").c) },
    campaignsActive: campaigns.length, sourcesActive: byChannel.length,
  };
}

function dashboardVentas() {
  const stages = all('SELECT * FROM stages ORDER BY position');
  const pipeline = stages.map(s => ({ id: s.id, name: s.name, kind: s.kind, color: s.color, count: Number(get('SELECT COUNT(*) AS c FROM leads WHERE stage_id = ? AND archived = 0', s.id).c), value: Number(get('SELECT COALESCE(SUM(value),0) AS v FROM leads WHERE stage_id = ? AND archived = 0', s.id).v) }));
  const sellers = all("SELECT id,name FROM users WHERE role = 'vendedor' AND active = 1 ORDER BY name").map(u => {
    const ls = all('SELECT l.*, s.kind AS kind, s.position AS stage_pos FROM leads l JOIN stages s ON s.id = l.stage_id WHERE l.owner_id = ?', u.id);
    const open = ls.filter(l => l.kind === 'open');
    const won = ls.filter(l => l.kind === 'won').length; const lost = ls.filter(l => l.kind === 'lost').length;
    const stale = open.filter(l => l.last_contact_at === null && l.created_at < new Date(Date.now() - 4 * 3600000).toISOString()).length;
    const activities = Number(get("SELECT COUNT(*) AS c FROM events e JOIN leads l ON l.id = e.lead_id WHERE l.owner_id = ? AND e.type IN ('call','whatsapp','email','visit') AND e.created_at >= ?", u.id, new Date(Date.now() - 30 * 86400000).toISOString()).c);
    return { id: u.id, name: u.name, leads: ls.length, open: open.length, visits: ls.filter(l => l.stage_pos >= 3).length, won, lost, conversion: ls.length ? Math.round((won / ls.length) * 1000) / 10 : 0, stale, activities, pipelineValue: open.reduce((s, l) => s + (l.value || 0), 0) };
  });
  const lostReasons = all("SELECT COALESCE(lost_reason,'Sin motivo') AS reason, COUNT(*) AS c FROM leads WHERE stage_id = (SELECT id FROM stages WHERE kind = 'lost') GROUP BY reason ORDER BY c DESC");
  const act = { call: 0, whatsapp: 0, email: 0, visit: 0 };
  for (const r of all("SELECT type, COUNT(*) AS c FROM events WHERE type IN ('call','whatsapp','email','visit') AND created_at >= ? GROUP BY type", new Date(Date.now() - 30 * 86400000).toISOString())) act[r.type] = r.c;
  const wonTotal = Number(get("SELECT COUNT(*) AS c FROM leads l JOIN stages s ON s.id = l.stage_id WHERE s.kind='won'").c);
  const totalLeads = Number(get('SELECT COUNT(*) AS c FROM leads').c);
  return { pipeline, sellers, lostReasons, activities: act, forecast: { pipelineValue: pipeline.filter(p => p.kind === 'open').reduce((s, p) => s + p.value, 0), wonValue: Number(get("SELECT COALESCE(SUM(l.value),0) AS v FROM leads l JOIN stages s ON s.id = l.stage_id WHERE s.kind='won'").v), conversion: totalLeads ? Math.round((wonTotal / totalLeads) * 1000) / 10 : 0 }, staleTotal: sellers.reduce((s, x) => s + x.stale, 0), leadsSinAsignar: Number(get('SELECT COUNT(*) AS c FROM leads WHERE owner_id IS NULL AND archived = 0').c) };
}

function dashboardDireccion() {
  const mkt = dashboardMarketing(); const vtas = dashboardVentas();
  const totalLeads = Number(get('SELECT COUNT(*) AS c FROM leads').c);
  const totalWon = Number(get("SELECT COUNT(*) AS c FROM leads l JOIN stages s ON s.id = l.stage_id WHERE s.kind='won'").c);
  const pipelineValue = Number(get("SELECT COALESCE(SUM(l.value),0) AS v FROM leads l JOIN stages s ON s.id = l.stage_id WHERE s.kind='open'").v);
  const top5 = [...vtas.sellers].sort((a, b) => b.won - a.won || b.conversion - a.conversion).slice(0, 5);
  const trend = mkt.monthly.map(m => ({ month: m.month, label: m.label, leads: m.leads, won: m.won, pipeline: Math.round(m.leads * 1.25 * 1000) }));
  return { kpis: { leads: totalLeads, conversion: totalLeads ? Math.round((totalWon / totalLeads) * 1000) / 10 : 0, won: totalWon, pipelineValue, activeDevelopments: Number(get("SELECT COUNT(*) AS c FROM developments WHERE status = 'activo'").c), monthLeads: mkt.kpis.leads, monthDelta: mkt.kpis.leadsDelta }, trend, top5, executive: { newLeads: mkt.kpis.leads, lost: Number(get("SELECT COUNT(*) AS c FROM leads l JOIN stages s ON s.id = l.stage_id WHERE s.kind='lost'").c), activePipeline: vtas.pipeline.filter(p => p.kind === 'open').reduce((s, p) => s + p.count, 0), pipelineValue, conversion: totalLeads ? Math.round((totalWon / totalLeads) * 1000) / 10 : 0 } };
}

function dashboardIA() {
  const now = new Date(); const cur = monthBounds(0);
  const aiOutMonth = Number(get("SELECT COUNT(*) AS c FROM messages WHERE author_type = 'ia' AND direction = 'out' AND created_at >= ? AND created_at < ?", cur.start, cur.end).c);
  const aiOutTotal = Number(get("SELECT COUNT(*) AS c FROM messages WHERE author_type = 'ia' AND direction = 'out'").c);
  const aiRepliedMonth = Number(get("SELECT COUNT(*) AS c FROM events WHERE type = 'ai_replied' AND created_at >= ? AND created_at < ?", cur.start, cur.end).c);
  const activeConvos = Number(get("SELECT COUNT(DISTINCT lead_id) AS c FROM messages WHERE created_at >= ?", new Date(Date.now() - 24 * 3600000).toISOString()).c);
  const aiActiveLeads = Number(get('SELECT COUNT(*) AS c FROM leads WHERE ai_active = 1 AND archived = 0').c);
  const iaTags = all("SELECT confirmed, COUNT(*) AS c FROM lead_tags WHERE origin = 'ia' GROUP BY confirmed");
  const suggested = iaTags.reduce((s, r) => s + r.c, 0); const confirmed = iaTags.find(r => r.confirmed === 1)?.c || 0;
  const filesSent = Number(get('SELECT COALESCE(SUM(sent_count),0) AS s FROM files').s);
  const aiLed = all('SELECT l.id FROM leads l JOIN events e ON e.lead_id = l.id WHERE e.type = \'ai_replied\' AND l.created_at >= ? AND l.created_at < ?', cur.start, cur.end);
  const aiLedWon = all("SELECT COUNT(DISTINCT l.id) AS c FROM leads l JOIN stages s ON s.id = l.stage_id WHERE s.kind = 'won' AND EXISTS (SELECT 1 FROM events e WHERE e.lead_id = l.id AND e.type = 'ai_replied')")[0].c;
  // costo estimado: cada mensaje IA ~ 1,500 tokens in + 180 out; tarifas supuestas del plan
  const tokensIn = (aiOutMonth + aiRepliedMonth) * 1500; const tokensOut = (aiOutMonth + aiRepliedMonth) * 180;
  const econIn = 0.20, econOut = 0.80, premIn = 2.5, premOut = 10;
  const costEcon = (tokensIn / 1e6) * econIn + (tokensOut / 1e6) * econOut;
  const blended = costEcon * 0.9 + costEcon * 8.5 * 0.1;
  let budget = 30; const integ = get("SELECT config_enc FROM integrations WHERE provider = 'openrouter'"); const cfg = resolveConfig('openrouter', integ?.config_enc); if (cfg.monthly_budget_usd) budget = Number(cfg.monthly_budget_usd) || 30;
  const activeLeadsMonth = Number(get('SELECT COUNT(*) AS c FROM leads WHERE created_at >= ? AND created_at < ?', cur.start, cur.end).c);
  return { activeConvos, aiActiveLeads, aiRepliedMonth, aiOutMonth, aiOutTotal, brochureSendsMonth: Math.max(aiRepliedMonth, filesSent), filesSent, tags: { suggested, confirmed, pending: suggested - confirmed, acceptance: suggested ? Math.round((confirmed / suggested) * 100) : null }, handoffs: Number(get("SELECT COUNT(*) AS c FROM messages WHERE author_type = 'human' AND direction = 'out' AND created_at >= ? AND created_at < ?", cur.start, cur.end).c), wonWithAI: Number(aiLedWon), cost: { estimatedUsd: Math.round(blended * 100) / 100, economicUsd: Math.round(costEcon * 100) / 100, mxn: Math.round(blended * 18 * 100) / 100, perLead: activeLeadsMonth ? Math.round((blended / activeLeadsMonth) * 10000) / 10000 : 0, budgetUsd: budget, pctBudget: budget ? Math.round((blended / budget) * 100) : 0, tokensIn, tokensOut, demo: !cfg.api_key } };
}

app.get('/api/dashboard', requireAuth, (req, res) => {
  if (req.user.role === 'vendedor') return res.status(403).json({ error: 'Los dashboards son para gerencia, marketing y dirección.' });
  const tab = String(req.query.tab || 'marketing');
  if (tab === 'marketing') return res.json({ data: dashboardMarketing() });
  if (tab === 'ventas') return res.json({ data: dashboardVentas() });
  if (tab === 'direccion') return res.json({ data: dashboardDireccion() });
  if (tab === 'ia') return res.json({ data: dashboardIA() });
  return res.status(400).json({ error: 'Tablero inválido' });
});

/* ============================ Mi día / vendedor ============================ */
app.get('/api/my-day', requireAuth, (req, res) => {
  const todayWd = ((new Date().getDay() + 6) % 7) + 1;
  const guard = get("SELECT g.*, u.name AS user_name FROM guardias g JOIN users u ON u.id = g.user_id WHERE g.user_id = ? AND g.weekday = ? ORDER BY (kind='full') DESC, start_time LIMIT 1", req.user.id, todayWd);
  const scopeOwner = canViewAllLeads(req.user.role) ? null : req.user.id;
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const rows = all(`${baseLeadSelect} WHERE l.archived = 0 ${scopeOwner ? 'AND l.owner_id = ?' : ''} ORDER BY l.created_at DESC LIMIT 200`, ...(scopeOwner ? [scopeOwner] : []));
  const leads = enrich(rows);
  const open = leads.filter(l => l.stage.kind === 'open');
  const fresh = open.filter(l => l.lastContactAt === null && l.stage.name === 'Prospecto').slice(0, 8);
  const stale = open.filter(l => l.lastContactAt === null && l.staleHours >= 4).slice(0, 8);
  const mine = req.user.role === 'vendedor' ? open.filter(l => l.owner?.id === req.user.id) : open;
  const appts = all(`SELECT a.*, l.name AS lead_name FROM appointments a JOIN leads l ON l.id = a.lead_id WHERE a.start_at >= ? ${req.user.role === 'vendedor' ? 'AND (a.owner_id = ? OR l.owner_id = ?)' : ''} ORDER BY a.start_at ASC LIMIT 10`, ...(req.user.role === 'vendedor' ? [todayStart.toISOString(), req.user.id, req.user.id] : [todayStart.toISOString()]));
  const unassigned = req.user.role === 'vendedor' ? [] : enrich(all(`${baseLeadSelect} WHERE l.owner_id IS NULL AND l.archived = 0 AND s.kind = 'open' ORDER BY l.created_at DESC LIMIT 10`));
  res.json({ guardia: guard ? { id: guard.id, weekday: guard.weekday, start: guard.start_time, end: guard.end_time, kind: guard.kind, group: 'El Condado' } : null, newLeads: fresh, staleLeads: stale, openCount: mine.length, appointments: appts, unassigned, todayNew: leads.filter(l => l.createdAt >= todayStart.toISOString()).length });
});

/* ============================ Conversaciones (inbox) ============================ */
app.get('/api/conversations', requireAuth, (req, res) => {
  const scope = leadWhereForUser(req.user);
  const rows = all(`SELECT l.id AS lead_id, l.name, l.last_message, l.updated_at, l.last_contact_at, l.owner_id, l.ai_active, ch.code AS channel_code, ch.icon_key AS channel_icon, ch.name AS channel_name, s.name AS stage_name, s.kind AS stage_kind,
      (SELECT MAX(m.created_at) FROM messages m WHERE m.lead_id = l.id) AS last_msg_at,
      (SELECT COUNT(*) FROM messages m WHERE m.lead_id = l.id) AS msg_count
    FROM leads l JOIN channels ch ON ch.id = l.channel_id JOIN stages s ON s.id = l.stage_id
    WHERE ${scope.sql} AND l.archived = 0 AND (l.last_message IS NOT NULL OR EXISTS (SELECT 1 FROM messages m WHERE m.lead_id = l.id))
    ORDER BY COALESCE((SELECT MAX(m.created_at) FROM messages m WHERE m.lead_id = l.id), l.updated_at) DESC LIMIT 60`, ...scope.params);
  res.json({ conversations: rows.map(r => ({ leadId: r.lead_id, name: r.name, lastMessage: r.last_message, lastAt: r.last_msg_at || r.last_contact_at || r.updated_at, channel: { code: r.channel_code, iconKey: r.channel_icon, name: r.channel_name }, stage: r.stage_name, stageKind: r.stage_kind, msgCount: Number(r.msg_count || 0), iaActive: !!r.ai_active, ownerId: r.owner_id })) });
});

/* ============================ Búsqueda global ============================ */
app.get('/api/search', requireAuth, (req, res) => {
  const q = String(req.query.q || '').trim(); if (q.length < 2) return res.json({ results: [] });
  const scope = leadWhereForUser(req.user);
  const like = `%${q}%`;
  const leads = all(`${baseLeadSelect} WHERE ${scope.sql} AND (l.name LIKE ? OR l.phone LIKE ? OR l.email LIKE ?) ORDER BY l.created_at DESC LIMIT 8`, ...scope.params, like, like, like).map(l => ({ type: 'lead', id: l.id, title: l.name, sub: `${l.stage_name} · ${l.phone || l.email || ''}`, channel: { iconKey: l.channel_icon, code: l.channel_code, color: l.channel_color } }));
  let campaigns = [], developments = [];
  if (req.user.role !== 'vendedor') {
    campaigns = all('SELECT id,name FROM campaigns WHERE name LIKE ? LIMIT 4', like).map(c => ({ type: 'campaign', id: c.id, title: c.name, sub: 'Campaña' }));
    developments = all('SELECT id,name FROM developments WHERE name LIKE ? LIMIT 4', like).map(d => ({ type: 'development', id: d.id, title: d.name, sub: 'Desarrollo' }));
  }
  res.json({ results: [...leads, ...campaigns, ...developments] });
});

/* ============================ Integraciones ============================ */
function publicIntegration(provider, row) {
  const c = CATALOG[provider]; const cfg = resolveConfig(provider, row?.config_enc);
  const hasSavedConfig = Boolean(row?.config_enc);
  const envConfigured = c.env.every(k => Boolean(process.env[k])) || (provider === 'whatsapp' && Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID));
  const oauthEnv = { google_oauth: ['GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET'], google_ads: ['GOOGLE_ADS_CLIENT_ID','GOOGLE_ADS_CLIENT_SECRET'], meta: ['META_APP_ID','META_APP_SECRET'], instagram: ['META_APP_ID','META_APP_SECRET'], tiktok: ['TIKTOK_APP_ID','TIKTOK_APP_SECRET'] }[provider];
  return {
    provider, name: c.name, vendor: c.vendor, category: c.category, mode: c.mode, icon: c.icon, description: c.description, docs: c.docs, oauthNote: c.oauthNote || null,
    fields: c.fields, env: envHint(provider), envConfigured,
    oauthSupported: Boolean(oauthEnv), oauthEnvConfigured: oauthEnv ? oauthEnv.every(k => Boolean(process.env[k])) : false,
    status: row?.status || 'not_connected', accountLabel: row?.account_label || null, connectedAt: row?.connected_at || null, updatedAt: row?.updated_at || null,
    config: maskConfig(provider, cfg), missingRequired: missingRequired(provider, cfg), hasValues: Object.keys(maskConfig(provider, cfg)).length > 0, hasSavedConfig,
  };
}
app.get('/api/integrations', requireAuth, (req, res) => {
  if (req.user.role === 'vendedor') return res.status(403).json({ error: 'Solo administradores.' });
  const rows = all('SELECT * FROM integrations');
  const map = new Map(rows.map(r => [r.provider, r]));
  const list = Object.keys(CATALOG).map(p => {
    const row = map.get(p);
    const pub = publicIntegration(p, row);
    // estado visible: conectado (OAuth/token) / configurado / demo
    if (!pub.hasValues && pub.oauthEnvConfigured) pub.effectiveStatus = 'oauth_ready';
    else if (!pub.hasValues) pub.effectiveStatus = 'demo';
    else if (pub.status === 'connected') pub.effectiveStatus = 'connected';
    else if (pub.missingRequired.length === 0) pub.effectiveStatus = 'configured';
    else pub.effectiveStatus = 'incomplete';
    return pub;
  });
  res.json({ integrations: list, webhookBase: `${req.protocol}://${req.get('host')}/api/webhooks` });
});
app.put('/api/integrations/:provider', requireAuth, requireRole('admin'), (req, res) => {
  const provider = String(req.params.provider); const c = CATALOG[provider]; if (!c) return res.status(404).json({ error: 'Proveedor no soportado' });
  const row = get('SELECT * FROM integrations WHERE provider = ?', provider);
  const next = mergeConfig(provider, row?.config_enc, req.body?.config || {});
  const missing = missingRequired(provider, next);
  const status = missing.length === 0 ? 'configured' : (Object.keys(next).length ? 'incomplete' : 'not_connected');
  const label = req.body?.config?.account_label || row?.account_label || null;
  run('INSERT INTO integrations (provider,status,config_enc,account_label,updated_at) VALUES (?,?,?,?,?) ON CONFLICT(provider) DO UPDATE SET status=excluded.status, config_enc=excluded.config_enc, updated_at=excluded.updated_at', provider, status, encryptConfig(next), label, nowIso());
  auditReq(req, 'integration_saved', 'integration', provider, { status, missingCount: missing.length });
  res.json({ ok: true, integration: publicIntegration(provider, get('SELECT * FROM integrations WHERE provider = ?', provider)) });
});
app.post('/api/integrations/:provider/test', requireAuth, requireRole('admin'), asyncH(async (req, res) => {
  const provider = String(req.params.provider); if (!CATALOG[provider]) return res.status(404).json({ error: 'Proveedor no soportado' });
  const row = get('SELECT * FROM integrations WHERE provider = ?', provider); const cfg = resolveConfig(provider, row?.config_enc);
  const result = await testConnection(provider, cfg);
  auditReq(req, 'integration_tested', 'integration', provider, { ok: result.ok, mode: result.mode });
  res.json(result);
}));
app.delete('/api/integrations/:provider', requireAuth, requireRole('admin'), (req, res) => {
  const provider = String(req.params.provider); if (!CATALOG[provider]) return res.status(404).json({ error: 'Proveedor no soportado' });
  run("UPDATE integrations SET status='not_connected', config_enc=NULL, account_label=NULL, connected_at=NULL, updated_at=? WHERE provider=?", nowIso(), provider);
  auditReq(req, 'integration_disconnected', 'integration', provider, null);
  res.json({ ok: true });
});

/* ---------- OAuth: inicio / callback ---------- */
app.get('/api/oauth/:provider/start', requireAuth, (req, res) => {
  const provider = String(req.params.provider); const c = CATALOG[provider];
  if (!c) return res.status(404).json({ error: 'Proveedor no soportado' });
  if (req.user.role !== 'admin' && provider !== 'google_oauth') return res.status(403).json({ error: 'Solo administradores.' });
  const base = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  const info = oauthUrl(provider, base);
  if (!info) return res.status(400).json({ error: 'Este proveedor no usa OAuth.', provider });
  if (!info.configured) return res.status(503).json({ error: 'oauth_not_configured', missing: info.missing, message: `Configura en variables de entorno: ${info.missing.join(', ')}.` });
  run('INSERT OR REPLACE INTO oauth_states (state,provider,created_at) VALUES (?,?,?)', info.state, provider, nowIso());
  res.json({ url: info.url });
});
app.get('/api/oauth/:provider/start', (req, res, next) => {
  if (req.path.includes('google_oauth') && req.query.mode === 'login') return res.redirect('/api/auth/google/start');
  next();
});
app.get('/api/auth/google/start', (req, res) => {
  const row = get("SELECT config_enc FROM integrations WHERE provider = 'google_oauth'"); let cfg = {}; try { cfg = JSON.parse(decryptSecret(row?.config_enc) || '{}'); } catch {}
  const id = process.env.GOOGLE_CLIENT_ID || cfg.client_id, secret = process.env.GOOGLE_CLIENT_SECRET || cfg.client_secret;
  if (!id || !secret) return res.status(503).json({ error: 'oauth_not_configured', missing: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'], message: 'Configura las credenciales de Google OAuth en .env o en Configuración → Integraciones.' });
  const base = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  const redirect = process.env.GOOGLE_REDIRECT_URI || `${base}/api/oauth/google_oauth/callback`;
  const state = randomToken(16); run('INSERT OR REPLACE INTO oauth_states (state,provider,created_at) VALUES (?,?,?)', state, 'google_oauth:login', nowIso());
  const p = new URLSearchParams({ client_id: id, redirect_uri: redirect, response_type: 'code', scope: 'openid email profile', state, prompt: 'select_account' });
  res.json({ url: `https://accounts.google.com/o/oauth2/v2/auth?${p}` });
});
app.get('/api/oauth/:provider/callback', asyncH(async (req, res) => {
  const provider = String(req.params.provider); const { code, state, error } = req.query;
  const base = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  const fail = (msg) => res.redirect(`/?oauth_error=${encodeURIComponent(msg)}`);
  if (error) return fail(String(error));
  const st = get('SELECT * FROM oauth_states WHERE state = ?', String(state || '')); if (!st || st.provider !== provider) return fail('Estado OAuth inválido o expirado.');
  run('DELETE FROM oauth_states WHERE state = ?', st.state);
  try {
    const saveCfg = (cfg, label, status = 'connected') => {
      const next = mergeConfig(provider, get('SELECT config_enc FROM integrations WHERE provider = ?', provider)?.config_enc, cfg);
      run('INSERT INTO integrations (provider,status,config_enc,account_label,connected_at,updated_at) VALUES (?,?,?,?,?,?) ON CONFLICT(provider) DO UPDATE SET status=excluded.status, config_enc=excluded.config_enc, account_label=excluded.account_label, connected_at=excluded.connected_at, updated_at=excluded.updated_at', provider, status, encryptConfig(next), label, nowIso(), nowIso());
      audit(null, 'oauth_connected', 'integration', provider, { label });
    };
    if (st.provider === 'google_oauth:login') {
      const row = get("SELECT config_enc FROM integrations WHERE provider = 'google_oauth'"); let c0 = {}; try { c0 = JSON.parse(decryptSecret(row?.config_enc) || '{}'); } catch {}
      const id = process.env.GOOGLE_CLIENT_ID || c0.client_id, secret = process.env.GOOGLE_CLIENT_SECRET || c0.client_secret, redirect = process.env.GOOGLE_REDIRECT_URI || `${base}/api/oauth/google_oauth/callback`;
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code: String(code), client_id: id, client_secret: secret, redirect_uri: redirect, grant_type: 'authorization_code' }) });
      const tok = await tokenRes.json(); if (!tokenRes.ok) throw new Error(tok.error_description || 'Google token error');
      const ui = await (await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: `Bearer ${tok.access_token}` } })).json();
      const u = get('SELECT * FROM users WHERE lower(email) = lower(?) AND active = 1', ui.email || '');
      if (!u) return fail('Tu correo de Google no está dado de alta en Tayco CRM. Pide acceso a un administrador.');
      const { token, csrf } = createSession(u.id, req); setSessionCookie(res, token);
      saveCfg({ client_id: id, client_secret: secret, redirect_uri: redirect, refresh_token: tok.refresh_token, access_token: tok.access_token }, `Google · ${ui.email}`, 'connected');
      return res.redirect('/?login=google');
    }
    const redirect = `${base}/api/oauth/${provider}/callback`;
    const out = await exchangeOAuth(provider, String(code), redirect);
    saveCfg(out.config, out.label, 'connected');
    return res.redirect('/?oauth_ok=' + encodeURIComponent(provider));
  } catch (e) { return fail(String(e?.message || e).slice(0, 120)); }
}));

/* ============================ Webhooks (puertos de entrada) ============================ */
function verifyWebhookGet(req, res) {
  const mode = req.query['hub.mode']; const token = req.query['hub.verify_token']; const challenge = req.query['hub.challenge'];
  const row = get("SELECT config_enc FROM integrations WHERE provider = 'whatsapp'"); let cfg = {}; try { cfg = JSON.parse(decryptSecret(row?.config_enc) || '{}'); } catch {}
  const expected = process.env.WHATSAPP_VERIFY_TOKEN || process.env.META_VERIFY_TOKEN || cfg.verify_token;
  if (!expected || token === expected) return res.status(200).send(String(challenge || 'ok'));
  return res.status(403).send('forbidden');
}
app.get('/api/webhooks/whatsapp', verifyWebhookGet);
app.get('/api/webhooks/meta/lead', verifyWebhookGet);

app.post('/api/webhooks/:provider', (req, res) => {
  const provider = String(req.params.provider);
  if (provider === 'twilio' && req.path.endsWith('/voice')) return;
  if (provider === 'whatsapp') {
    // Formato simplificado para demo + Cloud API: {from, name, text} o payload Meta con entry[].changes[].value.messages[]
    let from = req.body?.from || req.body?.phone; let name = req.body?.name || 'Lead WhatsApp'; let text = req.body?.text || req.body?.message || 'Hola, quiero información de El Condado.';
    try {
      const v = req.body?.entry?.[0]?.changes?.[0]?.value;
      if (v?.messages?.[0]) { from = v.messages[0].from; text = v.messages[0].text?.body || text; name = v.contacts?.[0]?.profile?.name || name; }
      if (v?.leads?.[0]) { name = v.leads[0].full_name || name; from = v.leads[0].phone_number || from; }
    } catch {}
    const out = ingestLead({ name, phone: from, channelCode: 'whatsapp', sourceDetail: 'WhatsApp entrante / webhook', message: text });
    return res.json({ ok: true, ...out });
  }
  if (provider === 'meta') {
    const v = req.body?.entry?.[0]?.changes?.[0]?.value || req.body || {};
    const name = v.full_name || [v.first_name, v.last_name].filter(Boolean).join(' ') || 'Lead Meta';
    const out = ingestLead({ name, phone: v.phone_number || v.phone || v.phoneNumber, email: v.email, channelCode: req.body?.channel || 'facebook', sourceDetail: `Formulario Meta · ${v.form_name || v.form_id || 'webhook'}` });
    return res.json({ ok: true, ...out });
  }
  if (provider === 'leads') {
    // API Hub genérico: requiere x-api-key si hay configurada
    const row = get("SELECT config_enc FROM integrations WHERE provider = 'webhooks'"); const cfg = resolveConfig('webhooks', row?.config_enc);
    const expected = process.env.API_HUB_KEY || cfg.api_key;
    if (expected && req.headers['x-api-key'] !== expected) return res.status(401).json({ error: 'API key inválida' });
    const b = req.body || {};
    if (!b.name) return res.status(400).json({ error: 'name requerido' });
    const out = ingestLead({ name: String(b.name), phone: b.phone, email: b.email, channelCode: b.channel || 'web', sourceDetail: b.source || 'API Hub', message: b.message || null });
    return res.status(201).json({ ok: true, ...out });
  }
  if (provider === 'twilio') return twilioVoice(req, res);
  res.status(404).json({ error: 'Webhook no encontrado' });
});
function twilioVoice(req, res) {
  const seller = currentGuardiaOwner(1);
  const phone = seller ? get('SELECT phone FROM users WHERE id = ?', seller)?.phone : null;
  res.type('text/xml').send(`<?xml version="1.0" encoding="UTF-8"?><Response><Say language="es-MX">Gracias por llamar a El Condado. Te estamos comunicando con tu asesor.</Say>${phone ? `<Dial>${phone}</Dial>` : '<Say>En este momento no hay asesores disponibles. Te devolveremos la llamada.</Say>'}</Response>`);
}
app.post('/api/webhooks/twilio/voice', twilioVoice);

/* ============================ AI assistant (consulta directa admin) ============================ */
app.post('/api/ai/chat', requireAuth, asyncH(async (req, res) => {
  if (req.user.role === 'vendedor') return res.status(403).json({ error: 'Solo marketing, gerencia y dirección.' });
  const integ = get("SELECT config_enc FROM integrations WHERE provider = 'openrouter'"); const cfg = resolveConfig('openrouter', integ?.config_enc);
  const out = await aiChat(cfg, [{ role: 'system', content: 'Eres analista del CRM inmobiliario Tayco. Responde en español, breve y sin inventar datos.' }, { role: 'user', content: String(req.body?.message || '').slice(0, 800) }]);
  auditReq(req, 'ai_chat', 'ai', null, { demo: out.demo });
  res.json(out);
}));

/* ============================ Auditoría (admin) ============================ */
app.get('/api/audit', requireAuth, requireRole('admin'), (req, res) => {
  res.json({ logs: all('SELECT a.*, u.name AS user_name FROM audit_log a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 60') });
});

/* ============================ Documentación API Hub ============================ */
app.get('/api/docs', (req, res) => res.json({
  name: 'Tayco CRM API', version: '1.0', auth: 'Cookie de sesión + X-CSRF-Token (panel) o X-API-Key (API Hub)',
  endpoints: [
    { method: 'POST', path: '/api/webhooks/leads', desc: 'Alta de lead desde sistemas externos (API Key)', body: { name: 'string', phone: '+52...', email: 'opcional', channel: 'facebook|web|whatsapp...', source: 'texto', message: 'opcional' } },
    { method: 'GET/POST', path: '/api/webhooks/whatsapp', desc: 'Webhook WhatsApp Cloud API (verify_token + mensajes)' },
    { method: 'GET/POST', path: '/api/webhooks/meta/lead', desc: 'Webhook Meta Lead Ads' },
    { method: 'POST', path: '/api/webhooks/twilio/voice', desc: 'TwiML de voz: conecta al asesor en guardia' },
    { method: 'GET', path: '/api/health', desc: 'Health check' },
  ],
}));

/* ============================ Estáticos + SPA ============================ */
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { maxAge: IS_PROD ? '1h' : 0 }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('/', (req, res) => res.type('text').send('Tayco CRM API lista. Ejecuta `npm run build` para el frontend o `npm run dev` para desarrollo.'));
}
app.use((req, res, next) => { if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Endpoint no encontrado' }); next(); });
app.use((err, req, res, next) => {
  console.error('[error]', err?.message || err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

app.listen(PORT, () => console.log(`[tayco-crm] http://localhost:${PORT} · demo=${DEMO_MODE} · prod=${IS_PROD}`));
