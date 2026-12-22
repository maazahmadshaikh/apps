import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GUIDE_LANGUAGES, SHIA_GUIDES, SUNNI_GUIDES } from '../src/guides'
import { deviceLanguage, LANGUAGES } from '../src/i18n'

const strings = (lang: string) => JSON.parse(readFileSync(`public/i18n/${lang}.json`, 'utf8')) as Record<string, string | Record<string, string>>
const placeholders = (s: string) => [...s.matchAll(/%(?:\d+\$)?[+-]?\d*(?:\.\d+)?(?:@|lld|ld|d|f|%)/g)].map((m) => m[0].replace(/^%\d+\$/, '%')).sort().join(' ')

afterEach(() => vi.unstubAllGlobals())

describe('interface languages', () => {
  it('gives Taiwan, Hong Kong and Macau traditional characters, other Chinese readers simplified ones', () => {
    const pick = (...languages: string[]) => { vi.stubGlobal('navigator', { languages }); return deviceLanguage() }
    for (const l of ['zh-TW', 'zh-HK', 'zh-MO', 'zh-Hant', 'zh-Hant-TW']) expect(pick(l)).toBe('zh-Hant')
    for (const l of ['zh', 'zh-CN', 'zh-SG', 'zh-Hans-HK']) expect(pick(l)).toBe('zh-Hans')
    expect(pick('xx', 'pt-PT')).toBe('pt-BR')
  })

  it('has every string in every language, with the placeholders of the English', () => {
    const problems: string[] = []
    for (const lang of LANGUAGES) {
      const table = strings(lang)
      for (const key of Object.keys(strings('en'))) {
        if (key === '–') continue
        const value = table[key]
        if (value === undefined) { problems.push(`${lang}: no "${key}"`); continue }
        for (const form of typeof value === 'string' ? [value] : [value.other ?? '']) {
          if (placeholders(form) !== placeholders(key)) problems.push(`${lang}: "${key}" → "${form}"`)
        }
      }
    }
    expect(problems).toEqual([])
  })

  it('has all eight guides in every guide language, with the sections of the English', () => {
    const guide = (g: string, l: string) => JSON.parse(readFileSync(`public/guides/${g}.${l}.json`, 'utf8')) as { sections: { id: string; items: { id: string }[] }[] }
    const shape = (g: string, l: string) => guide(g, l).sections.map((s) => [s.id, ...s.items.map((i) => i.id)])
    for (const g of [...SUNNI_GUIDES, ...SHIA_GUIDES]) {
      for (const l of GUIDE_LANGUAGES) expect(shape(g, l), `${g}.${l}`).toEqual(shape(g, 'en'))
    }
    expect(readdirSync('public/guides').length).toBe(8 * GUIDE_LANGUAGES.size + 1)
    expect(existsSync('public/guides/index.json')).toBe(true)
  })
})
