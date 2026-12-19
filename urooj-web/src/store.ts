// Everything Urooj remembers, kept in this browser only (localStorage). Nothing is sent anywhere.
import { useEffect, useState } from 'preact/hooks'
import { defaultSettings, type PrayerSettings, type SavedLocation } from './core/settings'

export interface Place extends SavedLocation {
  /** Times follow the device's location and time zone (set from "Use my location"). */
  followsDevice: boolean
}

export interface State {
  settings: PrayerSettings
  place: Place | null
  /** Interface language, or null to follow the browser. */
  language: string | null
  /** The first-run questions (tradition, school, place) have been answered. */
  onboarded: boolean
  /** Sound the adhan chime and show a notification at prayer times while Urooj is open. */
  alerts: boolean
  /** Play the chime with each alert. */
  alertSound: boolean
  /** The guides also list the other tradition's guides (the apps' "Include Shia/Sunni guides"). */
  guidesOther: boolean
}

const KEY = 'urooj.web.v1'

function load(): State {
  const base: State = { settings: defaultSettings(), place: null, language: null, onboarded: false, alerts: false, alertSound: true, guidesOther: false }
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return base
    const saved = JSON.parse(raw)
    // Tolerant, like the apps: unknown or missing fields fall back to defaults.
    return {
      ...base,
      ...saved,
      settings: { ...base.settings, ...saved.settings, customMethod: { ...base.settings.customMethod, ...saved.settings?.customMethod } },
    }
  } catch {
    return base
  }
}

let state = load()
const listeners = new Set<() => void>()

export const getState = () => state

export function update(change: Partial<State> | ((s: State) => Partial<State>)) {
  const patch = typeof change === 'function' ? change(state) : change
  state = { ...state, ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // Private windows can refuse storage; the app still works for this visit.
  }
  listeners.forEach((l) => l())
}

export function updateSettings(change: Partial<PrayerSettings> | ((s: PrayerSettings) => PrayerSettings)) {
  update((s) => ({ settings: typeof change === 'function' ? change(s.settings) : { ...s.settings, ...change } }))
}

export function useStore(): State {
  const [, setTick] = useState(0)
  useEffect(() => {
    const l = () => setTick((n) => n + 1)
    listeners.add(l)
    return () => void listeners.delete(l)
  }, [])
  return state
}

/** Re-renders every `ms` milliseconds (the clock, countdowns). */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(Date.now() / 1000)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now() / 1000), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}
