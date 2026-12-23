// Interface language: the apps' own translations (public/i18n/<code>.json, built from Localizable.xcstrings), chosen
// inside Urooj whatever the browser is set to, as in the apps.

export const LANGUAGES = ['en', 'ar', 'ur', 'hi', 'fa', 'tr', 'id', 'ms', 'fr', 'es', 'pt-BR', 'de', 'it', 'nl', 'ru',
  'zh-Hans', 'zh-Hant', 'ja', 'ko', 'bn', 'pa-Arab', 'ta', 'ml', 'gu', 'sw', 'so', 'ha', 'uz', 'kk', 'az', 'bs', 'sq', 'ps'] as const

const RTL = new Set(['ar', 'ur', 'fa', 'ps', 'pa-Arab'])

type Entry = string | Record<string, string>
let table: Record<string, Entry> = {}
let current = 'en'

export const isRightToLeft = (code: string) => RTL.has(code) || RTL.has(code.slice(0, 2))

/** Best match for the browser's languages among the app's. */
export function deviceLanguage(): string {
  for (const pref of navigator.languages ?? [navigator.language]) {
    const exact = LANGUAGES.find((l) => l.toLowerCase() === pref.toLowerCase())
    if (exact) return exact
    const base = pref.split('-')[0]!.toLowerCase()
    if (base === 'pa' && /arab|pk/i.test(pref)) return 'pa-Arab'
    // Traditional characters in Taiwan, Hong Kong and Macau.
    if (base === 'zh') return /^zh-(hant|tw|hk|mo)/i.test(pref) ? 'zh-Hant' : 'zh-Hans'
    if (base === 'pt') return 'pt-BR'
    const match = LANGUAGES.find((l) => l === base)
    if (match) return match
  }
  return 'en'
}

let request = 0
export async function loadLanguage(code: string): Promise<void> {
  const n = ++request
  // Offline, or a broken file: English, whose texts are the keys themselves.
  const strings = await fetch(`./i18n/${code}.json`).then((res) => (res.ok ? res.json() : null)).catch(() => null)
  if (n !== request) return // a later choice won
  table = strings ?? {}
  current = strings ? code : 'en'
  document.documentElement.lang = locale()
  document.documentElement.dir = isRightToLeft(current) ? 'rtl' : 'ltr'
}

export const language = () => current

/** BCP 47 locale for dates and numbers. Traditional Chinese is written for Taiwan. */
export function locale(): string {
  return current === 'pa-Arab' ? 'pa-Arab-PK' : current === 'zh-Hant' ? 'zh-Hant-TW' : current
}

/** The interface string for an English key (the key itself when untranslated). */
export function t(key: string): string {
  const v = table[key]
  return typeof v === 'string' ? v : key
}

/** Languages whose own names Chrome doesn't carry (it writes them in English). */
const OWN_NAMES: Record<string, string> = { so: 'Soomaali', ha: 'Hausa', sq: 'Shqip', ps: 'پښتو' }

/** Native name of a language, for the picker ("العربية", "Türkçe"). */
export function nativeName(code: string): string {
  if (OWN_NAMES[code]) return OWN_NAMES[code]
  try {
    const name = new Intl.DisplayNames([code], { type: 'language' }).of(code) ?? code
    return name.charAt(0).toLocaleUpperCase(code) + name.slice(1)
  } catch {
    return code
  }
}

export const formatNumber = (n: number, digits = 0) =>
  new Intl.NumberFormat(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n)

/**
 * A translated template with its arguments, as Foundation's String(format:): %@, %1$@, %lld, %d, %.1f. Numbers are
 * written in the interface language's digits; plural templates pick their form by the first number.
 */
export function tf(key: string, ...args: (string | number)[]): string {
  let template = table[key] ?? key
  if (typeof template !== 'string') {
    const n = args.find((a) => typeof a === 'number') as number | undefined
    const rule = new Intl.PluralRules(locale()).select(n ?? 0)
    template = template[rule] ?? template.other ?? key
  }
  let next = 0
  // %02d pads with zeros to the width given ("%d h %02d min").
  return (template as string).replace(/%(?:(\d+)\$)?(?:0(\d))?(@|lld|ld|d|\.(\d)f|f|%)/g, (_m, pos: string | undefined, pad: string | undefined, spec: string, prec: string | undefined) => {
    if (spec === '%') return '%'
    const arg = args[pos ? Number(pos) - 1 : next++]
    if (arg === undefined) return ''
    if (typeof arg === 'string') return arg
    if (spec === '@') return formatNumber(arg)
    if (spec.endsWith('f')) return formatNumber(arg, prec === undefined ? 6 : Number(prec))
    if (pad) return new Intl.NumberFormat(locale(), { minimumIntegerDigits: Number(pad), useGrouping: false }).format(Math.trunc(arg))
    return formatNumber(Math.trunc(arg))
  })
}
