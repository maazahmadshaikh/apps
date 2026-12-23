import { describe, expect, it } from 'vitest'
import { schedule, timeOf } from '../src/core/calculator'
import { chooseTradition, defaultSettings } from '../src/core/settings'
import { fromWallTime } from '../src/core/tz'
import { sunPosition } from '../src/core/astronomy'

const tz = 'Atlantic/Reykjavik'
const reykjavik = { name: 'Reykjavik', latitude: 64.1466, longitude: -21.9426, timeZoneID: tz }

describe('Shia Maghrib by angle in the far north', () => {
  it('is at sunset on nights when the sun never gets that low', () => {
    for (const [method, month, day] of [['leva', 5, 31], ['najaf', 5, 27]] as const) {
      const s = schedule(fromWallTime(tz, 2027, month, day, 12), reykjavik, { ...chooseTradition(defaultSettings(), 'shia'), method })!
      expect(timeOf(s, 'maghrib')).toBe(s.sunset)
    }
  })
  it('is otherwise when the sun is at the angle, all year', () => {
    const settings = chooseTradition(defaultSettings(), 'shia')
    for (let i = 0; i < 365; i++) {
      const s = schedule(fromWallTime(tz, 2027, 1, 1 + i, 12), reykjavik, settings)!
      const maghrib = timeOf(s, 'maghrib')!
      if (maghrib !== s.sunset) expect(Math.abs(sunPosition(maghrib, reykjavik.latitude, reykjavik.longitude).altitude + 4.5), s.dayKey).toBeLessThan(0.35)
      expect(maghrib).toBeLessThan(s.nextFajr!)
    }
  })
})
