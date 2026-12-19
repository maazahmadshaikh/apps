// Ports of PrayerCore's QuranTests and V18QuranFixPlanTests, on the files the web app serves.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  SOURCES, arabicIndex, arabicKey, asciiDigits, bookmarks, filterSurahs, foldedKey, isArabicScript, isMissingReference,
  juzOf, parseMetadata, parseText, parseTranslation, searchAyahs, searchesAyahs, showsBasmalaHeader, splitBasmala,
  translationIndex, typedReference,
} from '../src/quran/data'

const file = (f: string) => readFileSync(new URL(`../public/${f}`, import.meta.url))
const text = parseText(file(SOURCES.text.file).toString('utf8'))
const meta = parseMetadata(file(SOURCES.metadata.file).toString('utf8'))
const english = parseTranslation(JSON.parse(file(SOURCES.englishSaheeh.file).toString('utf8')))
const r = (surah: number, ayah: number) => ({ surah, ayah })

describe('Quran sources', () => {
  it('serves each file byte-for-byte as published', () => {
    for (const s of [SOURCES.text, SOURCES.metadata, SOURCES.englishSaheeh]) {
      expect(createHash('sha256').update(file(s.file)).digest('hex'), s.file).toBe(s.sha256)
    }
  })
  it('keeps Tanzil’s copyright block', () => {
    expect(text.notice.join('\n')).toContain('Tanzil Quran Text (Uthmani, Version 1.1)')
  })
  it('reads the metadata', () => {
    let start = 0
    meta.surahs.forEach((s, i) => {
      expect(s.ayahCount).toBe(text.ayahs[i]!.length)
      expect(s.start).toBe(start)
      start += s.ayahCount
    })
    expect(meta.surahs[0]!.transliteration).toBe('Al-Faatiha')
    expect(meta.surahs[17]!.englishName).toBe('The Cave')
    expect(meta.surahs[1]!.isMeccan).toBe(false)
    expect(meta.juz[1]!.start).toEqual(r(2, 142))
    expect(meta.juz[29]!.start).toEqual(r(78, 1))
    expect(juzOf(meta, r(2, 141))).toBe(1)
    expect(juzOf(meta, r(2, 142))).toBe(2)
    expect(juzOf(meta, r(114, 6))).toBe(30)
  })
  it('splits the basmala keeping every character', () => {
    for (const s of meta.surahs) {
      const first = text.ayahs[s.number - 1]![0]!
      const split = splitBasmala(first)
      if (showsBasmalaHeader(s.number)) {
        expect(split, `surah ${s.number}`).not.toBeNull()
        expect(`${split!.basmala} ${split!.rest}`).toBe(first)
        expect(split!.rest).not.toBe('')
      }
    }
    expect(splitBasmala(text.ayahs[0]![0]!)).toBeNull()
    expect(splitBasmala(text.ayahs[8]![0]!)).toBeNull()
  })
  it('reads the translation and rejects bad text', () => {
    expect(english[0]![0]!.translation.startsWith('In the name of Allāh')).toBe(true)
    expect(english[0]![0]!.footnotes).not.toBe('')
    expect(() => parseText('1|1|a\n1|3|b\n')).toThrow()
    expect(() => parseText('1|1|a\n')).toThrow()
  })
})

