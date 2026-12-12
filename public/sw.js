// Service worker simple (prototipo): network-first con respaldo en cachÃ© para funcionamiento offline.
const CACHE = 'vantia-v16'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      try {
        const res = await fetch(e.request)
        if (res.ok && new URL(e.request.url).origin === location.origin) void cache.put(e.request, res.clone())
        return res
      } catch {
        return (await cache.match(e.request)) || (await cache.match('/'))
      }
    })
  )
})
