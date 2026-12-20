// Recitations, as in the apps (QuranAudio.swift): complete sets streamed unchanged from mp3quran.net, and Taraweeh sets
// from QuranicAudio.com. The browser fetches them like any website visit; Urooj adds nothing about the person.
// Ayah timings come from mp3quran.net's API for the sets that have them, for highlighting and "Play from this ayah".
// Yasser al-Dosari's Taraweeh 1425 set plays from yaldosry.com's server (68 surahs), al-Mu'minun from Urooj's own
// unedited copy on GitHub, as in the apps (1.8.1); its ayah timings are the apps' own (made from the bundled word
// timings, public/quran/timings/200254.json). Not on the web: word-by-word highlighting (a Supporter extra in the apps).
import { useEffect, useState } from 'preact/hooks'
import { AYAH_COUNTS, type AyahRef } from './data'

export interface Reciter { id: number; name: string; arabicName: string; folder: string; source: 'mp3quran' | 'quranicAudio' | 'yaldosry'; year?: string; taraweeh?: boolean }

const Q = (id: number, name: string, arabicName: string, folder: string, year?: string): Reciter =>
  ({ id, name, arabicName, folder, source: 'quranicAudio', taraweeh: true, ...(year ? { year } : {}) })
const M = (id: number, name: string, arabicName: string, folder: string): Reciter => ({ id, name, arabicName, folder, source: 'mp3quran' })

export const RECITERS: Reciter[] = [
  M(258, 'Abdirashid Ali Sufi', 'عبدالرشيد صوفي', 'abdulrasheed-sufi/r3/'),
  M(53, 'Abdul Basit Abdul Samad', 'عبدالباسط عبدالصمد', 'abdulbasit-abdulsamad/r3/'),
  M(225, 'Abdul Rahman al-Ossi', 'عبدالرحمن العوسي', 'abdulrahman-oosi/r1/'),
  M(54, 'Abdul Rahman al-Sudais', 'عبدالرحمن السديس', 'abdulrahman-sudais/r1/'),
  M(62, 'Abdullah al-Juhany', 'عبدالله عواد الجهني', 'abdullah-juhani/r1/'),
  M(267, 'Abdullah Kamel', 'عبدالله كامل', 'abdullah-kamel/r1/'),
  M(4, 'Abu Bakr al-Shatri', 'أبو بكر الشاطري', 'abubakr-shatri/r1/'),
  Q(100115, 'Abu Bakr al-Shatri', 'أبو بكر الشاطري', 'abu_bakr_ash-shatri_tarawee7/'),
  M(5, 'Ahmad al-Ajmi', 'أحمد بن علي العجمي', 'ahmad-ajmi/r1/'),
  M(74, 'Ali al-Hudhaifi', 'علي بن عبدالرحمن الحذيفي', 'ali-hudhaifi/r1/'),
  M(76, 'Ali Jaber', 'علي جابر', 'ali-jaber/r1/'),
  Q(100024, 'Ali Jaber', 'علي جابر', 'abdullaah_alee_jaabir/'),
  M(254, 'Badr al-Turki', 'بدر التركي', 'badr-turki/r1/'),
  M(217, 'Bandar Baleela', 'بندر بليله', 'bandar-baleela/r1/'),
  M(273, 'Haitham al-Dukhain', 'هيثم الدخين', 'haitham-dukhain/r1/'),
  Q(100139, 'Hatem Farid', 'حاتم فريد', 'hatem_farid/taraweeh1430/', '1430'),
  Q(100087, 'Hatem Farid', 'حاتم فريد', 'hatem_farid/taraweeh1431/', '1431'),
  Q(100086, 'Hatem Farid', 'حاتم فريد', 'hatem_farid/taraweeh1432/', '1432'),
  M(12, 'Idris Abkar', 'إدريس أبكر', 'idrees-abkar/r1/'),
  M(20, 'Khalid al-Jalil', 'خالد الجليل', 'khalid-jalil/r1/'),
  M(102, 'Maher al-Muaiqly', 'ماهر المعيقلي', 'maher-muaiqly/r1/'),
  M(118, 'Mahmoud Khalil al-Husary', 'محمود خليل الحصري', 'mahmoud-husary/r1/'),
  M(245, 'Mansour al-Salimi', 'منصور السالمي', 'mansour-salimi/r1/'),
  M(123, 'Mishary Alafasy', 'مشاري العفاسي', 'mishary-alafasy/r1/'),
  Q(100095, 'Mishary Alafasy', 'مشاري العفاسي', 'mishaari_california/', '1430'),
  M(107, 'Muhammad al-Luhaidan', 'محمد اللحيدان', 'muhammad-luhaidan/r1/'),
  Q(100121, 'Muhammad al-Mehysni', 'محمد المحيسني', 'muhaisny_1435/', '1435'),
  M(109, 'Muhammad Ayyub', 'محمد أيوب', 'muhammad-ayyub/r1/'),
  Q(100107, 'Muhammad Ayyub', 'محمد أيوب', 'muhammad_ayyoob_hq/'),
  M(112, 'Muhammad Siddiq al-Minshawi', 'محمد صديق المنشاوي', 'muhammad-minshawi/r1/'),
  M(86, 'Nasser al-Qatami', 'ناصر القطامي', 'nasser-qatami/r1/'),
  M(221, 'Raad al-Kurdi', 'رعد محمد الكردي', 'raad-kurdi/r1/'),
  M(30, 'Saad al-Ghamdi', 'سعد الغامدي', 'saad-ghamdi/r1/'),
  M(31, 'Saud al-Shuraim', 'سعود الشريم', 'saud-shuraim/r1/'),
  M(92, 'Yasser al-Dosari', 'ياسر الدوسري', 'yasser-dosari/r1/'),
  { id: 200254, name: 'Yasser al-Dosari', arabicName: 'ياسر الدوسري', folder: 'yaldosry-taraweeh-1425/', source: 'yaldosry', taraweeh: true, year: '1425' },
]

