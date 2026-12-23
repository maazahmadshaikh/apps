// Urooj web: keeps the app, its strings and the city list for offline use. Nothing else is fetched or sent.
const VERSION = 'be2d4bf39403'
const CACHE = `urooj-${VERSION}`

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    const res = await fetch('./precache.json', { cache: 'no-store' })
    if (!res.ok) throw new Error('precache.json')
    const list = await res.clone().json()
    // Past the browser's own cache, which can still hold the files of the version before.
    await cache.addAll(['./', ...list.files].map((f) => new Request(f, { cache: 'reload' })))
    // A page from one version with the scripts of another would open blank offline: leave the old version in place
    // and let the browser try again on a later visit.
    const page = await (await cache.match('./')).text()
    if (!list.files.filter((f) => f.endsWith('.js')).every((f) => page.includes(f))) throw new Error('mixed versions')
    await cache.put('./precache.json', res)
    await self.skipWaiting()
  })())
})

const listOf = async (cache) => (await cache.match('./precache.json'))?.json().catch(() => null)

/** Marks an older copy kept for lack of a connection, so the next request tries for the current file first. */
const STALE = 'x-urooj-stale'
function marked(res) {
  const headers = new Headers(res.headers)
  headers.set(STALE, '1')
  return new Response(res.body, { status: 200, headers })
}

/** Moves what was opened and kept for offline use (the Quran, guides, city list) into this version's cache. */
async function carryOver(old) {
  const cache = await caches.open(CACHE)
  const { files, kept } = await listOf(cache)
  const before = (await listOf(old))?.kept ?? {}
  await Promise.all((await old.keys()).map(async (req) => {
    const f = './' + req.url.slice(self.registration.scope.length)
    if (files.includes(f) || !kept[f] || (await cache.match(req, { ignoreVary: true }))) return
    // The same file as before: keep it. Changed, or from before hashes were listed: fetch it, or keep it when offline.
    const copy = await old.match(req, { ignoreVary: true })
    const changed = kept[f] !== before[f] || copy.headers.has(STALE)
    const fresh = changed && (await fetch(new Request(req.url, { cache: 'reload' })).catch(() => null))
    await cache.put(req.url, fresh && fresh.ok ? fresh : changed ? marked(copy) : copy)
  }))
}

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (!key.startsWith('urooj-') || key === CACHE) continue
      await carryOver(await caches.open(key)).catch(() => {})
      await caches.delete(key)
    }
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
    if (hit && !hit.headers.has(STALE)) return hit
    const res = await (hit ? fetch(req, { cache: 'reload' }).catch(() => null) : fetch(req))
    if (hit && !res?.ok) return hit
    if (res.ok) (await caches.open(CACHE)).put(req, res.clone())
    return res
  })())
})
