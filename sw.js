// Offline cache for "הכסף שלי". Bump VERSION whenever index.html changes so phones pick up the update.
const VERSION = 'v1.4.2';
const CACHE = 'hakesef-' + VERSION;
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('hakesef-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  // Android share sheet -> "הכסף שלי": keep the shared Max file and open the import screen
  if (req.method === 'POST' && new URL(req.url).pathname.endsWith('/share-import')) {
    e.respondWith((async () => {
      try {
        const f = (await req.formData()).get('file');
        if (f && f.size) {
          const c = await caches.open('share-inbox');
          await c.put(new URL('./shared-file', self.registration.scope).href, new Response(f, { headers: { 'x-name': encodeURIComponent(f.name || 'max.xlsx') } }));
        }
      } catch (_) {}
      return Response.redirect(new URL('./?share=1', self.registration.scope).href, 303);
    })());
    return;
  }
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    // Try the network for fresh app code, fall back to the cached copy when offline.
    e.respondWith(
      fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); }
        return res;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req)));
});
