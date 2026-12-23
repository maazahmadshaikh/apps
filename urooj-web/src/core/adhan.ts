// TypeScript port of adhan-swift 1.4.0 (revision 6dc8309951fdaa0cd124c52b9a8de7e0da1ff2ce), the prayer-time library
// the Urooj apps use. https://github.com/batoulapps/adhan-swift. MIT licence, Copyright (c) 2015 Batoul Apps.
// Ported line by line so the web app gives the same times as the iPhone, Mac and Android apps; instants are seconds
// since 1970, as Swift's `Date.timeIntervalSince1970`.

import { utcSeconds } from './tz'

export interface DayComponents {
  year: number
  month: number
  day: number
}

/** Rounds half away from zero, like Swift's `round()` and `.rounded()`. */
export function roundHalfAway(x: number): number {
  return x < 0 ? -Math.round(-x) : Math.round(x)
}

function isNormal(x: number): boolean {
  return Number.isFinite(x) && x !== 0 && Math.abs(x) >= 2.2250738585072014e-308
}

function normalizedToScale(value: number, max: number): number {
  return value - max * Math.floor(value / max)
}

const rad = (deg: number) => (deg * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI
const unwound = (d: number) => normalizedToScale(d, 360)
function quadrantShifted(d: number): number {
  if (d >= -180 && d <= 180) return d
  return d - 360 * roundHalfAway(d / 360)
}

// MARK: Astronomical

/** How far (degrees) from its angle a time may leave the sun: a quarter is one or two minutes, rarely more. */
const MAX_ALTITUDE_ERROR = 0.25

const Astronomical = {
  meanSolarLongitude(T: number): number {
    return unwound(280.4664567 + 36000.76983 * T + 0.0003032 * T ** 2)
  },
  meanLunarLongitude(T: number): number {
    return unwound(218.3165 + 481267.8813 * T)
  },
  ascendingLunarNodeLongitude(T: number): number {
    return unwound(125.04452 - 1934.136261 * T + 0.0020708 * T ** 2 + T ** 3 / 450000)
  },
  meanSolarAnomaly(T: number): number {
    return unwound(357.52911 + 35999.05029 * T - 0.0001537 * T ** 2)
  },
  solarEquationOfTheCenter(T: number, M: number): number {
    const Mrad = rad(M)
    const term1 = (1.914602 - 0.004817 * T - 0.000014 * T ** 2) * Math.sin(Mrad)
    const term2 = (0.019993 - 0.000101 * T) * Math.sin(2 * Mrad)
    const term3 = 0.000289 * Math.sin(3 * Mrad)
    return term1 + term2 + term3
  },
  apparentSolarLongitude(T: number, L0: number): number {
    const longitude = L0 + Astronomical.solarEquationOfTheCenter(T, Astronomical.meanSolarAnomaly(T))
    const omega = 125.04 - 1934.136 * T
    return unwound(longitude - 0.00569 - 0.00478 * Math.sin(rad(omega)))
  },
  meanObliquityOfTheEcliptic(T: number): number {
    return 23.439291 - 0.013004167 * T - 0.0000001639 * T ** 2 + 0.0000005036 * T ** 3
  },
  apparentObliquityOfTheEcliptic(T: number, e0: number): number {
    const O = 125.04 - 1934.136 * T
    return e0 + 0.00256 * Math.cos(rad(O))
  },
  meanSiderealTime(T: number): number {
    const JD = T * 36525 + 2451545.0
    const theta = 280.46061837 + 360.98564736629 * (JD - 2451545) + 0.000387933 * T ** 2 - T ** 3 / 38710000
    return unwound(theta)
  },
  nutationInLongitude(L0: number, Lp: number, omega: number): number {
    const term1 = (-17.2 / 3600) * Math.sin(rad(omega))
    const term2 = (1.32 / 3600) * Math.sin(2 * rad(L0))
    const term3 = (0.23 / 3600) * Math.sin(2 * rad(Lp))
    const term4 = (0.21 / 3600) * Math.sin(2 * rad(omega))
    return term1 - term2 - term3 + term4
  },
  nutationInObliquity(L0: number, Lp: number, omega: number): number {
    const term1 = (9.2 / 3600) * Math.cos(rad(omega))
    const term2 = (0.57 / 3600) * Math.cos(2 * rad(L0))
    const term3 = (0.1 / 3600) * Math.cos(2 * rad(Lp))
    const term4 = (0.09 / 3600) * Math.cos(2 * rad(omega))
    return term1 + term2 + term3 - term4
  },
  altitudeOfCelestialBody(phi: number, delta: number, H: number): number {
    const term1 = Math.sin(rad(phi)) * Math.sin(rad(delta))
    const term2 = Math.cos(rad(phi)) * Math.cos(rad(delta)) * Math.cos(rad(H))
    return deg(Math.asin(term1 + term2))
  },
  approximateTransit(L: number, theta0: number, a2: number): number {
    const Lw = L * -1
    return normalizedToScale((a2 + Lw - theta0) / 360, 1)
  },
  correctedTransit(m0: number, L: number, theta0: number, a2: number, a1: number, a3: number): number {
    const Lw = L * -1
    const theta = unwound(theta0 + 360.985647 * m0)
    const a = unwound(Astronomical.interpolateAngles(a2, a1, a3, m0))
    const H = quadrantShifted(theta - Lw - a)
    const dm = H / -360
    return (m0 + dm) * 24
  },
  correctedHourAngle(
    m0: number, h0: number, latitude: number, longitude: number, afterTransit: boolean, theta0: number,
    a2: number, a1: number, a3: number, d2: number, d1: number, d3: number,
  ): number {
    const Lw = longitude * -1
    const term1 = Math.sin(rad(h0)) - Math.sin(rad(latitude)) * Math.sin(rad(d2))
    const term2 = Math.cos(rad(latitude)) * Math.cos(rad(d2))
    const H0 = deg(Math.acos(term1 / term2))
    const altitudeAt = (m: number): number => {
      const theta = unwound(theta0 + 360.985647 * m)
      const a = unwound(Astronomical.interpolateAngles(a2, a1, a3, m))
      return Astronomical.altitudeOfCelestialBody(latitude, Astronomical.interpolate(d2, d1, d3, m), theta - Lw - a)
    }
    const m = afterTransit ? m0 + H0 / 360 : m0 - H0 / 360
    const theta = unwound(theta0 + 360.985647 * m)
    const a = unwound(Astronomical.interpolateAngles(a2, a1, a3, m))
    const d = Astronomical.interpolate(d2, d1, d3, m)
    const H = theta - Lw - a
    const h = Astronomical.altitudeOfCelestialBody(latitude, d, H)
    const term3 = h - h0
    const term4 = 360 * Math.cos(rad(d)) * Math.cos(rad(latitude)) * Math.sin(rad(H))
    const dm = term3 / term4
    // Not in Adhan: where the sun only just reaches the angle (sunrise and sunset near the polar circles, twilight in
    // summer), one correction step can land hours away, with the sun far from the angle. Find the crossing itself.
    if (!(Math.abs(altitudeAt(m + dm) - h0) > MAX_ALTITUDE_ERROR)) return (m + dm) * 24
    let high = m0
    let low = afterTransit ? m0 + 0.5 : m0 - 0.5
    if (altitudeAt(high) < h0 || altitudeAt(low) > h0) return NaN
    for (let i = 0; i < 30; i++) {
      const mid = (high + low) / 2
      if (altitudeAt(mid) > h0) high = mid
      else low = mid
    }
    return ((high + low) / 2) * 24
  },
  interpolate(y2: number, y1: number, y3: number, n: number): number {
    const a = y2 - y1
    const b = y3 - y2
    const c = b - a
    return y2 + (n / 2) * (a + b + n * c)
  },
  interpolateAngles(y2: number, y1: number, y3: number, n: number): number {
    const a = unwound(y2 - y1)
    const b = unwound(y3 - y2)
    const c = b - a
    return y2 + (n / 2) * (a + b + n * c)
  },
  julianDay(year: number, month: number, day: number, hours = 0): number {
    const Y = month > 2 ? year : year - 1
    const M = month > 2 ? month : month + 12
    const D = day + hours / 24
    const A = Math.trunc(Y / 100)
    const B = 2 - A + Math.trunc(A / 4)
    const i0 = Math.trunc(365.25 * (Y + 4716))
    const i1 = Math.trunc(30.6001 * (M + 1))
    return i0 + i1 + D + B - 1524.5
  },
  julianCentury(JD: number): number {
    return (JD - 2451545.0) / 36525
  },
  isLeapYear(year: number): boolean {
    if (year % 4 !== 0) return false
    if (year % 100 === 0 && year % 400 !== 0) return false
    return true
  },
  seasonAdjustedMorningTwilight(latitude: number, day: number, year: number, sunrise: number): number {
    const lat = Math.abs(latitude)
    const a = 75 + (28.65 / 55.0) * lat
    const b = 75 + (19.44 / 55.0) * lat
    const c = 75 + (32.74 / 55.0) * lat
    const d = 75 + (48.1 / 55.0) * lat
    const adjustment = seasonal(a, b, c, d, Astronomical.daysSinceSolstice(day, year, latitude))
    return sunrise + roundHalfAway(adjustment * -60.0)
  },
  seasonAdjustedEveningTwilight(latitude: number, day: number, year: number, sunset: number, shafaq: Shafaq): number {
    const lat = Math.abs(latitude)
    let a: number, b: number, c: number, d: number
    switch (shafaq) {
      case 'general':
        a = 75 + (25.6 / 55.0) * lat
        b = 75 + (2.05 / 55.0) * lat
        c = 75 - (9.21 / 55.0) * lat
        d = 75 + (6.14 / 55.0) * lat
        break
      case 'ahmer':
        a = 62 + (17.4 / 55.0) * lat
        b = 62 - (7.16 / 55.0) * lat
        c = 62 + (5.12 / 55.0) * lat
        d = 62 + (19.44 / 55.0) * lat
        break
      case 'abyad':
        a = 75 + (25.6 / 55.0) * lat
        b = 75 + (7.16 / 55.0) * lat
        c = 75 + (36.84 / 55.0) * lat
        d = 75 + (81.84 / 55.0) * lat
        break
    }
    const adjustment = seasonal(a, b, c, d, Astronomical.daysSinceSolstice(day, year, latitude))
    return sunset + roundHalfAway(adjustment * 60.0)
  },
  daysSinceSolstice(dayOfYear: number, year: number, latitude: number): number {
    let days = 0
    const northernOffset = 10
    const southernOffset = Astronomical.isLeapYear(year) ? 173 : 172
    const daysInYear = Astronomical.isLeapYear(year) ? 366 : 365
    if (latitude >= 0) {
      days = dayOfYear + northernOffset
      if (days >= daysInYear) days = days - daysInYear
    } else {
      days = dayOfYear - southernOffset
      if (days < 0) days = days + daysInYear
    }
    return days
  },
}

function seasonal(a: number, b: number, c: number, d: number, dyy: number): number {
  if (dyy < 91) return a + ((b - a) / 91.0) * dyy
  if (dyy < 137) return b + ((c - b) / 46.0) * (dyy - 91)
  if (dyy < 183) return c + ((d - c) / 46.0) * (dyy - 137)
  if (dyy < 229) return d + ((c - d) / 46.0) * (dyy - 183)
  if (dyy < 275) return c + ((b - c) / 46.0) * (dyy - 229)
  return b + ((a - b) / 91.0) * (dyy - 275)
}

// MARK: Solar coordinates and time

class SolarCoordinates {
  readonly declination: number
  readonly rightAscension: number
  readonly apparentSiderealTime: number

  constructor(julianDay: number) {
    const T = Astronomical.julianCentury(julianDay)
    const L0 = Astronomical.meanSolarLongitude(T)
    const Lp = Astronomical.meanLunarLongitude(T)
    const omega = Astronomical.ascendingLunarNodeLongitude(T)
    const lambda = rad(Astronomical.apparentSolarLongitude(T, L0))
    const theta0 = Astronomical.meanSiderealTime(T)
    const dPsi = Astronomical.nutationInLongitude(L0, Lp, omega)
    const dEps = Astronomical.nutationInObliquity(L0, Lp, omega)
    const eps0 = Astronomical.meanObliquityOfTheEcliptic(T)
    const epsApp = rad(Astronomical.apparentObliquityOfTheEcliptic(T, eps0))
    this.declination = deg(Math.asin(Math.sin(epsApp) * Math.sin(lambda)))
    this.rightAscension = unwound(deg(Math.atan2(Math.cos(epsApp) * Math.sin(lambda), Math.cos(lambda))))
    this.apparentSiderealTime = theta0 + (dPsi * 3600 * Math.cos(rad(eps0 + dEps))) / 3600
  }
}

/** A UTC wall time as Adhan's `DateComponents` (whole hour, minute, second; may be out of range). */
interface HMS extends DayComponents {
  hour: number
  minute: number
  second: number
}

function settingHour(date: DayComponents, value: number): HMS | null {
  if (!isNormal(value)) return null
  const hours = Math.floor(value)
  const minutes = Math.floor((value - hours) * 60)
  const seconds = Math.floor((value - (hours + minutes / 60)) * 60 * 60)
  return { year: date.year, month: date.month, day: date.day, hour: hours, minute: minutes, second: seconds }
}

function toSeconds(c: HMS): number {
  return utcSeconds(c.year, c.month, c.day, c.hour, c.minute, c.second)
}

class SolarTime {
  readonly date: DayComponents
  readonly latitude: number
  readonly longitude: number
  readonly solar: SolarCoordinates
  readonly transit: HMS
  readonly sunrise: HMS
  readonly sunset: HMS
  private readonly prevSolar: SolarCoordinates
  private readonly nextSolar: SolarCoordinates
  private readonly approxTransit: number

  static make(date: DayComponents, latitude: number, longitude: number): SolarTime | null {
    const s = new SolarTime(date, latitude, longitude)
    return s.ok ? s : null
  }

  private ok = true

  private constructor(date: DayComponents, latitude: number, longitude: number) {
    const jd = Astronomical.julianDay(date.year, date.month, date.day, 0)
    const prevSolar = new SolarCoordinates(jd - 1)
    const solar = new SolarCoordinates(jd)
    const nextSolar = new SolarCoordinates(jd + 1)
    const m0 = Astronomical.approximateTransit(longitude, solar.apparentSiderealTime, solar.rightAscension)
    const solarAltitude = -50.0 / 60.0
    this.date = { year: date.year, month: date.month, day: date.day }
    this.latitude = latitude
    this.longitude = longitude
    this.solar = solar
    this.prevSolar = prevSolar
    this.nextSolar = nextSolar
    this.approxTransit = m0
    const transitTime = Astronomical.correctedTransit(m0, longitude, solar.apparentSiderealTime, solar.rightAscension, prevSolar.rightAscension, nextSolar.rightAscension)
    const sunriseTime = this.hourAngle(solarAltitude, false)
    const sunsetTime = this.hourAngle(solarAltitude, true)
    const t = settingHour(this.date, transitTime)
    const r = settingHour(this.date, sunriseTime)
    const s = settingHour(this.date, sunsetTime)
    if (!t || !r || !s) {
      this.ok = false
      this.transit = this.sunrise = this.sunset = { ...this.date, hour: 0, minute: 0, second: 0 }
      return
    }
    this.transit = t
    this.sunrise = r
    this.sunset = s
  }

  private hourAngle(angle: number, afterTransit: boolean): number {
    const { solar, prevSolar, nextSolar } = this
    return Astronomical.correctedHourAngle(
      this.approxTransit, angle, this.latitude, this.longitude, afterTransit, solar.apparentSiderealTime,
      solar.rightAscension, prevSolar.rightAscension, nextSolar.rightAscension,
      solar.declination, prevSolar.declination, nextSolar.declination,
    )
  }

  timeForSolarAngle(angle: number, afterTransit: boolean): HMS | null {
    return settingHour(this.date, this.hourAngle(angle, afterTransit))
  }

  afternoon(shadowLength: number): HMS | null {
    const tangent = Math.abs(this.latitude - this.solar.declination)
    const inverse = shadowLength + Math.tan(rad(tangent))
    const angle = deg(Math.atan(1.0 / inverse))
    return this.timeForSolarAngle(angle, true)
  }
}

// MARK: Models

export type CalculationMethod =
  | 'muslimWorldLeague' | 'egyptian' | 'karachi' | 'ummAlQura' | 'dubai' | 'moonsightingCommittee'
  | 'northAmerica' | 'kuwait' | 'qatar' | 'singapore' | 'tehran' | 'turkey' | 'other'
export type Madhab = 'shafi' | 'hanafi'
export type HighLatitudeRule = 'middleOfTheNight' | 'seventhOfTheNight' | 'twilightAngle'
export type Rounding = 'nearest' | 'up' | 'none'
export type Shafaq = 'general' | 'ahmer' | 'abyad'

export interface PrayerAdjustments {
  fajr: number
  sunrise: number
  dhuhr: number
  asr: number
  maghrib: number
  isha: number
}

export const noAdjustments = (): PrayerAdjustments => ({ fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 })

export interface CalculationParameters {
  method: CalculationMethod
  fajrAngle: number
  maghribAngle: number | null
  ishaAngle: number
  ishaInterval: number
  madhab: Madhab
  highLatitudeRule: HighLatitudeRule | null
  adjustments: PrayerAdjustments
  rounding: Rounding
  shafaq: Shafaq
  methodAdjustments: PrayerAdjustments
}

function params(method: CalculationMethod, fajrAngle: number, ishaAngle: number, extra: Partial<CalculationParameters> = {}): CalculationParameters {
  return {
    method, fajrAngle, ishaAngle, maghribAngle: null, ishaInterval: 0, madhab: 'shafi', highLatitudeRule: null,
    adjustments: noAdjustments(), rounding: 'nearest', shafaq: 'general', methodAdjustments: noAdjustments(), ...extra,
  }
}

const adj = (a: Partial<PrayerAdjustments>): PrayerAdjustments => ({ ...noAdjustments(), ...a })

/** `CalculationMethod.params`: a fresh copy each time. */
export function methodParameters(method: CalculationMethod): CalculationParameters {
  switch (method) {
    case 'muslimWorldLeague': return params(method, 18, 17, { methodAdjustments: adj({ dhuhr: 1 }) })
    case 'egyptian': return params(method, 19.5, 17.5, { methodAdjustments: adj({ dhuhr: 1 }) })
    case 'karachi': return params(method, 18, 18, { methodAdjustments: adj({ dhuhr: 1 }) })
    case 'ummAlQura': return params(method, 18.5, 0, { ishaInterval: 90 })
    case 'dubai': return params(method, 18.2, 18.2, { methodAdjustments: adj({ sunrise: -3, dhuhr: 3, asr: 3, maghrib: 3 }) })
    case 'moonsightingCommittee': return params(method, 18, 18, { methodAdjustments: adj({ dhuhr: 5, maghrib: 3 }) })
    case 'northAmerica': return params(method, 15, 15, { methodAdjustments: adj({ dhuhr: 1 }) })
    case 'kuwait': return params(method, 18, 17.5)
    case 'qatar': return params(method, 18, 0, { ishaInterval: 90 })
    case 'singapore': return params(method, 20, 18, { methodAdjustments: adj({ dhuhr: 1 }), rounding: 'up' })
    case 'tehran': return params(method, 17.7, 14, { maghribAngle: 4.5 })
    case 'turkey': return params(method, 18, 17, { methodAdjustments: adj({ fajr: 0, sunrise: -7, dhuhr: 5, asr: 4, maghrib: 7, isha: 0 }) })
    case 'other': return params(method, 0, 0)
  }
}

function nightPortions(p: CalculationParameters, latitude: number): { fajr: number; isha: number } {
  const rule = p.highLatitudeRule ?? (latitude > 48 ? 'seventhOfTheNight' : 'middleOfTheNight')
  switch (rule) {
    case 'middleOfTheNight': return { fajr: 1 / 2, isha: 1 / 2 }
    case 'seventhOfTheNight': return { fajr: 1 / 7, isha: 1 / 7 }
    case 'twilightAngle': return { fajr: p.fajrAngle / 60, isha: p.ishaAngle / 60 }
  }
}

/** `Date.roundedMinute(rounding:)`: whole seconds, then to the minute. */
export function adhanRoundedMinute(t: number, rounding: Rounding = 'nearest'): number {
  const whole = Math.floor(t)
  const second = whole - 60 * Math.floor(whole / 60)
  switch (rounding) {
    case 'nearest': return whole - second + (second >= 30 ? 60 : 0)
    case 'up': return whole - second + (second > 0 ? 60 : 0)
    case 'none': return whole
  }
}

export interface PrayerTimes {
  fajr: number
  sunrise: number
  dhuhr: number
  asr: number
  maghrib: number
  isha: number
}

function dayOfYear(date: DayComponents): number {
  const start = utcSeconds(date.year, 1, 1)
  return Math.round((utcSeconds(date.year, date.month, date.day) - start) / 86_400) + 1
}

/** `PrayerTimes(coordinates:date:calculationParameters:)`; null where Adhan returns nil. */
export function prayerTimes(latitude: number, longitude: number, date: DayComponents, p: CalculationParameters): PrayerTimes | null {
  const prayerDate = utcSeconds(date.year, date.month, date.day)
  const tomorrowDate = new Date((prayerDate + 86_400) * 1000)
  const tomorrow: DayComponents = { year: tomorrowDate.getUTCFullYear(), month: tomorrowDate.getUTCMonth() + 1, day: tomorrowDate.getUTCDate() }
  const doy = dayOfYear(date)
  const year = date.year

  const solarTime = SolarTime.make(date, latitude, longitude)
  const tomorrowSolarTime = SolarTime.make(tomorrow, latitude, longitude)
  if (!solarTime || !tomorrowSolarTime) return null
  const sunriseDate = toSeconds(solarTime.sunrise)
  const sunsetDate = toSeconds(solarTime.sunset)
  const tomorrowSunrise = toSeconds(tomorrowSolarTime.sunrise)

  const tempSunrise = sunriseDate
  let tempMaghrib: number = sunsetDate
  const tempDhuhr = toSeconds(solarTime.transit)
  let tempAsr: number | null = null
  const asrComponents = solarTime.afternoon(p.madhab === 'hanafi' ? 2 : 1)
  if (asrComponents) tempAsr = toSeconds(asrComponents)

  const night = tomorrowSunrise - sunsetDate
  let tempFajr: number | null = null
  const fajrComponents = solarTime.timeForSolarAngle(-p.fajrAngle, false)
  if (fajrComponents) tempFajr = toSeconds(fajrComponents)
  if (p.method === 'moonsightingCommittee' && latitude >= 55) {
    tempFajr = sunriseDate - night / 7
  }
  const safeFajr = p.method !== 'moonsightingCommittee'
    ? sunriseDate - nightPortions(p, latitude).fajr * night
    : Astronomical.seasonAdjustedMorningTwilight(latitude, doy, year, sunriseDate)
  if (tempFajr === null || tempFajr < safeFajr) tempFajr = safeFajr

  let tempIsha: number | null = null
  if (p.ishaInterval > 0) {
    tempIsha = tempMaghrib + p.ishaInterval * 60
  } else {
    const ishaComponents = solarTime.timeForSolarAngle(-p.ishaAngle, true)
    if (ishaComponents) tempIsha = toSeconds(ishaComponents)
    if (p.method === 'moonsightingCommittee' && latitude >= 55) {
      tempIsha = sunsetDate + night / 7
    }
    const safeIsha = p.method !== 'moonsightingCommittee'
      ? sunsetDate + nightPortions(p, latitude).isha * night
      : Astronomical.seasonAdjustedEveningTwilight(latitude, doy, year, sunsetDate, p.shafaq)
    if (tempIsha === null || tempIsha > safeIsha) tempIsha = safeIsha
  }

  if (p.maghribAngle !== null) {
    const maghribComponents = solarTime.timeForSolarAngle(-p.maghribAngle, true)
    if (maghribComponents) {
      const maghribDate = toSeconds(maghribComponents)
      if (sunsetDate < maghribDate && (tempIsha === null || tempIsha > maghribDate)) tempMaghrib = maghribDate
    }
  }

  if (tempAsr === null || tempIsha === null || !Number.isFinite(tempFajr)) return null
  const a = p.adjustments, m = p.methodAdjustments
  const fin = (t: number, x: number, y: number) => adhanRoundedMinute(t + x * 60 + y * 60, p.rounding)
  return {
    fajr: fin(tempFajr, a.fajr, m.fajr),
    sunrise: fin(tempSunrise, a.sunrise, m.sunrise),
    dhuhr: fin(tempDhuhr, a.dhuhr, m.dhuhr),
    asr: fin(tempAsr, a.asr, m.asr),
    maghrib: fin(tempMaghrib, a.maghrib, m.maghrib),
    isha: fin(tempIsha, a.isha, m.isha),
  }
}

// MARK: Qibla

export const KAABA = { latitude: 21.4225241, longitude: 39.8261818 }

/** Great-circle heading to the Qibla from true north, in degrees. */
export function qiblaDirection(latitude: number, longitude: number): number {
  const term1 = Math.sin(rad(KAABA.longitude) - rad(longitude))
  const term2 = Math.cos(rad(latitude)) * Math.tan(rad(KAABA.latitude))
  const term3 = Math.sin(rad(latitude)) * Math.cos(rad(KAABA.longitude) - rad(longitude))
  return unwound(deg(Math.atan2(term1, term2 - term3)))
}
