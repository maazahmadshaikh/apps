// The apps' guides (wudu, the prayer, travel, high latitudes; Sunni and Shia), shown as written: the web app never
// rewrites their text. Each is fetched in the interface language when the guides have it (19 languages), otherwise
// in English, and kept by the service worker once opened.
import type { School, Tradition } from './core/settings'
import { language } from './i18n'

export interface Reference { collection: string; number: string; url: string; grade: string; verified: boolean }
export interface Position { school: string; schools?: School[]; view: string; references?: Reference[] }
export interface GuideItem {
  id: string
  title: string
  summary: string
  arabic?: string
  transliteration?: string
  meaning?: string
  when?: string
  repeat?: number
  positions?: Position[]
  differences?: string
  references?: Reference[]
  askedAs?: string[]
}
export interface RakahRow { prayer: string; fard: number; sunnahBefore: string; sunnahAfter: string; notes: string }
export interface GuidePlace { name: string; region: string; latitude: number; longitude: number; timeZone: string; note?: string }
export interface GuideSection { id: string; title: string; intro: string; items: GuideItem[]; prayers?: RakahRow[]; places?: GuidePlace[] }
export interface Guide { id?: string; title?: string; disclaimer: string; sections: GuideSection[]; tradition?: Tradition }

export const SUNNI_GUIDES = ['wudu_guide', 'sunnah_guide', 'travel_guide', 'high_latitude_guide'] as const
export const SHIA_GUIDES = ['shia_wudu_guide', 'shia_prayer_guide', 'shia_travel_guide', 'shia_high_latitude_guide'] as const
export type GuideFile = (typeof SUNNI_GUIDES)[number] | (typeof SHIA_GUIDES)[number]
export const isGuideFile = (s: string): s is GuideFile => (SUNNI_GUIDES as readonly string[]).includes(s) || (SHIA_GUIDES as readonly string[]).includes(s)

/** The languages the guides are written in (the same 20 for every guide). */
export const GUIDE_LANGUAGES = new Set(['ar', 'bn', 'de', 'en', 'es', 'fa', 'fr', 'hi', 'id', 'it', 'ja', 'ko', 'ms', 'nl', 'pt-BR', 'ru', 'tr', 'ur', 'zh-Hans', 'zh-Hant'])
export const guideLanguage = () => (GUIDE_LANGUAGES.has(language()) ? language() : 'en')

/** The guides offered: the person's own tradition first, the other's after it when they ask for both. */
export function guideFiles(tradition: Tradition, includeOther: boolean): { own: readonly GuideFile[]; other: readonly GuideFile[] } {
  const own = tradition === 'shia' ? SHIA_GUIDES : SUNNI_GUIDES
  const other = tradition === 'shia' ? SUNNI_GUIDES : SHIA_GUIDES
  return { own, other: includeOther ? other : [] }
}

const cache = new Map<string, Promise<Guide>>()
export function loadGuide(file: GuideFile, lang = guideLanguage()): Promise<Guide> {
  const key = `${file}.${lang}`
  let p = cache.get(key)
  if (!p) {
    p = fetch(`./guides/${key}.json`).then((r) => {
      if (!r.ok) throw new Error(String(r.status))
      return r.json() as Promise<Guide>
    })
    p.catch(() => cache.delete(key))
    cache.set(key, p)
  }
  return p
}

/** The sunnah guide has no title of its own in the files; the apps call it "Sunnah of Prayer". */
export const guideTitle = (g: Guide, t: (k: string) => string) => g.title ?? t('Sunnah of Prayer')

/** Positions with the person's school first (as in the apps' guides), the rest in the guide's own order. Nothing is hidden. */
export function orderedPositions(positions: Position[], school: School): Position[] {
  if (school === 'unspecified') return positions
  const mine = positions.filter((p) => p.schools?.includes(school))
  return [...mine, ...positions.filter((p) => !mine.includes(p))]
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export interface Hit { file: GuideFile; guide: Guide; section: GuideSection; item: GuideItem; rank: number }

/** A plain text search of titles, summaries and the "asked as" lines; titles rank first. Runs on the device. */
export function searchGuides(query: string, guides: { file: GuideFile; guide: Guide }[], limit = 30): Hit[] {
  const words = fold(query).split(/\s+/).filter((w) => w.length > 1)
  if (!words.length) return []
  const hits: Hit[] = []
  for (const { file, guide } of guides) {
    for (const section of guide.sections) {
      for (const item of section.items) {
        const title = fold(item.title)
        const rest = fold([item.summary, ...(item.askedAs ?? []), item.transliteration ?? '', item.meaning ?? ''].join(' '))
        if (!words.every((w) => title.includes(w) || rest.includes(w))) continue
        hits.push({ file, guide, section, item, rank: words.filter((w) => title.includes(w)).length })
      }
    }
  }
  return hits.sort((a, b) => b.rank - a.rank).slice(0, limit)
}