describe('Quran search', () => {
  const find = (q: string) => filterSurahs(meta.surahs, q).map((s) => s.number)
  it('finds surahs by number and name', () => {
    expect(find('36')).toEqual([36])
    for (const [q, n] of [['yaseen', 36], ['Ya Sin', 36], ['kahf', 18], ['cave', 18], ['mulk', 67], ['rahman', 55],
      ['الكهف', 18], ['ikhlas', 112], ['nas', 114], ['fatihah', 1], ['baqarah', 2], ['maidah', 5], ['tawbah', 9],
      ['waqiah', 56], ['jumuah', 62], ['layl', 92], ['duha', 93], ['kauthar', 108], ['yousuf', 12], ['inshirah', 94],
      ['lahab', 111], ['alkahf', 18], ['Al-Kahf', 18], ['an-nas', 114], ['bani israil', 17], ['tur', 52], ['sad', 38]] as const) {
      expect(find(q), `${q} should find ${n}`).toContain(n)
    }
    expect(find('anfal')).not.toContain(113)
    expect(find('hud')).not.toContain(79)
    expect(find('tur')).not.toContain(35)
    expect(find('sad')).not.toContain(111)
    expect(find('')).toHaveLength(114)
    expect(find('qwxv')).toEqual([])
    expect(find('۳۶')).toEqual([36])
    expect(find('३६')).toEqual([36])
  })
  it('searches the Arabic text', () => {
    const index = arabicIndex(text)
    expect(searchAyahs(index, 'بسم الله الرحمن الرحيم')[0]).toEqual(r(1, 1))
    expect(searchAyahs(index, 'الله لا اله الا هو الحي القيوم')).toContainEqual(r(2, 255))
    expect(searchAyahs(index, 'قل هو الله احد')[0]).toEqual(r(112, 1))
    expect(searchAyahs(index, 'العالمين')).toContainEqual(r(1, 2))
    expect(searchAyahs(index, 'الصلاة')).toContainEqual(r(2, 3))
    expect(searchAyahs(index, 'الصلوة')).toContainEqual(r(2, 3))
    expect(searchAyahs(index, 'سماوات')).toContainEqual(r(2, 29))
    expect(searchAyahs(index, 'النبيين')).toContainEqual(r(2, 61))
    expect(searchAyahs(index, 'الحمد لله رب العالمين')[0]).toEqual(r(1, 2))
    expect(arabicKey('ٱلصَّلَوٰةَ', true)).toBe(' الصلاه ')
    expect(arabicKey('سَمَٰوَٰتٍ', true)).toBe(' سماوات ')
    expect(isArabicScript('الرحمن')).toBe(true)
    expect(isArabicScript('mercy')).toBe(false)
  })
  it('searches the translation by word starts', () => {
    const index = translationIndex(english)
    expect(searchAyahs(index, 'kursi extends over the heavens')).toContainEqual(r(2, 255))
    expect(searchAyahs(index, 'HE IS ALLAH, WHO IS ONE')[0]).toEqual(r(112, 1))
    expect(searchAyahs(index, 'he', 7000)).not.toContainEqual(r(1, 2))
    expect(searchAyahs(index, 'a')).toHaveLength(0)
    expect(searchAyahs(index, 'the', 5)).toHaveLength(5)
    expect(searchAyahs(index, 'zzzzqqq')).toEqual([])
    expect(foldedKey('کتاب', true)).toBe(foldedKey('كتاب', true))
    expect(foldedKey('اللہ', true)).toBe(foldedKey('الله', true))
    expect(foldedKey('نبی', true)).toBe(foldedKey('نبي', true))
    expect(foldedKey('می\u200cکند')).toBe(' می کند ')
    expect(foldedKey('Merciful')).toBe(' merciful ')
  })
  it('reads typed references', () => {
    expect(asciiDigits('٢:٢٥٥')).toBe('2:255')
    expect(asciiDigits('۳۶')).toBe('36')
    expect(asciiDigits('३६')).toBe('36')
    expect(asciiDigits('Yā Sīn 36')).toBe('Yā Sīn 36')
    expect(typedReference('٢:٢٥٥')).toEqual(r(2, 255))
    expect(typedReference('۱۸ ۱۰')).toEqual(r(18, 10))
    expect(typedReference('2:999')).toBeNull()
    expect(isMissingReference('2:999')).toBe(true)
    expect(isMissingReference('115:1')).toBe(true)
    expect(isMissingReference('2:255')).toBe(false)
    expect(isMissingReference('rahma')).toBe(false)
    expect(searchesAyahs('2:999')).toBe(false)
    expect(searchesAyahs('۳۶')).toBe(false)
    expect(searchesAyahs('رب')).toBe(true)
  })
  it('keeps bookmarks in order with no repeats', () => {
    expect(bookmarks.parse('')).toEqual([])
    expect(bookmarks.parse('18:10,2:255,2:255,0:1,2:999,x')).toEqual([r(2, 255), r(18, 10)])
    let s = bookmarks.toggling(r(2, 255), '')
    expect(bookmarks.contains(r(2, 255), s)).toBe(true)
    s = bookmarks.toggling(r(36, 1), s)
    expect(s).toBe('2:255,36:1')
    expect(bookmarks.toggling(r(36, 1), s)).toBe('2:255')
  })
})
