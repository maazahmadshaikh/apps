import { describe, expect, it } from 'vitest'
import { alertText, dueTimes, LATE_LIMIT } from '../src/alerts'
import { schedule } from '../src/core/calculator'
import { chooseTradition, defaultSettings } from '../src/core/settings'
import type { Place } from '../src/store'

const edmonton: Place = { name: 'Edmonton', latitude: 53.5461, longitude: -113.4938, timeZoneID: 'America/Edmonton', followsDevice: false }
const settings = defaultSettings()
const friday = Date.UTC(2026, 11, 18, 19) / 1000 // Fri 18 Dec 2026, noon in Edmonton
const day = schedule(friday, edmonton, settings)!
const at = (k: string) => day.times.find((x) => x.kind === k)!.date

describe('alerts', () => {
  it('rings for a prayer time that arrived since the last check', () => {
    const fajr = at('fajr')
    expect(dueTimes(fajr - 5, fajr + 1, edmonton, settings).map((p) => p.kind)).toEqual(['fajr'])
    expect(dueTimes(fajr + 1, fajr + 6, edmonton, settings)).toEqual([])
  })
  it('never rings for sunrise', () => {
    const sunrise = at('sunrise')
    expect(dueTimes(sunrise - 5, sunrise + 1, edmonton, settings)).toEqual([])
  })
  it('skips alerts more than ten minutes late (a laptop waking from sleep)', () => {
    const asr = at('asr')
    expect(dueTimes(asr - 3600, asr + LATE_LIMIT + 1, edmonton, settings)).toEqual([])
    expect(dueTimes(asr - 3600, asr + LATE_LIMIT - 1, edmonton, settings).map((p) => p.kind)).toEqual(['asr'])
  })
  it('rings once at Maghrib where Isha has no time of its own (Najaf)', () => {
    const najaf = chooseTradition(settings, 'shia')
    const maghrib = schedule(friday, edmonton, najaf)!.times.find((x) => x.kind === 'maghrib')!.date
    expect(dueTimes(maghrib - 5, maghrib + 1, edmonton, najaf).map((p) => p.kind)).toEqual(['maghrib'])
  })
  it("words alerts as the apps do, with Jumu'ah on Fridays", () => {
    const dhuhr = day.times.find((x) => x.kind === 'dhuhr')!
    const { title, body } = alertText(dhuhr, edmonton, settings)
    expect(title).toBe('Jumuʿah · الظهر')
    expect(body).toMatch(/^It is time for Jumuʿah \(\d{1,2}:\d{2}\s?PM\)\.$/)
  })
})
