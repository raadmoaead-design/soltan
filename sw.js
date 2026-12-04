const CACHE = 'sultan-v3';
const SHELL = ['./', 'index.html', 'admin-live.html', 'manifest-customer.json', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function put(req, res) {
  if (res && (res.ok || res.type === 'opaque')) {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => null);
  }
  return res;
}

function networkFirst(req, fallback) {
  return fetch(req)
    .then((res) => put(req, res))
    .catch(() => caches.match(req).then((m) => m || (fallback ? caches.match(fallback) : Response.error())));
}

function cacheFirst(req) {
  return caches.match(req).then((m) => m || fetch(req).then((res) => put(req, res)));
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // صفحات الموقع: الإنترنت أولاً (عشان التحديثات توصل فوراً)، وإذا انقطع بنعرض آخر نسخة محفوظة
  if (url.origin === self.location.origin) {
    e.respondWith(networkFirst(req, req.mode === 'navigate' ? 'index.html' : null));
    return;
  }

  // مكتبة التطبيق والخطوط: تتحفظ عشان يفتح بدون إنترنت
  if (url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(cacheFirst(req));
    return;
  }

  if (url.hostname.endsWith('.supabase.co')) {
    // صور التصاميم العامة
    if (url.pathname.startsWith('/storage/v1/object/public/designs/')) {
      e.respondWith(cacheFirst(req));
      return;
    }
    // قائمة التصاميم فقط (بيانات عامة). باقي البيانات الخاصة ما بتنحفظ أبداً.
    if (url.pathname === '/rest/v1/designs') {
      e.respondWith(networkFirst(req, null));
      return;
    }
  }
});
