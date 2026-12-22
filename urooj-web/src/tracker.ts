// The prayer tracker and make-up counts, as PrayerCore's `PrayerLog` (PrayerLog.swift) and `MakeUpLog` (MakeUp.swift),
// kept in this browser only (localStorage). Nothing is sent anywhere.
import { useEffect, useState } from 'preact/hooks'
import type { PrayerKind, School } from './core/settings'

export type PrayerStatus = 'none' | 'onTime' | 'congregation' | 'late' | 'missed' | 'excused' | 'missedNotOwed'
export type Obligatory = Exclude<PrayerKind, 'sunrise'>
export const OBLIGATORY: Obligatory[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
const STATUSES: PrayerStatus[] = ['none', 'onTime', 'congregation', 'late', 'missed', 'excused', 'missedNotOwed']

export const STATUS_TITLES: Record<PrayerStatus, string> = {
  none: 'Not logged',
  onTime: 'Prayed on time',
  congregation: 'Prayed in congregation',
  late: 'Prayed late (qadaʾ)',
  missed: 'Missed',
  excused: 'Excused',
  missedNotOwed: 'Missed, no make-up owed',
}

/**
 * The statuses a user picks from (not `excused`). The four schools and the Jaʿfari school make up every missed
 * prayer, so only the Salafi school also offers "Missed, no make-up owed".
 */
export const selectableStatuses = (school: School): PrayerStatus[] =>
  school === 'salafi' ? ['none', 'onTime', 'congregation', 'late', 'missed', 'missedNotOwed'] : ['none', 'onTime', 'congregation', 'late', 'missed']

export const countsAsPrayed = (s: PrayerStatus) => s === 'onTime' || s === 'congregation' || s === 'late'
export const isMissed = (s: PrayerStatus) => s === 'missed' || s === 'missedNotOwed'

interface Entry {
  status: PrayerStatus
  /** Seconds since 1970 (the apps' `updatedAt`, for merging later). */
  updatedAt: number
}

/** dayKey ("yyyy-MM-dd") → prayer → entry */
export type PrayerLog = Record<string, Partial<Record<Obligatory, Entry>>>

export const MAKE_UP_PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'witr'] as const
export type MakeUpPrayer = (typeof MAKE_UP_PRAYERS)[number]

export interface MakeUpLog {
  prayers: Partial<Record<MakeUpPrayer, number>>
  fasts: number
  /** Missed prayers from the tracker have been added up to and including this day. */
  importedMissedThrough: string | null
  updatedAt: number
}

/** The most a count can hold: far beyond a lifetime of prayers. */
export const MAX_COUNT = 1_000_000
const clampCount = (n: number) => Math.min(Math.max(0, Math.floor(Number(n) || 0)), MAX_COUNT)

const LOG_KEY = 'urooj.web.prayers'
const MAKE_UP_KEY = 'urooj.web.makeup'
const DAY = /^\d{4}-\d{2}-\d{2}$/

function loadLog(): PrayerLog {
  try {
    const saved = JSON.parse(localStorage.getItem(LOG_KEY) ?? '{}') ?? {}
    const out: PrayerLog = {}
    for (const [day, entries] of Object.entries(saved)) {
      if (!DAY.test(day) || typeof entries !== 'object' || !entries) continue
      for (const kind of OBLIGATORY) {
        const e = (entries as Record<string, Partial<Entry>>)[kind]
        // Unknown values (from a newer version) read as not logged, as in the apps.
        if (e && STATUSES.includes(e.status as PrayerStatus)) (out[day] ??= {})[kind] = { status: e.status as PrayerStatus, updatedAt: Number(e.updatedAt) || 0 }
      }
    }
    return out
  } catch {
    return {}
  }
}

function loadMakeUp(): MakeUpLog {
  try {
    const s = JSON.parse(localStorage.getItem(MAKE_UP_KEY) ?? '{}') ?? {}
    const prayers: MakeUpLog['prayers'] = {}
    for (const p of MAKE_UP_PRAYERS) {
      const n = clampCount(s.prayers?.[p])
      if (n > 0) prayers[p] = n
    }
    return { prayers, fasts: clampCount(s.fasts), importedMissedThrough: DAY.test(s.importedMissedThrough) ? s.importedMissedThrough : null, updatedAt: Number(s.updatedAt) || 0 }
  } catch {
    return { prayers: {}, fasts: 0, importedMissedThrough: null, updatedAt: 0 }
  }
}

let log = loadLog()
let makeUp = loadMakeUp()
const listeners = new Set<() => void>()

function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Private windows can refuse storage; the change still shows for this visit.
  }
  listeners.forEach((f) => f())
}

export const status = (day: string, kind: Obligatory, l: PrayerLog = log): PrayerStatus => l[day]?.[kind]?.status ?? 'none'

/** The stored status if one is logged; otherwise `excused` on an excused day (none are kept on the web yet). */
export function effectiveStatus(day: string, kind: Obligatory, l: PrayerLog = log, excused: (day: string) => boolean = () => false): PrayerStatus {
  const stored = status(day, kind, l)
  if (stored !== 'none') return stored
  return excused(day) ? 'excused' : 'none'
}

