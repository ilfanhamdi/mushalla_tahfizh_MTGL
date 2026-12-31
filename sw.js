/* ==========================================================================
   Tahfizh Labuang — Service Worker (Network-First)
   Selalu mengambil versi terbaru dari server saat online sehingga perubahan
   di web app OTOMATIS langsung muncul di aplikasi PWA yang sudah di-install.
   ========================================================================== */

const CACHE_NAME = 'tahfizh-labuang-v7';
const CORE_ASSETS = [
  './',
  './index.html',
  './dashboard.html',
  './absen.html',
  './setoran.html',
  './rombel.html',
  './rafor.html',
  './dashboard_admin.html',
  './santri_admin.html',
  './rombel_admin.html',
  './target_admin.html',
  './assets/styles.css',
  './assets/app.js',
  './assets/quran.js',
  './assets/diorama.js',
  './assets/logo.svg',
  './assets/icon.svg',
  './manifest.json'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Network-first: selalu cek update terbaru dari server, fallback cache jika offline
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
