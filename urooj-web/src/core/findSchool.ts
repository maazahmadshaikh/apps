// "Help me find my school": a few questions about how the people someone learnt from pray, and which school's usual
// practice that is closest to. A suggestion only: many practices are shared, so an unclear picture gives two schools
// or none. The weights and their sources are in findSchool.md.
import type { School } from './settings'

export type FoundSchool = Extract<School, 'hanafi' | 'maliki' | 'shafii' | 'hanbali'>
type Weights = Partial<Record<FoundSchool, number>>

export interface FinderAnswer { id: string; title: string; weights: Weights }
export interface FinderQuestion { id: string; title: string; answers: FinderAnswer[] }

const NOT_SURE: FinderAnswer = { id: 'unsure', title: 'Not sure', weights: {} }

export const FINDER_QUESTIONS: FinderQuestion[] = [
  {
    id: 'raising',
    title: 'Do they raise both hands when they bow and when they stand up from bowing?',
    answers: [
      { id: 'yes', title: 'Yes', weights: { shafii: 2, hanbali: 2 } },
      { id: 'startOnly', title: 'No, only at the start of the prayer', weights: { hanafi: 2, maliki: 2 } },
      NOT_SURE,
    ],
  },
  {
    id: 'hands',
    title: 'Where are their hands while they stand and recite?',
    answers: [
      { id: 'sides', title: 'Hanging by their sides', weights: { maliki: 3 } },
      { id: 'belowNavel', title: 'Folded below the navel', weights: { hanafi: 1, hanbali: 1 } },
      { id: 'aboveNavel', title: 'Folded between the navel and the chest', weights: { shafii: 1 } },
      { id: 'chest', title: 'Folded on the chest', weights: {} },
      NOT_SURE,
    ],
  },
  {
    id: 'qunut',
    title: 'In the second rakʿah of Fajr, do they usually make an extra supplication (qunut)?',
    answers: [
      { id: 'beforeBowing', title: 'Yes, before bowing', weights: { maliki: 3 } },
      { id: 'afterBowing', title: 'Yes, after standing up from bowing', weights: { shafii: 3 } },
      // The Maliki qunut is silent, so it may go unnoticed; the Shafiʿi one is aloud in congregation.
      { id: 'none', title: 'Not that I have noticed', weights: { shafii: -1 } },
      NOT_SURE,
    ],
  },
  {
    id: 'basmala',
    title: 'When the imam recites aloud, do you usually hear “Bismillah” before “Alhamdu lillah”?',
    answers: [
      { id: 'yes', title: 'Yes', weights: { shafii: 2 } },
      { id: 'no', title: 'No', weights: { shafii: -1 } },
      NOT_SURE,
    ],
  },
  {
    id: 'witr',
    title: 'How do they pray Witr, the prayer after Isha with an odd number of rakʿahs?',
    answers: [
      { id: 'three', title: 'Three rakʿahs together, sitting after the second as in Maghrib', weights: { hanafi: 3 } },
      { id: 'twoAndOne', title: 'Two rakʿahs ending with salam, then one separately', weights: { maliki: 1, shafii: 1, hanbali: 1 } },
      { id: 'other', title: 'Another way', weights: {} },
      NOT_SURE,
    ],
  },
]

/** Question id → answer id. */
export type FinderAnswers = Record<string, string>

/**
 * One school when it has at least 4 points from two or more answers and leads by 2; two when they are within a point of
 * each other and both have something to show for it; otherwise none.
 */
export function suggestSchools(answers: FinderAnswers): FoundSchool[] {
  const totals = (['hanafi', 'maliki', 'shafii', 'hanbali'] as FoundSchool[]).map((school) => {
    const given = FINDER_QUESTIONS.map((q) => q.answers.find((a) => a.id === answers[q.id])?.weights[school] ?? 0)
    return { school, points: given.reduce((a, b) => a + b, 0), support: given.filter((w) => w > 0).length }
  }).sort((a, b) => b.points - a.points)
  const [first, second, third] = totals as [typeof totals[0], typeof totals[0], typeof totals[0], typeof totals[0]]
  if (first.points >= 4 && first.support >= 2 && first.points - second.points >= 2) return [first.school]
  if (first.support >= 2 && second.points >= 2 && first.points - second.points <= 1 && second.points > third.points) return [first.school, second.school]
  return []
}
