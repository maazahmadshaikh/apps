// The prayer tracker and make-up counts, as PrayerCore's `PrayerLog` (PrayerLog.swift) and `MakeUpLog` (MakeUp.swift),
// kept in this browser only (localStorage). Nothing is sent anywhere.
import { useEffect, useState } from 'preact/hooks'
import type { PrayerKind, School } from './core/settings'
import { fields, Stored } from './stored'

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
  /** The missed prayers already added, as "2026-12-19.asr", so one marked missed after an import can still be added. */
  imported: string[]
  updatedAt: number
}

/** The most a count can hold: far beyond a lifetime of prayers. */
export const MAX_COUNT = 1_000_000
const clampCount = (n: number) => Math.min(Math.max(0, Math.floor(Number(n) || 0)), MAX_COUNT)

const LOG_KEY = 'urooj.web.prayers'
const MAKE_UP_KEY = 'urooj.web.makeup'
const DAY = /^\d{4}-\d{2}-\d{2}$/

function parseLog(saved: unknown): PrayerLog {
  const out: PrayerLog = {}
  for (const [day, entries] of Object.entries(fields(saved))) {
    if (!DAY.test(day)) continue
    for (const kind of OBLIGATORY) {
      const e = fields(fields(entries)[kind])
      // Unknown values (from a newer version) read as not logged, as in the apps.
      if (STATUSES.includes(e.status as PrayerStatus)) (out[day] ??= {})[kind] = { status: e.status as PrayerStatus, updatedAt: Number(e.updatedAt) || 0 }
    }
  }
  return out
}

const logStore = new Stored<PrayerLog>(LOG_KEY, parseLog)

function parseMakeUp(saved: unknown): MakeUpLog {
  const s = fields(saved)
  const prayers: MakeUpLog['prayers'] = {}
  for (const p of MAKE_UP_PRAYERS) {
    const n = clampCount(fields(s.prayers)[p] as number)
    if (n > 0) prayers[p] = n
  }
  const through = typeof s.importedMissedThrough === 'string' && DAY.test(s.importedMissedThrough) ? s.importedMissedThrough : null
  const updatedAt = Number(s.updatedAt) || 0
  // Counts saved before `imported` was kept: what was already marked missed when they were last changed has been added.
  const imported = Array.isArray(s.imported)
    ? s.imported.filter((x): x is string => typeof x === 'string')
    : through === null ? [] : missedPrayers(through, logStore.value).filter((x) => x.updatedAt <= updatedAt).map((x) => x.id)
  return { prayers, fasts: clampCount(s.fasts as number), importedMissedThrough: through, imported, updatedAt }
}

const makeUpStore = new Stored<MakeUpLog>(MAKE_UP_KEY, parseMakeUp)

export const status = (day: string, kind: Obligatory, l: PrayerLog = logStore.value): PrayerStatus => l[day]?.[kind]?.status ?? 'none'

/** The stored status if one is logged; otherwise `excused` on an excused day (none are kept on the web yet). */
export function effectiveStatus(day: string, kind: Obligatory, l: PrayerLog = logStore.value, excused: (day: string) => boolean = () => false): PrayerStatus {
  const stored = status(day, kind, l)
  if (stored !== 'none') return stored
  return excused(day) ? 'excused' : 'none'
}

export function setStatus(s: PrayerStatus, day: string, kind: Obligatory) {
  logStore.update((log) => ({ ...log, [day]: { ...log[day], [kind]: { status: s, updatedAt: Date.now() / 1000 } } }))
}

/** True when every obligatory prayer of the day is prayed or excused. */
export const isComplete = (day: string, l: PrayerLog = logStore.value) =>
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
export function streak(today: string, l: PrayerLog = logStore.value): number {
  let day = isComplete(today, l) ? today : addDays(today, -1)
  let count = 0
  while (isComplete(day, l)) {
    count++
    day = addDays(day, -1)
  }
  return count
}

