// Calendar arithmetic in an IANA time zone, matching Foundation's Gregorian `Calendar` as PrayerCore uses it.
// Instants are seconds since 1970 (like Swift's `Date.timeIntervalSince1970`).

export interface WallTime {
  year: number
  month: number // 1-12
  day: number
  hour: number
  minute: number
  second: number
}

const formatters = new Map<string, Intl.DateTimeFormat>()

function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      era: 'short',
    })
    formatters.set(timeZone, f)
  }
  return f
}

/** Whether the runtime knows this time zone. */
export function isValidTimeZone(timeZone: string): boolean {
  try {
    formatter(timeZone)
    return true
  } catch {
    return false
  }
}

/** Wall-clock parts of an instant in a time zone (seconds are whole). */
export function wallTime(t: number, timeZone: string): WallTime {
  const parts = formatter(timeZone).formatToParts(new Date(Math.floor(t) * 1000))
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0)
  let year = get('year')
  if (parts.find((p) => p.type === 'era')?.value === 'BC') year = 1 - year
  return { year, month: get('month'), day: get('day'), hour: get('hour') % 24, minute: get('minute'), second: get('second') }
}

/** Offset from UTC, in seconds, at an instant. */
export function offsetAt(t: number, timeZone: string): number {
  const w = wallTime(t, timeZone)
  return utcSeconds(w.year, w.month, w.day, w.hour, w.minute, w.second) - Math.floor(t)
}

/** `Date.UTC` in seconds, lenient like `Calendar.date(from:)` (out-of-range fields roll over). */
export function utcSeconds(year: number, month: number, day: number, hour = 0, minute = 0, second = 0): number {
  const d = new Date(0)
  d.setUTCFullYear(year, month - 1, day)
  d.setUTCHours(hour, minute, second, 0)
  return d.getTime() / 1000
}

function sameWall(a: WallTime, y: number, mo: number, d: number, h: number, mi: number, s: number): boolean {
  return a.year === y && a.month === mo && a.day === d && a.hour === h && a.minute === mi && a.second === s
}

/**
 * The instant of a wall-clock time in a time zone. A time that happens twice (clocks going back) gives the earlier
 * one; a time skipped by clocks going forward is read with the offset before the change, landing after the gap,
 * as Foundation does.
 */
export function fromWallTime(timeZone: string, year: number, month: number, day: number, hour = 0, minute = 0, second = 0): number {
  const guess = utcSeconds(year, month, day, hour, minute, second)
  // Normalise the fields (e.g. day 32) so the validity check compares like with like.
  const n = new Date(guess * 1000)
  const y = n.getUTCFullYear(), mo = n.getUTCMonth() + 1, d = n.getUTCDate(), h = n.getUTCHours(), mi = n.getUTCMinutes(), s = n.getUTCSeconds()
  const before = guess - offsetAt(guess - 86_400, timeZone)
  const after = guess - offsetAt(guess + 86_400, timeZone)
  const candidates = [before, after, guess - offsetAt(guess, timeZone)]
    .filter((t, i, all) => all.indexOf(t) === i)
    .filter((t) => sameWall(wallTime(t, timeZone), y, mo, d, h, mi, s))
    .sort((a, b) => a - b)
  if (candidates.length > 0) return candidates[0]!
  return before
}

/** First instant of the local day containing `t`. */
export function startOfDay(t: number, timeZone: string): number {
  const w = wallTime(t, timeZone)
  return fromWallTime(timeZone, w.year, w.month, w.day)
}

/** Same wall-clock time `days` days later (Calendar.date(byAdding: .day, …)). */
export function addingDays(t: number, days: number, timeZone: string): number {
  const w = wallTime(t, timeZone)
  const frac = t - Math.floor(t)
  return fromWallTime(timeZone, w.year, w.month, w.day + days, w.hour, w.minute, w.second) + frac
}

/** "yyyy-MM-dd" of the local day containing `t`. */
export function dayKey(t: number, timeZone: string): string {
  const w = wallTime(t, timeZone)
  return formatDayKey(w.year, w.month, w.day)
}

export function formatDayKey(year: number, month: number, day: number): string {
  const p = (v: number, n: number) => String(v).padStart(n, '0')
  return `${p(year, 4)}-${p(month, 2)}-${p(day, 2)}`
}

/** Weekday of a day key, 1 = Sunday … 7 = Saturday (Foundation's numbering). */
export function weekdayOfDayKey(key: string): number {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(utcSeconds(y!, m!, d!, 12) * 1000).getUTCDay() + 1
}
