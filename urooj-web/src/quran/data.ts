// Port of PrayerCore's Quran.swift and QuranSearch.swift (Urooj 1.8.1): Tanzil's Uthmani text and metadata and
// QuranEnc's English Saheeh International, served byte-for-byte as published (SHA-256 checked in test/quran.test.ts).
// Nothing here edits the text: the parsers only split lines and fields, and the reader only lays the pieces out.

export const SURAH_COUNT = 114
export const AYAH_COUNT = 6236
/** Ayahs in each surah (Hafs count), from Tanzil's metadata. */
export const AYAH_COUNTS = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135, 112, 78, 118,
  64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18,
  45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40,
  31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3,
  9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6,
]

export const SOURCES = {
  text: { file: 'quran/quran-uthmani.txt', sha256: '7f30c647331a61100ebf24a80507dc0fcdd9f2df97f1312b5b2dfcb982a7f326' },
  metadata: { file: 'quran/tanzil-quran-data.txt', sha256: '9e9930c592aaa34b5c7a79ff4e99ffdc782263a266090bfe2c49e4ed4bac4ca4' },
  englishSaheeh: {
    file: 'quran/english_saheeh.json', sha256: 'c1093410e8bd7c0d140a0220eabc8bbe34a3a4f99f00a14461d319465fba56a3',
    key: 'english_saheeh', language: 'en', title: 'English Translation - Noor International Center',
    issuer: 'Issued by Noor International Center.', version: '1.1.2', checked: '2026-12-06',
  },
} as const
export const TANZIL_URL = 'https://tanzil.net'
export const quranEncBrowseURL = (key: string) => `https://quranenc.com/en/browse/${key}`

export interface AyahRef { surah: number; ayah: number }
export const refString = (r: AyahRef) => `${r.surah}:${r.ayah}`
export const compareRefs = (a: AyahRef, b: AyahRef) => a.surah - b.surah || a.ayah - b.ayah
export const isValidRef = (r: AyahRef) =>
  Number.isInteger(r.surah) && Number.isInteger(r.ayah) && r.surah >= 1 && r.surah <= SURAH_COUNT && r.ayah >= 1 && r.ayah <= AYAH_COUNTS[r.surah - 1]!

/** "18:10" -> 18:10; null for anything else ("2::255", "0:1", "-2:5", " 2:5"). */
export function parseRef(text: string): AyahRef | null {
  const parts = text.split(':')
  if (parts.length !== 2 || !parts.every((p) => /^[0-9]+$/.test(p))) return null
  const surah = Number(parts[0]), ayah = Number(parts[1])
  return surah >= 1 && ayah >= 1 ? { surah, ayah } : null
}

export interface SurahInfo {
  number: number
  start: number
  ayahCount: number
  revelationOrder: number
  rukus: number
  arabicName: string
  transliteration: string
  englishName: string
  isMeccan: boolean
}
/** Al-Fatihah counts the basmala as its first ayah and at-Tawbah has none; every other surah shows it as a header. */
export const showsBasmalaHeader = (n: number) => n !== 1 && n !== 9

export interface QuranText { ayahs: string[][]; notice: string[] }
export interface QuranMetadata { surahs: SurahInfo[]; juz: { number: number; start: AyahRef }[] }
export interface TranslatedAyah { sura: string; aya: string; translation: string; footnotes: string }

function checkLengths(ayahs: unknown[][]) {
  ayahs.forEach((s, i) => {
    if (s.length !== AYAH_COUNTS[i]) throw new Error(`surah ${i + 1} has ${s.length} ayahs`)
  })
}

/** Tanzil's "sura|aya|text" format. Every line must be in order, with no gaps. */
export function parseText(source: string): QuranText {
  const ayahs: string[][] = []
  const notice: string[] = []
  let total = 0
  source.split(/\r\n|\n|\r/).forEach((line, i) => {
    if (!line) return
    if (line.startsWith('#')) return void notice.push(line)
    const a = line.indexOf('|'), b = line.indexOf('|', a + 1)
    const s = Number(line.slice(0, a)), n = Number(line.slice(a + 1, b))
    if (a < 1 || b < 0 || !Number.isInteger(s) || !Number.isInteger(n)) throw new Error(`bad line ${i + 1}`)
    const text = line.slice(b + 1)
    if (s === ayahs.length + 1 && n === 1) ayahs.push([text])
    else if (s === ayahs.length && n === ayahs[s - 1]!.length + 1) ayahs[s - 1]!.push(text)
    else throw new Error(`out of order ${s}:${n}`)
    total++
  })
  if (ayahs.length !== SURAH_COUNT || total !== AYAH_COUNT) throw new Error(`wrong count ${ayahs.length}/${total}`)
  checkLengths(ayahs)
  return { ayahs, notice }
}

