// Ubah angka versi (mis. v6 -> v7) setiap kali Anda upload pembaruan ke GitHub
const CACHE_NAME = 'absenku-pro-v6';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.json'
];

// 1. INSTALL: Simpan aset inti & langsung siapkan versi baru (auto-update)
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  // Langsung aktifkan Service Worker baru tanpa menunggu tab lama ditutup
  self.skipWaiting();
});

// 2. ACTIVATE: Hapus seluruh cache versi lama & ambil alih semua tab terbuka
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((name) => caches.delete(name))
        );
      })
      .then(() => self.clients.claim())
  );
});

// 3. MESSAGE: Tetap mendukung pemicu manual dari tombol "Update Aplikasi" di index.html
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// 4. FETCH: Strategi Network-First
// Selalu ambil versi terbaru dari server terlebih dahulu; simpan salinan ke cache;
// jika perangkat sedang offline / jaringan gagal, gunakan salinan terakhir dari cache.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  // Abaikan request lintas domain (Firebase, CDN Tailwind, Leaflet, dll.)
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        return caches.match(event.request).then((cachedResponse) => {
          // Jika halaman navigasi offline, fallback ke index.html di cache
          if (cachedResponse) return cachedResponse;
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return Response.error();
        });
      })
  );
});
