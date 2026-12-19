// Loads the Quran files from this site once (the service worker keeps them for offline reading) and remembers the
// reading place and bookmarks in this browser only.
import { useEffect, useState } from 'preact/hooks'
import {
  type AyahRef, type QuranMetadata, type QuranText, type SearchIndex, type TranslatedAyah, SOURCES, arabicIndex,
  bookmarks, parseMetadata, parseText, parseTranslation, parseRef, isValidRef, translationIndex,
} from './data'

export interface Quran {
  text: QuranText
  meta: QuranMetadata
  english: TranslatedAyah[][]
  arabicIndex: () => SearchIndex
  englishIndex: () => SearchIndex
}

let loading: Promise<Quran> | null = null

export function loadQuran(): Promise<Quran> {
  loading ??= (async () => {
    const get = async (f: string) => {
      const r = await fetch(`./${f}`)
      if (!r.ok) throw new Error(`${f}: ${r.status}`)
      return r
    }
    const [text, meta, english] = await Promise.all([
      get(SOURCES.text.file).then((r) => r.text()).then(parseText),
      get(SOURCES.metadata.file).then((r) => r.text()).then(parseMetadata),
      get(SOURCES.englishSaheeh.file).then((r) => r.json()).then(parseTranslation),
    ])
    let ar: SearchIndex | null = null
    let en: SearchIndex | null = null
    return { text, meta, english, arabicIndex: () => (ar ??= arabicIndex(text)), englishIndex: () => (en ??= translationIndex(english)) }
  })()
  loading.catch(() => (loading = null))
  return loading
}

/** The Quran, null while loading, or 'failed' (with a way to try again). */
export function useQuran(): { quran: Quran | 'failed' | null; retry: () => void } {
  const [quran, setQuran] = useState<Quran | 'failed' | null>(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let live = true
    setQuran(null)
    loadQuran().then((q) => live && setQuran(q)).catch(() => live && setQuran('failed'))
    return () => { live = false }
  }, [attempt])
  return { quran, retry: () => setAttempt((n) => n + 1) }
}

// Reading place and bookmarks, as the apps keep them ("quran.lastRead", "quran.bookmarks"), in localStorage.
const LAST = 'urooj.web.quran.lastRead'
const MARKS = 'urooj.web.quran.bookmarks'
const read = (k: string) => { try { return localStorage.getItem(k) ?? '' } catch { return '' } }
const write = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* private window */ } }
const listeners = new Set<() => void>()
const changed = () => listeners.forEach((l) => l())

export function lastRead(): AyahRef | null {
  const r = parseRef(read(LAST))
  return r && isValidRef(r) ? r : null
}
export function setLastRead(r: AyahRef) {
  write(LAST, `${r.surah}:${r.ayah}`)
}
export const bookmarkList = () => bookmarks.parse(read(MARKS))
export const isBookmarked = (r: AyahRef) => bookmarks.contains(r, read(MARKS))
export function toggleBookmark(r: AyahRef) {
  write(MARKS, bookmarks.toggling(r, read(MARKS)))
  changed()
}
export function useBookmarks(): AyahRef[] {
  const [, tick] = useState(0)
  useEffect(() => {
    const l = () => tick((n) => n + 1)
    listeners.add(l)
    return () => void listeners.delete(l)
  }, [])
  return bookmarkList()
}
