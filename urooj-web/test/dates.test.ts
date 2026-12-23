import { afterEach, describe, expect, it, vi } from 'vitest'
import { dateFormat } from '../src/dates'
import names from '../src/dateNames.json'

const lang = vi.hoisted(() => ({ code: 'en' }))
vi.mock('../src/i18n', () => ({ locale: () => lang.code }))

const SETS: Intl.DateTimeFormatOptions[] = [
  { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, { weekday: 'long', day: 'numeric', month: 'long' },
  { weekday: 'short', day: 'numeric', month: 'short' }, { month: 'long', year: 'numeric' }, { weekday: 'short' }, { weekday: 'narrow' },
]
const t = Date.UTC(2027, 1, 26, 5) // still Thursday 25 February in Edmonton

describe('dates in languages the browser lacks', () => {
  afterEach(() => vi.restoreAllMocks())
  it('writes every format from the own names', () => {
    vi.spyOn(Intl.DateTimeFormat, 'supportedLocalesOf').mockReturnValue([])
    for (const code of Object.keys(names)) {
      lang.code = code
      for (const o of SETS) expect(dateFormat('America/Edmonton', o).format(t), code).not.toMatch(/M\d|\{|undefined|Thu,|February/)
    }
    lang.code = 'kk'
    expect(dateFormat('America/Edmonton', SETS[1]!).format(t)).toBe('25 ақпан, бейсенбі')
    lang.code = 'sq'
    expect(dateFormat('America/Edmonton', SETS[0]!).format(t)).toBe('e enjte, 25 shkurt 2027')
    lang.code = 'pa-Arab-PK'
    expect(dateFormat('America/Edmonton', SETS[0]!).format(t)).toBe('جمعرات، ۲۵ فروری، ۲۰۲۷')
    lang.code = 'fa'
    expect(dateFormat('America/Edmonton', SETS[0]!).format(t)).toBe('پنجشنبه ۶ اسفند ۱۴۰۵')
    lang.code = 'de'
    expect(dateFormat('America/Edmonton', SETS[1]!).format(t)).toBe('Donnerstag, 25. Februar')
  })
})
