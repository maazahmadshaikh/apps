// PrayerCore's own solar position (Astronomy.swift), used for Shia Asr prime time and the high-latitude profile.

const rad = Math.PI / 180

export interface SkyPosition {
  altitude: number
  azimuth: number
}

const julianDay = (t: number) => t / 86_400 + 2_440_587.5

function normalize(degrees: number): number {
  const r = degrees % 360 // truncatingRemainder
  return r < 0 ? r + 360 : r
}

function gmst(jd: number): number {
  const t = (jd - 2_451_545) / 36_525
  return normalize(280.46061837 + 360.98564736629 * (jd - 2_451_545) + 0.000387933 * t * t - (t * t * t) / 38_710_000)
}

function obliquity(t: number): number {
  const omega = 125.04 - 1934.136 * t
  const eps0 = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60
  return eps0 + 0.00256 * Math.cos(omega * rad)
}

function sunLongitude(t: number): number {
  const l0 = normalize(280.46646 + t * (36000.76983 + t * 0.0003032))
  const m = 357.52911 + t * (35999.05029 - 0.0001537 * t)
  const c =
    Math.sin(m * rad) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * m * rad) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * m * rad) * 0.000289
  const omega = 125.04 - 1934.136 * t
  return normalize(l0 + c - 0.00569 - 0.00478 * Math.sin(omega * rad))
}

function horizontal(ra: number, dec: number, jd: number, latitude: number, longitude: number): SkyPosition {
  const ha = normalize(gmst(jd) + longitude - ra) * rad
  const lat = latitude * rad
  const d = dec * rad
  const sinAlt = Math.sin(lat) * Math.sin(d) + Math.cos(lat) * Math.cos(d) * Math.cos(ha)
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)))
  const az = Math.atan2(-Math.cos(d) * Math.sin(ha), Math.sin(d) * Math.cos(lat) - Math.cos(d) * Math.sin(lat) * Math.cos(ha))
  return { altitude: alt / rad, azimuth: normalize(az / rad) }
}

export function sunDeclination(t: number): number {
  const T = (julianDay(t) - 2_451_545) / 36_525
  const lambda = sunLongitude(T) * rad
  const eps = obliquity(T) * rad
  return Math.asin(Math.sin(eps) * Math.sin(lambda)) / rad
}

export function sunPosition(t: number, latitude: number, longitude: number): SkyPosition {
  const jd = julianDay(t)
  const T = (jd - 2_451_545) / 36_525
  const lambda = sunLongitude(T) * rad
  const eps = obliquity(T) * rad
  const ra = normalize(Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda)) / rad)
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda)) / rad
  return horizontal(ra, dec, jd, latitude, longitude)
}

// MARK: Sun path and moon (the rest of Astronomy.swift, for the Sun page)

export interface SunSample {
  date: number
  position: SkyPosition
}

/** The sun's path from `start` to `end` (the local day's bounds), every `stepMinutes`. */
export function sunPath(start: number, end: number, latitude: number, longitude: number, stepMinutes = 10): SunSample[] {
  const out: SunSample[] = []
  const step = Math.max(1, stepMinutes) * 60
  for (let t = start; t <= end; t += step) out.push({ date: t, position: sunPosition(t, latitude, longitude) })
  return out
}

/** The altitude of the sun's centre at sunrise and sunset (refraction and the disc's radius). */
export const HORIZON = -0.833

/** When the sun itself rises and sets between `start` and `end`; null where it doesn't. The last of each, if several. */
export function sunCrossings(start: number, end: number, latitude: number, longitude: number): { rise: number | null; set: number | null } {
  const up = (t: number) => sunPosition(t, latitude, longitude).altitude > HORIZON
  let rise: number | null = null
  let set: number | null = null
  const path = sunPath(start, end, latitude, longitude, 10)
  for (let i = 1; i < path.length; i++) {
    let a = path[i - 1]!.date
    let b = path[i]!.date
    const before = up(a)
    if (before === up(b)) continue
    while (b - a > 1) {
      const mid = (a + b) / 2
      if (up(mid) === before) a = mid
      else b = mid
    }
    if (before) set = b
    else rise = b
  }
  return { rise, set }
}

/** Solar noon (zawāl): the moment the sun is highest, found to within a few seconds. */
export function solarNoon(start: number, end: number, latitude: number, longitude: number): SunSample {
  const path = sunPath(start, end, latitude, longitude, 10)
  const best = path.reduce((a, b) => (b.position.altitude > a.position.altitude ? b : a), path[0]!)
  let lo = best.date - 600
  let hi = best.date + 600
  for (let i = 0; i < 40; i++) {
    const m1 = lo + (hi - lo) / 3
    const m2 = hi - (hi - lo) / 3
    if (sunPosition(m1, latitude, longitude).altitude < sunPosition(m2, latitude, longitude).altitude) lo = m1
    else hi = m2
  }
  const noon = lo + (hi - lo) / 2
  return { date: noon, position: sunPosition(noon, latitude, longitude) }
}

