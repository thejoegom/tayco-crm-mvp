/**
 * Conectores / puertos de integración.
 * Cada proveedor tiene: catálogo de campos, variables de entorno equivalentes,
 * prueba de conexión real (si hay credenciales) o modo demo seguro.
 * Las credenciales se guardan cifradas con AES-256-GCM (ver security.js).
 */
import { encryptSecret, decryptSecret, randomToken } from './security.js';

export const CATALOG = {
  whatsapp: {
    name: 'WhatsApp Cloud API', vendor: 'Meta', category: 'Mensajería', mode: 'oauth_or_keys', icon: 'wa',
    description: 'Envío y recepción de mensajes, plantillas utility y ventana de 24 h.',
    env: ['WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_VERIFY_TOKEN', 'WHATSAPP_APP_SECRET'],
    docs: 'https://developers.facebook.com/docs/whatsapp/cloud-api/get-started',
    fields: [
      { key: 'phone_number_id', label: 'Phone number ID', required: true, placeholder: 'Ej. 123456789012345' },
      { key: 'waba_id', label: 'WABA ID', placeholder: 'WhatsApp Business Account ID' },
      { key: 'access_token', label: 'Access token (System User)', type: 'password', required: true, secret: true },
      { key: 'verify_token', label: 'Verify token (webhook)', type: 'password', secret: true, help: 'Se usa en GET /api/webhooks/whatsapp' },
      { key: 'app_secret', label: 'App secret (firma X-Hub-Signature-256)', type: 'password', secret: true },
    ],
    oauthNote: 'También puedes conectar por Embedded Signup de Meta usando la app de marketing.',
  },
  meta: {
    name: 'Meta Lead Ads · Facebook', vendor: 'Meta', category: 'Captación', mode: 'oauth', icon: 'fb',
    description: 'Formularios de Facebook y páginas: alta automática de leads con su campaña.',
    env: ['META_APP_ID', 'META_APP_SECRET', 'META_VERIFY_TOKEN', 'META_PAGE_ACCESS_TOKEN'],
    docs: 'https://developers.facebook.com/docs/marketing-api/guides/lead-ads/',
    fields: [
      { key: 'app_id', label: 'App ID', required: true },
      { key: 'app_secret', label: 'App Secret', type: 'password', required: true, secret: true },
      { key: 'page_id', label: 'Page ID de Tayco', required: true },
      { key: 'verify_token', label: 'Verify token del webhook', type: 'password', secret: true },
      { key: 'page_access_token', label: 'Page access token (larga duración)', type: 'password', secret: true },
    ],
    oauthScopes: ['pages_show_list','pages_read_engagement','leads_retrieval','business_management','instagram_basic','instagram_manage_messages'],
  },
  instagram: {
    name: 'Instagram Messaging', vendor: 'Meta', category: 'Captación', mode: 'oauth', icon: 'ig',
    description: 'Formularios de Instagram y mensajes directos con el mismo ecosistema Meta.',
    env: ['META_APP_ID', 'META_APP_SECRET', 'INSTAGRAM_BUSINESS_ID'],
    docs: 'https://developers.facebook.com/docs/instagram-platform',
    fields: [
      { key: 'ig_business_id', label: 'IG Business ID', required: true },
      { key: 'app_id', label: 'App ID', required: true },
      { key: 'app_secret', label: 'App Secret', type: 'password', required: true, secret: true },
      { key: 'access_token', label: 'Access token', type: 'password', secret: true },
    ],
    oauthScopes: ['instagram_basic','instagram_manage_messages','pages_show_list'],
  },
  google_oauth: {
    name: 'Google OAuth · Inicio de sesión', vendor: 'Google', category: 'Identidad', mode: 'oauth', icon: 'google',
    description: 'Login con Google para el equipo (opcional; se activa al poner Client ID/Secret).',
    env: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI'],
    docs: 'https://developers.google.com/identity/protocols/oauth2/web-server',
    fields: [
      { key: 'client_id', label: 'Client ID', required: true },
      { key: 'client_secret', label: 'Client Secret', type: 'password', required: true, secret: true },
      { key: 'redirect_uri', label: 'Redirect URI', placeholder: 'https://tu-dominio/api/oauth/google_oauth/callback', required: true },
    ],
    oauthScopes: ['openid','email','profile'],
  },
  google_ads: {
    name: 'Google Ads', vendor: 'Google', category: 'Captación', mode: 'oauth', icon: 'ga',
    description: 'Vincula cuenta de Google Ads para atribución de campañas y formularios de lead.',
    env: ['GOOGLE_ADS_DEVELOPER_TOKEN', 'GOOGLE_ADS_CLIENT_ID', 'GOOGLE_ADS_CLIENT_SECRET', 'GOOGLE_ADS_REFRESH_TOKEN', 'GOOGLE_ADS_CUSTOMER_ID'],
    docs: 'https://developers.google.com/google-ads/api/docs/start',
    fields: [
      { key: 'customer_id', label: 'Customer ID', required: true, placeholder: '123-456-7890' },
      { key: 'developer_token', label: 'Developer token', type: 'password', required: true, secret: true },
      { key: 'client_id', label: 'OAuth Client ID', required: true },
      { key: 'client_secret', label: 'OAuth Client Secret', type: 'password', required: true, secret: true },
      { key: 'refresh_token', label: 'Refresh token', type: 'password', secret: true },
    ],
    oauthScopes: ['https://www.googleapis.com/auth/adwords'],
  },
  twilio: {
    name: 'Twilio · Voz y SMS', vendor: 'Twilio', category: 'Telefonía', mode: 'keys', icon: 'twilio',
    description: 'Llamadas (CallForce), IVR y SMS. Webhook TwiML listo en /api/webhooks/twilio/voice.',
    env: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_PHONE_NUMBER'],
    docs: 'https://www.twilio.com/docs/voice/twiml',
    fields: [
      { key: 'account_sid', label: 'Account SID', required: true, placeholder: 'ACxxxxxxxx' },
      { key: 'auth_token', label: 'Auth Token', type: 'password', required: true, secret: true },
      { key: 'phone_number', label: 'Número Twilio', required: true, placeholder: '+52...' },
      { key: 'twiml_app_sid', label: 'TwiML App SID (opcional)' },
    ],
  },
  openrouter: {
    name: 'Asistente IA · OpenRouter', vendor: 'OpenRouter', category: 'Inteligencia artificial', mode: 'keys', icon: 'ai',
    description: 'Modelo económico por defecto, premium para resúmenes. Presupuesto y costo por lead auditados.',
    env: ['OPENROUTER_API_KEY', 'OPENROUTER_MODEL', 'OPENROUTER_PREMIUM_MODEL'],
    docs: 'https://openrouter.ai/docs/quickstart',
    fields: [
      { key: 'api_key', label: 'API Key', type: 'password', required: true, secret: true, placeholder: 'sk-or-v1-...' },
      { key: 'model', label: 'Modelo económico', placeholder: 'ej. openai/gpt-4o-mini' },
      { key: 'premium_model', label: 'Modelo premium (resúmenes)', placeholder: 'ej. anthropic/claude-3.5-haiku' },
      { key: 'monthly_budget_usd', label: 'Presupuesto mensual IA (USD)', placeholder: '30' },
    ],
  },
  email: {
    name: 'Correo transaccional', vendor: 'Resend / SMTP', category: 'Notificaciones', mode: 'keys', icon: 'mail',
    description: 'Envío de accesos, alertas y reportes. Resend por API o SMTP.',
    env: ['RESEND_API_KEY', 'EMAIL_FROM', 'SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS'],
    docs: 'https://resend.com/docs/api-reference/emails/send-email',
    fields: [
      { key: 'provider', label: 'Proveedor (resend | smtp)', placeholder: 'resend' },
      { key: 'api_key', label: 'Resend API Key', type: 'password', secret: true },
      { key: 'from_email', label: 'Remitente', placeholder: 'CRM Tayco <crm@tudominio.mx>' },
      { key: 'smtp_host', label: 'SMTP host' }, { key: 'smtp_port', label: 'SMTP puerto' }, { key: 'smtp_user', label: 'SMTP usuario' }, { key: 'smtp_pass', label: 'SMTP contraseña', type: 'password', secret: true },
    ],
  },
  tiktok: {
    name: 'TikTok Lead Generation', vendor: 'TikTok', category: 'Captación', mode: 'oauth', icon: 'tt',
    description: 'Formularios de lead de TikTok (fase 2; puerto listo).',
    env: ['TIKTOK_APP_ID', 'TIKTOK_APP_SECRET', 'TIKTOK_ACCESS_TOKEN', 'TIKTOK_ADVERTISER_ID'],
    docs: 'https://business-api.tiktok.com/portal/docs',
    fields: [
      { key: 'app_id', label: 'App ID', required: true }, { key: 'app_secret', label: 'App Secret', type: 'password', required: true, secret: true },
      { key: 'advertiser_id', label: 'Advertiser ID' }, { key: 'access_token', label: 'Access token', type: 'password', secret: true },
    ],
    oauthScopes: ['lead_generation'],
  },
  portals: {
    name: 'Portales inmobiliarios', vendor: 'Inmuebles24 / Webhook', category: 'Captación', mode: 'keys', icon: 'portal',
    description: 'Recepción de leads por webhook o API del portal (Tayco aún no usa portales).',
    env: ['PORTAL_API_KEY', 'PORTAL_WEBHOOK_SECRET'],
    docs: 'https://developers.inmuebles24.com/',
    fields: [{ key: 'api_key', label: 'API Key', type: 'password', secret: true }, { key: 'webhook_secret', label: 'Webhook secret', type: 'password', secret: true }, { key: 'portal_name', label: 'Portal', placeholder: 'Inmuebles24' }],
  },
  webhooks: {
    name: 'API Hub · Webhooks y API Keys', vendor: 'Tayco CRM', category: 'Integraciones', mode: 'keys', icon: 'code',
    description: 'Entrada/salida de leads por API REST y webhooks firmados. Documentación en /api/docs.',
    env: ['API_HUB_KEY', 'WEBHOOK_OUTBOUND_URL'],
    docs: '/api/docs',
    fields: [{ key: 'api_key', label: 'API Key de entrada', type: 'password', secret: true }, { key: 'outbound_url', label: 'URL de salida (webhook)' }, { key: 'signing_secret', label: 'Signing secret', type: 'password', secret: true }],
  },
};

