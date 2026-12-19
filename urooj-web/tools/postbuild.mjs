// After `vite build`: lists every built file for the service worker to keep offline, and stamps its cache version.
import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { createHash } from 'node:crypto'
const dist = 'dist'
const files = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]))
const all = files(dist).map((f) => relative(dist, f)).filter((f) => !['sw.js', 'precache.json'].includes(f)).sort()
// The city list is large and only needed for search: cached when first used, not up front.
const precache = all.filter((f) => f !== 'data/cities.json').map((f) => `./${f}`)
writeFileSync(join(dist, 'precache.json'), JSON.stringify(precache))
const hash = createHash('sha256')
for (const f of all) hash.update(f).update(readFileSync(join(dist, f)))
const sw = readFileSync(join(dist, 'sw.js'), 'utf8').replace('__BUILD__', hash.digest('hex').slice(0, 12))
writeFileSync(join(dist, 'sw.js'), sw)
console.log(`precache: ${precache.length} files`)
