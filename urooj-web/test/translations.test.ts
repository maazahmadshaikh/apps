// Ports of PrayerCore's QuranEnc tests: the stored file's form, version order and the check before a translation is kept.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SOURCES, type TranslatedAyah } from '../src/quran/data'
import {
  CheckError, DOWNLOADABLE, ENGLISH, canonicalJSON, check, compareVersions, downloadableFor, isNewer, isRightToLeftTranslation,
  sha256Hex, surahRows,
} from '../src/quran/translations'

const raw = readFileSync(new URL(`../public/${SOURCES.englishSaheeh.file}`, import.meta.url)).toString('utf8')
const rows = JSON.parse(raw) as TranslatedAyah[]

describe('QuranEnc translations', () => {
  it('stores exactly what JSON.stringify gives, so the published SHA-256 matches', async () => {
    expect(canonicalJSON(rows)).toBe(raw)
    expect(await sha256Hex(canonicalJSON(rows))).toBe(ENGLISH.sha256)
  })

  it('offers the apps’ 24 translations, one per language', () => {
    expect(DOWNLOADABLE).toHaveLength(24)
    expect(new Set(DOWNLOADABLE.map((d) => d.language)).size).toBe(24)
    expect(DOWNLOADABLE.every((d) => /^[0-9a-f]{64}$/.test(d.sha256) && d.byteCount > 500_000)).toBe(true)
    expect(downloadableFor('pt-BR')?.key).toBe('portuguese_nasr')
    expect(downloadableFor('zh-Hans')?.key).toBe('chinese_makin')
    expect(downloadableFor('zh-Hant')?.key).toBe('chinese_makin') // the only Chinese one, in simplified characters
    expect(downloadableFor('pa-Arab')).toBeUndefined()
    expect(downloadableFor('en')).toBeUndefined()
    expect(isRightToLeftTranslation(downloadableFor('ur')!)).toBe(true)
    expect(isRightToLeftTranslation(downloadableFor('hi')!)).toBe(false)
  })

  it('compares versions by number', () => {
    expect(isNewer('1.1.10', '1.1.9')).toBe(true)
    expect(compareVersions('1.1', '1.1.0')).toBe(0)
    expect(compareVersions('2.0.a', '1.0')).toBeNull()
    expect(isNewer('2.0.a', '1.0')).toBe(false)
  })

  it('reads a surah only when every ayah is there, in order', () => {
    const fatihah = rows.slice(0, 7).map((r) => ({ ...r, sura: Number(r.sura), aya: Number(r.aya), footnotes: r.footnotes || null }))
    expect(surahRows({ result: fatihah }, 1)).toEqual(rows.slice(0, 7))
    expect(() => surahRows({ result: fatihah.slice(0, 6) }, 1)).toThrow(CheckError)
    expect(() => surahRows({ result: [fatihah[1], fatihah[0], ...fatihah.slice(2)] }, 1)).toThrow(CheckError)
    expect(() => surahRows({ result: fatihah }, 2)).toThrow(CheckError)
  })

  it('keeps the checked version only when it is the published file, and a newer version as published', async () => {
    const catalog = { ...ENGLISH, key: 'test', version: '1.1.2' }
    const listed = (version: string) => ({ key: 'test', version, title: 'New title', description: 'New issuer' })
    expect((await check(rows, catalog, listed('1.1.2'), null, '2026-12-19')).info).toBe(catalog)
    expect((await check(rows, catalog, null, null, '2026-12-19')).info).toBe(catalog)
    const changed = rows.map((r, i) => (i === 0 ? { ...r, translation: r.translation + ' ' } : r))
    await expect(check(changed, catalog, listed('1.1.2'), null, '2026-12-19')).rejects.toThrow('notThePublishedFile')
    const newer = await check(changed, catalog, listed('1.2.0'), null, '2026-12-19')
    expect(newer.info).toMatchObject({ version: '1.2.0', title: 'New title', issuer: 'New issuer', checked: '2026-12-19' })
    expect(newer.info.sha256).toBe(await sha256Hex(newer.data))
    await expect(check(rows, catalog, listed('1.1.1'), null, '2026-12-19')).rejects.toThrow('olderVersion')
    await expect(check(rows, catalog, listed('1.1.2'), { ...catalog, version: '1.3.0' }, '2026-12-19')).rejects.toThrow('olderVersion')
    await expect(check(rows.slice(0, -1), catalog, listed('1.2.0'), null, '2026-12-19')).rejects.toThrow('incomplete')
  })
})
