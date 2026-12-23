import { describe, expect, it } from 'vitest'
import { schedule, timeOf } from '../src/core/calculator'
import { chooseTradition, defaultSettings } from '../src/core/settings'
import { daysBetween, fastingLabel, ramadanDays, timetable } from '../src/core/ramadan'
import { dayKey, fromWallTime } from '../src/core/tz'

const edmonton = { name: 'Edmonton', latitude: 53.5461, longitude: -113.4938, timeZoneID: 'America/Edmonton' }
const at = (y: number, m: number, d: number, h = 12) => fromWallTime('America/Edmonton', y, m, d, h)

describe('Ramadan timetable', () => {
  it('finds the next Ramadan before it begins (1448: 8 February to 9 March 2027, Umm al-Qura)', () => {
    const table = timetable(at(2026, 12, 22), edmonton, defaultSettings())
    expect(table[0]!.dayKey).toBe('2027-02-08')
    expect(table[0]!.hijriDay).toBe(1)
    expect(table.length).toBeGreaterThanOrEqual(29)
    expect(table.length).toBeLessThanOrEqual(30)
    expect(table.map((d) => d.hijriDay)).toEqual(table.map((_, i) => i + 1))
    for (const d of table) {
      expect(d.suhoorEnds!).toBeLessThan(d.iftar!)
      expect(dayKey(d.suhoorEnds!, 'America/Edmonton')).toBe(d.dayKey)
    }
  })

  it('keeps the current Ramadan while it is under way, and moves on once it is over', () => {
    const during = ramadanDays(at(2027, 2, 20), 'America/Edmonton', 0)
    expect(dayKey(during[0]!, 'America/Edmonton')).toBe('2027-02-08')
    const lastDay = dayKey(during[during.length - 1]!, 'America/Edmonton')
    const [y, m, d] = lastDay.split('-').map(Number)
    const after = ramadanDays(at(y!, m!, d! + 1), 'America/Edmonton', 0)
    expect(dayKey(after[0]!, 'America/Edmonton') > '2028-01-01').toBe(true)
  })

  it('follows the Hijri date adjustment', () => {
    const later = ramadanDays(at(2026, 12, 22), 'America/Edmonton', -1)
    expect(dayKey(later[0]!, 'America/Edmonton')).toBe('2027-02-09')
  })

  it('labels Fajr and Maghrib only in Ramadan', () => {
    expect(fastingLabel('maghrib', at(2027, 2, 10, 17), 'America/Edmonton', defaultSettings())).toBe('Iftar')
    expect(fastingLabel('fajr', at(2027, 2, 10, 6), 'America/Edmonton', defaultSettings())).toBe('Suhoor ends')
    expect(fastingLabel('dhuhr', at(2027, 2, 10), 'America/Edmonton', defaultSettings())).toBeNull()
    expect(fastingLabel('maghrib', at(2027, 1, 10, 17), 'America/Edmonton', defaultSettings())).toBeNull()
  })

  it('ends suhoor at dawn, before a Fajr delayed by the Shia precaution', () => {
    const plain = { ...chooseTradition(defaultSettings(), 'shia'), fajrPrecautionMinutes: 0 }
    const later = { ...plain, fajrPrecautionMinutes: 15 }
    const [a, b] = [plain, later].map((s) => timetable(at(2027, 2, 10), edmonton, s)[2]!)
    expect(b!.suhoorEnds).toBe(a!.suhoorEnds)
    expect(fastingLabel('fajr', at(2027, 2, 10, 6), 'America/Edmonton', later)).toBeNull()
  })

  it('lists every day of Ramadan where the sun gives no times', () => {
    const longyearbyen = { name: 'Longyearbyen', latitude: 78.2232, longitude: 15.6267, timeZoneID: 'Arctic/Longyearbyen' }
    const table = timetable(at(2027, 2, 8), longyearbyen, { ...defaultSettings(), polarRule: 'none' })
    expect([table[0]!.dayKey, table[0]!.suhoorEnds, table[0]!.iftar]).toEqual(['2027-02-08', null, null])
    expect(table.length).toBe(29)
    expect(table.at(-1)!.iftar).not.toBeNull()
  })

  it('counts whole days', () => {
    expect(daysBetween(at(2027, 2, 7, 23), at(2027, 2, 8, 1), 'America/Edmonton')).toBe(1)
    expect(daysBetween(at(2026, 12, 22), at(2027, 2, 8), 'America/Edmonton')).toBe(48)
  })
})

describe('Umm al-Qura Isha', () => {
  it('is 120 minutes after Maghrib in Ramadan, 90 otherwise', () => {
    const makkah = { name: 'Makkah', latitude: 21.4225, longitude: 39.8262, timeZoneID: 'Asia/Riyadh' }
    const s = { ...defaultSettings(), method: 'ummAlQura' as const }
    const gap = (m: number, d: number, x = s) => {
      const day = schedule(fromWallTime('Asia/Riyadh', 2027, m, d, 12), makkah, x)!
      return (timeOf(day, 'isha')! - timeOf(day, 'maghrib')!) / 60
    }
    // 1 Ramadan 1448 is 8 Feb, 1 Shawwal 9 Mar 2027.
    expect([gap(2, 7), gap(2, 8), gap(3, 8), gap(3, 9)]).toEqual([90, 120, 120, 90])
    // A community a day behind the calendar begins and ends a day later.
    const later = { ...s, hijriOffset: -1 }
    expect([gap(2, 8, later), gap(2, 9, later), gap(3, 9, later), gap(3, 10, later)]).toEqual([90, 120, 120, 90])
    expect(gap(2, 8, { ...s, method: 'qatar' as never })).toBe(90)
  })
})
