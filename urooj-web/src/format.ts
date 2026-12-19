import { HIJRI_MONTHS, hijriDate } from './core/hijri'
import { locale, t, tf, formatNumber } from './i18n'

const cache = new Map<string, Intl.DateTimeFormat>()
function fmt(timeZone: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale()}|${timeZone}|${JSON.stringify(options)}`
  let f = cache.get(key)
  if (!f) {
    f = new Intl.DateTimeFormat(locale(), { timeZone, ...options })
    cache.set(key, f)
  }
  return f
}

/** Clock time in the place's time zone, in the interface language's style. */
export const time = (t: number, timeZone: string) => fmt(timeZone, { hour: 'numeric', minute: '2-digit' }).format(t * 1000)

export const longDate = (t: number, timeZone: string) =>
  fmt(timeZone, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(t * 1000)

export function hijriText(t: number, timeZone: string, offset: number, maghrib: number | null): string {
  const h = hijriDate(t, timeZone, offset, maghrib)
  return tf('%1$@ %2$@ %3$@ AH', formatNumber(h.day), t_(HIJRI_MONTHS[h.month - 1] ?? ''), new Intl.NumberFormat(locale(), { useGrouping: false }).format(h.year))
}
const t_ = t

/** Countdown as h:mm:ss (or m:ss), in the interface language's digits. */
export function countdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const two = (n: number) => new Intl.NumberFormat(locale(), { minimumIntegerDigits: 2 }).format(n)
  return h > 0 ? `${formatNumber(h)}:${two(m)}:${two(sec)}` : `${formatNumber(m)}:${two(sec)}`
}