/**
 * yaldosry.com's Taraweeh 1425 recordings (QuranAudio.yaldosry1425): surah -> the site's id, whose file is
 * media.altilawat.com/yaldosry-taraweeh-<id>.mp3. The 68 surahs recited in full that Ramadan; the others aren't in the set.
 */
export const YALDOSRY_1425: Record<number, number> = {
  2: 2794, 4: 2811, 6: 2812, 7: 2813, 8: 2814, 9: 2815, 10: 2832, 11: 2821, 14: 2822, 15: 2823, 16: 2824,
  17: 2825, 18: 2826, 19: 2833, 20: 2827, 22: 2829, 23: 2830, 26: 2831, 27: 2834, 28: 2835, 29: 2836, 30: 2837,
  31: 2839, 32: 2840, 38: 2841, 39: 2842, 40: 2843, 41: 2844, 42: 2845, 43: 2847, 44: 2846, 45: 2848, 46: 2849,
  47: 2850, 48: 2851, 49: 2852, 50: 2853, 53: 2854, 54: 2855, 55: 2856, 56: 2857, 59: 2859, 60: 2860, 61: 2861,
  62: 2862, 63: 2863, 64: 2864, 65: 2865, 66: 2866, 78: 2867, 79: 2868, 80: 2869, 81: 2870, 82: 2871, 83: 2872,
  93: 2873, 94: 2874, 95: 2875, 96: 2876, 97: 2877, 98: 2878, 99: 2879, 100: 2880, 101: 2881, 102: 2882,
  103: 2883, 104: 2884, 112: 2885,
}
/** Al-Mu'minun as it was prayed (unedited, 21:54, from Assabile), from Urooj's copy (QuranAudio.yaldosry1425Overrides). */
export const YALDOSRY_OVERRIDES: Record<number, string> = {
  23: 'https://github.com/maazahmadshaikh/apps/releases/download/urooj-recitations-1/dosari-1425-023-al-muminun-unedited.mp3',
}
export const OWN_COPIES_URL = 'https://github.com/maazahmadshaikh/apps/releases/tag/urooj-recitations-1'
export const OWN_COPIES_CREDIT = '23 · المؤمنون · 1425 · Assabile · github.com'
export const YALDOSRY_URL = 'https://yaldosry.com'
export const YALDOSRY_SITE_NAME = 'تلاوات ياسر الدوسري (yaldosry.com)'
/**
 * Surahs whose MP3 makes a browser's jump land seconds away from the time it then reports (VBR or Xing-headed files:
 * the apps' QuranAudio.needsExactSeeking; measured in Chromium on al-Mu'minun, 2-5 s off). Browsers can't be asked
 * for exact seeking, so these play from the start only, where the highlight stays right.
 */
const INEXACT_SEEKING: Record<number, number[]> = { 200254: [4, 17, 23, 38, 49] }
export const DEFAULT_RECITER = 123

/** Surahs of the 1425 set with the apps' ayah timings (the rest play without highlighting, as in the apps). */
const BUNDLED_TIMINGS: Record<number, number[]> = {
  200254: [6, 8, 9, 10, 11, 16, 17, 18, 19, 20, 22, 23, 26, 27, 28, 29, 30, 31, 32, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47,
    48, 49, 54, 59, 60, 61, 62, 63, 64, 65, 66, 78, 79, 80, 81, 82, 83, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 112],
}

const TIMED = new Set([4, 5, 12, 20, 30, 31, 53, 54, 62, 76, 86, 92, 109, 112, 118, 123, 217, 221, 225, 245, 258, 273])
/** Timing lists mp3quran publishes that are wrong (checked for the apps, 1.8): the app skips them too. */
const INCOMPLETE: Record<number, number[]> = { 31: [9, 12, 65, 91], 62: [4], 112: [9], 118: [1] }

