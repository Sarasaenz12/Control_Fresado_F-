// Primero la red; sin conexión, lo último que se guardó. Solo guarda la página: nunca lo que responde el servidor.
const CACHE = 'vantia-catalogo-v1'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      try {
        const res = await fetch(e.request)
        if (res.ok) void cache.put(e.request, res.clone())
        return res
      } catch {
        return (await cache.match(e.request)) || (await cache.match('/')) || Response.error()
      }
    }),
  )
})