/** Share of prayers logged as prayed over the given days, 0…1, leaving out excused ones; 0 when nothing is left. */
export function completionRate(days: string[], l: PrayerLog = logStore.value, kinds: Obligatory[] = OBLIGATORY): number {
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
export const countStatus = (s: PrayerStatus, days: string[], l: PrayerLog = logStore.value) =>
  days.reduce((n, day) => n + OBLIGATORY.filter((k) => effectiveStatus(day, k, l) === s).length, 0)

// MARK: Make-up prayers

export const makeUpCount = (p: MakeUpPrayer, m: MakeUpLog = makeUpStore.value) => m.prayers[p] ?? 0
export const totalMakeUpPrayers = (m: MakeUpLog = makeUpStore.value) => MAKE_UP_PRAYERS.reduce((n, p) => n + makeUpCount(p, m), 0)

/** Changes one count from what it is now, so two open tabs add up instead of one undoing the other. */
export function changeMakeUp(target: MakeUpPrayer | 'fasts', change: (count: number) => number) {
  makeUpStore.update((m) => {
    const n = clampCount(change(target === 'fasts' ? m.fasts : makeUpCount(target, m)))
    return target === 'fasts'
      ? { ...m, fasts: n, updatedAt: Date.now() / 1000 }
      : { ...m, prayers: { ...m.prayers, [target]: n || undefined }, updatedAt: Date.now() / 1000 }
  })
}

/** Prayers marked missed (not "no make-up owed") up to and including `through`. */
function missedPrayers(through: string, l: PrayerLog) {
  const out: { id: string; kind: Obligatory; updatedAt: number }[] = []
  for (const day of Object.keys(l)) {
    if (day > through) continue
    for (const kind of OBLIGATORY) {
      const entry = l[day]?.[kind]
      if (entry?.status === 'missed') out.push({ id: `${day}.${kind}`, kind, updatedAt: entry.updatedAt })
    }
  }
  return out
}

/** The missed prayers up to `through` that haven't been added to the make-up counts yet, by prayer. */
export function missedToImport(through: string, l: PrayerLog = logStore.value, m: MakeUpLog = makeUpStore.value): Partial<Record<MakeUpPrayer, number>> {
  const done = new Set(m.imported)
  const out: Partial<Record<MakeUpPrayer, number>> = {}
  for (const { id, kind } of missedPrayers(through, l)) if (!done.has(id)) out[kind] = (out[kind] ?? 0) + 1
  return out
}

export const missedToImportCount = (through: string, l: PrayerLog = logStore.value, m: MakeUpLog = makeUpStore.value) =>
  Object.values(missedToImport(through, l, m)).reduce((a, b) => a + (b ?? 0), 0)

/**
 * Adds the tracker's missed prayers up to `through` that weren't added before, and remembers them, so nothing is
 * counted twice. Pass yesterday's key so today's prayers can still change.
 */
export function importMissed(through: string): number {
  logStore.refresh()
  let added = 0
  makeUpStore.update((m) => {
    const prayers = { ...m.prayers }
    for (const [p, n] of Object.entries(missedToImport(through, logStore.value, m)) as [MakeUpPrayer, number][]) {
      prayers[p] = clampCount((prayers[p] ?? 0) + n)
      added += n
    }
    const imported = [...new Set([...m.imported, ...missedPrayers(through, logStore.value).map((x) => x.id)])]
    const last = m.importedMissedThrough !== null && m.importedMissedThrough > through ? m.importedMissedThrough : through
    return { ...m, prayers, imported, importedMissedThrough: last, updatedAt: Date.now() / 1000 }
  })
  return added
}

/** Re-renders on any change to the log or the make-up counts (also from another Urooj tab). */
export function useTracker(): { log: PrayerLog; makeUp: MakeUpLog } {
  const [, setTick] = useState(0)
  useEffect(() => {
    const f = () => setTick((n) => n + 1)
    const stop = [logStore.subscribe(f), makeUpStore.subscribe(f)]
    return () => stop.forEach((s) => s())
  }, [])
  return { log: logStore.value, makeUp: makeUpStore.value }
}
