// Writes public/i18n/<lang>.json from the app's Localizable.xcstrings, keeping only the keys the web app uses (every
// string literal in src/ that is a key in the catalogue). Translations are the apps' own, already reviewed; the web
// app adds no new strings without a translation round. Run: node tools/build-strings.mjs <path/to/Localizable.xcstrings>
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

export const LANGUAGES = ['en', 'ar', 'ur', 'hi', 'fa', 'tr', 'id', 'ms', 'fr', 'es', 'pt-BR', 'de', 'it', 'nl', 'ru',
  'zh-Hans', 'zh-Hant', 'ja', 'ko', 'bn', 'pa-Arab', 'ta', 'ml', 'gu', 'sw', 'so', 'ha', 'uz', 'kk', 'az', 'bs', 'sq', 'ps']

const catalogue = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const files = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]))
const literals = new Set()
for (const file of files('src').filter((f) => /\.(ts|tsx)$/.test(f))) {
  const text = readFileSync(file, 'utf8')
  for (const m of text.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) {
    const raw = m[1] ?? m[2]
    literals.add(raw.replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\\\/g, '\\'))
  }
}
// Strings only the web app has (tools/web-strings.json): { key: { lang: value } }, English being the key itself.
const web = JSON.parse(readFileSync(new URL('./web-strings.json', import.meta.url), 'utf8'))
delete web._note
for (const [key, values] of Object.entries(web)) {
  if (key in catalogue.strings) throw new Error(`web string already in the catalogue: ${key}`)
  catalogue.strings[key] = { localizations: Object.fromEntries(Object.entries(values).map(([l, v]) => [l, { stringUnit: { value: v } }])) }
}
// Corrections from ChatGPT's review of every language (22 Dec 2026), and all of Traditional Chinese, which the catalogue
// does not have yet: tools/translations/<lang>.json, { key: value or { plural form: value } }.
const reviewed = Object.fromEntries(LANGUAGES.filter((l) => existsSync(new URL(`./translations/${l}.json`, import.meta.url)))
  .map((l) => [l, JSON.parse(readFileSync(new URL(`./translations/${l}.json`, import.meta.url), 'utf8'))]))
const used = [...literals].filter((k) => k && k in catalogue.strings).sort()

function unitValue(loc) {
  if (loc?.stringUnit) return loc.stringUnit.value
  const plural = loc?.variations?.plural
  if (plural) return Object.fromEntries(Object.entries(plural).map(([k, v]) => [k, v.stringUnit.value]))
  return undefined
}

mkdirSync('public/i18n', { recursive: true })
const missing = {}
for (const lang of LANGUAGES) {
  const out = {}
  for (const key of used) {
    const value = reviewed[lang]?.[key] ?? unitValue(catalogue.strings[key].localizations?.[lang])
    if (value !== undefined) out[key] = value
    else if (lang === 'en') out[key] = key
    else (missing[lang] ??= []).push(key)
  }
  writeFileSync(`public/i18n/${lang}.json`, JSON.stringify(out))
}
console.log(`${used.length} keys used, ${LANGUAGES.length} languages`)
for (const [lang, keys] of Object.entries(missing)) console.log(`  ${lang}: ${keys.length} untranslated (shown in English):`, keys.slice(0, 5))
