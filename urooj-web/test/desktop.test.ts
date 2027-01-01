import { describe, expect, it } from 'vitest'
import { dueTimes } from '../src/alerts'
import { isDesktop, planEntries, PLAN_DAYS, SITE } from '../src/desktop'
import { defaultSettings } from '../src/core/settings'
import type { Place } from '../src/store'

const edmonton: Place = { name: 'Edmonton', latitude: 53.5461, longitude: -113.4938, timeZoneID: 'America/Edmonton', followsDevice: false }
const vardo: Place = { name: 'Vardø', latitude: 70.3705, longitude: 31.1107, timeZoneID: 'Europe/Oslo', followsDevice: false }
const settings = defaultSettings()

describe('the plan for the Windows app', () => {
  it('leaves the web app as it is', () => {
    expect(isDesktop).toBe(false)
    expect(SITE).toBe('../')
  })
  it.each([['Edmonton', edmonton, Date.UTC(2026, 11, 18, 19) / 1000], ['Vardø', vardo, Date.UTC(2026, 4, 25, 10) / 1000]])(
    'has exactly the times the web rings, for weeks ahead (%s)', (_n, place, now) => {
      const entries = planEntries(now, place, settings)
      for (let day = 0; day < PLAN_DAYS; day++) {
        const from = now + day * 86_400
        const planned = entries.filter((e) => e.at > from && e.at <= from + 86_400).map((e) => e.id).sort()
        // The web looks back ten minutes at most, so it is asked in ten-minute steps.
        const web: string[] = []
        for (let t = from; t < from + 86_400; t += 600) web.push(...dueTimes(t, t + 600, place, settings).map((p) => `${p.dayKey}.${p.kind}`))
        expect(planned).toEqual(web.sort())
      }
    })
  it('has each prayer once, with its words', () => {
    const entries = planEntries(Date.UTC(2026, 11, 18, 19) / 1000, edmonton, settings)
    expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length)
    const friday = entries.find((e) => e.id === '2026-12-18.dhuhr')!
    expect(friday.title).toBe('Jumuʿah · الظهر')
    expect(friday.line).toMatch(/^Jumuʿah · \d+:\d\d\sPM$/)
  })
})