/** Tanzil's surah and juz tables. */
export function parseMetadata(js: string): QuranMetadata {
  const block = (name: string) => {
    const start = js.indexOf(`QuranData.${name} = [`)
    const end = js.indexOf('];', start)
    if (start < 0 || end < 0) throw new Error(`metadata ${name}`)
    return js.slice(start + `QuranData.${name} = [`.length, end)
  }
  const surahs: SurahInfo[] = []
  for (const m of block('Sura').matchAll(/\[(\d+), (\d+), (\d+), (\d+), '([^']*)', "([^"]*)", '([^']*)', '(Meccan|Medinan)'\]/g)) {
    surahs.push({
      number: surahs.length + 1, start: Number(m[1]), ayahCount: Number(m[2]), revelationOrder: Number(m[3]),
      rukus: Number(m[4]), arabicName: m[5]!, transliteration: m[6]!, englishName: m[7]!, isMeccan: m[8] === 'Meccan',
    })
  }
  const juz: QuranMetadata['juz'] = []
  for (const m of block('Juz').matchAll(/\[(\d+), (\d+)\]/g)) {
    const s = Number(m[1])
    if (s > SURAH_COUNT) break // closing sentinel [115, 1]
    juz.push({ number: juz.length + 1, start: { surah: s, ayah: Number(m[2]) } })
  }
  if (surahs.length !== SURAH_COUNT || juz.length !== 30 || surahs.some((s, i) => s.ayahCount !== AYAH_COUNTS[i])) {
    throw new Error(`metadata counts ${surahs.length} surahs, ${juz.length} juz`)
  }
  return { surahs, juz }
}

export const juzOf = (meta: QuranMetadata, ref: AyahRef) =>
  [...meta.juz].reverse().find((j) => compareRefs(j.start, ref) <= 0)?.number ?? 1

/** A QuranEnc file: a JSON array of {sura, aya, translation, footnotes}, in order, with no gaps. */
export function parseTranslation(rows: TranslatedAyah[]): TranslatedAyah[][] {
  const ayahs: TranslatedAyah[][] = []
  for (const row of rows) {
    const s = Number(row.sura), a = Number(row.aya)
    if (s === ayahs.length + 1 && a === 1) ayahs.push([row])
    else if (s === ayahs.length && a === ayahs[s - 1]!.length + 1) ayahs[s - 1]!.push(row)
    else throw new Error(`out of order ${row.sura}:${row.aya}`)
  }
  if (ayahs.length !== SURAH_COUNT || rows.length !== AYAH_COUNT) throw new Error('wrong count')
  checkLengths(ayahs)
  return ayahs
}

const isMark = (c: string) => /\p{Mn}/u.test(c)

/**
 * Splits ayah 1 of a surah that shows the basmala as a header: the first four words (as written in this surah: 95 and
 * 97 carry a shadda on its first letter) and the rest. Every character stays; only where it is shown changes.
 */
export function splitBasmala(firstAyah: string): { basmala: string; rest: string } | null {
  const words = firstAyah.split(' ')
  if (words.length <= 4) return null
  const skeleton = words.slice(0, 4).map((w) => [...w].filter((c) => !isMark(c) && c !== '\u0640').join(''))
  if (skeleton.join('|') !== 'بسم|ٱلله|ٱلرحمن|ٱلرحيم') return null
  return { basmala: words.slice(0, 4).join(' '), rest: words.slice(4).join(' ') }
}

/** Bookmarks as one short string ("2:255,18:10"), in Quran order with no repeats. */
export const bookmarks = {
  parse(stored: string): AyahRef[] {
    const seen = new Set<string>()
    return stored.split(',').map(parseRef).filter((r): r is AyahRef => !!r && isValidRef(r))
      .filter((r) => !seen.has(refString(r)) && !!seen.add(refString(r))).sort(compareRefs)
  },
  string: (refs: AyahRef[]) => bookmarks.parse(refs.map(refString).join(',')).map(refString).join(','),
  contains: (r: AyahRef, stored: string) => bookmarks.parse(stored).some((x) => compareRefs(x, r) === 0),
  toggling(r: AyahRef, stored: string): string {
    const refs = bookmarks.parse(stored)
    const i = refs.findIndex((x) => compareRefs(x, r) === 0)
    if (i >= 0) refs.splice(i, 1)
    else refs.push(r)
    return bookmarks.string(refs)
  },
}

// MARK: Search (QuranSearch.swift, SurahSearch, QuranQuery)

