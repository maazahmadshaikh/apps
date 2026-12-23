// Port of PrayerCore's PrayerCalculator.swift (Urooj 1.8.1, build 36): the day's times on top of Adhan, the date-line
// fix, Shia rules, extra times and the polar-day rules. Instants are seconds since 1970.

import {
  type CalculationParameters, type DayComponents, type PrayerTimes,
  methodParameters, prayerTimes, roundHalfAway, noAdjustments, qiblaDirection, KAABA,
} from './adhan'
import { sunDeclination, sunPosition } from './astronomy'
import { hijriDate, type HijriDate } from './hijri'
import {
  type PrayerKind, type PrayerSettings, type SavedLocation, type IshaEnd, OBLIGATORY,
  ShiaDefaults, ExtraTimes, adjustment, custom, maghribRuleMinutes, effectiveFajrPrecaution, effectiveImsakMinutes,
  effectiveDuhaMinutes, distanceKm,
} from './settings'
import { addingDays, dayKey, formatDayKey, fromWallTime, isValidTimeZone, startOfDay, utcSeconds, wallTime, weekdayOfDayKey } from './tz'

export interface PrayerTime {
  kind: PrayerKind
  date: number
  dayKey: string
}

export type PolarEstimate = { kind: 'nearestPlace'; latitude: number } | { kind: 'nearestDay'; dayKey: string }

export interface DaySchedule {
  dayKey: string
  referenceDate: number
  times: PrayerTime[]
  middleOfTheNight: number | null
  lastThirdOfTheNight: number | null
  sunset: number | null
  firstThirdOfTheNight: number | null
  islamicMidnight: number | null
  imsak: number | null
  /** Fajr as calculated: the fast begins here. The Fajr shown can be later (the Shia precaution, for the prayer only). */
  dawn: number
  duha: number | null
  duhaPreferred: number | null
  duhaEnd: number | null
  asrPrimeStart: number | null
  asrPrimeEnd: number | null
  /** The Isha row's time; null when the method publishes no Isha angle (Najaf): show "After Maghrib". */
  ishaTime: number | null
  nextFajr: number | null
  tradition: PrayerSettings['tradition']
  estimate: PolarEstimate | null
  /** The sun doesn't get down to the Shia Maghrib angle this night, so sunset stands in for it. */
  maghribAtSunset: boolean
  solarNoon: number | null
}

/**
 * When a prayer can first be marked in the tracker: its time, except that Asr shares Dhuhr's time and Isha shares
 * Maghrib's in the Shia tradition (the times shown there are the preferred or conventional ones).
 */
export const markableFrom = (s: DaySchedule, k: PrayerKind): number | null =>
  timeOf(s, s.tradition === 'shia' ? (k === 'asr' ? 'dhuhr' : k === 'isha' ? 'maghrib' : k) : k)

export const timeOf = (s: DaySchedule, k: PrayerKind): number | null => s.times.find((t) => t.kind === k)?.date ?? null

/** Time zone of a saved place, or the device's own when the runtime doesn't know it (as `TimeZone(identifier:) ?? .current`). */
export function zoneOf(location: SavedLocation): string {
  return isValidTimeZone(location.timeZoneID) ? location.timeZoneID : Intl.DateTimeFormat().resolvedOptions().timeZone
}

// MARK: Parameters

