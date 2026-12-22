// Urooj web: keeps the app, its strings and the city list for offline use. Nothing else is fetched or sent.
const VERSION = '50a92a3ffbb5'
const CACHE = `urooj-${VERSION}`

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    const res = await fetch('./precache.json', { cache: 'no-store' })
    const files = res.ok ? await res.json() : []
    await cache.addAll(['./', ...files])
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('urooj-') && key !== CACHE) await caches.delete(key)
    await self.clients.claim()
  })())
})

// Same-origin GETs: cache first, then network (and keep a copy). The page itself: network first, cache when offline.
self.addEventListener('fetch', (event) => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin) return
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(() => caches.match('./', { ignoreVary: true })))
    return
  }
  event.respondWith((async () => {
    // ignoreVary: module scripts carry an Origin header that the precached copies were fetched without.
    const hit = await caches.match(req, { ignoreVary: true })
    if (hit) return hit
    const res = await fetch(req)
    if (res.ok) (await caches.open(CACHE)).put(req, res.clone())
    return res
  })())
})
