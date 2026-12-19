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
