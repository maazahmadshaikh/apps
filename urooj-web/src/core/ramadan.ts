// The Ramadan timetable, as PrayerCore's `Ramadan` and `Countdown.fastingLabel` (Community.swift, Countdown.swift).

import { schedule, timeOf, zoneOf } from './calculator'
import { hijriDate } from './hijri'
import type { PrayerKind, PrayerSettings, SavedLocation } from './settings'
import { addingDays, dayKey, startOfDay } from './tz'

export interface RamadanDay {
  dayKey: string
  /** Local noon of the Gregorian day. */
  date: number
  hijriDay: number
  suhoorEnds: number
  iftar: number
}

/** Noon of each Gregorian day of the current Ramadan, or the next one if none is under way. */
export function ramadanDays(t: number, timeZone: string, offset: number): number[] {
  const start = startOfDay(t, timeZone)
  // Look back a month (in case Ramadan is under way) and ahead just over a year.
  let result: number[] = []
  for (let i = -31; i <= 400; i++) {
    const noon = addingDays(start, i, timeZone) + 12 * 3600
    if (hijriDate(noon, timeZone, offset).month === 9) {
      result.push(noon)
    } else if (result.length) {
      // Finished a Ramadan; keep it only if it isn't already over.
      if (startOfDay(result[result.length - 1]!, timeZone) >= start) break
      result = []
    }
  }
  return result
}

/**
 * Suhoor ends at Fajr and iftar is at Maghrib: the calculated starts (the same starts the prayer list shows). The
 * Ramadan days themselves follow the Hijri calendar.
 */
export function timetable(t: number, location: SavedLocation, settings: PrayerSettings): RamadanDay[] {
  const tz = zoneOf(location)
  const out: RamadanDay[] = []
  for (const noon of ramadanDays(t, tz, settings.hijriOffset)) {
    const s = schedule(noon, location, settings)
    const fajr = s && timeOf(s, 'fajr')
    const maghrib = s && timeOf(s, 'maghrib')
    if (!s || fajr == null || maghrib == null) continue
    out.push({ dayKey: s.dayKey, date: noon, hijriDay: hijriDate(noon, tz, settings.hijriOffset).day, suhoorEnds: fajr, iftar: maghrib })
  }
  return out
}

export const isRamadan = (t: number, timeZone: string, offset: number) => hijriDate(t, timeZone, offset).month === 9

/** During Ramadan, Maghrib is iftar and Fajr marks the end of suhoor (an English key for `t`). */
export function fastingLabel(kind: PrayerKind, t: number, timeZone: string, offset: number): string | null {
  if (!isRamadan(t, timeZone, offset)) return null
  return kind === 'maghrib' ? 'Iftar' : kind === 'fajr' ? 'Suhoor ends' : null
}

/** Whole days from the local day containing `from` to the one containing `to` (as Calendar's day difference). */
export function daysBetween(from: number, to: number, timeZone: string): number {
  const ordinal = (key: string) => {
    const [y, m, d] = key.split('-').map(Number)
    return Date.UTC(y!, m! - 1, d!) / 86_400_000
  }
  return ordinal(dayKey(to, timeZone)) - ordinal(dayKey(from, timeZone))
}
