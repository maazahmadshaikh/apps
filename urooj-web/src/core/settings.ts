// Prayer settings, as PrayerCore's `PrayerSettings` (Settings.swift, Tradition.swift), limited to what the web app uses.
// Field names and raw values match the Swift app's JSON, so settings could later be exchanged as a file.

export type PrayerKind = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
export const PRAYER_KINDS: PrayerKind[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
export const OBLIGATORY: PrayerKind[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']

export type CalculationMethodOption =
  | 'isna' | 'muslimWorldLeague' | 'moonsightingCommittee' | 'egyptian' | 'karachi' | 'ummAlQura' | 'dubai'
  | 'kuwait' | 'qatar' | 'singapore' | 'tehran' | 'turkey' | 'leva' | 'najaf' | 'custom'
export const CALCULATION_METHODS: CalculationMethodOption[] = [
  'isna', 'muslimWorldLeague', 'moonsightingCommittee', 'egyptian', 'karachi', 'ummAlQura', 'dubai',
  'kuwait', 'qatar', 'singapore', 'tehran', 'turkey', 'leva', 'najaf', 'custom',
]
export const isShiaMethod = (m: CalculationMethodOption) => m === 'najaf' || m === 'leva'

export type AsrMethod = 'standard' | 'hanafi'
export type HighLatitudeOption = 'automatic' | 'seventhOfTheNight' | 'middleOfTheNight' | 'twilightAngle'
export const HIGH_LATITUDE_OPTIONS: HighLatitudeOption[] = ['automatic', 'seventhOfTheNight', 'middleOfTheNight', 'twilightAngle']
export type PolarRule = 'nearestPlace' | 'nearestDay' | 'none'
export type Tradition = 'sunni' | 'shia'
export type School = 'unspecified' | 'hanafi' | 'maliki' | 'shafii' | 'hanbali' | 'salafi' | 'jafari'
export type QiblaMethod = 'greatCircle' | 'rhumbLine'
export type IshaEnd = 'midnight' | 'fajr'

/** `MaghribRule`: JSON {"rule":"angle"} or {"rule":"minutesAfterSunset","minutes":15}. */
export type MaghribRule = { rule: 'angle' } | { rule: 'minutesAfterSunset'; minutes: number }

export const ShiaDefaults = {
  defaultMethod: 'najaf' as CalculationMethodOption,
  najafFajrAngle: 18.0,
  najafMaghribAngle: 4.5,
  levaFajrAngle: 16.0,
  levaIshaAngle: 14.0,
  levaMaghribAngle: 4.0,
  fajrPrecautionMinutes: 0,
  fajrPrecautionOffered: 15,
  fajrPrecautionRange: [0, 30] as const,
  imsakMinutes: 10,
  imsakMinutesRange: [0, 20] as const,
  asrPrimeStartShadow: 2.0 / 7.0,
  asrPrimeEndShadow: 6.0 / 7.0,
  maghribMinutesAfterSunset: 15,
  maghribMinutesRange: [0, 40] as const,
}

export const ExtraTimes = {
  defaultDuhaMinutes: 15,
  duhaMinutesRange: [10, 20] as const,
  duhaEndMinutesBeforeNoon: 10,
}

export interface CustomMethod {
  fajrAngle: number
  ishaAngle: number
  ishaMinutes: number | null
  maghribAngle: number | null
  maghribMinutes: number | null
}

export const CustomRanges = {
  angle: [10.0, 20.0] as const,
  ishaMinutes: [60, 120] as const,
  maghribAngle: [0.0, 7.0] as const,
  maghribMinutes: [0, 40] as const,
}

export interface PrayerSettings {
  method: CalculationMethodOption
  asrMethod: AsrMethod
  highLatitude: HighLatitudeOption
  adjustments: Partial<Record<PrayerKind, number>>
  hijriOffset: number
  hijriAdvancesAtMaghrib: boolean
  tradition: Tradition
  school: School
  maghribRule: MaghribRule
  imsakMinutes: number
  fajrPrecautionMinutes: number
  showAsr: boolean
  showIsha: boolean
  showFirstThird: boolean
  showImsak: boolean
  showDuha: boolean
  showMidnight: boolean
  showLastThird: boolean
  duhaMinutes: number
  customMethod: CustomMethod
  qiblaMethod: QiblaMethod
  polarRule: PolarRule
}

export function defaultSettings(): PrayerSettings {
  return {
    method: 'isna',
    asrMethod: 'standard',
    highLatitude: 'automatic',
    adjustments: {},
    hijriOffset: 0,
    hijriAdvancesAtMaghrib: false,
    tradition: 'sunni',
    school: 'unspecified',
    maghribRule: { rule: 'angle' },
    imsakMinutes: ShiaDefaults.imsakMinutes,
    fajrPrecautionMinutes: ShiaDefaults.fajrPrecautionMinutes,
    showAsr: false,
    showIsha: false,
    showFirstThird: false,
    showImsak: false,
    showDuha: false,
    showMidnight: false,
    showLastThird: false,
    duhaMinutes: ExtraTimes.defaultDuhaMinutes,
    customMethod: { fajrAngle: 18, ishaAngle: 17, ishaMinutes: null, maghribAngle: null, maghribMinutes: null },
    qiblaMethod: 'greatCircle',
    polarRule: 'nearestPlace',
  }
}

/** Saved settings with every missing, unknown or damaged field replaced by its default. */
export function cleanSettings(saved: unknown): PrayerSettings {
  const object = (v: unknown) => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {})
  const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
  const s = object(saved)
  const out = defaultSettings()
  const any = out as unknown as Record<string, unknown>
  for (const [key, base] of Object.entries(out)) {
    if (typeof base === 'boolean' && typeof s[key] === 'boolean') any[key] = s[key]
    if (typeof base === 'number' && isNumber(s[key])) any[key] = s[key]
  }
  const choices: [string, readonly string[]][] = [
    ['method', CALCULATION_METHODS],
    ['asrMethod', ['standard', 'hanafi']],
    ['highLatitude', HIGH_LATITUDE_OPTIONS],
    ['tradition', ['sunni', 'shia']],
    ['school', ['unspecified', 'hanafi', 'maliki', 'shafii', 'hanbali', 'salafi', 'jafari']],
    ['qiblaMethod', ['greatCircle', 'rhumbLine']],
    ['polarRule', ['nearestPlace', 'nearestDay', 'none']],
  ]
  for (const [key, values] of choices) if (values.includes(s[key] as string)) any[key] = s[key]
  const adjustments = object(s.adjustments)
  for (const k of PRAYER_KINDS) if (isNumber(adjustments[k])) out.adjustments[k] = clampInt(Math.round(adjustments[k]), -60, 60)
  out.hijriOffset = clampInt(Math.round(out.hijriOffset), -2, 2)
  const rule = object(s.maghribRule)
  if (rule.rule === 'minutesAfterSunset' && isNumber(rule.minutes)) out.maghribRule = { rule: 'minutesAfterSunset', minutes: rule.minutes }
  const c = object(s.customMethod)
  if (isNumber(c.fajrAngle)) out.customMethod.fajrAngle = c.fajrAngle
  if (isNumber(c.ishaAngle)) out.customMethod.ishaAngle = c.ishaAngle
  for (const k of ['ishaMinutes', 'maghribAngle', 'maghribMinutes'] as const) if (isNumber(c[k])) out.customMethod[k] = c[k]
  return out
}

export const clampInt = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi)
export const clampDouble = (v: number, [lo, hi]: readonly [number, number]) => (Number.isNaN(v) ? lo : Math.min(Math.max(v, lo), hi))

