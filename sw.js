// オフラインでも開けるようにする。ネットワークを優先し、つながらないときだけ保存した分を返す。
const CACHE = 'granblueguide-v1';
const V = '3.0';
const FILES = [
  './', 'index.html', 'daily.html', 'multi.html', 'items.html', 'version.json', `manifest.webmanifest?v=${V}`,
  `style.css?v=${V}`, `app.js?v=${V}`, `guide.js?v=${V}`, `data.js?v=${V}`, `lists.js?v=${V}`, `version-history.js?v=${V}`,
  `icon.svg?v=${V}`, `apple-touch-icon.png?v=${V}`, `icon-192.png?v=${V}`, `icon-512.png?v=${V}`, `icon-maskable-512.png?v=${V}`,
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('granblueguide-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // navigate のリクエストは init 付きで作り直せないので、URL から作る
  const fresh = req.mode === 'navigate' ? new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(req, { cache: 'no-cache' });
  e.respondWith(fetch(fresh).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true })));
});