/** Any decimal digits (Arabic-Indic, Persian, Devanagari and others) as 0-9; nothing else changes. */
export function asciiDigits(s: string): string {
  return s.replace(/\p{Nd}/gu, (d) => {
    const code = d.codePointAt(0)!
    if (code < 0x80) return d
    // Decimal digit blocks run zero..nine in order, so the value is the offset from the block's zero.
    for (let zero = code; zero > code - 10; zero--) {
      if (!/\p{Nd}/u.test(String.fromCodePoint(zero - 1))) return String((code - zero) % 10)
    }
    return d
  })
}

/** The two numbers of a typed reference ("2:255", "2 255", "2.255", "٢:٢٥٥"), whether or not that ayah exists. */
export function referenceNumbers(query: string): { surah: number; ayah: number } | null {
  const parts = asciiDigits(query).split(/[: .]/).filter(Boolean)
  if (parts.length !== 2 || !parts.every((p) => /^[+-]?\d+$/.test(p))) return null
  return { surah: Number(parts[0]), ayah: Number(parts[1]) }
}

export function typedReference(query: string): AyahRef | null {
  const r = referenceNumbers(query)
  return r && isValidRef(r) ? r : null
}
export const isMissingReference = (q: string) => referenceNumbers(q) !== null && typedReference(q) === null
export function searchesAyahs(query: string): boolean {
  const q = query.trim()
  return [...q].length >= 2 && !/^[+-]?\d+$/.test(asciiDigits(q)) && referenceNumbers(q) === null
}

const collapsed = (s: string) => ' ' + s.split(' ').filter(Boolean).join(' ') + ' '

export function isArabicScript(q: string): boolean {
  return [...q].some((c) => {
    const v = c.codePointAt(0)!
    return ((v >= 0x0600 && v <= 0x06ff) || (v >= 0x0750 && v <= 0x077f) || (v >= 0x08a0 && v <= 0x08ff)) && /\p{Lo}/u.test(c)
  })
}

/** Letters only, with vowel marks, Quranic signs and alef forms folded, so typed Arabic finds the Uthmani text. */
export function arabicKey(s: string, daggerAlifAsAlif = false): string {
  let out = ''
  let previous = 0
  for (const ch of s) {
    const v = ch.codePointAt(0)!
    const prev = previous
    previous = v
    if (daggerAlifAsAlif && v === 0x0670) {
      if ((prev === 0x0648 || prev === 0x0649) && out.length) out = out.slice(0, -1)
      out += '\u0627'
      continue
    }
    if (daggerAlifAsAlif && (v === 0x06e6 || v === 0x06e7)) { out += '\u064a'; continue }
    if (/[\p{Mn}\p{Me}]/u.test(ch)) continue
    if (v === 0x0640) continue
    if (v >= 0x06d6 && v <= 0x06ed) continue
    switch (v) {
      case 0x0671: case 0x0622: case 0x0623: case 0x0625: case 0x0672: case 0x0673: out += '\u0627'; break
      case 0x0649: case 0x06cc: case 0x0626: out += '\u064a'; break
      case 0x0624: out += '\u0648'; break
      case 0x0629: out += '\u0647'; break
      case 0x06a9: out += '\u0643'; break
      case 0x0621: break
      default:
        if (/\s/u.test(ch)) out += ' '
        else if (/\p{Lo}/u.test(ch)) out += ch
        else out += ' '
    }
  }
  return collapsed(out)
}

export function foldedKey(s: string, foldsArabicScript = false): string {
  let f = s.replace(/\u200c/g, ' ').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  if (foldsArabicScript) {
    f = f.replace(/\u06a9/g, '\u0643').replace(/[\u06cc\u0649]/g, '\u064a').replace(/[\u06c1\u0629\u06c3]/g, '\u0647')
  }
  return collapsed(f.replace(/[^\p{L}\p{N}]/gu, ' '))
}

export interface SearchIndex { entries: { ref: AyahRef; key: string; alternate: string | null }[]; arabic: boolean; folds: boolean }

export function arabicIndex(text: QuranText): SearchIndex {
  const entries: SearchIndex['entries'] = []
  text.ayahs.forEach((ayahs, s) => ayahs.forEach((ayah, a) => {
    const key = arabicKey(ayah)
    const alt = arabicKey(ayah, true)
    entries.push({ ref: { surah: s + 1, ayah: a + 1 }, key, alternate: alt === key ? null : alt })
  }))
  return { entries, arabic: true, folds: false }
}

export function translationIndex(ayahs: TranslatedAyah[][], rightToLeft = false): SearchIndex {
  const entries: SearchIndex['entries'] = []
  ayahs.forEach((list, s) => list.forEach((t, a) => entries.push({ ref: { surah: s + 1, ayah: a + 1 }, key: foldedKey(t.translation, rightToLeft), alternate: null })))
  return { entries, arabic: false, folds: rightToLeft }
}

