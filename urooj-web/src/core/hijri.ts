// Hijri (Umm al-Qura) date of a local day, as PrayerCore's `HijriCalendar.date` (Hijri.swift).

import { addingDays, startOfDay } from './tz'

export interface HijriDate {
  day: number
  month: number
  year: number
}

export const HIJRI_MONTHS = [
  'Muharram', 'Safar', 'Rabiʿ al-Awwal', 'Rabiʿ al-Thani',
  'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', 'Shaʿban',
  'Ramadan', 'Shawwal', 'Dhu al-Qaʿdah', 'Dhu al-Hijjah',
]

export const HIJRI_MONTHS_AR = [
  'محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر',
  'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان',
  'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة',
]

const formatters = new Map<string, Intl.DateTimeFormat>()

function ummAlQura(t: number, timeZone: string): HijriDate {
  let f = formatters.get(timeZone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone, day: 'numeric', month: 'numeric', year: 'numeric' })
    formatters.set(timeZone, f)
  }
  const parts = f.formatToParts(new Date(t * 1000))
  const get = (type: string) => parseInt(parts.find((p) => p.type === type)?.value ?? '1', 10)
  return { day: get('day'), month: get('month'), year: get('year') }
}

/**
 * Hijri date for the local civil day containing `t`. `offset` adds days (local sighting); with `maghrib`, the date
 * advances from that instant.
 */
export function hijriDate(t: number, timeZone: string, offset = 0, maghrib: number | null = null): HijriDate {
  let shift = offset
  if (maghrib !== null && t >= maghrib) shift += 1
  const noon = startOfDay(t, timeZone) + 12 * 3600
  return ummAlQura(addingDays(noon, shift, timeZone), timeZone)
}

const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩']
export const arabicDigits = (n: number) => String(n).replace(/\d/g, (d) => AR_DIGITS[Number(d)]!)
