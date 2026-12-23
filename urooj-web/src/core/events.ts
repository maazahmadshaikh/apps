// Hijri calendar events, as PrayerCore's `IslamicEvents` (IslamicEvents.swift): the same entries and English keys, so
// the apps' translations apply. The Shia list was fact-checked for the apps (I.M.A.M. monthly announcements,
// al-islam.org); where Shia sources give different dates, the event is listed on each date with "Dates differ between
// sources".

import { addingDays, startOfDay } from './tz'
import { hijriDate, type HijriDate } from './hijri'
import type { Tradition } from './settings'

export type EventKind = 'eid' | 'fasting' | 'sacred' | 'night' | 'birth' | 'martyrdom' | 'passing' | 'commemoration'

export interface IslamicEvent {
  month: number
  day: number
  /** English key, translated when shown. */
  title: string
  note: string | null
  tradition: Tradition | 'both'
  kind: EventKind
  /** Falls on the last day of the month (29th or 30th, whichever ends it); `day` is then 30. */
  lastDayOfMonth?: boolean
}

export const SUNNI_EVENTS: IslamicEvent[] = [
  { month: 1, day: 1, title: "Islamic New Year", note: "1 Muharram", tradition: 'sunni', kind: 'sacred' },
  { month: 1, day: 9, title: "Tasuʿa", note: "Recommended fast before ʿAshura", tradition: 'sunni', kind: 'fasting' },
  { month: 1, day: 10, title: "ʿAshura", note: "Recommended fast", tradition: 'sunni', kind: 'fasting' },
  { month: 9, day: 1, title: "Ramadan begins", note: "First day of fasting", tradition: 'sunni', kind: 'fasting' },
  { month: 9, day: 21, title: "Last ten nights", note: "Seek Laylat al-Qadr on the odd nights", tradition: 'sunni', kind: 'night' },
  { month: 10, day: 1, title: "Eid al-Fitr", note: "1 Shawwal", tradition: 'sunni', kind: 'eid' },
  { month: 12, day: 1, title: "First ten days of Dhu al-Hijjah", note: "Most virtuous days of the year", tradition: 'sunni', kind: 'sacred' },
  { month: 12, day: 9, title: "Day of ʿArafah", note: "Recommended fast for non-pilgrims", tradition: 'sunni', kind: 'fasting' },
  { month: 12, day: 10, title: "Eid al-Adha", note: "10 Dhu al-Hijjah", tradition: 'sunni', kind: 'eid' },
  { month: 12, day: 11, title: "Days of Tashriq", note: "11–13 Dhu al-Hijjah", tradition: 'sunni', kind: 'eid' },
]