export const reciter = (id: number) => RECITERS.find((r) => r.id === id) ?? RECITERS.find((r) => r.id === DEFAULT_RECITER)!
export const hasTimings = (r: Reciter, surah: number) =>
  BUNDLED_TIMINGS[r.id] ? BUNDLED_TIMINGS[r.id]!.includes(surah) : TIMED.has(r.id) && !INCOMPLETE[r.id]?.includes(surah)
/** Whether "Play from this ayah" can land where the highlight says. */
export const canPlayFromAyah = (r: Reciter, surah: number) => hasTimings(r, surah) && !INEXACT_SEEKING[r.id]?.includes(surah)

/** The surah's file, or null when this set has no recording of it. */
export function audioURL(r: Reciter, surah: number): string | null {
  if (!Number.isInteger(surah) || surah < 1 || surah > 114) return null
  const name = `${String(surah).padStart(3, '0')}.mp3`
  switch (r.source) {
    case 'mp3quran': return `https://cdn.mp3quran.net/audio/${r.folder}${name}`
    case 'quranicAudio': return `https://download.quranicaudio.com/quran/${r.folder}${name}`
    case 'yaldosry': {
      const id = YALDOSRY_1425[surah]
      if (!id) return null
      return YALDOSRY_OVERRIDES[surah] ?? `https://media.altilawat.com/yaldosry-taraweeh-${id}.mp3`
    }
  }
}
export const hasSurah = (r: Reciter, surah: number) => audioURL(r, surah) !== null
/** The next surah after `surah` that this set has, if any. */
export function nextSurah(r: Reciter, surah: number): number | null {
  for (let s = surah + 1; s <= 114; s++) if (hasSurah(r, s)) return s
  return null
}
export function previousSurah(r: Reciter, surah: number): number | null {
  for (let s = surah - 1; s >= 1; s--) if (hasSurah(r, s)) return s
  return null
}

/** The apps' ayah timings file for a set: {"<surah>": [start_1 … start_n, end of the last], "version": n}, in ms. */
export function parseBundledTimings(file: unknown, surah: number, ayahCount: number): AyahTiming[] | null {
  const list = (file as Record<string, unknown> | null)?.[String(surah)]
  if (!Array.isArray(list) || list.length !== ayahCount + 1 || !list.every((x) => Number.isInteger(x) && x >= 0)) return null
  const ms = list as number[]
  if (ms.some((x, i) => i > 0 && x < ms[i - 1]!)) return null
  return ms.slice(0, -1).map((start, i) => ({ ayah: i + 1, start, end: ms[i + 1]! }))
}

export interface AyahTiming { ayah: number; start: number; end: number }

/** mp3quran's timing list, checked as the apps check it: exactly ayahs 1..n, in order (a leading "ayah 0" dropped). */
export function parseTimings(rows: unknown, ayahCount: number): AyahTiming[] | null {
  if (!Array.isArray(rows)) return null
  const list = rows as { ayah?: unknown; start_time?: unknown; end_time?: unknown }[]
  if (list[0]?.ayah === 0) list.shift()
  if (list.length !== ayahCount) return null
  const out: AyahTiming[] = []
  for (const [i, row] of list.entries()) {
    const { ayah, start_time: start, end_time: end } = row
    if (ayah !== i + 1 || typeof start !== 'number' || typeof end !== 'number' || start < 0 || end < start || start < (out.at(-1)?.start ?? 0)) return null
    out.push({ ayah, start, end })
  }
  return out
}

export function ayahAt(ms: number, timings: AyahTiming[]): number | null {
  let lo = 0, hi = timings.length - 1, found: number | null = null
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (timings[mid]!.start <= ms) { found = timings[mid]!.ayah; lo = mid + 1 } else hi = mid - 1
  }
  return found
}

const timingCache = new Map<string, Promise<AyahTiming[] | null>>()
function loadTimings(r: Reciter, surah: number): Promise<AyahTiming[] | null> {
  if (!hasTimings(r, surah)) return Promise.resolve(null)
  const key = `${r.id}/${surah}`
  let p = timingCache.get(key)
  if (!p) {
    p = (BUNDLED_TIMINGS[r.id]
      ? fetch(`./quran/timings/${r.id}.json`).then((res) => (res.ok ? res.json() : null)).then((f) => parseBundledTimings(f, surah, AYAH_COUNTS[surah - 1]!))
      : fetch(`https://mp3quran.net/api/v3/ayat_timing?surah=${surah}&read=${r.id}`, { credentials: 'omit', referrerPolicy: 'no-referrer' })
        .then((res) => (res.ok ? res.json() : null))
        .then((rows) => parseTimings(rows, AYAH_COUNTS[surah - 1]!)))
      .catch(() => null)
    p.then((t) => t ?? timingCache.delete(key))
    timingCache.set(key, p)
  }
  return p
}

