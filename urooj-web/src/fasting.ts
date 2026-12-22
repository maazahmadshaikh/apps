// The fasting log, as PrayerCore's `FastingLog` (Community.swift): one status per Ramadan day, kept in this browser
// only (localStorage). Nothing is sent anywhere.
import { useEffect, useState } from 'preact/hooks'

export type FastStatus = 'none' | 'fasted' | 'notFasted' | 'excused'

export const FAST_STATUSES: FastStatus[] = ['none', 'fasted', 'notFasted', 'excused']

export const FAST_TITLES: Record<FastStatus, string> = {
  none: 'Not logged',
  fasted: 'Fasted',
  notFasted: "Didn't fast",
  excused: 'Excused (to make up)',
}

interface Entry {
  status: FastStatus
  /** Seconds since 1970, for merging later (as the apps' `updatedAt`). */
  updatedAt: number
}

/** dayKey ("yyyy-MM-dd") → entry */
export type FastingLog = Record<string, Entry>

const KEY = 'urooj.web.fasting'

function load(): FastingLog {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    const out: FastingLog = {}
    // Unknown values (from a newer version) read as not logged, as in the apps.
    for (const [day, e] of Object.entries(saved ?? {})) {
      const entry = e as Partial<Entry>
      if (/^\d{4}-\d{2}-\d{2}$/.test(day) && FAST_STATUSES.includes(entry?.status as FastStatus)) {
        out[day] = { status: entry.status as FastStatus, updatedAt: Number(entry.updatedAt) || 0 }
      }
    }
    return out
  } catch {
    return {}
  }
}

let log = load()
const listeners = new Set<() => void>()

export const fastStatus = (day: string, l: FastingLog = log): FastStatus => l[day]?.status ?? 'none'

export function setFast(status: FastStatus, day: string) {
  log = { ...log, [day]: { status, updatedAt: Date.now() / 1000 } }
  try {
    localStorage.setItem(KEY, JSON.stringify(log))
  } catch {
    // Private windows can refuse storage; the change still shows for this visit.
  }
  listeners.forEach((f) => f())
}

/**
 * The stored status if one is logged; otherwise `excused` on an excused day (a fast to make up); otherwise `none`.
 * `excused` tells whether a day is an excused day (none are kept on the web yet).
 */
export function effectiveFast(day: string, l: FastingLog = log, excused: (day: string) => boolean = () => false): FastStatus {
  const stored = fastStatus(day, l)
  if (stored !== 'none') return stored
  return excused(day) ? 'excused' : 'none'
}

/** Number of the given days with this (effective) status. */
export const countFasts = (status: FastStatus, days: string[], l: FastingLog = log, excused?: (day: string) => boolean) =>
  days.filter((d) => effectiveFast(d, l, excused) === status).length

/** Fasts to make up among the given Ramadan days: effective "didn't fast" plus "excused". */
export const owedFasts = (days: string[], l: FastingLog = log, excused?: (day: string) => boolean) =>
  days.filter((d) => {
    const s = effectiveFast(d, l, excused)
    return s === 'notFasted' || s === 'excused'
  }).length

export function useFasting(): FastingLog {
  const [, setTick] = useState(0)
  useEffect(() => {
    const f = () => setTick((n) => n + 1)
    listeners.add(f)
    // Another Urooj tab changed the log.
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) {
        log = load()
        f()
      }
    }
    addEventListener('storage', onStorage)
    return () => {
      listeners.delete(f)
      removeEventListener('storage', onStorage)
    }
  }, [])
  return log
}
