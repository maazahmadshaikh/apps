// Recitations, as in the apps (QuranAudio.swift): complete sets streamed unchanged from mp3quran.net, and Taraweeh sets
// from QuranicAudio.com. The browser fetches them like any website visit; Urooj adds nothing about the person.
// Ayah timings come from mp3quran.net's API for the sets that have them, for highlighting and "Play from this ayah".
// Not on the web: the Taraweeh 1425 set from yaldosry.com and word-by-word highlighting.
import { useEffect, useState } from 'preact/hooks'
import { AYAH_COUNTS, type AyahRef } from './data'

export interface Reciter { id: number; name: string; arabicName: string; folder: string; source: 'mp3quran' | 'quranicAudio'; year?: string; taraweeh?: boolean }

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
]
export const DEFAULT_RECITER = 123

const TIMED = new Set([4, 5, 12, 20, 30, 31, 53, 54, 62, 76, 86, 92, 109, 112, 118, 123, 217, 221, 225, 245, 258, 273])
/** Timing lists mp3quran publishes that are wrong (checked for the apps, 1.8): the app skips them too. */
const INCOMPLETE: Record<number, number[]> = { 31: [9, 12, 65, 91], 62: [4], 112: [9], 118: [1] }

export const reciter = (id: number) => RECITERS.find((r) => r.id === id) ?? RECITERS.find((r) => r.id === DEFAULT_RECITER)!
export const hasTimings = (r: Reciter, surah: number) => TIMED.has(r.id) && !INCOMPLETE[r.id]?.includes(surah)

export function audioURL(r: Reciter, surah: number): string {
  const name = `${String(surah).padStart(3, '0')}.mp3`
  return r.source === 'mp3quran' ? `https://cdn.mp3quran.net/audio/${r.folder}${name}` : `https://download.quranicaudio.com/quran/${r.folder}${name}`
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
    p = fetch(`https://mp3quran.net/api/v3/ayat_timing?surah=${surah}&read=${r.id}`, { credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then((res) => (res.ok ? res.json() : null))
      .then((rows) => parseTimings(rows, AYAH_COUNTS[surah - 1]!))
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
    if (state.continueToNext && state.surah && state.surah < 114) void play(state.surah + 1)
  })
  audio = a
  return a
}

/** Plays a surah (from an ayah where the set has timings). */
export async function play(surah: number, fromAyah?: number) {
  const a = element()
  const r = state.reciter
  if (state.surah !== surah || a.src !== audioURL(r, surah)) {
    set({ surah, ayah: null, timings: null, loading: true, failed: false })
    a.src = audioURL(r, surah)
    void loadTimings(r, surah).then((timings) => {
      if (state.surah === surah && state.reciter === r) set({ timings })
    })
  }
  if (fromAyah) {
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
  if (surah && wasPlaying) void play(surah)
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
  navigator.mediaSession.setActionHandler('nexttrack', () => state.surah && state.surah < 114 && void play(state.surah + 1))
  navigator.mediaSession.setActionHandler('previoustrack', () => state.surah && state.surah > 1 && void play(state.surah - 1))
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