export function parameters(settings: PrayerSettings): CalculationParameters {
  let p: CalculationParameters
  switch (settings.method) {
    case 'leva':
      p = methodParameters('other')
      p.fajrAngle = ShiaDefaults.levaFajrAngle
      p.ishaAngle = ShiaDefaults.levaIshaAngle
      p.maghribAngle = ShiaDefaults.levaMaghribAngle
      break
    case 'najaf':
      p = methodParameters('other')
      p.fajrAngle = ShiaDefaults.najafFajrAngle
      // No Isha angle is published; the Fajr angle stands in only so Adhan's Maghrib check has a later bound.
      p.ishaAngle = ShiaDefaults.najafFajrAngle
      p.maghribAngle = ShiaDefaults.najafMaghribAngle
      break
    case 'custom': {
      const c = settings.customMethod
      p = methodParameters('other')
      p.fajrAngle = custom.fajrAngle(c)
      p.ishaAngle = custom.ishaAngle(c)
      const n = custom.ishaMinutes(c)
      if (n !== null) p.ishaInterval = n
      p.maghribAngle = custom.maghribAngle(c)
      break
    }
    case 'isna': p = methodParameters('northAmerica'); break
    default: p = methodParameters(settings.method)
  }
  if (settings.tradition === 'shia' && settings.method !== 'custom' && maghribRuleMinutes(settings.maghribRule) !== null) p.maghribAngle = null
  p.madhab = settings.asrMethod === 'hanafi' ? 'hanafi' : 'shafi'
  p.highLatitudeRule = settings.highLatitude === 'automatic' ? null : settings.highLatitude
  p.adjustments = {
    fajr: adjustment(settings, 'fajr'),
    sunrise: adjustment(settings, 'sunrise'),
    dhuhr: adjustment(settings, 'dhuhr'),
    asr: adjustment(settings, 'asr'),
    maghrib: adjustment(settings, 'maghrib'),
    isha: adjustment(settings, 'isha'),
  }
  return p
}

/** Minutes after sunset for Maghrib, if a minutes rule applies (Shia rule first, then the custom method's). */
export function maghribMinutes(settings: PrayerSettings): number | null {
  const shiaMinutes = maghribRuleMinutes(settings.maghribRule)
  if (settings.tradition === 'shia' && settings.method !== 'custom' && shiaMinutes !== null) return shiaMinutes
  if (settings.method === 'custom' && settings.customMethod.maghribAngle === null) return custom.maghribMinutes(settings.customMethod)
  return null
}

function sunsetParameters(params: CalculationParameters): CalculationParameters {
  const p = methodParameters('other')
  p.fajrAngle = params.fajrAngle
  p.ishaAngle = params.ishaAngle
  p.ishaInterval = params.ishaInterval
  p.madhab = params.madhab
  p.highLatitudeRule = params.highLatitudeRule
  p.maghribAngle = null
  p.adjustments = noAdjustments()
  return p
}

/** Rounds to the nearest minute (30 s rounds up), like Adhan's `roundedMinute()`. */
export function roundedMinute(t: number): number {
  const whole = Math.floor(t)
  const second = whole - 60 * Math.floor(whole / 60)
  return whole - second + (second >= 30 ? 60 : 0)
}

/** Twilight angles of the chosen method; Isha null for interval methods and Najaf (`HighLatitude.swift`). */
export function twilightAngles(settings: PrayerSettings): { fajr: number; isha: number | null } {
  const p = parameters(settings)
  return { fajr: p.fajrAngle, isha: settings.method === 'najaf' || p.ishaInterval > 0 ? null : p.ishaAngle }
}

// MARK: Library day (date-line fix)

type LibraryTimes = PrayerTimes
interface LibraryPart { date: DayComponents; shift: number; weight: number }

class LibraryDay {
  constructor(readonly latitude: number, readonly longitude: number, readonly parts: LibraryPart[]) {}

  static single(latitude: number, longitude: number, date: DayComponents): LibraryDay {
    return new LibraryDay(latitude, longitude, [{ date, shift: 0, weight: 1 }])
  }

  times(p: CalculationParameters): LibraryTimes | null {
    const days: [LibraryPart, PrayerTimes][] = []
    for (const part of this.parts) {
      const t = prayerTimes(this.latitude, this.longitude, part.date, p)
      if (t) days.push([part, t])
    }
    if (days.length !== this.parts.length || days.length === 0) return null
    const first = days[0]!
    const at = (k: keyof PrayerTimes): number => {
      if (days.length === 1) return first[1][k] + first[0].shift
      const seconds = days.reduce((sum, [part, t]) => sum + (t[k] + part.shift) * part.weight, 0)
      return roundHalfAway(seconds / 60) * 60
    }
    return { fajr: at('fajr'), sunrise: at('sunrise'), dhuhr: at('dhuhr'), asr: at('asr'), maghrib: at('maghrib'), isha: at('isha') }
  }
}

function utcComponents(t: number): DayComponents {
  const d = new Date(t * 1000)
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }
}

/**
 * The library puts solar noon between 00:00 and 24:00 UTC of the date it is given, so near the date line it can
 * return the neighbouring local day's times. Such a day is worked out from the date whose noon does fall on it.
 */
