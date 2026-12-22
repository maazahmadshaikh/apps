import { describe, expect, it } from 'vitest'
import { countFasts, effectiveFast, type FastingLog, owedFasts } from '../src/fasting'

describe('fasting log', () => {
  const log: FastingLog = {
    '2027-02-08': { status: 'fasted', updatedAt: 1 },
    '2027-02-09': { status: 'notFasted', updatedAt: 1 },
    '2027-02-10': { status: 'excused', updatedAt: 1 },
  }
  const days = ['2027-02-08', '2027-02-09', '2027-02-10', '2027-02-11']
  it('counts fasted days and fasts to make up', () => {
    expect(countFasts('fasted', days, log)).toBe(1)
    expect(owedFasts(days, log)).toBe(2)
  })
  it('reads an unlogged excused day as a fast to make up', () => {
    const excused = (d: string) => d === '2027-02-11'
    expect(effectiveFast('2027-02-11', log, excused)).toBe('excused')
    expect(effectiveFast('2027-02-08', log, excused)).toBe('fasted')
    expect(owedFasts(days, log, excused)).toBe(3)
  })
})
