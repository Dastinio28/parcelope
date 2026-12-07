/* Service worker : précache versionné, même origine uniquement. */
const VERSION = '__VERSION__';
const CACHE = 'game-' + VERSION;
const URLS = __URLS__;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(URLS.map((u) => new Request(u, { cache: 'reload' })))));
});
self.addEventListener('message', (e) => {
  if (e.origin && e.origin !== self.location.origin) return;
  if (e.data === 'skipWaiting') self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('game-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // jamais de réponse tierce en cache
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.ok && res.type === 'basic' && URLS.includes(url.pathname)) {
          const c = await caches.open(CACHE);
          c.put(url.pathname === '/' ? '/' : url.pathname, res.clone());
        }
        return res;
      } catch {
        const c = await caches.open(CACHE);
        return (await c.match(url.pathname)) || (await c.match('/'));
      }
    })());
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok && res.type === 'basic' && url.pathname.startsWith('/assets/')) c.put(req, res.clone());
    return res;
  })());
});
