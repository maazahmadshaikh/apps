import { describe, expect, it } from 'vitest'
import { eventsOn, isWhiteDay, SHIA_EVENTS, SUNNI_EVENTS, upcoming } from '../src/core/events'
import { dayKey, fromWallTime } from '../src/core/tz'

const tz = 'America/Edmonton'
const at = (y: number, m: number, d: number) => fromWallTime(tz, y, m, d, 12)

describe('Islamic events', () => {
  it('has the apps\' lists', () => {
    expect(SUNNI_EVENTS.length).toBe(10)
    expect(SHIA_EVENTS.length).toBe(44)
  })
  it('lists upcoming Sunni events, nearest first', () => {
    const list = upcoming(at(2026, 12, 22), tz, 0, 'sunni', 380)
    expect(list[0]!.event.title).toBe('Ramadan begins')
    expect(dayKey(list[0]!.date, tz)).toBe('2027-02-08')
    expect(list[0]!.daysAway).toBe(48)
    const fitr = list.find((e) => e.event.title === 'Eid al-Fitr')!
    expect(dayKey(fitr.date, tz)).toBe('2027-03-09')
    expect(list.map((e) => e.daysAway)).toEqual([...list.map((e) => e.daysAway)].sort((a, b) => a - b))
  })
  it('places last-day-of-month events on the 29th or 30th', () => {
    const list = upcoming(at(2026, 12, 22), tz, 0, 'shia', 380)
    const jawad = list.find((e) => e.event.title === 'Martyrdom of Imam Muḥammad al-Jawād')!
    expect([29, 30]).toContain(jawad.hijri.day)
    expect(jawad.hijri.month).toBe(11)
    // Sunni-only entries never show in the Shia calendar.
    expect(list.some((e) => e.event.title === 'Tasuʿa')).toBe(false)
  })
  it('finds events on a day and the white days', () => {
    expect(eventsOn(at(2027, 3, 9), tz, 0, 'sunni').map((e) => e.title)).toEqual(['Eid al-Fitr'])
    expect(isWhiteDay({ day: 13, month: 3, year: 1448 })).toBe(true)
    expect(isWhiteDay({ day: 13, month: 12, year: 1448 })).toBe(false)
  })
  it('begins a night at the sunset before its day', () => {
    // 1 Ramadan 1448 is 8 Feb 2027, so 19 Ramadan is Friday 26 Feb and its night begins on Thursday evening.
    const list = upcoming(at(2026, 12, 22), tz, 0, 'shia', 380)
    const qadr = list.find((e) => e.event.title === 'First Night of Qadr')!
    expect(dayKey(qadr.date, tz)).toBe('2027-02-25')
    expect(qadr.hijri).toMatchObject({ day: 19, month: 9 })
    expect(eventsOn(at(2027, 2, 25), tz, 0, 'shia').map((e) => e.title)).toEqual(['First Night of Qadr'])
    expect(eventsOn(at(2027, 2, 26), tz, 0, 'shia')).toEqual([])
    const ten = upcoming(at(2026, 12, 22), tz, 0, 'sunni', 380).find((e) => e.event.title === 'Last ten nights')!
    expect(dayKey(ten.date, tz)).toBe('2027-02-27')
    // Still listed on the evening it begins, gone the next day.
    expect(upcoming(at(2027, 2, 27), tz, 0, 'sunni', 3).map((e) => [e.event.title, e.daysAway])).toEqual([['Last ten nights', 0]])
    expect(upcoming(at(2027, 2, 28), tz, 0, 'sunni', 3)).toEqual([])
  })
})
