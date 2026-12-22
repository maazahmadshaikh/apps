import { describe, expect, it } from 'vitest'
import { moon, shadowRatio, solarNoon, sunCrossings, sunPath } from '../src/core/astronomy'
import { tf } from '../src/i18n'

const at = (iso: string) => Date.parse(iso) / 1000

describe('sun and moon', () => {
  it('finds the moon full and new on known dates (8 and 23 April 2024)', () => {
    const full = moon(at('2024-04-23T23:49:00Z'), 53.55, -113.49)
    expect(full.illumination).toBeGreaterThan(0.99)
    expect(full.phase).toBe('full')
    const fresh = moon(at('2024-04-08T18:21:00Z'), 53.55, -113.49)
    expect(fresh.illumination).toBeLessThan(0.01)
    expect(fresh.phase).toBe('new')
    expect(moon(at('2024-04-12T12:00:00Z'), 0, 0).isWaxing).toBe(true)
  })
  it('places solar noon at the top of the path', () => {
    // Greenwich, 21 June 2026: noon close to 12:02 UTC, about 62° high.
    const start = at('2026-06-21T00:00:00Z')
    const noon = solarNoon(start, start + 86400, 51.4779, 0)
    expect(Math.abs(noon.date - at('2026-06-21T12:01:50Z'))).toBeLessThan(90)
    expect(noon.position.altitude).toBeGreaterThan(61.5)
    expect(noon.position.altitude).toBeLessThan(62.5)
    expect(sunPath(start, start + 86400, 51.4779, 0).length).toBe(145)
    expect(shadowRatio(45)).toBeCloseTo(1)
    expect(shadowRatio(0)).toBeNull()
  })
  it('pads numbers in templates', () => {
    expect(tf('%d h %02d min', 13, 5)).toBe('13 h 05 min')
  })
})

describe('sunCrossings', () => {
  const day = (iso: string) => Date.parse(iso) / 1000
  it('finds the real sunrise and sunset near polar night', () => {
    // Tromsø, 24 November 2027 (UTC+1): about 10:30 and 12:30.
    const start = day('2027-11-23T23:00:00Z')
    const { rise, set } = sunCrossings(start, start + 86400, 69.6492, 18.9553)
    expect(Math.abs(rise! - day('2027-11-24T09:30:00Z'))).toBeLessThan(600)
    expect(Math.abs(set! - day('2027-11-24T11:30:00Z'))).toBeLessThan(600)
  })
  it('finds none in polar night', () => {
    const start = day('2026-12-21T23:00:00Z')
    expect(sunCrossings(start, start + 86400, 69.6492, 18.9553)).toEqual({ rise: null, set: null })
  })
})
