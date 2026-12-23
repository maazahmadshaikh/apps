// Everything Urooj remembers, kept in this browser only (localStorage). Nothing is sent anywhere.
import { useEffect, useState } from 'preact/hooks'
import { cleanSettings, type PrayerSettings, type SavedLocation } from './core/settings'
import { fields, Stored } from './stored'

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

function cleanPlace(v: unknown): Place | null {
  const p = fields(v)
  const { latitude, longitude } = p
  if (typeof latitude !== 'number' || typeof longitude !== 'number' || !(Math.abs(latitude) <= 90) || !(Math.abs(longitude) <= 180)) return null
  return {
    name: typeof p.name === 'string' ? p.name : '',
    latitude, longitude,
    timeZoneID: typeof p.timeZoneID === 'string' ? p.timeZoneID : '',
    followsDevice: p.followsDevice === true,
  }
}

/** Tolerant, like the apps: missing, unknown or damaged fields fall back to the defaults, and the rest is kept. */
export function parseState(saved: unknown): State {
  const s = fields(saved)
  const on = (key: string, base: boolean) => (typeof s[key] === 'boolean' ? (s[key] as boolean) : base)
  return {
    settings: cleanSettings(s.settings),
    place: cleanPlace(s.place),
    language: typeof s.language === 'string' ? s.language : null,
    onboarded: on('onboarded', false),
    alerts: on('alerts', false),
    alertSound: on('alertSound', true),
    guidesOther: on('guidesOther', false),
  }
}

const store = new Stored<State>(KEY, parseState)

export const getState = () => store.value

export function update(change: Partial<State> | ((s: State) => Partial<State>)) {
  store.update((s) => ({ ...s, ...(typeof change === 'function' ? change(s) : change) }))
}

export function updateSettings(change: Partial<PrayerSettings> | ((s: PrayerSettings) => PrayerSettings)) {
  update((s) => ({ settings: typeof change === 'function' ? change(s.settings) : { ...s.settings, ...change } }))
}

export function useStore(): State {
  const [, setTick] = useState(0)
  useEffect(() => store.subscribe(() => setTick((n) => n + 1)), [])
  return store.value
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
