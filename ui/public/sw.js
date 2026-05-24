// Killer Service Worker — 좀비 SW 즉시 살처분
// 모든 캐시 폭파 → 자기 자신 unregister → 최신 컨텐츠로 대체
self.addEventListener('install', (e) => {
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => caches.delete(cacheName))
      );
    }).then(() => {
      self.registration.unregister();
      self.clients.claim();
    })
  );
});