function libraryDay(day: DayComponents, latitude: number, longitude: number, params: CalculationParameters, timeZone: string): LibraryDay {
  const same = LibraryDay.single(latitude, longitude, day)
  const expected = fromWallTime(timeZone, day.year, day.month, day.day, 12)
  const date = utcSeconds(day.year, day.month, day.day)
  const hour = (12 - longitude / 15 + 24) % 24
  const limit = 18 * 3600
  if (hour > 1 && hour < 23 && Math.abs(date + hour * 3600 - expected) < limit - 3600) return same

  const plain = sunsetParameters(params)
  const components = (offset: number) => utcComponents(date + offset * 86_400)
  const noon = (offset: number) => LibraryDay.single(latitude, longitude, components(offset)).times(plain)?.dhuhr ?? null
  let before: { days: number; date: DayComponents } | null = null
  let after: { days: number; date: DayComponents } | null = null
  for (const offset of [0, -1, 1, -2, 2, -3, 3]) {
    const c = components(offset)
    const n = noon(offset)
    const next = noon(offset + 1)
    if (n === null || next === null || !(Math.abs(next - n - 86_400) < 3600)) continue
    const off = n - expected
    if (Math.abs(off) <= limit) return LibraryDay.single(latitude, longitude, c)
    const days = Math.ceil((Math.abs(off) - limit) / 86_400)
    if (off < 0 && days < (before?.days ?? Infinity)) before = { days, date: c }
    if (off > 0 && days < (after?.days ?? Infinity)) after = { days, date: c }
  }
  if (!before || !after) return same
  const gap = before.days + after.days
  return new LibraryDay(latitude, longitude, [
    { date: before.date, shift: before.days * 86_400, weight: after.days / gap },
    { date: after.date, shift: -after.days * 86_400, weight: before.days / gap },
  ])
}

// MARK: Shadow time (Shia Asr prime time)

