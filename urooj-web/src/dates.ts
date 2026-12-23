// Dates in the interface language. Chrome and Edge carry no month or weekday names for eight of Urooj's languages (they
// print "M02 25, Thu" or English) and no proper order for Shahmukhi, so those come from dateNames.json (tools/build-dates.mjs).

import names from './dateNames.json'
import { locale } from './i18n'

export interface DateFormat { format(ms: number): string }
interface Names { pattern: string; m?: string[]; w?: string[] }

/** Whether this browser can write the language's dates by itself. */
function known(lang: string): boolean {
  if (!Intl.DateTimeFormat.supportedLocalesOf(lang).length) return false
  return !/^M\d/.test(new Intl.DateTimeFormat(lang, { calendar: 'gregory', month: 'long', timeZone: 'UTC' }).format(0))
}

const formats = new Map<string, DateFormat>()

export function dateFormat(timeZone: string, options: Intl.DateTimeFormatOptions): DateFormat {
  const key = `${locale()}|${timeZone}|${JSON.stringify(options)}`
  let f = formats.get(key)
  if (!f) {
    // CLDR's one-letter weekdays for Urdu are English letters.
    if (locale() === 'ur' && options.weekday === 'narrow') options = { ...options, weekday: 'short' }
    f = persian(timeZone, options) ?? own(locale(), timeZone, options) ?? new Intl.DateTimeFormat(locale(), { timeZone, ...options })
    formats.set(key, f)
  }
  return f
}

/** Chrome puts a Persian date with its year in the wrong order ("۱۴۰۵ اسفند ۶, پنجشنبه"): the year goes last. */
function persian(timeZone: string, o: Intl.DateTimeFormatOptions): DateFormat | null {
  if (locale() !== 'fa' || !o.weekday || !o.year) return null
  const { year, ...rest } = o
  const day = new Intl.DateTimeFormat('fa', { timeZone, ...rest })
  const y = new Intl.DateTimeFormat('fa', { timeZone, year, ...(o.calendar && { calendar: o.calendar }) })
  return { format: (ms) => `${day.format(ms)} ${y.formatToParts(ms).find((p) => p.type === 'year')!.value}` }
}

function own(code: string, timeZone: string, o: Intl.DateTimeFormatOptions): DateFormat | null {
  const lang = code === 'pa-Arab-PK' ? 'pa-Arab' : code
  if (!(lang in names) || o.hour || (lang !== 'pa-Arab' && known(lang))) return null
  const set = [o.weekday, o.month, o.year && 'year'].filter(Boolean).join(' ')
  const n = (names as unknown as Record<string, Record<string, Names>>)[lang]![set]
  if (!n) return null
  const parts = new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric' })
  const number = new Intl.NumberFormat(code, { useGrouping: false })
  return {
    format(ms) {
      const p: Record<string, number> = {}
      for (const { type, value } of parts.formatToParts(ms)) p[type] = parseInt(value, 10)
      const weekday = new Date(Date.UTC(p.year!, p.month! - 1, p.day!)).getUTCDay()
      return n.pattern.replace('{w}', n.w?.[weekday] ?? '').replace('{d}', number.format(p.day!)).replace('{m}', n.m?.[p.month! - 1] ?? '').replace('{y}', number.format(p.year!))
    },
  }
}