// MARK: The player (one for the whole app, so the recitation keeps going between screens)

export interface PlayerState {
  reciter: Reciter
  surah: number | null
  playing: boolean
  loading: boolean
  failed: boolean
  ayah: number | null
  timings: AyahTiming[] | null
  continueToNext: boolean
}

const KEY = 'urooj.web.quran.reciter'
const savedReciter = () => { try { return Number(localStorage.getItem(KEY)) || DEFAULT_RECITER } catch { return DEFAULT_RECITER } }
let state: PlayerState = { reciter: reciter(savedReciter()), surah: null, playing: false, loading: false, failed: false, ayah: null, timings: null, continueToNext: true }
const subs = new Set<() => void>()
const set = (patch: Partial<PlayerState>) => { state = { ...state, ...patch }; subs.forEach((s) => s()) }
let audio: HTMLAudioElement | null = null

function element(): HTMLAudioElement {
  if (audio) return audio
  const a = new Audio()
  a.preload = 'auto'
  a.addEventListener('playing', () => set({ playing: true, loading: false, failed: false }))
  a.addEventListener('pause', () => set({ playing: false }))
  a.addEventListener('waiting', () => set({ loading: true }))
  a.addEventListener('error', () => set({ playing: false, loading: false, failed: true }))
  a.addEventListener('timeupdate', () => {
    if (state.timings) {
      const ayah = ayahAt(a.currentTime * 1000, state.timings)
      if (ayah !== state.ayah) set({ ayah })
    }
  })
  a.addEventListener('ended', () => {
    set({ playing: false, ayah: null })
    const next = state.continueToNext && state.surah ? nextSurah(state.reciter, state.surah) : null
    if (next) void play(next)
  })
  audio = a
  return a
}

/** Plays a surah (from an ayah where the set has timings). */
export async function play(surah: number, fromAyah?: number) {
  const a = element()
  const r = state.reciter
  const url = audioURL(r, surah)
  if (!url) return
  if (state.surah !== surah || a.src !== url) {
    set({ surah, ayah: null, timings: null, loading: true, failed: false })
    a.src = url
    void loadTimings(r, surah).then((timings) => {
      if (state.surah === surah && state.reciter === r) set({ timings })
    })
  }
  if (fromAyah && canPlayFromAyah(r, surah)) {
    const timings = await loadTimings(r, surah)
    const start = timings?.find((t) => t.ayah === fromAyah)?.start
    if (start !== undefined) a.currentTime = start / 1000
  }
  updateMediaSession(surah)
  try {
    await a.play()
  } catch {
    set({ playing: false, loading: false })
  }
}

export function pause() { audio?.pause() }
export function stop() {
  if (audio) { audio.pause(); audio.removeAttribute('src'); audio.load() }
  set({ surah: null, playing: false, loading: false, ayah: null, timings: null, failed: false })
}
export function setReciter(id: number) {
  const r = reciter(id)
  try { localStorage.setItem(KEY, String(r.id)) } catch { /* private window */ }
  const surah = state.surah
  const wasPlaying = state.playing
  stop()
  set({ reciter: r })
  if (surah && wasPlaying && hasSurah(r, surah)) void play(surah)
}
export const setContinueToNext = (on: boolean) => set({ continueToNext: on })

let names: (surah: number) => string = String
export function setSurahNames(f: (surah: number) => string) { names = f }
export const surahName = (surah: number) => names(surah)
function updateMediaSession(surah: number) {
  if (!('mediaSession' in navigator)) return
  navigator.mediaSession.metadata = new MediaMetadata({ title: names(surah), artist: state.reciter.name, album: 'Urooj', artwork: [{ src: './icons/icon-512.png', sizes: '512x512', type: 'image/png' }] })
  navigator.mediaSession.setActionHandler('play', () => void play(state.surah ?? surah))
  navigator.mediaSession.setActionHandler('pause', pause)
  navigator.mediaSession.setActionHandler('nexttrack', () => { const n = state.surah && nextSurah(state.reciter, state.surah); if (n) void play(n) })
  navigator.mediaSession.setActionHandler('previoustrack', () => { const n = state.surah && previousSurah(state.reciter, state.surah); if (n) void play(n) })
}

export function usePlayer(): PlayerState {
  const [, tick] = useState(0)
  useEffect(() => {
    const s = () => tick((n) => n + 1)
    subs.add(s)
    return () => void subs.delete(s)
  }, [])
  return state
}

export const isPlayingAyah = (p: PlayerState, r: AyahRef) => p.surah === r.surah && p.ayah === r.ayah
