// Offline-Cache für den Ioniq Laderechner
const CACHE = 'ioniq-laden-v54';
const ASSETS = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'qrcode.js', 'obd.js', 'obd.css', 'layout.js', 'layout.css', 'strecke.js', 'route/index.html', 'route/route.js', 'route/route.css'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network-first: Updates kommen sofort an, offline greift der Cache
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // Nur eigene App-Dateien cachen – Google-Sheet-Anfragen gehen direkt ins Netz
  if (new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html')))
  );
});
