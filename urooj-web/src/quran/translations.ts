// Quran translations from QuranEnc.com, as the apps offer them (PrayerCore's QuranTranslationInfo.downloadable and
// QuranEnc.swift, Urooj 1.8.1). A translation is fetched from QuranEnc's public API only when someone chooses
// Download, checked (every ayah of every surah, in order; the exact published file for the version checked for
// Urooj, or a newer version as QuranEnc publishes it), and kept in this browser's Cache Storage for offline reading.
// The requests carry nothing about the person: no cookies, no referrer, no identifier. The text is never changed.
import { useEffect, useState } from 'preact/hooks'
import { AYAH_COUNTS, SOURCES, SURAH_COUNT, type TranslatedAyah, parseTranslation } from './data'

export interface TranslationInfo {
  key: string
  language: string
  title: string
  issuer: string
  version: string
  sha256: string
  /** When the version was last checked against QuranEnc (yyyy-MM-dd). */
  checked: string
  byteCount: number
}

export const ENGLISH: TranslationInfo = { ...SOURCES.englishSaheeh, byteCount: 1_390_267 }

/** The apps' list: title and issuer are QuranEnc's own; version, SHA-256 and size checked against its API. */
export const DOWNLOADABLE: TranslationInfo[] = [
  { key: "urdu_junagarhi", language: "ur", title: "Urdu Translation - Muhammad Junagarhi",
    issuer: "Translated by Muhammad Ibrahim Junagarhi, developed under the supervision of the Rowwad Translation Center. The original translation is available for the purpose of expressing opinion, evaluation, and continuous development.",
    version: "1.1.3", sha256: "eacc22d94b953628e5c949574d55c4940430df6f29e0a79bfebbe47fbbd6f8cc", checked: "2026-12-06", byteCount: 6_148_773 },
  { key: "hindi_omari", language: "hi", title: "Hindi Translation - Azizul Haq Al-Omari",
    issuer: "Translated by Azizul Haq Al-Omari",
    version: "1.1.5", sha256: "c6f64138fba606ae5978af8d745bcb1052c1e7582d98202726d519679e32341a", checked: "2026-12-06", byteCount: 3_516_616 },
  { key: "bengali_rwwad", language: "bn", title: "Bengali Translation - Rowwad Translation Center",
    issuer: "Translated by the team of Rowwad Translation Center, in cooperation with the Dawah Association in Rabwah, the Islamic Content Service Association in Languages, and the IslamHouse.com website.",
    version: "1.1.4", sha256: "7323d9f139629b2b6d855156725b9895fdf1da93335e076e2d5c5dc8518bc068", checked: "2026-12-06", byteCount: 3_158_361 },
  { key: "turkish_rwwad", language: "tr", title: "Turkish Translation - Rowwad Translation Center",
    issuer: "Translated by the team of the Rowwad Translation Center, in cooperation with the Rabwah Dawah Association, the Islamic Content Service Association in Languages, and the IslamHouse.com website.",
    version: "1.0.4", sha256: "3967361ba26d8c5f9aa9ae56665388723c0d2e29043c48918c3ba9b96aa0c1bf", checked: "2026-12-06", byteCount: 1_230_992 },
  { key: "indonesian_affairs", language: "id", title: "Indonesian Translation - Ministry of Religious Affairs",
    issuer: "Issued by the Indonesian Ministry of Religious Affairs. Developed under the supervision of Rowwad Translation Center. The original translation is available for the purpose of expressing opinion, evaluation, and continuous development.",
    version: "1.0.1", sha256: "58e2629d1b3f8b26f4032f71e262fb511b335ce35b6b1a1a8635992069fc22aa", checked: "2026-12-06", byteCount: 1_584_439 },
  { key: "french_rashid", language: "fr", title: "French Translation - Rachid Maach",
    issuer: "Translated by Rashid Ma’ash",
    version: "1.0.3", sha256: "88786be7e6f6b6c04beee62f6994cce0c2d95a17d5d9fb8671a11dc2990763ed", checked: "2026-12-06", byteCount: 1_534_777 },
  { key: "persian_ih", language: "fa", title: "Persian Translation - Rowwad Translation Center",
    issuer: "Translated by the team of the Rowwad Translation Center, in cooperation with the Rabwah Dawah Association, the Islamic Content Service Association in Languages, and the IslamHouse.com website.",
    version: "1.1.3", sha256: "5d4d545f417eb280da21f1227297328163d41eb072a8ada2c8a44a2c112f629c", checked: "2026-12-06", byteCount: 1_921_757 },
  { key: "german_bubenheim", language: "de", title: "German Translation - Frank Bubenheim",
    issuer: "Translated by ‘Abdullah as-Sāmit (Frank Bubenheim) and Dr. Nadim Elias.",
    version: "1.1.5", sha256: "e6e61d5c1adf275166e9669fbc2b7f32a294ba5951f8cf70c67a9f63412154ad", checked: "2026-12-06", byteCount: 1_306_196 },
  { key: "spanish_garcia", language: "es", title: "Spanish Translation - Isa Garcia",
    issuer: "Translated by Muhammad Isa Garcia",
    version: "1.0.2", sha256: "ab6f9d31b201b662d5d91145748085eef1bf95d8e947c3167c2c538fd572a1f6", checked: "2026-12-06", byteCount: 1_498_547 },
  { key: "portuguese_nasr", language: "pt", title: "Portuguese Translation - Helmi Nasr",
    issuer: "Translated by Dr. Helmi Nasr, developed under the supervision of Rowwad Translation Center",
    version: "1.4.1", sha256: "9a5209e3383529da796546fe720a3b8c09f9cc05932e6225c68f8992b8b34faf", checked: "2026-12-06", byteCount: 1_485_520 },
  { key: "dutch_center", language: "nl", title: "Dutch Translation - Rowwad Translation Center",
    issuer: "Issued by the Dutch Islamic Center and developed under the supervision of Rowwad Translation Center",
    version: "2.0.10", sha256: "470ef330a24ec6360f0da4737ffbcba70f2320d1660827726f42de068fc17f1f", checked: "2026-12-13", byteCount: 1_390_737 },
  { key: "chinese_makin", language: "zh", title: "Chinese Translation - Muhammad Makeen",
    issuer: "Translated by Muhammad Makeen, developed under the supervision of the Rowwad Translation Center. The original translation is available for the purpose of expressing opinion, evaluation, and continuous development.",
    version: "1.0.2", sha256: "e53595c32dcebe6fa047c28755c0a23dddbde5e3cd8385fbd3824cc186d564e8", checked: "2026-12-13", byteCount: 1_089_137 },
  { key: "japanese_saeedsato", language: "ja", title: "Japanese Translation - Saeed Sato",
    issuer: "Translated by Saeed Sato, developed under the supervision of the Rowwad Translation Center. The original translation is available for the purpose of expressing opinion, evaluation, and continuous development.",
    version: "1.0.13", sha256: "2bdb6734b2d4999ab77ada7dcc374296420f7e34ad1552c081e3b68ca93cd9cb", checked: "2026-12-13", byteCount: 2_934_207 },
  { key: "tamil_baqavi", language: "ta", title: "Tamil Translation - Abdulhamid Baqawi",
    issuer: "Translated by Abdulhamid Al-Baqawi",
    version: "1.0.1", sha256: "01e9b016b8fe86484b288334162f8ba0ed36fdc469ed45da9141ea5dfccb0b26", checked: "2026-12-13", byteCount: 4_006_007 },
  { key: "malayalam_kunhi", language: "ml", title: "Malayalam Translation - Abdul Hamid Haidar and Kunhi Muhammad",
    issuer: "Translated by Abdul Hamid Haidar Al-Madani and Kunhi Muhammad.",
    version: "1.0.3", sha256: "2f28f8bfb42224f70361bdf0706b2fde25166fc4716614e7b857ac8ee5f047d5", checked: "2026-12-13", byteCount: 4_495_414 },
  { key: "gujarati_omari", language: "gu", title: "Gujarati Translation - Rabella Al-Omari",
    issuer: "Translated by Rabella Al-Omari. Developed under the supervision of the Rowwad Translation Center.",
    version: "1.1.3", sha256: "b9fc933aa2dd32783c11f1adf7d5816d4795a59df4af8d54ae7fe8c0321b3803", checked: "2026-12-13", byteCount: 2_636_257 },
  { key: "swahili_barawani", language: "sw", title: "Swahili Translation - Ali Mohsin Al-Barwani",
    issuer: "Translated by Ali Mohsen Al-Barwani",
    version: "1.0.1", sha256: "6f77aa94feedfed745f121e275fc112af92a4319c63a73204d025a4426ffc10f", checked: "2026-12-13", byteCount: 2_846_212 },
  { key: "somali_yacob", language: "so", title: "Somali Translation - Abdullah Hasan Yaqoub",
    issuer: "Translated by Abdullah Hasan Yaqoub",
    version: "1.0.27", sha256: "5ad998dbd645b51712b022cf60c3b799b3f907b8eab58d0fc1f7f5c2cff4e1f2", checked: "2026-12-13", byteCount: 1_406_426 },
  { key: "hausa_gummi", language: "ha", title: "Hausa Translation - Abu Bakr Jumi",
    issuer: "Translated by Abu Bakr Mahmoud Jumi, developed under the supervision of the Rowwad Translation Center. The original translation is available for the purpose of expressing opinion, evaluation, and continuous development.",
    version: "1.2.2", sha256: "55d650cda94540616e8da7be4eac4114b4fb3d13fff7ec4ae80c057c7598e6ef", checked: "2026-12-13", byteCount: 1_558_873 },
  { key: "azeri_musayev", language: "az", title: "Azerbaijani Translation - Ali Khan Musayev",
    issuer: "Translated by Ali Khan Musayev, developed under the supervision of the Rowwad Translation Center. The original translation is available for the purpose of expressing opinion, evaluation, and continuous development.",
    version: "1.0.4", sha256: "c0244d0313e3cce9957a2df3ab5b753121237d2900b303f1ee0f775fe96485e1", checked: "2026-12-13", byteCount: 1_328_740 },
  { key: "bosnian_rwwad", language: "bs", title: "Bosnian Translation - Rowwad Translation Centre",
    issuer: "Translated by the team of the Rowwad Translation Center, in cooperation with the Rabwah Dawah Association, the Islamic Content Service Association in Languages, and the IslamHouse.com website.",
    version: "2.0.4", sha256: "b9de2edaf0b82508b1e94a714b4b4c2e1a92f5939acc6a38a22e9103ff4b8014", checked: "2026-12-13", byteCount: 1_128_469 },
  { key: "albanian_nahi", language: "sq", title: "Albanian Translation - Hassan Nahi",
    issuer: "Translated by Hassan Nahi, issued by the Albanian Institute for Islamic Thought and Civilization.",
    version: "1.1.0", sha256: "223c22626ce215da50a4707a9dd0b76e0c21f4f277522d4f61d36b180706c470", checked: "2026-12-13", byteCount: 1_362_885 },
  { key: "pashto_rwwad", language: "ps", title: "Pashto Translation - Rowwad Translation Center",
    issuer: "Translated by the team of the Rowwad Translation Center, in cooperation with the Rabwah Dawah Association, the Islamic Content Service Association in Languages, and the IslamHouse.com website.",
    version: "1.0.1", sha256: "6d3f3be96168627b6fec3b552c046877089042c1f21f1a8cb6c95e0a62959cdb", checked: "2026-12-13", byteCount: 1_694_566 },
  { key: "uzbek_mansour", language: "uz", title: "Uzbek Translation - Alaauddin Mansour (Cyrillic)",
    issuer: "Translated by Alaauddin Mansour. Developed under the supervision of Rowwad Translation Center. The original translation is available for the purpose of expressing opinion, evaluation, and continuous development.",
    version: "1.0.1", sha256: "179977669f810f023c34dc584d7dc06bc079d6abd30968c81951fe276e140bf0", checked: "2026-12-13", byteCount: 2_856_688 },]

