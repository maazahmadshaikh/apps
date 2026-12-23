import { describe, expect, it } from 'vitest'
import { hijriNow, markableFrom, moment, rows, schedule, timeOf } from '../src/core/calculator'
import { chooseTradition, defaultSettings } from '../src/core/settings'
import { fromWallTime } from '../src/core/tz'
import { sunCrossings, sunPosition } from '../src/core/astronomy'

const tz = 'Atlantic/Reykjavik'
const reykjavik = { name: 'Reykjavik', latitude: 64.1466, longitude: -21.9426, timeZoneID: tz }

describe('Shia Maghrib by angle in the far north', () => {
  it('is at sunset on nights when the sun never gets that low', () => {
    for (const [method, month, day] of [['leva', 5, 31], ['najaf', 5, 27]] as const) {
      const s = schedule(fromWallTime(tz, 2027, month, day, 12), reykjavik, { ...chooseTradition(defaultSettings(), 'shia'), method })!
      expect(timeOf(s, 'maghrib')).toBe(s.sunset)
    }
  })
  it('is otherwise when the sun is at the angle, all year', () => {
    const settings = chooseTradition(defaultSettings(), 'shia')
    for (let i = 0; i < 365; i++) {
      const s = schedule(fromWallTime(tz, 2027, 1, 1 + i, 12), reykjavik, settings)!
      const maghrib = timeOf(s, 'maghrib')!
      expect(s.maghribAtSunset).toBe(maghrib === s.sunset)
      if (maghrib !== s.sunset) expect(Math.abs(sunPosition(maghrib, reykjavik.latitude, reykjavik.longitude).altitude + 4.5), s.dayKey).toBeLessThan(0.35)
      expect(maghrib).toBeLessThan(s.nextFajr!)
    }
  })
})

const place = (name: string, latitude: number, longitude: number, timeZoneID: string) => ({ name, latitude, longitude, timeZoneID })
const tromso = place('Tromso', 69.6492, 18.9553, 'Europe/Oslo')
const longyearbyen = place('Longyearbyen', 78.2232, 15.6267, 'Arctic/Longyearbyen')
const at = (p: { timeZoneID: string }, y: number, m: number, d: number, h = 12, min = 0) => fromWallTime(p.timeZoneID, y, m, d, h, min)

