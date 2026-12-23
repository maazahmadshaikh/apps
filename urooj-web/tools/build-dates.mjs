// Writes src/dateNames.json: month and weekday names, and the order of the parts, for the languages whose dates Chrome
// and Edge don't carry (they print "M02 25, Thu" or fall back to English). Taken from CLDR through Node's full ICU.
// Usage: node tools/build-dates.mjs
import { writeFileSync } from 'node:fs'

const LANGS = ['kk', 'uz', 'az', 'bs', 'so', 'ha', 'sq', 'ps', 'pa-Arab']
const SETS = {
  'long long year': { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
  'long long': { weekday: 'long', day: 'numeric', month: 'long' },
  'short short': { weekday: 'short', day: 'numeric', month: 'short' },
  'long year': { month: 'long', year: 'numeric' },
  short: { weekday: 'short' },
  narrow: { weekday: 'narrow' },
}
const URDU = {
  'long long year': '{w}، {d} {m}، {y}', 'long long': '{w}، {d} {m}', 'short short': '{w}، {d} {m}', 'long year': '{m} {y}',
  short: '{w}', narrow: '{w}',
}
const out = {}
for (const lang of LANGS) {
  out[lang] = {}
  for (const [name, options] of Object.entries(SETS)) {
    const f = new Intl.DateTimeFormat(lang, { calendar: 'gregory', numberingSystem: 'latn', timeZone: 'UTC', ...options })
    const part = (ms, type) => f.formatToParts(ms).find((p) => p.type === type)?.value.replace(/^مئ$/, 'مئی')
    const pattern = f.formatToParts(Date.UTC(2027, 1, 25)).map((p) =>
      p.type === 'weekday' ? '{w}' : p.type === 'day' ? '{d}' : p.type === 'month' ? '{m}' : p.type === 'year' ? '{y}' : p.type === 'era' ? '' : p.value).join('').trim()
    // Hausa puts the day first when the year is there; CLDR has no pattern of its own for the shorter ones.
    // Shahmukhi has names but only a generic order: written as Urdu is. Pashto takes the Arabic comma.
    const own = lang === 'ha' && options.day && !options.year ? '{w} {d} {m}'
      : lang === 'pa-Arab' ? URDU[name]
        : lang === 'ps' ? pattern.replace(', ', '، ') : pattern
    out[lang][name] = {
      pattern: own,
      ...(options.month && { m: Array.from({ length: 12 }, (_, i) => part(Date.UTC(2027, i, 15), 'month')) }),
      // 3 January 2027 is a Sunday.
      ...(options.weekday && { w: Array.from({ length: 7 }, (_, i) => part(Date.UTC(2027, 0, 3 + i), 'weekday')) }),
    }
  }
}
// CLDR's one-letter weekdays are digits in Azerbaijani and English letters in Pashto and Shahmukhi. Pashto's full names
// are too wide for a narrow column.
for (const lang of ['az', 'pa-Arab']) out[lang].narrow = out[lang].short
out.ps.narrow = { pattern: '{w}', w: out.ps.short.w.map((d) => d[0]) }
writeFileSync(new URL('../src/dateNames.json', import.meta.url), JSON.stringify(out, null, 1) + '\n')