/** Shadow length as a multiple of an object's height, or null when the sun is down. */
export const shadowRatio = (altitude: number): number | null => (altitude > 0.5 ? 1 / Math.tan(altitude * rad) : null)

export type MoonPhaseName = 'new' | 'waxingCrescent' | 'firstQuarter' | 'waxingGibbous' | 'full' | 'waningGibbous' | 'lastQuarter' | 'waningCrescent'

export const MOON_PHASE_TITLES: Record<MoonPhaseName, string> = {
  new: 'New moon',
  waxingCrescent: 'Waxing crescent',
  firstQuarter: 'First quarter',
  waxingGibbous: 'Waxing gibbous',
  full: 'Full moon',
  waningGibbous: 'Waning gibbous',
  lastQuarter: 'Last quarter',
  waningCrescent: 'Waning crescent',
}

export interface MoonInfo {
  /** Fraction of the disc that is lit, 0…1. */
  illumination: number
  /** Days since the last new moon (0…29.53). */
  age: number
  isWaxing: boolean
  phase: MoonPhaseName
  position: SkyPosition
  distanceKm: number
}

export const SYNODIC_MONTH = 29.530588853

function phaseName(e: number): MoonPhaseName {
  if (e < 10 || e >= 350) return 'new'
  if (e < 80) return 'waxingCrescent'
  if (e < 100) return 'firstQuarter'
  if (e < 170) return 'waxingGibbous'
  if (e < 190) return 'full'
  if (e < 260) return 'waningGibbous'
  if (e < 280) return 'lastQuarter'
  return 'waningCrescent'
}

/** Low-precision moon (Meeus), with the topocentric parallax correction, as `Astronomy.moon`. */
export function moon(t: number, latitude: number, longitude: number): MoonInfo {
  const jd = julianDay(t)
  const T = (jd - 2_451_545) / 36_525
  const lp = normalize(218.3164477 + 481_267.88123421 * T)
  const d = normalize(297.8501921 + 445_267.1114034 * T) * rad
  const m = normalize(357.5291092 + 35_999.0502909 * T) * rad
  const mp = normalize(134.9633964 + 477_198.8675055 * T) * rad
  const f = normalize(93.272095 + 483_202.0175233 * T) * rad
  const sin = Math.sin
  const cos = Math.cos
  const lon = normalize(lp
    + 6.289 * sin(mp) + 1.274 * sin(2 * d - mp) + 0.658 * sin(2 * d) + 0.214 * sin(2 * mp) - 0.186 * sin(m)
    - 0.114 * sin(2 * f) + 0.059 * sin(2 * d - 2 * mp) + 0.057 * sin(2 * d - m - mp) + 0.053 * sin(2 * d + mp)
    + 0.046 * sin(2 * d - m) - 0.041 * sin(m - mp) - 0.035 * sin(d) - 0.031 * sin(m + mp))
  const lat = 5.128 * sin(f) + 0.28 * sin(mp + f) + 0.277 * sin(mp - f) + 0.173 * sin(2 * d - f)
    + 0.055 * sin(2 * d + f - mp) + 0.046 * sin(2 * d - f - mp)
  const dist = 385_001 - 20_905 * cos(mp) - 3_699 * cos(2 * d - mp) - 2_956 * cos(2 * d) - 570 * cos(2 * mp)
  const eps = obliquity(T) * rad
  const lam = lon * rad
  const bet = lat * rad
  const ra = normalize(Math.atan2(sin(lam) * cos(eps) - Math.tan(bet) * sin(eps), cos(lam)) / rad)
  const dec = Math.asin(sin(bet) * cos(eps) + cos(bet) * sin(eps) * sin(lam)) / rad
  const geo = horizontal(ra, dec, jd, latitude, longitude)
  // Topocentric correction: the moon is close enough that parallax lowers it by up to ~1°.
  const parallax = Math.asin(6378.14 / dist) / rad
  const position = { altitude: geo.altitude - parallax * cos(geo.altitude * rad), azimuth: geo.azimuth }
  const elongation = normalize(lon - sunLongitude(T))
  const psi = Math.acos(Math.max(-1, Math.min(1, cos(bet) * cos(elongation * rad))))
  const sunDist = 149_597_870.7
  const phaseAngle = Math.atan2(sunDist * sin(psi), dist - sunDist * cos(psi))
  return {
    illumination: (1 + cos(phaseAngle)) / 2,
    age: (elongation / 360) * SYNODIC_MONTH,
    isWaxing: elongation < 180,
    phase: phaseName(elongation),
    position,
    distanceKm: dist,
  }
}