export const adjustment = (s: PrayerSettings, k: PrayerKind) => s.adjustments[k] ?? 0

export function maghribRuleMinutes(r: MaghribRule): number | null {
  if (r.rule !== 'minutesAfterSunset') return null
  return clampInt(r.minutes, ...ShiaDefaults.maghribMinutesRange)
}

export const custom = {
  fajrAngle: (c: CustomMethod) => clampDouble(c.fajrAngle, CustomRanges.angle),
  ishaAngle: (c: CustomMethod) => clampDouble(c.ishaAngle, CustomRanges.angle),
  ishaMinutes: (c: CustomMethod) => (c.ishaMinutes === null ? null : clampInt(c.ishaMinutes, ...CustomRanges.ishaMinutes)),
  maghribAngle: (c: CustomMethod) => (c.maghribAngle === null ? null : clampDouble(c.maghribAngle, CustomRanges.maghribAngle)),
  maghribMinutes: (c: CustomMethod) => (c.maghribMinutes === null ? null : clampInt(c.maghribMinutes, ...CustomRanges.maghribMinutes)),
}

export function effectiveFajrPrecaution(s: PrayerSettings): number {
  if (s.tradition !== 'shia') return 0
  return clampInt(s.fajrPrecautionMinutes, ...ShiaDefaults.fajrPrecautionRange)
}
export const effectiveImsakMinutes = (s: PrayerSettings) => clampInt(s.imsakMinutes, ...ShiaDefaults.imsakMinutesRange)
export const effectiveDuhaMinutes = (s: PrayerSettings) => clampInt(s.duhaMinutes, ...ExtraTimes.duhaMinutesRange)

