// After `vite build`: lists every built file for the service worker to keep offline, and stamps its cache version.
import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { createHash } from 'node:crypto'
const dist = 'dist'
const files = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]))
const all = files(dist).map((f) => relative(dist, f)).filter((f) => !['sw.js', 'precache.json'].includes(f)).sort()
// The city list is large and only needed for search, and the 1024 px icon only for installing and store packages:
// both are cached when first used, not up front.
const later = new Set(['data/cities.json', 'icons/icon-1024.png'])
// The guides (8 MB in 19 languages) and the Quran files (4 MB) are kept when first opened.
const precache = all.filter((f) => !later.has(f) && !(f.startsWith('guides/') && f !== 'guides/index.json') && !f.startsWith('quran/')).map((f) => `./${f}`)
// Their contents' hashes tell a new version which of the kept copies are still good (public/sw.js).
const now = new Set(precache)
const kept = Object.fromEntries(all.map((f) => `./${f}`).filter((f) => !now.has(f))
  .map((f) => [f, createHash('sha256').update(readFileSync(join(dist, f))).digest('hex').slice(0, 12)]))
writeFileSync(join(dist, 'precache.json'), JSON.stringify({ files: precache, kept }))
const hash = createHash('sha256')
for (const f of all) hash.update(f).update(readFileSync(join(dist, f)))
const sw = readFileSync(join(dist, 'sw.js'), 'utf8').replace('__BUILD__', hash.digest('hex').slice(0, 12))
writeFileSync(join(dist, 'sw.js'), sw)
console.log(`precache: ${precache.length} files`)