export const OAUTH_ENV = {
  google_oauth: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
  google_ads: ['GOOGLE_ADS_CLIENT_ID', 'GOOGLE_ADS_CLIENT_SECRET'],
  meta: ['META_APP_ID', 'META_APP_SECRET'],
  instagram: ['META_APP_ID', 'META_APP_SECRET'],
  tiktok: ['TIKTOK_APP_ID', 'TIKTOK_APP_SECRET'],
};

export function envHint(provider) {
  const c = CATALOG[provider];
  return c ? c.env.map(k => ({ key: k, configured: Boolean(process.env[k]) })) : [];
}

/** Devuelve config descifrada combinando env vars (si existen) con lo guardado en DB. */
export function resolveConfig(provider, encPayload) {
  let stored = {};
  if (encPayload) { try { stored = JSON.parse(decryptSecret(encPayload) || '{}'); } catch { stored = {}; } }
  const envMap = {
    whatsapp: { phone_number_id: 'WHATSAPP_PHONE_NUMBER_ID', access_token: 'WHATSAPP_ACCESS_TOKEN', verify_token: 'WHATSAPP_VERIFY_TOKEN', app_secret: 'WHATSAPP_APP_SECRET' },
    meta: { app_id: 'META_APP_ID', app_secret: 'META_APP_SECRET', verify_token: 'META_VERIFY_TOKEN', page_access_token: 'META_PAGE_ACCESS_TOKEN' },
    instagram: { ig_business_id: 'INSTAGRAM_BUSINESS_ID', app_id: 'META_APP_ID', app_secret: 'META_APP_SECRET' },
    google_oauth: { client_id: 'GOOGLE_CLIENT_ID', client_secret: 'GOOGLE_CLIENT_SECRET', redirect_uri: 'GOOGLE_REDIRECT_URI' },
    google_ads: { developer_token: 'GOOGLE_ADS_DEVELOPER_TOKEN', client_id: 'GOOGLE_ADS_CLIENT_ID', client_secret: 'GOOGLE_ADS_CLIENT_SECRET', refresh_token: 'GOOGLE_ADS_REFRESH_TOKEN', customer_id: 'GOOGLE_ADS_CUSTOMER_ID' },
    twilio: { account_sid: 'TWILIO_ACCOUNT_SID', auth_token: 'TWILIO_AUTH_TOKEN', phone_number: 'TWILIO_PHONE_NUMBER' },
    openrouter: { api_key: 'OPENROUTER_API_KEY', model: 'OPENROUTER_MODEL', premium_model: 'OPENROUTER_PREMIUM_MODEL' },
    email: { api_key: 'RESEND_API_KEY', from_email: 'EMAIL_FROM', smtp_host: 'SMTP_HOST', smtp_port: 'SMTP_PORT', smtp_user: 'SMTP_USER', smtp_pass: 'SMTP_PASS' },
    tiktok: { app_id: 'TIKTOK_APP_ID', app_secret: 'TIKTOK_APP_SECRET', access_token: 'TIKTOK_ACCESS_TOKEN', advertiser_id: 'TIKTOK_ADVERTISER_ID' },
    portals: { api_key: 'PORTAL_API_KEY', webhook_secret: 'PORTAL_WEBHOOK_SECRET' },
    webhooks: { api_key: 'API_HUB_KEY', outbound_url: 'WEBHOOK_OUTBOUND_URL' },
  }[provider] || {};
  const out = { ...stored };
  for (const [field, envKey] of Object.entries(envMap)) { if (!out[field] && process.env[envKey]) out[field] = process.env[envKey]; }
  return out;
}