export const SHIA_EVENTS: IslamicEvent[] = [
  { month: 1, day: 10, title: "ʿĀshūrāʾ: martyrdom of Imam al-Ḥusayn", note: null, tradition: 'shia', kind: 'martyrdom' },
  { month: 1, day: 25, title: "Martyrdom of Imam ʿAlī al-Sajjād", note: null, tradition: 'shia', kind: 'martyrdom' },
  { month: 2, day: 7, title: "Birth of Imam Mūsā al-Kāẓim", note: null, tradition: 'shia', kind: 'birth' },
  { month: 2, day: 7, title: "Martyrdom of Imam al-Ḥasan", note: "Dates differ between sources", tradition: 'shia', kind: 'martyrdom' },
  { month: 2, day: 17, title: "Martyrdom of Imam ʿAlī al-Riḍā", note: "Dates differ between sources", tradition: 'shia', kind: 'martyrdom' },
  { month: 2, day: 20, title: "Arbaʿīn of Imam al-Ḥusayn", note: null, tradition: 'shia', kind: 'commemoration' },
  { month: 2, day: 28, title: "Martyrdom of Imam al-Ḥasan", note: "Dates differ between sources", tradition: 'shia', kind: 'martyrdom' },
  { month: 2, day: 28, title: "Passing of the Prophet ﷺ", note: null, tradition: 'shia', kind: 'passing' },
  { month: 2, day: 30, title: "Martyrdom of Imam ʿAlī al-Riḍā", note: "Dates differ between sources", tradition: 'shia', kind: 'martyrdom', lastDayOfMonth: true },
  { month: 3, day: 8, title: "Martyrdom of Imam al-Ḥasan al-ʿAskarī", note: null, tradition: 'shia', kind: 'martyrdom' },
  { month: 3, day: 17, title: "Birth of the Prophet ﷺ and of Imam Jaʿfar al-Ṣādiq", note: null, tradition: 'shia', kind: 'birth' },
  { month: 4, day: 8, title: "Birth of Imam al-Ḥasan al-ʿAskarī", note: null, tradition: 'shia', kind: 'birth' },
  { month: 5, day: 13, title: "Martyrdom of Fāṭima al-Zahrāʾ", note: "Dates differ between sources", tradition: 'shia', kind: 'martyrdom' },
  { month: 5, day: 14, title: "Martyrdom of Fāṭima al-Zahrāʾ", note: "Dates differ between sources", tradition: 'shia', kind: 'martyrdom' },
  { month: 5, day: 15, title: "Birth of Imam ʿAlī al-Sajjād", note: "Dates differ between sources", tradition: 'shia', kind: 'birth' },
  { month: 6, day: 3, title: "Martyrdom of Fāṭima al-Zahrāʾ", note: "Dates differ between sources", tradition: 'shia', kind: 'martyrdom' },
  { month: 6, day: 20, title: "Birth of Fāṭima al-Zahrāʾ", note: null, tradition: 'shia', kind: 'birth' },
  { month: 6, day: 26, title: "Martyrdom of Imam ʿAlī al-Hādī", note: "Dates differ between sources", tradition: 'shia', kind: 'martyrdom' },
  { month: 7, day: 1, title: "Birth of Imam Muḥammad al-Bāqir", note: null, tradition: 'shia', kind: 'birth' },
  { month: 7, day: 2, title: "Birth of Imam ʿAlī al-Hādī", note: null, tradition: 'shia', kind: 'birth' },
  { month: 7, day: 3, title: "Martyrdom of Imam ʿAlī al-Hādī", note: "Dates differ between sources", tradition: 'shia', kind: 'martyrdom' },
  { month: 7, day: 10, title: "Birth of Imam Muḥammad al-Jawād", note: null, tradition: 'shia', kind: 'birth' },
  { month: 7, day: 13, title: "Birth of Imam ʿAlī ibn Abī Ṭālib", note: null, tradition: 'shia', kind: 'birth' },
  { month: 7, day: 25, title: "Martyrdom of Imam Mūsā al-Kāẓim", note: null, tradition: 'shia', kind: 'martyrdom' },
  { month: 7, day: 27, title: "Mabʿath: the beginning of the Prophet's ﷺ mission", note: null, tradition: 'shia', kind: 'commemoration' },
  { month: 8, day: 3, title: "Birth of Imam al-Ḥusayn", note: null, tradition: 'shia', kind: 'birth' },
  { month: 8, day: 4, title: "Birth of al-ʿAbbās ibn ʿAlī", note: null, tradition: 'shia', kind: 'birth' },
  { month: 8, day: 5, title: "Birth of Imam ʿAlī al-Sajjād", note: "Dates differ between sources", tradition: 'shia', kind: 'birth' },
  { month: 8, day: 15, title: "Birth of Imam al-Mahdī", note: null, tradition: 'shia', kind: 'birth' },
  { month: 9, day: 1, title: "Ramadan begins", note: "First day of fasting", tradition: 'shia', kind: 'fasting' },
  { month: 9, day: 15, title: "Birth of Imam al-Ḥasan", note: null, tradition: 'shia', kind: 'birth' },
  { month: 9, day: 19, title: "First Night of Qadr", note: "Imam ʿAlī was struck", tradition: 'shia', kind: 'night' },
  { month: 9, day: 21, title: "Second Night of Qadr", note: "Martyrdom of Imam ʿAlī", tradition: 'shia', kind: 'night' },
  { month: 9, day: 23, title: "Third Night of Qadr", note: null, tradition: 'shia', kind: 'night' },
  { month: 10, day: 1, title: "Eid al-Fitr", note: "1 Shawwal", tradition: 'shia', kind: 'eid' },
  { month: 10, day: 25, title: "Martyrdom of Imam Jaʿfar al-Ṣādiq", note: null, tradition: 'shia', kind: 'martyrdom' },
  { month: 11, day: 11, title: "Birth of Imam ʿAlī al-Riḍā", note: null, tradition: 'shia', kind: 'birth' },
  { month: 11, day: 30, title: "Martyrdom of Imam Muḥammad al-Jawād", note: null, tradition: 'shia', kind: 'martyrdom', lastDayOfMonth: true },
  { month: 12, day: 7, title: "Martyrdom of Imam Muḥammad al-Bāqir", note: null, tradition: 'shia', kind: 'martyrdom' },
  { month: 12, day: 9, title: "Day of ʿArafah", note: null, tradition: 'shia', kind: 'sacred' },
  { month: 12, day: 10, title: "Eid al-Adha", note: "10 Dhu al-Hijjah", tradition: 'shia', kind: 'eid' },
  { month: 12, day: 15, title: "Birth of Imam ʿAlī al-Hādī", note: "Dates differ between sources", tradition: 'shia', kind: 'birth' },
  { month: 12, day: 18, title: "Eid al-Ghadīr", note: null, tradition: 'shia', kind: 'eid' },
  { month: 12, day: 24, title: "Mubāhala", note: null, tradition: 'shia', kind: 'commemoration' },
]