const RTL = ['ar', 'ur', 'fa', 'ps', 'ug', 'ku', 'dv', 'he', 'sd']
export const isRightToLeftTranslation = (info: TranslationInfo) => RTL.includes(info.language.slice(0, 2))

/** The downloadable translation for an interface language ("pt-BR" finds Portuguese, "zh-Hans" Chinese). */
export function downloadableFor(code: string): TranslationInfo | undefined {
  const base = code.split(/[-_]/)[0]!
  return DOWNLOADABLE.find((t) => t.language === code) ?? DOWNLOADABLE.find((t) => t.language === base)
}

// MARK: Checking (QuranEnc.swift)

export const API = 'https://quranenc.com/api/v1/'
export const listURL = (language: string) => `${API}translations/list/${language}`
export const surahURL = (key: string, surah: number) => `${API}translation/sura/${key}/${surah}`

export interface ListEntry { key: string; version: string; title: string; description: string }

/** "1.1.10" is newer than "1.1.9"; null when either isn't dot-separated numbers, so an odd version is never newer. */
export function compareVersions(a: string, b: string): -1 | 0 | 1 | null {
  const parts = (v: string) => {
    const p = v.split('.')
    if (!p.length || p.length > 6 || !p.every((x) => /^[0-9]{1,6}$/.test(x))) return null
    return p.map(Number)
  }
  const x = parts(a), y = parts(b)
  if (!x || !y) return null
  while (x.length < y.length) x.push(0)
  while (y.length < x.length) y.push(0)
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i]! < y[i]! ? -1 : 1
  return 0
}
export const isNewer = (version: string, than: string) => compareVersions(version, than) === 1