export function maskConfig(provider, config) {
  const c = CATALOG[provider]; if (!c) return {};
  const out = {};
  for (const f of c.fields) {
    const v = config?.[f.key];
    if (v === undefined || v === null || v === '') continue;
    out[f.key] = f.secret ? '••••••••' : String(v);
  }
  return out;
}

/** Guarda config cifrada; los campos secretos enmascarados o vacíos conservan el valor previo. */
export function mergeConfig(provider, previousEnc, incoming) {
  const c = CATALOG[provider];
  const prev = resolveConfig(provider, previousEnc);
  const next = { ...prev };
  for (const f of c.fields) {
    const val = incoming?.[f.key];
    if (val === undefined || val === null) continue;
    if (f.secret && (val === '••••••••' || val === '')) continue;
    next[f.key] = String(val).trim();
  }
  return next;
}

export function encryptConfig(config) { return encryptSecret(JSON.stringify(config)); }

export function missingRequired(provider, config) {
  const c = CATALOG[provider];
  return c.fields.filter(f => f.required && !config?.[f.key]).map(f => f.label);
}

export function oauthUrl(provider, baseUrl) {
  const env = OAUTH_ENV[provider];
  if (!env) return null;
  const id = process.env[env[0]], secret = process.env[env[1]];
  if (!id || !secret) return { configured: false, missing: env.filter(k => !process.env[k]) };
  const redirect = `${baseUrl}/api/oauth/${provider}/callback`;
  const state = randomToken(16);
  let url = '';
  if (provider === 'google_oauth') {
    const p = new URLSearchParams({ client_id: id, redirect_uri: process.env.GOOGLE_REDIRECT_URI || redirect, response_type: 'code', scope: 'openid email profile', state, access_type: 'offline', prompt: 'consent' });
    url = `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
  } else if (provider === 'google_ads') {
    const p = new URLSearchParams({ client_id: id, redirect_uri: redirect, response_type: 'code', scope: 'https://www.googleapis.com/auth/adwords', state, access_type: 'offline', prompt: 'consent' });
    url = `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
  } else if (provider === 'meta' || provider === 'instagram') {
    const p = new URLSearchParams({ client_id: id, redirect_uri: redirect, state, response_type: 'code', scope: (CATALOG[provider].oauthScopes || []).join(',') });
    url = `https://www.facebook.com/v21.0/dialog/oauth?${p}`;
  } else if (provider === 'tiktok') {
    const p = new URLSearchParams({ app_id: id, state, redirect_uri: redirect });
    url = `https://business-api.tiktok.com/portal/auth?${p}`;
  }
  return { configured: true, url, state, redirect };
}

