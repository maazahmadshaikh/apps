// Copies the apps' guides (8 guides x 19 languages, already reviewed) into public/guides/<guide>.<lang>.json,
// unchanged apart from whitespace. Run: node tools/build-guides.mjs <path/to/Common/Resources>
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const src = process.argv[2]
const out = 'public/guides'
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
const langs = {}
let bytes = 0
for (const f of readdirSync(src).filter((f) => /_guide(\.[A-Za-z-]+)?\.json$/.test(f)).sort()) {
  const [, guide, lang = 'en'] = f.match(/^(\w+_guide)(?:\.([A-Za-z-]+))?\.json$/)
  const text = JSON.stringify(JSON.parse(readFileSync(join(src, f), 'utf8')))
  writeFileSync(join(out, `${guide}.${lang}.json`), text)
  bytes += text.length
  ;(langs[guide] ??= []).push(lang)
}
const counts = Object.values(langs).map((l) => l.length)
writeFileSync(join(out, 'index.json'), JSON.stringify(Object.fromEntries(Object.entries(langs).map(([g, l]) => [g, l.sort()]))))
console.log(`${Object.keys(langs).length} guides, ${Math.min(...counts)}-${Math.max(...counts)} languages each, ${(bytes / 1e6).toFixed(1)} MB`)