/** The rows of one surah response, checked: every row belongs to that surah and the ayahs run 1, 2, 3... to its end. */
export function surahRows(body: unknown, surah: number): TranslatedAyah[] {
  const result = (body as { result?: unknown })?.result
  if (!Array.isArray(result) || result.length !== AYAH_COUNTS[surah - 1]) throw new CheckError('incomplete')
  return result.map((r, i) => {
    const row = r as Record<string, unknown>
    const text = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : null)
    const sura = text(row.sura), aya = text(row.aya)
    const footnotes = row.footnotes ?? ''
    if (Number(sura) !== surah || Number(aya) !== i + 1 || typeof row.translation !== 'string' || typeof footnotes !== 'string') {
      throw new CheckError('incomplete')
    }
    // QuranEnc's own Arabic copy is left out, since Urooj shows Tanzil's.
    return { sura: sura!, aya: aya!, translation: row.translation, footnotes }
  })
}

/** The stored file: JSON.stringify of the rows, which is how each file's SHA-256 was taken from QuranEnc's API. */
export const canonicalJSON = (rows: TranslatedAyah[]) =>
  JSON.stringify(rows.map((r) => ({ sura: r.sura, aya: r.aya, translation: r.translation, footnotes: r.footnotes })))

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export class CheckError extends Error {
  constructor(readonly reason: 'notThePublishedFile' | 'olderVersion' | 'incomplete' | 'network') { super(reason) }
}

