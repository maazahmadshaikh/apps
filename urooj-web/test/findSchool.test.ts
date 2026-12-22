import { describe, expect, it } from 'vitest'
import { FINDER_QUESTIONS, suggestSchools } from '../src/core/findSchool'

const answers = (raising: string, hands: string, qunut: string, basmala: string, witr: string) => ({ raising, hands, qunut, basmala, witr })

describe('school finder', () => {
  it('recognises the usual practice of each school', () => {
    expect(suggestSchools(answers('startOnly', 'belowNavel', 'none', 'no', 'three'))).toEqual(['hanafi'])
    expect(suggestSchools(answers('startOnly', 'chest', 'none', 'no', 'three'))).toEqual(['hanafi']) // Hanafi women
    expect(suggestSchools(answers('startOnly', 'sides', 'none', 'no', 'twoAndOne'))).toEqual(['maliki'])
    expect(suggestSchools(answers('startOnly', 'aboveNavel', 'beforeBowing', 'no', 'twoAndOne'))).toEqual(['maliki'])
    expect(suggestSchools(answers('yes', 'aboveNavel', 'afterBowing', 'yes', 'twoAndOne'))).toEqual(['shafii'])
    expect(suggestSchools(answers('yes', 'belowNavel', 'none', 'no', 'twoAndOne'))).toEqual(['hanbali'])
  })
  it('copes with some answers left open', () => {
    expect(suggestSchools(answers('startOnly', 'unsure', 'unsure', 'unsure', 'three'))).toEqual(['hanafi'])
    expect(suggestSchools(answers('unsure', 'unsure', 'afterBowing', 'yes', 'unsure'))).toEqual(['shafii'])
    expect(suggestSchools(answers('startOnly', 'belowNavel', 'none', 'no', 'unsure'))).toEqual(['hanafi', 'maliki'])
  })
  it('names no school for practices that several share, and none on one answer', () => {
    // Usual Ahl al-Hadith practice: close to the Hanbali, and not to be called so.
    expect(suggestSchools(answers('yes', 'chest', 'none', 'no', 'twoAndOne'))).toEqual([])
    expect(suggestSchools({})).toEqual([])
    for (const q of FINDER_QUESTIONS) for (const a of q.answers) expect(suggestSchools({ [q.id]: a.id })).toEqual([])
  })
  it('gives every question a "Not sure" that counts for nothing', () => {
    for (const q of FINDER_QUESTIONS) expect(q.answers.at(-1)).toMatchObject({ id: 'unsure', weights: {} })
  })
})