/** When the afternoon shadow reaches `ratio` × the object's height beyond the noon shadow (bisection). */
export function shadowTime(ratio: number, latitude: number, longitude: number, noon: number, sunset: number): number | null {
  const f = (t: number) => {
    const dec = sunDeclination(t)
    const target = (Math.atan(1 / (ratio + Math.tan((Math.abs(latitude - dec) * Math.PI) / 180))) * 180) / Math.PI
    return sunPosition(t, latitude, longitude).altitude - target
  }
  let lo = noon
  let hi = sunset
  if (!(hi > lo) || !(f(lo) > 0) || !(f(hi) < 0)) return null
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2
    if (f(mid) > 0) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/**
 * An angle-based Maghrib, checked against the sun itself. Where the sun only just reaches the angle, or only just
 * misses it, the library's single correction step can land hours away, even after the next Fajr. Such a time is worked
 * out again; null when the sun never gets that low that night.
 */
function checkedMaghrib(maghrib: number, angle: number, sunset: number, noon: number, latitude: number, longitude: number): number | null {
  const above = (t: number) => sunPosition(t, latitude, longitude).altitude + angle
  let lo = sunset
  let hi = noon + 12 * 3600
  if (above(hi) > 0) return null
  if (Math.abs(above(maghrib)) < 0.3 || above(lo) <= 0) return maghrib
  while (hi - lo > 1) {
    const mid = (lo + hi) / 2
    if (above(mid) > 0) lo = mid
    else hi = mid
  }
  return roundedMinute(hi)
}

// MARK: Exact schedule

/**
 * Minutes from Maghrib to Isha in Ramadan by the Umm al-Qura calendar, instead of 90 (Saudi Ministry of Islamic
 * Affairs: spa.gov.sa/907467, okaz.com.sa/news/local/2064960). Adhan leaves this to the app (its METHODS.md).
 */
export const UMM_AL_QURA_RAMADAN_ISHA = 120

/** The thirds and the middle of the night from sunset to the next day's calculated Fajr, in both traditions. */
function nightFrom(start: number, nextFajr: number | null) {
  const at = (part: number) => (nextFajr === null || !(nextFajr > start) ? null : roundedMinute(start + (nextFajr - start) * part))
  const middle = at(1 / 2)
  return { firstThirdOfTheNight: at(1 / 3), middleOfTheNight: middle, islamicMidnight: middle, lastThirdOfTheNight: at(2 / 3) }
}

/**
 * Times for the local day containing `t`, or null when the sun doesn't rise or set there that day. When the day stands
 * in for another (nearest-day estimates), `forDay` is a moment of that other day, which decides whether it is Ramadan.
 */
export function exactSchedule(t: number, location: SavedLocation, settings: PrayerSettings, forDay = t): DaySchedule | null {
  const tz = zoneOf(location)
  const w = wallTime(t, tz)
  const comps: DayComponents = { year: w.year, month: w.month, day: w.day }
  const { latitude, longitude } = location
  const params = parameters(settings)
  if (settings.method === 'ummAlQura' && hijriDate(forDay, tz, settings.hijriOffset).month === 9) params.ishaInterval = UMM_AL_QURA_RAMADAN_ISHA
  if (settings.highLatitude === 'automatic') {
    // Adhan's own pick compares the signed latitude (> 48), which would treat 52° S like 52° N's south.
    params.highLatitudeRule = Math.abs(latitude) > 48 ? 'seventhOfTheNight' : 'middleOfTheNight'
  }
  const lday = libraryDay(comps, latitude, longitude, params, tz)
  const times = lday.times(params)
  if (!times) return null
  const key = formatDayKey(comps.year, comps.month, comps.day)
  const shia = settings.tradition === 'shia'

  const plain = lday.times(sunsetParameters(params))
  const sunset = plain?.maghrib ?? null
  let maghrib = times.maghrib
  let isha = times.isha
  let maghribAtSunset = false
  if (shia && maghribMinutes(settings) === null && params.maghribAngle !== null) {
    const unbounded = { ...params, ishaInterval: 20 * 60 }
    const u = lday.times(unbounded)
    if (u && plain) {
      const adjust = adjustment(settings, 'maghrib') * 60
      const checked = checkedMaghrib(u.maghrib - adjust, params.maghribAngle, plain.maghrib, plain.dhuhr, latitude, longitude)
      // Sunset is where the library falls back to as well.
      maghribAtSunset = checked === null
      maghrib = (checked ?? plain.maghrib) + adjust
    }
  }
  const minutes = maghribMinutes(settings)
  if (minutes !== null && sunset !== null) {
    const candidate = sunset + (minutes + adjustment(settings, 'maghrib')) * 60
    if (shia || candidate < isha || (settings.method === 'custom' && custom.ishaMinutes(settings.customMethod) !== null)) {
      maghrib = candidate
    }
  }
  const customIsha = settings.method === 'custom' ? custom.ishaMinutes(settings.customMethod) : null
  if (customIsha !== null) {
    isha = maghrib + (customIsha + adjustment(settings, 'isha')) * 60
  }
  let ishaTime: number | null = isha
  if (settings.method === 'najaf') {
    isha = maghrib
    ishaTime = null
  }
  if (isha < maghrib) {
    isha = maghrib
    ishaTime = null
  }
  const precaution = effectiveFajrPrecaution(settings) * 60
  const fajr = precaution > 0 && times.fajr + precaution >= times.sunrise ? times.fajr : times.fajr + precaution
  let asr = times.asr
  let asrPrimeStart: number | null = null
  let asrPrimeEnd: number | null = null
  if (shia && plain && sunset !== null) {
    const noon = plain.dhuhr
    const adjust = adjustment(settings, 'asr') * 60
    const start = shadowTime(ShiaDefaults.asrPrimeStartShadow, latitude, longitude, noon, sunset)
    const end = shadowTime(ShiaDefaults.asrPrimeEndShadow, latitude, longitude, noon, sunset)
    asrPrimeStart = start === null ? null : roundedMinute(start) + adjust
    asrPrimeEnd = end === null ? null : roundedMinute(end) + adjust
    if (asrPrimeStart !== null) asr = asrPrimeStart
  }

  const list: PrayerTime[] = [
    { kind: 'fajr', date: fajr, dayKey: key },
    { kind: 'sunrise', date: times.sunrise, dayKey: key },
    { kind: 'dhuhr', date: times.dhuhr, dayKey: key },
    { kind: 'asr', date: asr, dayKey: key },
    { kind: 'maghrib', date: maghrib, dayKey: key },
    { kind: 'isha', date: isha, dayKey: key },
  ]

  const nextComps = utcComponents(utcSeconds(comps.year, comps.month, comps.day) + 86_400)
  const nextFajr = libraryDay(nextComps, latitude, longitude, params, tz).times(params)?.fajr ?? null

  let duha: number | null = null
  let duhaPreferred: number | null = null
  let duhaEnd: number | null = null
  if (plain) {
    duha = plain.sunrise + effectiveDuhaMinutes(settings) * 60
    duhaPreferred = roundedMinute(plain.sunrise + (plain.dhuhr - plain.sunrise) / 2)
    duhaEnd = plain.dhuhr - ExtraTimes.duhaEndMinutesBeforeNoon * 60
    if (duha >= duhaEnd) {
      duha = duhaPreferred = duhaEnd = null
    } else if (!(duhaPreferred >= duha && duhaPreferred < duhaEnd)) {
      duhaPreferred = null
    }
  }

  return {
    dayKey: key,
    referenceDate: fromWallTime(tz, comps.year, comps.month, comps.day, 12),
    times: list,
    sunset,
    ...nightFrom(sunset ?? maghrib, nextFajr),
    dawn: times.fajr,
    imsak: times.fajr - effectiveImsakMinutes(settings) * 60,
    duha,
    duhaPreferred,
    duhaEnd,
    asrPrimeStart,
    asrPrimeEnd,
    ishaTime,
    nextFajr,
    tradition: settings.tradition,
    estimate: null,
    maghribAtSunset,
    solarNoon: plain?.dhuhr ?? null,
  }
}

// MARK: Polar days

/** Fajr < Sunrise < Dhuhr < Asr < Maghrib, each strictly after the one before. */
export function isDaytimeInOrder(s: DaySchedule): boolean {
  const order: PrayerKind[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib']
  const dates = order.map((k) => timeOf(s, k)).filter((d): d is number => d !== null)
  if (dates.length !== order.length) return false
  for (let i = 1; i < dates.length; i++) if (!(dates[i - 1]! < dates[i]!)) return false
  return true
}

/** Whether a day's own times can stand in for a day without sunrise or sunset. */
export function isInOrder(s: DaySchedule, settings: PrayerSettings): boolean {
  const maghrib = timeOf(s, 'maghrib')
  const isha = timeOf(s, 'isha')
  if (!isDaytimeInOrder(s) || maghrib === null || isha === null) return false
  const ishaMayBeMaghrib = settings.tradition === 'shia' || settings.method === 'najaf'
  return ishaMayBeMaghrib ? isha >= maghrib : isha > maghrib
}

/** The user's own corrections move single times; they say nothing about whether the sun's day can be worked out. */
const uncorrected = (settings: PrayerSettings): PrayerSettings =>
  Object.values(settings.adjustments).some((n) => n) ? { ...settings, adjustments: {} } : settings

/**
 * Whether Isha comes before the next Fajr. A fixed interval after Maghrib (Umm al-Qura, Qatar) can pass it, by more than
 * an hour, where the night is shorter than the interval. By angle, the two may meet where the night is halved between
 * them, a few minutes either way as one night differs from the next.
 */
function ishaBeforeFajr(s: DaySchedule, settings: PrayerSettings, margin = 0): boolean {
  if (s.ishaTime === null || s.nextFajr === null) return true
  return s.ishaTime - s.nextFajr < (parameters(settings).ishaInterval > 0 ? -margin * 60 : 10 * 60)
}
/** Minutes left between a stand-in's Isha and Fajr: the next day's stand-in is another place or day, with another Fajr. */
const STAND_IN_MARGIN = 30

function nearestPlaceSchedule(t: number, location: SavedLocation, settings: PrayerSettings): DaySchedule | null {
  const sign = location.latitude < 0 ? -1 : 1
  const place = (absLatitude: number) => ({ ...location, latitude: sign * absLatitude })
  const plain = uncorrected(settings)
  const works = (absLatitude: number): boolean => {
    const s = exactSchedule(t, place(absLatitude), plain)
    // The place must have a next Fajr too: the last day before its own polar day or night would be a poor stand-in.
    return s !== null && s.nextFajr !== null && isInOrder(s, settings) && ishaBeforeFajr(s, plain, STAND_IN_MARGIN)
  }
  let lo = 60.0
  let hi = Math.abs(location.latitude)
  if (!(hi > lo)) return null
  while (hi - lo > 0.01) {
    const mid = (lo + hi) / 2
    if (works(mid)) lo = mid
    else hi = mid
  }
  while (!works(lo)) {
    lo -= 1
    if (lo < 50) return null
  }
  const result = exactSchedule(t, place(lo), settings)
  if (result) result.estimate = { kind: 'nearestPlace', latitude: sign * lo }
  return result
}

function moved(s: DaySchedule, t: number, tz: string, source: number): DaySchedule {
  const targetStart = startOfDay(t, tz)
  const delta = targetStart - startOfDay(source, tz)
  const key = dayKey(targetStart, tz)
  const m = (d: number | null) => (d === null ? null : d + delta)
  return {
    dayKey: key,
    referenceDate: targetStart + 12 * 3600,
    times: s.times.map((p) => ({ kind: p.kind, date: p.date + delta, dayKey: key })),
    middleOfTheNight: m(s.middleOfTheNight),
    lastThirdOfTheNight: m(s.lastThirdOfTheNight),
    sunset: m(s.sunset),
    firstThirdOfTheNight: m(s.firstThirdOfTheNight),
    islamicMidnight: m(s.islamicMidnight),
    imsak: m(s.imsak),
    dawn: s.dawn + delta,
    duha: m(s.duha),
    duhaPreferred: m(s.duhaPreferred),
    duhaEnd: m(s.duhaEnd),
    asrPrimeStart: m(s.asrPrimeStart),
    asrPrimeEnd: m(s.asrPrimeEnd),
    ishaTime: m(s.ishaTime),
    nextFajr: m(s.nextFajr),
    tradition: s.tradition,
    estimate: { kind: 'nearestDay', dayKey: s.dayKey },
    maghribAtSunset: s.maghribAtSunset,
    solarNoon: m(s.solarNoon),
  }
}

function nearestDaySchedule(t: number, location: SavedLocation, settings: PrayerSettings): DaySchedule | null {
  const tz = zoneOf(location)
  const start = startOfDay(t, tz)
  const plain = uncorrected(settings)
  for (let offset = 1; offset <= 200; offset++) {
    for (const sign of [-1, 1]) {
      const other = addingDays(start, sign * offset, tz)
      const noon = other + 12 * 3600
      const source = exactSchedule(noon, location, plain, t)
      if (!source || source.nextFajr === null || !isInOrder(source, settings) || !ishaBeforeFajr(source, plain, STAND_IN_MARGIN)) continue
      const own = plain === settings ? source : exactSchedule(noon, location, settings, t)
      return own && moved(own, t, tz, other)
    }
  }
  return null
}

/** The day's own times where the sun gives them, or else the estimate `settings.polarRule` asks for. */
function resolved(t: number, location: SavedLocation, settings: PrayerSettings): DaySchedule | null {
  const exact = exactSchedule(t, location, settings)
  const plain = uncorrected(settings)
  const sound = plain === settings ? exact : exact && exactSchedule(t, location, plain)
  const usable = exact !== null && sound !== null && isDaytimeInOrder(sound)
  if (usable && ishaBeforeFajr(sound, plain)) return exact
  const estimate = settings.polarRule === 'nearestPlace' ? nearestPlaceSchedule(t, location, settings)
    : settings.polarRule === 'nearestDay' ? nearestDaySchedule(t, location, settings) : null
  return estimate ?? (usable ? exact : null)
}

// The screens ask for the same few days every second, and an estimate looks at many days or places.
const recent = new Map<string, DaySchedule | null>()

/** The calculated times for the local day containing `t` (polar days estimated by `settings.polarRule`). */
export function schedule(t: number, location: SavedLocation, settings: PrayerSettings): DaySchedule | null {
  const tz = zoneOf(location)
  const key = JSON.stringify([dayKey(t, tz), location.latitude, location.longitude, tz, settings])
  const known = recent.get(key)
  if (known !== undefined) return known
  const s = resolved(t, location, settings)
  // Near polar day and night the next day can be estimated from another place or day: its Fajr ends this night.
  if (s && Math.abs(location.latitude) >= 60) {
    const next = resolved(addingDays(startOfDay(t, tz), 1, tz) + 12 * 3600, location, settings)
    if (next && (s.estimate || next.estimate || s.nextFajr === null)) Object.assign(s, { nextFajr: next.dawn, ...nightFrom(s.sunset ?? timeOf(s, 'maghrib')!, next.dawn) })
  }
  if (recent.size > 1000) recent.clear()
  recent.set(key, s)
  return s
}

/**
 * The Hijri date at `now`. With "changes at Maghrib" on, it moves on at the day's Maghrib, also when that comes after
 * midnight (Iceland in June): until then the day before goes on.
 */
export function hijriNow(now: number, location: SavedLocation, settings: PrayerSettings): HijriDate {
  const tz = zoneOf(location)
  if (!settings.hijriAdvancesAtMaghrib) return hijriDate(now, tz, settings.hijriOffset)
  const maghrib = (t: number) => {
    const s = schedule(t, location, settings)
    return s && timeOf(s, 'maghrib')
  }
  const before = addingDays(now, -1, tz)
  const late = maghrib(before)
  if (late !== null && now < late) return hijriDate(before, tz, settings.hijriOffset)
  return hijriDate(now, tz, settings.hijriOffset, maghrib(now))
}

/** Consecutive local days starting with the day containing `start`. */
export function schedules(start: number, days: number, location: SavedLocation, settings: PrayerSettings): DaySchedule[] {
  const tz = zoneOf(location)
  const first = startOfDay(start, tz)
  const out: DaySchedule[] = []
  for (let offset = 0; offset < Math.max(days, 0); offset++) {
    const day = addingDays(first, offset, tz)
    const s = schedule(day + 12 * 3600, location, settings)
    if (s) out.push(s)
  }
  return out
}

export interface PrayerMoment {
  current: PrayerTime
  next: PrayerTime
  nextPrayer: PrayerTime
}

/** Where `now` sits between prayer times (looks at yesterday, today and tomorrow). */
export function moment(now: number, location: SavedLocation, settings: PrayerSettings): PrayerMoment | null {
  const tz = zoneOf(location)
  const events = schedules(addingDays(now, -1, tz), 3, location, settings).flatMap((s) => s.times).sort((a, b) => a.date - b.date)
  const current = [...events].reverse().find((e) => e.date <= now)
  const next = events.find((e) => e.date > now)
  const nextPrayer = events.find((e) => e.date > now && OBLIGATORY.includes(e.kind))
  if (!current || !next || !nextPrayer) return null
  return { current, next, nextPrayer }
}

export function momentProgress(m: PrayerMoment, now: number): number {
  const total = m.next.date - m.current.date
  if (!(total > 0)) return 0
  return Math.min(Math.max((now - m.current.date) / total, 0), 1)
}

/** Upcoming time markers after `now`, starting with yesterday, whose Isha can fall after midnight. */
export function upcoming(now: number, count: number, location: SavedLocation, settings: PrayerSettings, includeSunrise = true): PrayerTime[] {
  if (count <= 0) return []
  const tz = zoneOf(location)
  const days = Math.max(2, Math.trunc(count / 5) + 2) + 1
  return schedules(addingDays(now, -1, tz), days, location, settings)
    .flatMap((s) => s.times)
    .filter((e) => e.date > now && (includeSunrise || OBLIGATORY.includes(e.kind)))
    .sort((a, b) => a.date - b.date)
    .slice(0, count)
}

// MARK: Rows and ends

/** When a prayer's time ends (`DaySchedule.end(of:ishaEnd:)`). */
export function endOf(s: DaySchedule, kind: PrayerKind, ishaEnd: IshaEnd = 'midnight'): number | null {
  const shia = s.tradition === 'shia'
  switch (kind) {
    case 'fajr': return timeOf(s, 'sunrise')
    case 'sunrise': return null
    case 'dhuhr': return shia ? s.sunset : timeOf(s, 'asr')
    case 'asr': return s.sunset ?? timeOf(s, 'maghrib')
    case 'maghrib': return shia ? s.islamicMidnight : timeOf(s, 'isha')
    case 'isha': return ishaEnd === 'fajr' ? s.nextFajr : s.islamicMidnight
  }
}

export type RowKind = 'imsak' | 'fajr' | 'sunrise' | 'duha' | 'dhuhr' | 'asr' | 'sunset' | 'maghrib' | 'isha' | 'firstThird' | 'midnight' | 'lastThird'

export interface ScheduleRow {
  kind: RowKind
  /** null only for Isha with a method that has no Isha angle ("After Maghrib", see `note`). */
  date: number | null
  /** English string key, translated by the interface (the app's Localizable.xcstrings keys). */
  title: string
  prayer: PrayerKind | null
  note: string | null
  dayKey: string
}

/** The rows of a day's timetable, in order, as `settings` asks (`DaySchedule.rows`). */
export function rows(s: DaySchedule, settings: PrayerSettings): ScheduleRow[] {
  const shia = s.tradition === 'shia'
  const out: ScheduleRow[] = []
  const add = (kind: RowKind, date: number | null, title: string, prayer: PrayerKind | null = null, note: string | null = null) =>
    out.push({ kind, date, title, prayer, note, dayKey: s.dayKey })
  // A night or morning that can't be worked out leaves its rows out.
  const extra = (kind: RowKind, date: number | null, title: string, note: string | null = null) => {
    if (date !== null) add(kind, date, title, null, note)
  }
  const p = (k: PrayerKind) => timeOf(s, k)
  if (settings.showImsak) extra('imsak', s.imsak, 'Imsak', 'A precaution before Fajr')
  add('fajr', p('fajr'), 'Fajr', 'fajr')
  add('sunrise', p('sunrise'), 'Sunrise', 'sunrise')
  if (settings.showDuha) extra('duha', s.duha, 'Duha', 'Until shortly before Dhuhr')
  add('dhuhr', p('dhuhr'), weekdayOfDayKey(s.dayKey) === 6 ? 'Jumuʿah' : 'Dhuhr', 'dhuhr')
  if (shia) {
    if (settings.showAsr) add('asr', p('asr'), 'Asr (prime time)', 'asr')
    extra('sunset', s.sunset, 'Sunset')
    add('maghrib', p('maghrib'), 'Maghrib', 'maghrib')
    if (settings.showIsha) {
      add('isha', s.ishaTime, 'Isha', 'isha', s.ishaTime === null ? 'After Maghrib' : "The method's conventional Isha angle")
    }
  } else {
    add('asr', p('asr'), 'Asr', 'asr')
    add('maghrib', p('maghrib'), 'Maghrib', 'maghrib')
    add('isha', p('isha'), 'Isha', 'isha')
  }
  if (settings.showFirstThird) extra('firstThird', s.firstThirdOfTheNight, 'First third of the night')
  if (settings.showMidnight) extra('midnight', s.islamicMidnight, shia ? 'Islamic midnight' : 'Middle of the night')
  if (settings.showLastThird) extra('lastThird', s.lastThirdOfTheNight, 'Last third of the night')
  return out
}

// MARK: Qibla

export function qiblaBearing(location: SavedLocation, method: PrayerSettings['qiblaMethod'] = 'greatCircle'): number {
  return method === 'greatCircle' ? qiblaDirection(location.latitude, location.longitude) : rhumbLineBearing(location.latitude, location.longitude)
}

export function rhumbLineBearing(latitude: number, longitude: number): number {
  const p1 = (latitude * Math.PI) / 180
  const p2 = (KAABA.latitude * Math.PI) / 180
  let dl = ((KAABA.longitude - longitude) * Math.PI) / 180
  if (dl > Math.PI) dl -= 2 * Math.PI
  if (dl < -Math.PI) dl += 2 * Math.PI
  const dpsi = Math.log(Math.tan(Math.PI / 4 + p2 / 2) / Math.tan(Math.PI / 4 + p1 / 2))
  const theta = (Math.atan2(dl, dpsi) * 180) / Math.PI
  return (theta + 360) % 360
}

export const qiblaDistanceKm = (location: SavedLocation) => distanceKm(location, KAABA.latitude, KAABA.longitude)

/** Eight-point compass key for a bearing ("N", "NE", …), translated by the interface. */
export function cardinal(bearing: number): string {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  const normalized = ((bearing % 360) + 360) % 360
  return names[Math.trunc((normalized + 22.5) / 45) % 8]!
}
