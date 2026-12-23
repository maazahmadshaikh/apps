import { describe, expect, it } from 'vitest'
import { addDays, completionRate, countStatus, dayKeys, missedToImport, type PrayerLog, selectableStatuses, streak } from '../src/tracker'
import { parseDigits } from '../src/app/Tracker'

const all = (status: string) => Object.fromEntries(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map((k) => [k, { status, updatedAt: 1 }]))

describe('prayer tracker', () => {
  const log = {
    '2026-12-19': all('onTime'),
    '2026-12-20': all('congregation'),
    '2026-12-21': { ...all('late'), isha: { status: 'missed', updatedAt: 1 } },
    '2026-12-22': all('onTime'),
  } as PrayerLog
  it('walks day keys across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29')
    expect(dayKeys('2027-01-02', 3)).toEqual(['2026-12-31', '2027-01-01', '2027-01-02'])
  })
  it('counts the streak from today, or from yesterday while today is open', () => {
    expect(streak('2026-12-22', log)).toBe(1)
    expect(streak('2026-12-20', log)).toBe(2)
    expect(streak('2026-12-23', log)).toBe(1)
  })
  it('works out rates and counts', () => {
    const days = ['2026-12-21', '2026-12-22']
    expect(completionRate(days, log)).toBeCloseTo(9 / 10)
    expect(completionRate(days, log, ['isha'])).toBeCloseTo(1 / 2)
    expect(countStatus('missed', days, log)).toBe(1)
    expect(completionRate([], log)).toBe(0)
  })
  it('imports missed prayers only once', () => {
    const m = { prayers: {}, fasts: 0, importedMissedThrough: null, imported: [], updatedAt: 0 }
    expect(missedToImport('2026-12-21', log, m)).toEqual({ isha: 1 })
    const after = { ...m, importedMissedThrough: '2026-12-21', imported: ['2026-12-21.isha'] }
    expect(missedToImport('2026-12-21', log, after)).toEqual({})
    // One marked missed later, on a day already imported, is still offered.
    const later = { ...log, '2026-12-19': { ...log['2026-12-19'], asr: { status: 'missed', updatedAt: 2 } } } as PrayerLog
    expect(missedToImport('2026-12-21', later, after)).toEqual({ asr: 1 })
  })
  it('offers "no make-up owed" only for the Salafi school', () => {
    expect(selectableStatuses('salafi')).toContain('missedNotOwed')
    expect(selectableStatuses('hanafi')).not.toContain('missedNotOwed')
  })
  it('reads typed numbers in local digits', () => {
    expect(parseDigits('١٢')).toBe(12)
    expect(parseDigits('۴۵')).toBe(45)
    expect(parseDigits('1,200')).toBe(1200)
    expect(parseDigits('1,00,000')).toBe(100_000)
    expect(parseDigits('1.5')).toBeNull()
    expect(parseDigits('abc')).toBeNull()
  })
})