/** The events shown for a tradition's calendar (its own and the shared ones). */
export const eventsFor = (tradition: Tradition) =>
  [...SUNNI_EVENTS, ...SHIA_EVENTS].filter((e) => e.tradition === 'both' || e.tradition === tradition)

/** Whether the event falls on `hijri`; `isLastDayOfMonth` says whether `hijri` is the month's last day. */
export function falls(e: IslamicEvent, hijri: HijriDate, isLastDayOfMonth: boolean): boolean {
  if (hijri.month !== e.month) return false
  return e.lastDayOfMonth ? isLastDayOfMonth : hijri.day === e.day
}

/** Days 13–15 of each month (al-Ayyām al-Bīḍ), recommended for fasting; 13 Dhu al-Hijjah is a day of Tashriq. */
export const isWhiteDay = (h: HijriDate) => h.day >= 13 && h.day <= 15 && !(h.month === 12 && h.day === 13)

/** The Hijri date of the local day containing `t`, and whether it is the last day of its month. */
export function hijriDay(t: number, timeZone: string, offset: number): { hijri: HijriDate; isLast: boolean } {
  const noon = startOfDay(t, timeZone) + 12 * 3600
  const hijri = hijriDate(noon, timeZone, offset)
  const next = hijriDate(addingDays(noon, 1, timeZone), timeZone, offset)
  return { hijri, isLast: next.month !== hijri.month }
}

/** The events of a tradition's calendar on the local day containing `t`; a night is on the day whose sunset begins it. */
export function eventsOn(t: number, timeZone: string, offset: number, tradition: Tradition): IslamicEvent[] {
  const day = hijriDay(t, timeZone, offset)
  const next = hijriDay(addingDays(t, 1, timeZone), timeZone, offset)
  return eventsFor(tradition).filter((e) => (e.kind === 'night' ? falls(e, next.hijri, next.isLast) : falls(e, day.hijri, day.isLast)))
}

export interface UpcomingEvent {
  event: IslamicEvent
  /** Local noon of the Gregorian day the event falls on; for a night, the day whose sunset begins it. */
  date: number
  /** The event's own Hijri date: a night belongs to the day after it, so this is a day ahead of `date`. */
  hijri: HijriDate
  daysAway: number
}

/** Events within `horizonDays` from the day containing `start`, nearest first. */
export function upcoming(start: number, timeZone: string, offset: number, tradition: Tradition, horizonDays = 400): UpcomingEvent[] {
  const today = startOfDay(start, timeZone)
  const nights = eventsFor(tradition).filter((e) => e.kind === 'night')
  const days = eventsFor(tradition).filter((e) => e.kind !== 'night')
  const noonOf = (i: number) => addingDays(today, i, timeZone) + 12 * 3600
  const out: UpcomingEvent[] = []
  let day = hijriDay(noonOf(0), timeZone, offset)
  for (let i = 0; i < horizonDays; i++) {
    const next = hijriDay(noonOf(i + 1), timeZone, offset)
    for (const event of days) if (falls(event, day.hijri, day.isLast)) out.push({ event, date: noonOf(i), hijri: day.hijri, daysAway: i })
    for (const event of nights) if (falls(event, next.hijri, next.isLast)) out.push({ event, date: noonOf(i), hijri: next.hijri, daysAway: i })
    day = next
  }
  return out
}