export function setStatus(s: PrayerStatus, day: string, kind: Obligatory) {
  log = { ...log, [day]: { ...log[day], [kind]: { status: s, updatedAt: Date.now() / 1000 } } }
  save(LOG_KEY, log)
}

/** True when every obligatory prayer of the day is prayed or excused. */
export const isComplete = (day: string, l: PrayerLog = log) =>
  OBLIGATORY.every((k) => {
    const s = effectiveStatus(day, k, l)
    return countsAsPrayed(s) || s === 'excused'
  })

/** The key `days` days after (or before, if negative) a "yyyy-MM-dd" key (DayKey.adding). */
export function addDays(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(Date.UTC(y!, m! - 1, d! + days)).toISOString().slice(0, 10)
}

/** Day keys for the `count` days ending with `today`, oldest first (PrayerLog.dayKeys). */
export const dayKeys = (today: string, count: number) => Array.from({ length: count }, (_, i) => addDays(today, i - count + 1))

/**
 * Consecutive complete days ending today (or yesterday, if today is not complete yet). Excused days count as
 * complete, so the streak carries on through them.
 */
export function streak(today: string, l: PrayerLog = log): number {
  let day = isComplete(today, l) ? today : addDays(today, -1)
  let count = 0
  while (isComplete(day, l)) {
    count++
    day = addDays(day, -1)
  }
  return count
}

/** Share of prayers logged as prayed over the given days, 0…1, leaving out excused ones; 0 when nothing is left. */
export function completionRate(days: string[], l: PrayerLog = log, kinds: Obligatory[] = OBLIGATORY): number {
  let prayed = 0
  let counted = 0
  for (const day of days) {
    for (const k of kinds) {
      const s = effectiveStatus(day, k, l)
      if (s === 'excused') continue
      counted++
      if (countsAsPrayed(s)) prayed++
    }
  }
  return counted ? prayed / counted : 0
}

/** Number of obligatory prayers with this (effective) status over the given days. */
export const countStatus = (s: PrayerStatus, days: string[], l: PrayerLog = log) =>
  days.reduce((n, day) => n + OBLIGATORY.filter((k) => effectiveStatus(day, k, l) === s).length, 0)

// MARK: Make-up prayers

export const makeUpCount = (p: MakeUpPrayer, m: MakeUpLog = makeUp) => m.prayers[p] ?? 0
export const totalMakeUpPrayers = (m: MakeUpLog = makeUp) => MAKE_UP_PRAYERS.reduce((n, p) => n + makeUpCount(p, m), 0)

export function setMakeUp(target: MakeUpPrayer | 'fasts', value: number) {
  const n = clampCount(value)
  makeUp = target === 'fasts'
    ? { ...makeUp, fasts: n, updatedAt: Date.now() / 1000 }
    : { ...makeUp, prayers: { ...makeUp.prayers, [target]: n || undefined }, updatedAt: Date.now() / 1000 }
  save(MAKE_UP_KEY, makeUp)
}

/** Prayers marked missed (not "no make-up owed") after the last import, up to and including `through`. */
export function missedToImport(through: string, l: PrayerLog = log, m: MakeUpLog = makeUp): Partial<Record<MakeUpPrayer, number>> {
  const out: Partial<Record<MakeUpPrayer, number>> = {}
  for (const day of Object.keys(l)) {
    if (day > through || (m.importedMissedThrough !== null && day <= m.importedMissedThrough)) continue
    for (const k of OBLIGATORY) if (effectiveStatus(day, k, l) === 'missed') out[k] = (out[k] ?? 0) + 1
  }
  return out
}

export const missedToImportCount = (through: string, l: PrayerLog = log, m: MakeUpLog = makeUp) =>
  Object.values(missedToImport(through, l, m)).reduce((a, b) => a + (b ?? 0), 0)

/**
 * Adds the tracker's missed prayers after the last import up to `through` and moves the marker there, so nothing is
 * counted twice. Pass yesterday's key so today's prayers can still change.
 */
export function importMissed(through: string): number {
  if (makeUp.importedMissedThrough !== null && through <= makeUp.importedMissedThrough) return 0
  const found = missedToImport(through)
  const prayers = { ...makeUp.prayers }
  let added = 0
  for (const [p, n] of Object.entries(found) as [MakeUpPrayer, number][]) {
    prayers[p] = clampCount((prayers[p] ?? 0) + n)
    added += n
  }
  makeUp = { ...makeUp, prayers, importedMissedThrough: through, updatedAt: Date.now() / 1000 }
  save(MAKE_UP_KEY, makeUp)
  return added
}

/** Re-renders on any change to the log or the make-up counts (also from another Urooj tab). */
export function useTracker(): { log: PrayerLog; makeUp: MakeUpLog } {
  const [, setTick] = useState(0)
  useEffect(() => {
    const f = () => setTick((n) => n + 1)
    listeners.add(f)
    const onStorage = (e: StorageEvent) => {
      if (e.key === LOG_KEY) log = loadLog()
      else if (e.key === MAKE_UP_KEY) makeUp = loadMakeUp()
      else return
      f()
    }
    addEventListener('storage', onStorage)
    return () => {
      listeners.delete(f)
      removeEventListener('storage', onStorage)
    }
  }, [])
  return { log, makeUp }
}