/**
 * Checks a downloaded translation before it is kept (QuranEnc.check). When QuranEnc still lists the version checked
 * for Urooj, the file must match that version's SHA-256 exactly. When it lists a newer version, that one is kept as
 * published, with QuranEnc's current title, issuer and version (QuranEnc asks that apps keep its translations up to
 * date). An older version than the checked one, or than the copy already kept, is refused.
 */
export async function check(rows: TranslatedAyah[], catalog: TranslationInfo, listed: ListEntry | null,
  installed: TranslationInfo | null, today: string): Promise<{ data: string; info: TranslationInfo }> {
  const data = canonicalJSON(rows)
  const sha = await sha256Hex(data)
  if (listed) {
    if (compareVersions(listed.version, catalog.version) !== 0 && !isNewer(listed.version, catalog.version)) throw new CheckError('olderVersion')
    if (installed && isNewer(installed.version, listed.version)) throw new CheckError('olderVersion')
  } else if (installed && isNewer(installed.version, catalog.version)) {
    throw new CheckError('olderVersion')
  }
  let info: TranslationInfo
  if (listed && isNewer(listed.version, catalog.version)) {
    if (installed && compareVersions(installed.version, listed.version) === 0 && sha !== installed.sha256) throw new CheckError('notThePublishedFile')
    info = { ...catalog, title: listed.title, issuer: listed.description, version: listed.version, sha256: sha, checked: today,
      byteCount: new TextEncoder().encode(data).length }
  } else {
    if (sha !== catalog.sha256) throw new CheckError('notThePublishedFile')
    info = catalog
  }
  try { parseTranslation(rows) } catch { throw new CheckError('incomplete') }
  return { data, info }
}

