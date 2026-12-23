import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { schedule, moment, upcoming, qiblaBearing, type DaySchedule } from '../src/core/calculator'
import { defaultSettings, type PrayerSettings } from '../src/core/settings'
import { fromWallTime } from '../src/core/tz'
import { hijriDate } from '../src/core/hijri'

// A sample of the Swift app's own answers (tools/make-sample.mjs); the full check is tools/parity.ts.
const cases = JSON.parse(readFileSync(new URL('./parity/cases.json', import.meta.url), 'utf8'))
const expected = JSON.parse(readFileSync(new URL('./parity/expected-sample.json', import.meta.url), 'utf8'))

function settingsFrom(v: any): PrayerSettings {
  const d = defaultSettings()
  return { ...d, ...v, customMethod: { ...d.customMethod, ishaMinutes: null, maghribAngle: null, maghribMinutes: null, ...v.customMethod } }
}
const settings: PrayerSettings[] = cases.settings.map((c: any) => settingsFrom(c.value))
const place = (pi: number) => {
  const p = cases.places[pi]
  return { name: p.name, latitude: p.latitude, longitude: p.longitude, timeZoneID: p.timeZoneID }
}
// Zones whose rules differ between time-zone database versions: only the local-noon reference may differ there.
const tzSensitive = new Set(['Edmonton', 'Asuncion', 'Casablanca'])

function fields(s: DaySchedule | null): any[] {
  if (!s) return [null]
  const est = s.estimate === null ? null : s.estimate.kind === 'nearestPlace' ? `place:${s.estimate.latitude}` : `day:${s.estimate.dayKey}`
  return [s.dayKey, ...s.times.map((t) => t.date), s.sunset, s.firstThirdOfTheNight, s.middleOfTheNight, s.lastThirdOfTheNight,
    s.imsak, s.duha, s.duhaPreferred, s.duhaEnd, s.asrPrimeStart, s.asrPrimeEnd, s.ishaTime, s.nextFajr, s.solarNoon, est, s.referenceDate]
}

describe('same answers as the Urooj apps', () => {
  it(`day schedules (${expected.rows.length} sampled)`, () => {
    for (const row of expected.rows) {
      const [pi, si, day, ...want] = row
      const p = cases.places[pi]
      const [y, m, d] = (day as string).split('-').map(Number)
      const noon = fromWallTime(p.timeZoneID, y!, m!, d!, 12)
      const s = settings[si]!
      const got = fields(schedule(noon, place(pi), s))
      // Umm al-Qura's Isha in Ramadan is 120 minutes after Maghrib; the Swift app of this sample still had 90.
      if (s.method === 'ummAlQura' && hijriDate(noon, p.timeZoneID, s.hijriOffset).month === 9) for (const i of [6, 17]) if (want[i] !== null) want[i] += 30 * 60
      // The web app corrects the library's sunset where the sun only just sets, and so its estimates near polar day and
      // night (farNorth.test.ts). There, only days with sunrise and sunset of their own are compared, by their times.
      if (Math.abs(p.latitude) > 66) {
        if (want.length > 1 && want[19] === null && got.length > 1 && got[19] === null) expect(got.slice(0, 8), `${p.name} ${cases.settings[si].label} ${day}`).toEqual(want.slice(0, 8))
        continue
      }
      if (tzSensitive.has(p.name) && want.length > 1) { got.pop(); want.pop() }
      expect(got, `${p.name} ${cases.settings[si].label} ${day}`).toEqual(want)
    }
  })

  it('next prayer and upcoming times', () => {
    for (const [pi, label, t, m, up] of expected.moments) {
      if (Math.abs(cases.places[pi].latitude) > 66) continue
      const s = settingsFrom(cases.settings.find((c: any) => c.label === label).value)
      const mm = moment(t, place(pi), s)
      expect(mm ? [mm.current.kind, mm.current.date, mm.next.kind, mm.next.date, mm.nextPrayer.kind, mm.nextPrayer.date] : null).toEqual(m)
      expect(upcoming(t, 7, place(pi), s).map((u) => [u.kind, u.date, u.dayKey])).toEqual(up)
    }
  })

  it('Hijri dates', () => {
    for (const [pi, day, d1, m1, y1, d2, m2, y2] of expected.hijri) {
      const p = cases.places[pi]
      const [y, m, d] = (day as string).split('-').map(Number)
      const noon = fromWallTime(p.timeZoneID, y!, m!, d!, 12)
      expect(hijriDate(noon, p.timeZoneID)).toEqual({ day: d1, month: m1, year: y1 })
      expect(hijriDate(noon, p.timeZoneID, -1, noon - 60)).toEqual({ day: d2, month: m2, year: y2 })
    }
  })

  it('Qibla', () => {
    cases.places.forEach((_: any, pi: number) => expect(qiblaBearing(place(pi))).toBeCloseTo(expected.qibla[pi][0], 9))
  })
})