/** `PrayerSettings.choose(_ tradition:)`. */
export function chooseTradition(s: PrayerSettings, tradition: Tradition): PrayerSettings {
  const n = { ...s, tradition }
  if (tradition === 'shia') {
    n.method = ShiaDefaults.defaultMethod
    n.asrMethod = 'standard'
    n.maghribRule = { rule: 'angle' }
    n.fajrPrecautionMinutes = ShiaDefaults.fajrPrecautionMinutes
    n.showImsak = true
    n.showMidnight = true
    n.showAsr = false
    n.showIsha = false
    n.hijriAdvancesAtMaghrib = true
    n.school = 'jafari'
  } else {
    if (isShiaMethod(n.method)) n.method = defaultSettings().method
    if (n.school === 'jafari') n.school = 'unspecified'
    n.showImsak = false
    n.showMidnight = false
  }
  return n
}

/** `PrayerSettings.choose(school:)`: Hanafi sets the Hanafi Asr, the other Sunni schools the standard one. */
export function chooseSchool(s: PrayerSettings, school: School): PrayerSettings {
  const n = { ...s, school }
  if (school === 'hanafi') n.asrMethod = 'hanafi'
  else if (school === 'maliki' || school === 'shafii' || school === 'hanbali' || school === 'salafi') n.asrMethod = 'standard'
  return n
}

export function methodOptions(tradition: Tradition): CalculationMethodOption[] {
  return tradition === 'shia' ? ['najaf', 'leva', 'tehran', 'custom'] : CALCULATION_METHODS.filter((m) => !isShiaMethod(m))
}

export function schoolOptions(tradition: Tradition): School[] {
  return tradition === 'sunni' ? ['hanafi', 'maliki', 'shafii', 'hanbali', 'salafi', 'unspecified'] : ['jafari']
}

export interface SavedLocation {
  name: string
  latitude: number
  longitude: number
  timeZoneID: string
}

/** Haversine distance in km (`SavedLocation.distance`). */
export function distanceKm(from: SavedLocation, lat: number, lon: number): number {
  const r = 6371.0088
  const p1 = (from.latitude * Math.PI) / 180, p2 = (lat * Math.PI) / 180
  const dp = ((lat - from.latitude) * Math.PI) / 180, dl = ((lon - from.longitude) * Math.PI) / 180
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2
  return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}
