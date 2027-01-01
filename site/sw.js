/* Series of Tubes service worker: makes the game installable and playable offline.
   The page always comes from the network when there is one, so a new release shows up on the
   next visit; everything else is served from the cache and refreshed in the background. */
const CACHE = 'sot-__VERSION__';
const CORE = ['/', '/index.html', '/site.webmanifest', '/favicon.svg', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', '/i18n/it.js?v=__VERSION__', '/i18n/pt.js?v=__VERSION__', '/i18n/fr.js?v=__VERSION__', '/i18n/es.js?v=__VERSION__', '/i18n/de.js?v=__VERSION__', '/i18n/ja.js?v=__VERSION__', '/i18n/ko.js?v=__VERSION__', '/i18n/zh.js?v=__VERSION__', '/fonts/nunito-latin.woff2', '/fonts/baloo-2-latin.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('sot-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // The update check must always ask the network, and so must the authority's bans (the game keeps its own copy).
  if (url.origin === location.origin && (url.pathname === '/version.json' || /^\/federation\/authority\.json$/.test(url.pathname))) return;
  if (req.mode === 'navigate') {
    // Only the game page itself, when it came back fine, becomes the offline copy: a 404 page, a text file or an
    // outage page opened by mistake must never replace it.
    const page = url.origin === location.origin && (url.pathname === '/' || url.pathname === '/index.html');
    e.respondWith(fetch(req).then((r) => {
      if (page && r.ok && r.type === 'basic') { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put('/', copy))); }
      return r;
    }).catch(() => caches.match('/').then((r) => r || caches.match('/index.html'))));
    return;
  }
  const local = url.origin === location.origin;
  if (!local) return;
  // Weekly puzzles, scenarios and Architect runs are published between releases: ask the network first, and keep a copy for offline.
  if (local && (url.pathname.startsWith('/puzzles/weekly/') || url.pathname.startsWith('/scenarios/weekly/') || url.pathname.startsWith('/architect/weekly/'))) {
    e.respondWith(fetch(req).then((r) => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy))); } return r; })
      .catch(() => caches.match(req).then((r) => r || Response.error())));
    return;
  }
  // The refresh in the background is kept alive until it is stored (waitUntil), or a phone may end the worker first.
  e.respondWith(caches.open(CACHE).then((c) => c.match(req).then((hit) => {
    const net = fetch(req).then((r) => { if (r && (r.ok || r.type === 'opaque')) return c.put(req, r.clone()).then(() => r, () => r); return r; }).catch(() => hit);
    e.waitUntil(net.catch(() => {}));
    return hit || net;
  })));
});