// MARK: Downloading and keeping

// Not "urooj-…": the service worker clears old "urooj-" caches when the app updates.
const CACHE = 'quranenc-translations'
const INSTALLED = 'urooj.web.quran.translations'
const SELECTED = 'urooj.web.quran.translationKey'
const fileURL = (key: string) => new URL(`./translations/${key}.json`, location.href).href

const readLS = (k: string) => { try { return localStorage.getItem(k) ?? '' } catch { return '' } }
const writeLS = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* private window */ } }

/** QuranEnc only, over HTTPS, nothing about the person, and a redirect never followed elsewhere. */
async function getJSON(url: string, signal: AbortSignal): Promise<unknown> {
  let res: Response
  try {
    res = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal })
  } catch (e) {
    if (signal.aborted) throw e
    throw new CheckError('network')
  }
  if (!res.ok || new URL(res.url).host !== 'quranenc.com') throw new CheckError('network')
  try { return await res.json() } catch { throw new CheckError('network') }
}

export async function listedEntry(info: TranslationInfo, signal: AbortSignal): Promise<ListEntry | null> {
  const body = await getJSON(listURL(info.language), signal) as { translations?: ListEntry[] }
  const e = body?.translations?.find((t) => t?.key === info.key)
  return e && typeof e.version === 'string' && typeof e.title === 'string' && typeof e.description === 'string' ? e : null
}

export type Status = { state: 'downloading'; progress: number } | { state: 'failed'; reason: CheckError['reason'] }

let installed: TranslationInfo[] = (() => {
  try {
    const list = JSON.parse(readLS(INSTALLED) || '[]') as TranslationInfo[]
    return Array.isArray(list) ? list.filter((i) => DOWNLOADABLE.some((d) => d.key === i?.key)) : []
  } catch { return [] }
})()
let selectedKey = readLS(SELECTED)
const status = new Map<string, Status>()
const updates = new Map<string, ListEntry>()
const running = new Map<string, AbortController>()
const listeners = new Set<() => void>()
const changed = () => listeners.forEach((l) => l())

export const installedList = () => installed
export const isInstalled = (key: string) => installed.some((i) => i.key === key)
export const statusOf = (key: string) => status.get(key)
export const updateOf = (key: string) => updates.get(key)
/** English first, then what's kept in this browser. */
export const availableList = (): TranslationInfo[] => [ENGLISH, ...installed]

/** The chosen translation, else the one kept for the interface language, else English (as in the apps). */
export function selectedInfo(interfaceLanguage: string): TranslationInfo {
  const chosen = availableList().find((i) => i.key === selectedKey)
  if (chosen) return chosen
  const own = downloadableFor(interfaceLanguage)
  return installed.find((i) => i.key === own?.key) ?? ENGLISH
}
export function select(key: string) {
  selectedKey = key
  writeLS(SELECTED, key)
  changed()
}