describe('near polar day and night', () => {
  it('puts sunrise and sunset where the sun is at the horizon, and Isha before the next Fajr', () => {
    for (const p of [place('Utqiagvik', 71.2906, -156.7886, 'America/Anchorage'), tromso, longyearbyen]) {
      for (const method of ['isna', 'ummAlQura'] as const) for (let i = 0; i < 365; i += 3) {
        const s = schedule(at(p, 2026, 1, 1 + i), p, { ...defaultSettings(), method })
        if (!s) continue
        const latitude = s.estimate?.kind === 'nearestPlace' ? s.estimate.latitude : p.latitude
        for (const t of [timeOf(s, 'sunrise')!, s.sunset!]) expect(Math.abs(sunPosition(t, latitude, p.longitude).altitude + 5 / 6), `${p.name} ${s.dayKey}`).toBeLessThan(0.35)
        if (s.nextFajr !== null) expect(timeOf(s, 'isha')! - s.nextFajr, `${p.name} ${method} ${s.dayKey}`).toBeLessThan(15 * 60)
      }
    }
  })
  it('gives the sunset of Utqiagvik on 2 August 2026, not one 24 minutes before it', () => {
    const p = place('Utqiagvik', 71.2906, -156.7886, 'America/Anchorage')
    const s = schedule(at(p, 2026, 8, 2), p, defaultSettings())!
    const real = sunCrossings(s.referenceDate, s.referenceDate + 86_400, p.latitude, p.longitude).set!
    expect(Math.abs(timeOf(s, 'maghrib')! - real)).toBeLessThan(120)
  })
  it("keeps Umm al-Qura's Isha out of the next day's Fajr in a short night", () => {
    const m = moment(at(tromso, 2026, 6, 22, 1, 15), tromso, { ...defaultSettings(), method: 'ummAlQura' })!
    expect([m.current.kind, m.nextPrayer.kind]).toEqual(['isha', 'fajr'])
  })
  it('moves an estimate gently from day to day', () => {
    // Before, a stand-in's wrong sunset made Maghrib jump by hours in the first weeks of July.
    let before: number | null = null
    for (let i = 0; i < 60; i++) {
      const s = schedule(at(tromso, 2026, 5, 25 + i), tromso, defaultSettings())!
      const length = timeOf(s, 'maghrib')! - timeOf(s, 'dhuhr')!
      if (before !== null) expect(Math.abs(length - before), s.dayKey).toBeLessThan(30 * 60)
      before = length
    }
  })
  it('ends an estimated night with the next Fajr shown', () => {
    for (const polarRule of ['nearestDay', 'nearestPlace'] as const) {
      const settings = { ...defaultSettings(), polarRule }
      for (let i = 0; i < 60; i++) {
        const s = schedule(at(tromso, 2026, 5, 10 + i), tromso, settings)!
        const next = schedule(at(tromso, 2026, 5, 11 + i), tromso, settings)!
        expect(s.nextFajr, s.dayKey).toBe(timeOf(next, 'fajr'))
        expect(rows(s, { ...settings, showMidnight: true, showDuha: true }).every((r) => r.date !== null)).toBe(true)
      }
    }
  })
  it("takes Ramadan's Isha from the day itself, not from the day it is estimated from", () => {
    const settings = { ...defaultSettings(), method: 'ummAlQura' as const, polarRule: 'nearestDay' as const }
    for (const [y, m, d, minutes] of [[2027, 2, 1, 90], [2029, 1, 25, 120]] as const) {
      const s = schedule(at(longyearbyen, y, m, d), longyearbyen, settings)!
      expect(s.estimate?.kind).toBe('nearestDay')
      expect((timeOf(s, 'isha')! - timeOf(s, 'maghrib')!) / 60).toBe(minutes)
    }
  })
  it('changes the Hijri date at a Maghrib after midnight', () => {
    const settings = { ...defaultSettings(), hijriAdvancesAtMaghrib: true }
    const maghrib = timeOf(schedule(at(reykjavik, 2026, 6, 21), reykjavik, settings)!, 'maghrib')!
    expect(maghrib).toBeGreaterThan(at(reykjavik, 2026, 6, 22, 0))
    const [before, after] = [hijriNow(maghrib - 60, reykjavik, settings), hijriNow(maghrib, reykjavik, settings)]
    expect(after.day - before.day).toBe(1)
    expect(hijriNow(at(reykjavik, 2026, 6, 21), reykjavik, settings)).toEqual(before)
  })
})

describe("the user's own corrections", () => {
  const edmonton = place('Edmonton', 53.5461, -113.4938, 'America/Edmonton')
  it('never take the timetable away or move it to another place', () => {
    const plain = defaultSettings()
    for (const p of [edmonton, place('Helsinki', 60.1699, 24.9384, 'Europe/Helsinki')]) {
      const want = schedule(at(p, 2026, 6, 21), p, plain)!
      const got = schedule(at(p, 2026, 6, 21), p, { ...plain, adjustments: { fajr: 60 } })!
      expect(got.estimate).toBeNull()
      expect(timeOf(got, 'fajr')! - timeOf(want, 'fajr')!).toBe(3600)
      expect(timeOf(got, 'dhuhr')).toBe(timeOf(want, 'dhuhr'))
    }
  })
})

describe('Shia times', () => {
  const najaf = place('Najaf', 31.9961, 44.3148, 'Asia/Baghdad')
  const settings = { ...chooseTradition(defaultSettings(), 'shia'), method: 'najaf' as const, fajrPrecautionMinutes: 15 }
  it('the Fajr precaution moves the prayer, not the start of the fast', () => {
    const s = schedule(at(najaf, 2026, 3, 1), najaf, settings)!
    expect(timeOf(s, 'fajr')! - s.dawn).toBe(15 * 60)
    expect(s.imsak!).toBeLessThan(s.dawn)
  })
  it('Asr can be marked from Dhuhr and Isha from Maghrib', () => {
    const s = schedule(at(najaf, 2026, 3, 1), najaf, settings)!
    expect(markableFrom(s, 'asr')).toBe(timeOf(s, 'dhuhr'))
    expect(markableFrom(s, 'isha')).toBe(timeOf(s, 'maghrib'))
    const sunni = schedule(at(najaf, 2026, 3, 1), najaf, defaultSettings())!
    expect(markableFrom(sunni, 'asr')).toBe(timeOf(sunni, 'asr'))
  })
})