/** Ayahs holding every word typed (word starts in translations), phrase matches first. */
export function searchAyahs(index: SearchIndex, query: string, limit = 100): AyahRef[] {
  if (limit <= 0) return []
  const normalized = index.arabic ? arabicKey(query) : foldedKey(query, index.folds)
  const words = normalized.split(' ').filter(Boolean)
  if (!words.length || [...words.join('')].length < 2) return []
  const needles = index.arabic ? words : words.map((w) => ' ' + w)
  const phrase = index.arabic ? words.join(' ') : ' ' + words.join(' ')
  const phraseHits: AyahRef[] = []
  const wordHits: AyahRef[] = []
  for (const e of index.entries) {
    let key: string
    if (needles.every((n) => e.key.includes(n))) key = e.key
    else if (e.alternate && needles.every((n) => e.alternate!.includes(n))) key = e.alternate
    else continue
    if (words.length > 1 && key.includes(phrase)) phraseHits.push(e.ref)
    else wordHits.push(e.ref)
    if (phraseHits.length >= limit) break
  }
  return [...phraseHits, ...wordHits].slice(0, limit)
}

const OTHER_NAMES: Record<number, string[]> = {
  1: ['Al-Hamd'], 9: ["Bara'ah"], 17: ["Bani Isra'il"], 40: ["Al-Mu'min"], 41: ['Ha-Mim As-Sajdah'],
  47: ['Al-Qital'], 76: ['Ad-Dahr'], 94: ['Al-Inshirah', 'Alam Nashrah'], 111: ['Al-Lahab', 'Tabbat'], 112: ['At-Tawhid'],
}
const ARTICLES = ['al', 'an', 'ar', 'as', 'ash', 'at', 'ad', 'adh', 'az', 'aal']

/** Letters and digits only, with everyday spelling variants brought together ("Yaseen", "ya sin"). */
export function surahKey(s: string): string {
  let t = s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  t = t.split(/[^\p{L}\p{N}'’ʼ]+/u).filter(Boolean).map((w) => {
    const chars = [...w]
    if (chars.length > 3 && w.endsWith('h') && 'aeiou'.includes(chars[chars.length - 2]!)) return chars.slice(0, -1).join('')
    return w
  }).join('')
  t = t.replace(/[^\p{L}\p{N}]/gu, '')
  for (const [a, b] of [['ou', 'u'], ['oo', 'u'], ['ee', 'i'], ['dh', 'd'], ['au', 'aw'], ['ai', 'ay']] as const) t = t.split(a).join(b)
  let out = ''
  for (const ch of t) if (!out.endsWith(ch)) out += ch
  return out.replace(/e/g, 'i')
}

function withoutArticle(name: string): string | null {
  const cut = name.search(/[- ]/)
  if (cut < 0) return null
  if (!ARTICLES.includes(name.slice(0, cut).toLowerCase())) return null
  const rest = name.slice(cut + 1)
  return rest || null
}

const candidateCache = new Map<number, { keys: string[]; arabic: string }>()
function candidates(s: SurahInfo) {
  let c = candidateCache.get(s.number)
  if (!c) {
    const keys: string[] = []
    for (const n of [s.transliteration, ...(OTHER_NAMES[s.number] ?? [])]) {
      keys.push(surahKey(n))
      const bare = withoutArticle(n)
      if (bare) keys.push(surahKey(bare))
    }
    keys.push(surahKey(s.englishName))
    if (s.englishName.toLowerCase().startsWith('the ')) keys.push(surahKey(s.englishName.slice(4)))
    c = { keys, arabic: arabicKey(s.arabicName) }
    candidateCache.set(s.number, c)
  }
  return c
}

/** Surahs by number or name (Arabic, transliteration, English name or a common other name). */
export function filterSurahs(surahs: SurahInfo[], query: string): SurahInfo[] {
  const q = query.trim()
  if (!q) return surahs
  if (/^\d+$/.test(asciiDigits(q))) return surahs.filter((s) => s.number === Number(asciiDigits(q)))
  if (isArabicScript(q)) {
    const k = arabicKey(q).trim()
    return surahs.filter((s) => s.arabicName.includes(q) || (!!k && candidates(s).arabic.includes(k)))
  }
  const queries = [surahKey(q)]
  const bare = withoutArticle(q)
  if (bare) queries.push(surahKey(bare))
  if (queries[0]!.startsWith('al') && [...queries[0]!].length >= 5) queries.push(queries[0]!.slice(2))
  const keys = queries.filter(Boolean)
  if (!keys.length) return []
  return surahs.filter((s) => s.arabicName.includes(q) || candidates(s).keys.some((c) => keys.some((k) => c.startsWith(k) || ([...k].length >= 4 && c.includes(k)))))
}
