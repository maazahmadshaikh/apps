import { describe, expect, it } from 'vitest'
import { moon, shadowRatio, solarNoon, sunPath } from '../src/core/astronomy'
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