function saveInstalled(list: TranslationInfo[]) {
  installed = DOWNLOADABLE.map((d) => list.find((i) => i.key === d.key)).filter((i): i is TranslationInfo => !!i)
  writeLS(INSTALLED, JSON.stringify(installed))
}

export async function download(catalog: TranslationInfo): Promise<void> {
  if (running.has(catalog.key)) return
  const controller = new AbortController()
  running.set(catalog.key, controller)
  status.set(catalog.key, { state: 'downloading', progress: 0 })
  changed()
  try {
    const listed = await listedEntry(catalog, controller.signal)
    const surahs: TranslatedAyah[][] = new Array(SURAH_COUNT)
    let next = 1, done = 0
    const worker = async () => {
      while (next <= SURAH_COUNT) {
        const n = next++
        surahs[n - 1] = surahRows(await getJSON(surahURL(catalog.key, n), controller.signal), n)
        status.set(catalog.key, { state: 'downloading', progress: ++done / SURAH_COUNT })
        changed()
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()])
    const current = installed.find((i) => i.key === catalog.key) ?? null
    const { data, info } = await check(surahs.flat(), catalog, listed, current, new Date().toISOString().slice(0, 10))
    const cache = await caches.open(CACHE)
    await cache.put(fileURL(info.key), new Response(data, { headers: { 'Content-Type': 'application/json; charset=utf-8' } }))
    loaded.delete(info.key)
    saveInstalled([...installed.filter((i) => i.key !== info.key), info])
    updates.delete(info.key)
    status.delete(catalog.key)
  } catch (e) {
    if (controller.signal.aborted) status.delete(catalog.key)
    else status.set(catalog.key, { state: 'failed', reason: e instanceof CheckError ? e.reason : 'network' })
  } finally {
    running.delete(catalog.key)
    changed()
  }
}

export function cancel(key: string) {
  running.get(key)?.abort()
}

export async function remove(key: string) {
  saveInstalled(installed.filter((i) => i.key !== key))
  updates.delete(key)
  loaded.delete(key)
  if (selectedKey === key) select('')
  try { await (await caches.open(CACHE)).delete(fileURL(key)) } catch { /* nothing kept */ }
  changed()
}

/** Asks QuranEnc whether a newer version of each kept translation is out (when the translations page opens). */
export async function checkForUpdates(): Promise<void> {
  const controller = new AbortController()
  for (const info of installed) {
    try {
      const listed = await listedEntry(info, controller.signal)
      if (listed && isNewer(listed.version, info.version)) updates.set(info.key, listed)
    } catch { /* offline: try next time */ }
  }
  changed()
}

const loaded = new Map<string, Promise<TranslatedAyah[][]>>()

/** A kept translation's ayahs, checked against the SHA-256 it was kept with (a damaged copy is dropped). */
export function loadTranslation(info: TranslationInfo): Promise<TranslatedAyah[][]> {
  let p = loaded.get(info.key)
  if (!p) {
    p = (async () => {
      const res = await (await caches.open(CACHE)).match(fileURL(info.key))
      if (!res) throw new Error('not kept')
      const data = await res.text()
      if (await sha256Hex(data) !== info.sha256) throw new Error('damaged')
      return parseTranslation(JSON.parse(data) as TranslatedAyah[])
    })()
    p.catch(() => { loaded.delete(info.key); void remove(info.key) })
    loaded.set(info.key, p)
  }
  return p
}

/** Re-renders when the list, the choice or a download's progress changes. */
export function useTranslations() {
  const [, tick] = useState(0)
  useEffect(() => {
    const l = () => tick((n) => n + 1)
    listeners.add(l)
    return () => void listeners.delete(l)
  }, [])
}