/* ---------------- Pruebas de conexión reales (cuando hay credenciales) ---------------- */
async function safeFetch(url, opts = {}, timeout = 9000) {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, { ...opts, signal: ctrl.signal });
    const text = await res.text(); let data; try { data = JSON.parse(text); } catch { data = text; }
    return { ok: res.ok, status: res.status, data };
  } catch (e) { return { ok: false, status: 0, data: String(e?.message || e) }; }
  finally { clearTimeout(t); }
}

export async function testConnection(provider, config) {
  const missing = missingRequired(provider, config);
  const hasAny = Object.values(config || {}).some(v => v && String(v).trim());
  if (!hasAny) return { ok: true, mode: 'demo', message: 'Modo demo activo: el puerto está listo y responderá con datos simulados. Agrega credenciales para conectar en vivo.' };
  if (provider === 'whatsapp') {
    if (!config.access_token || !config.phone_number_id) return { ok: false, mode: 'live', message: 'Faltan Access token o Phone number ID.' };
    const r = await safeFetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(config.phone_number_id)}?fields=display_phone_number,verified_name&access_token=${encodeURIComponent(config.access_token)}`);
    return r.ok ? { ok: true, mode: 'live', message: `WhatsApp conectado: ${r.data.display_phone_number || r.data.verified_name || 'cuenta verificada'}.`, details: r.data } : { ok: false, mode: 'live', message: `Meta respondió ${r.status}: ${r.data?.error?.message || r.data}` };
  }
  if (provider === 'meta' || provider === 'instagram') {
    const token = config.page_access_token || config.access_token;
    if (!token) return { ok: false, mode: 'live', message: 'Falta el access token de página.' };
    const r = await safeFetch(`https://graph.facebook.com/v21.0/me?fields=id,name&access_token=${encodeURIComponent(token)}`);
    return r.ok ? { ok: true, mode: 'live', message: `Meta conectado: ${r.data.name || r.data.id}.`, details: r.data } : { ok: false, mode: 'live', message: `Meta respondió ${r.status}: ${r.data?.error?.message || r.data}` };
  }
  if (provider === 'twilio') {
    if (!config.account_sid || !config.auth_token) return { ok: false, mode: 'live', message: 'Faltan Account SID o Auth Token.' };
    const auth = Buffer.from(`${config.account_sid}:${config.auth_token}`).toString('base64');
    const r = await safeFetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(config.account_sid)}.json`, { headers: { Authorization: `Basic ${auth}` } });
    return r.ok ? { ok: true, mode: 'live', message: `Twilio conectado: ${r.data.friendly_name || config.account_sid}.`, details: { friendly_name: r.data.friendly_name, status: r.data.status } } : { ok: false, mode: 'live', message: `Twilio respondió ${r.status}: ${r.data?.message || r.data}` };
  }
  if (provider === 'openrouter') {
    if (!config.api_key) return { ok: false, mode: 'live', message: 'Falta API Key.' };
    const r = await safeFetch('https://openrouter.ai/api/v1/key', { headers: { Authorization: `Bearer ${config.api_key}` } });
    return r.ok ? { ok: true, mode: 'live', message: 'OpenRouter conectado. Créditos y modelos disponibles.', details: r.data?.data } : { ok: false, mode: 'live', message: `OpenRouter respondió ${r.status}: ${r.data?.error?.message || r.data}` };
  }
  if (provider === 'email') {
    if (config.provider === 'smtp' || config.smtp_host) { return { ok: true, mode: 'live', message: 'Configuración SMTP guardada. El envío real se valida al enviar el primer correo.' }; }
    if (!config.api_key) return { ok: false, mode: 'live', message: 'Falta API Key de Resend.' };
    const r = await safeFetch('https://api.resend.com/domains', { headers: { Authorization: `Bearer ${config.api_key}` } });
    return r.ok ? { ok: true, mode: 'live', message: 'Resend conectado.', details: r.data } : { ok: false, mode: 'live', message: `Resend respondió ${r.status}: ${r.data?.message || r.data}` };
  }
  if (provider === 'google_oauth' || provider === 'google_ads' || provider === 'tiktok' || provider === 'portals' || provider === 'webhooks') {
    if (missing.length) return { ok: false, mode: 'live', message: `Faltan campos: ${missing.join(', ')}` };
    return { ok: true, mode: 'live', message: provider.startsWith('google') || provider === 'tiktok' ? 'Credenciales guardadas. Completa el flujo OAuth para obtener el token de acceso.' : 'Credenciales guardadas y cifradas. Webhook listo para recibir eventos.' };
  }
  return { ok: true, mode: 'live', message: 'Configuración guardada.' };
}

/** Envío de WhatsApp (real si hay token; demo en caso contrario). */
export async function sendWhatsApp(config, to, body) {
  if (!config?.access_token || !config?.phone_number_id) return { demo: true, id: 'demo-' + randomToken(4) };
  const r = await safeFetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(config.phone_number_id)}/messages`, {
    method: 'POST', headers: { Authorization: `Bearer ${config.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to: String(to).replace(/[^\d]/g, ''), type: 'text', text: { body } }),
  });
  return r.ok ? { demo: false, id: r.data?.messages?.[0]?.id } : { demo: false, error: r.data?.error?.message || `HTTP ${r.status}` };
}

/** Envío de correo (Resend o SMTP vía nodemailer si está instalado). */
export async function sendEmail(config, { to, subject, text, html }) {
  if (!config || (!config.api_key && !config.smtp_host)) return { demo: true, id: 'demo-' + randomToken(4) };
  if ((config.provider === 'smtp' || config.smtp_host) && config.smtp_host) {
    try {
      const nodemailer = await import('nodemailer');
      const transport = nodemailer.createTransport({ host: config.smtp_host, port: Number(config.smtp_port) || 587, secure: Number(config.smtp_port) === 465, auth: config.smtp_user ? { user: config.smtp_user, pass: config.smtp_pass } : undefined });
      const info = await transport.sendMail({ from: config.from_email || config.smtp_user, to, subject, text, html });
      return { demo: false, id: info.messageId };
    } catch (e) { return { demo: false, error: String(e?.message || e) }; }
  }
  const r = await safeFetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${config.api_key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: config.from_email || 'CRM Tayco <onboarding@resend.dev>', to: Array.isArray(to) ? to : [to], subject, text, html }) });
  return r.ok ? { demo: false, id: r.data?.id } : { demo: false, error: r.data?.message || `HTTP ${r.status}` };
}

/** Chat IA (OpenRouter real o respuesta demo determinista). */
export async function aiChat(config, messages, { premium = false } = {}) {
  if (!config?.api_key) return { demo: true, content: demoAiReply(messages) };
  const model = premium ? (config.premium_model || config.model || 'openai/gpt-4o-mini') : (config.model || 'openai/gpt-4o-mini');
  const r = await safeFetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST', headers: { Authorization: `Bearer ${config.api_key}`, 'Content-Type': 'application/json', 'HTTP-Referer': 'https://tayco-crm.up.railway.app', 'X-Title': 'Tayco CRM' },
    body: JSON.stringify({ model, messages, max_tokens: 220, temperature: 0.3 }),
  }, 20000);
  return r.ok ? { demo: false, content: r.data?.choices?.[0]?.message?.content || '', usage: r.data?.usage, model } : { demo: false, error: r.data?.error?.message || `HTTP ${r.status}` };
}

function demoAiReply(messages) {
  const last = String(messages?.[messages.length - 1]?.content || '').toLowerCase();
  if (last.includes('brochure') || last.includes('precio') || last.includes('información')) return '¡Hola! Gracias por escribir a El Condado. Te comparto el brochure oficial y los precios actualizados. ¿Lo buscas para vivir o para invertir?';
  if (last.includes('visita') || last.includes('agendar')) return '¡Claro! Tengo disponibilidad esta semana para una visita a El Condado. ¿Te acomoda jueves o sábado por la mañana?';
  if (last.includes('crédito') || last.includes('credito')) return 'Sí, trabajamos con crédito bancario y opciones de pago a plazos. ¿Ya tienes precalificación o te gustaría que te orientemos?';
  return '¡Gracias por tu mensaje! En El Condado tenemos casas y lotes disponibles. ¿Buscas una opción para vivir o para invertir?';
}

export async function exchangeOAuth(provider, code, redirect) {
  const env = OAUTH_ENV[provider]; const id = process.env[env[0]], secret = process.env[env[1]];
  if (provider === 'google_oauth' || provider === 'google_ads') {
    const r = await safeFetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code, client_id: id, client_secret: secret, redirect_uri: redirect, grant_type: 'authorization_code' }).toString() });
    if (!r.ok) throw new Error(r.data?.error_description || `Google ${r.status}`);
    let label = 'Google conectado';
    if (provider === 'google_oauth' && r.data.access_token) {
      const u = await safeFetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: `Bearer ${r.data.access_token}` } });
      if (u.ok && u.data?.email) label = `Google · ${u.data.email}`;
    }
    return { config: { access_token: r.data.access_token, refresh_token: r.data.refresh_token, client_id: id, client_secret: secret, redirect_uri: redirect }, label };
  }
  if (provider === 'meta' || provider === 'instagram') {
    const r = await safeFetch(`https://graph.facebook.com/v21.0/oauth/access_token?${new URLSearchParams({ client_id: id, client_secret: secret, redirect_uri: redirect, code }).toString()}`);
    if (!r.ok) throw new Error(r.data?.error?.message || `Meta ${r.status}`);
    const me = await safeFetch(`https://graph.facebook.com/v21.0/me?fields=id,name&access_token=${encodeURIComponent(r.data.access_token)}`);
    return { config: { access_token: r.data.access_token, account_name: me.data?.name }, label: `Meta · ${me.data?.name || 'cuenta conectada'}` };
  }
  if (provider === 'tiktok') {
    const r = await safeFetch('https://business-api.tiktok.com/open_api/v1.3/oauth2/access_token/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ app_id: id, secret, auth_code: code }) });
    if (!r.ok || r.data?.code) throw new Error(r.data?.message || `TikTok ${r.status}`);
    return { config: { access_token: r.data?.data?.access_token, advertiser_id: r.data?.data?.advertiser_ids?.[0] }, label: 'TikTok Ads conectado' };
  }
  throw new Error('Proveedor OAuth no soportado');
}
