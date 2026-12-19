// Compares the web port with the Swift app's output for test/parity/cases.json.
// Usage: npx tsx tools/parity.ts <swift-out.json> [--write test/parity/expected.json.gz]
import { readFileSync } from 'node:fs'
import { schedule, moment, upcoming, qiblaBearing, rhumbLineBearing, qiblaDistanceKm, type DaySchedule } from '../src/core/calculator'
import { defaultSettings, type PrayerSettings } from '../src/core/settings'
import { fromWallTime } from '../src/core/tz'
import { hijriDate } from '../src/core/hijri'

type Json = any
const cases: Json = JSON.parse(readFileSync(new URL('../test/parity/cases.json', import.meta.url), 'utf8'))
const swift: Json = JSON.parse(readFileSync(process.argv[2]!, 'utf8'))

export function settingsFrom(v: Json): PrayerSettings {
  const d = defaultSettings()
  return { ...d, ...v, customMethod: { ...d.customMethod, ishaMinutes: null, maghribAngle: null, maghribMinutes: null, ...v.customMethod } }
}

function row(s: DaySchedule | null, pi: number, si: number, day: string): Json[] {
  if (!s) return [pi, si, day, null]
  const est = s.estimate === null ? null : s.estimate.kind === 'nearestPlace' ? `place:${s.estimate.latitude}` : `day:${s.estimate.dayKey}`
  return [pi, si, day, s.dayKey, ...s.times.map((t) => t.date), s.sunset, s.firstThirdOfTheNight, s.middleOfTheNight,
    s.lastThirdOfTheNight, s.imsak, s.duha, s.duhaPreferred, s.duhaEnd, s.asrPrimeStart, s.asrPrimeEnd, s.ishaTime,
    s.nextFajr, s.solarNoon, est, s.referenceDate]
}
const FIELDS = ['place', 'setting', 'day', 'dayKey', 'fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha', 'sunset', 'firstThird',
  'middle', 'lastThird', 'imsak', 'duha', 'duhaPreferred', 'duhaEnd', 'asrPrimeStart', 'asrPrimeEnd', 'ishaTime', 'nextFajr',
  'solarNoon', 'estimate', 'referenceDate']

const settings: PrayerSettings[] = cases.settings.map((c: Json) => settingsFrom(c.value))
const mismatches = new Map<string, Json[]>()
const note = (key: string, detail: Json) => {
  const list = mismatches.get(key) ?? []
  list.push(detail)
  mismatches.set(key, list)
}
const same = (a: Json, b: Json) => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 0.5 : a === b)

let i = 0
let compared = 0
const t0 = Date.now()
for (const [pi, p] of cases.places.entries()) {
  const loc = { name: p.name, latitude: p.latitude, longitude: p.longitude, timeZoneID: p.timeZoneID }
  for (const [si] of settings.entries()) {
    for (const day of p.dates as string[]) {
      const [y, m, d] = day.split('-').map(Number)
      const noon = fromWallTime(p.timeZoneID, y!, m!, d!, 12)
      const mine = row(schedule(noon, loc, settings[si]!), pi, si, day)
      const theirs = swift.rows[i++]
      compared++
      for (let f = 3; f < Math.max(mine.length, theirs.length); f++) {
        if (!same(mine[f], theirs[f])) {
          note(`${FIELDS[f]}`, { place: p.name, setting: cases.settings[si].label, day, web: mine[f], swift: theirs[f] })
        }
      }
    }
  }
}

// Hijri
let hi = 0
for (const h of swift.hijri) {
  const [pi, day, d1, m1, y1, d2, m2, y2] = h
  const p = cases.places[pi]
  const [y, m, d] = (day as string).split('-').map(Number)
  const noon = fromWallTime(p.timeZoneID, y!, m!, d!, 12)
  const a = hijriDate(noon, p.timeZoneID, 0)
  const b = hijriDate(noon, p.timeZoneID, -1, noon - 60)
  hi++
  if (a.day !== d1 || a.month !== m1 || a.year !== y1) note('hijri', { place: p.name, day, web: a, swift: [d1, m1, y1] })
  if (b.day !== d2 || b.month !== m2 || b.year !== y2) note('hijri-maghrib-offset', { place: p.name, day, web: b, swift: [d2, m2, y2] })
}

// Moments and upcoming
for (const mm of swift.moments) {
  const [pi, label, t, sm, sup] = mm
  const p = cases.places[pi]
  const loc = { name: p.name, latitude: p.latitude, longitude: p.longitude, timeZoneID: p.timeZoneID }
  const s = settingsFrom(cases.settings.find((c: Json) => c.label === label).value)
  const m = moment(t, loc, s)
  const mine = m ? [m.current.kind, m.current.date, m.next.kind, m.next.date, m.nextPrayer.kind, m.nextPrayer.date] : null
  if (JSON.stringify(mine) !== JSON.stringify(sm)) note('moment', { place: p.name, label, t, web: mine, swift: sm })
  const up = upcoming(t, 7, loc, s).map((u) => [u.kind, u.date, u.dayKey])
  if (JSON.stringify(up) !== JSON.stringify(sup)) note('upcoming', { place: p.name, label, t, web: up, swift: sup })
}

// Qibla
for (const [pi, p] of cases.places.entries()) {
  const loc = { name: p.name, latitude: p.latitude, longitude: p.longitude, timeZoneID: p.timeZoneID }
  const [gc, rl, km] = swift.qibla[pi]
  if (Math.abs(qiblaBearing(loc) - gc) > 1e-9) note('qibla', { place: p.name, web: qiblaBearing(loc), swift: gc })
  if (Math.abs(rhumbLineBearing(p.latitude, p.longitude) - rl) > 1e-9) note('qibla-rhumb', { place: p.name })
  if (Math.abs(qiblaDistanceKm(loc) - km) > 1e-6) note('qibla-km', { place: p.name })
}

console.log(`Compared ${compared} day schedules (${FIELDS.length - 3} fields each), ${hi} Hijri dates, ${swift.moments.length} moments, ${cases.places.length} Qibla bearings in ${((Date.now() - t0) / 1000).toFixed(0)} s`)
if (mismatches.size === 0) console.log('No mismatches.')
for (const [k, list] of mismatches) {
  console.log(`\n${k}: ${list.length} mismatches`)
  const byPlace = new Map<string, number>()
  for (const x of list) byPlace.set(`${x.place}|${x.setting ?? x.label ?? ''}`, (byPlace.get(`${x.place}|${x.setting ?? x.label ?? ''}`) ?? 0) + 1)
  console.log('  by place|setting:', [...byPlace].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([a, b]) => `${a}=${b}`).join(', '))
  for (const x of list.slice(0, 3)) console.log('  ', JSON.stringify(x))
}
process.exitCode = mismatches.size === 0 ? 0 : 1
