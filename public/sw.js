/* Tayco CRM — Service Worker (PWA)
 * - Nunca cachea /api/ (siempre red).
 * - Navegación: network-first con fallback a index.html cacheado.
 * - Assets same-origin: cache-first + runtime cache.
 */
const CACHE_VERSION = 'tayco-crm-v1';
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;
const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-512.png',
  '/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => Promise.all(SHELL_ASSETS.map((url) => cache.add(url).catch(() => null))))
      .catch(() => null)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL_CACHE && k !== RUNTIME_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return; // no interceptar mutaciones ni requests no-GET
  let url;
  try { url = new URL(req.url); } catch { return; }
  if (url.origin !== self.location.origin) return; // solo same-origin
  if (url.pathname.startsWith('/api/')) return; // API: network only, jamás cachear

  // Navegación (SPA con hash router): network-first y fallback al shell cacheado
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res && res.ok) {
          const copy = res.clone();
          event.waitUntil(caches.open(SHELL_CACHE).then((c) => c.put('/index.html', copy)).catch(() => null));
        }
        return res;
      } catch {
        const cached = await caches.match('/index.html');
        if (cached) return cached;
        const root = await caches.match('/');
        if (root) return root;
        return new Response('<h1>Tayco CRM</h1><p>Sin conexión. Vuelve a intentar cuando tengas red.</p>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
    })());
    return;
  }

  // Assets same-origin: cache-first + runtime cache
  event.respondWith((async () => {
    const cached = await caches.match(req);
    if (cached) return cached;
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === 'basic') {
        const copy = res.clone();
        event.waitUntil(caches.open(RUNTIME_CACHE).then((c) => c.put(req, copy)).catch(() => null));
      }
      return res;
    } catch {
      return cached || Response.error();
    }
  })());
});
