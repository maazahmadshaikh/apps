// Urooj for Windows (src-tauri/): the same app in a window of its own. There a small program beside the page watches the
// clock, so alerts come with the window closed. The page works out the times and words of the coming weeks and hands
// them over; nothing else about the app changes, and on the web none of this runs.
import { invoke, isTauri } from '@tauri-apps/api/core'
import { useEffect } from 'preact/hooks'
import { alertName, alertText, rings } from './alerts'
import { schedules, zoneOf } from './core/calculator'
import type { PrayerSettings } from './core/settings'
import { addingDays } from './core/tz'
import { time } from './format'
import { t } from './i18n'
import type { Place, State } from './store'

export const isDesktop = isTauri()

/** Where the links that leave the app go; on the web they are relative to the page. */
export const SITE = isDesktop ? 'https://maazahmadshaikh.github.io/apps/urooj/' : '../'

/** One prayer time for the Windows side (src-tauri/src/plan.rs, Entry). */
export interface PlanEntry {
  id: string
  at: number
  title: string
  body: string
  /** "Maghrib · 4:25 PM", for the tray. */
  line: string
}

/** Enough for a computer that stays on, with the page asleep, for weeks. */
export const PLAN_DAYS = 30

/** The prayer times still to come, and today's, as the alerts on the web would ring them. */
export function planEntries(now: number, place: Place, settings: PrayerSettings): PlanEntry[] {
  const tz = zoneOf(place)
  return rings(schedules(addingDays(now, -1, tz), PLAN_DAYS + 2, place, settings))
    .filter((p) => p.date > now - 86_400)
    .map((p) => ({
      id: `${p.dayKey}.${p.kind}`, at: p.date, ...alertText(p, place, settings),
      line: `${alertName(p, settings)} · ${time(p.date, tz)}`,
    }))
}

function sendPlan({ place, settings, onboarded, alerts, alertSound }: State) {
  const entries = onboarded && place ? planEntries(Date.now() / 1000, place, settings) : []
  const plan = { entries, alerts, sound: alertSound, labels: { open: t('Open Urooj'), quit: t('Quit') } }
  invoke('set_plan', { plan }).catch((e) => console.error('set_plan', e))
}

/** Keeps the Windows side up to date: after every change, and every hour for the days ahead and the time zone. */
export function useDesktopPlan(state: State, language: string | null) {
  useEffect(() => {
    if (!isDesktop || language === null) return
    sendPlan(state)
    const id = setInterval(() => sendPlan(state), 3600_000)
    return () => clearInterval(id)
  }, [state, language])
}

export const playChime = () => void invoke('play_chime').catch(() => {})
export const startsWithWindows = () => invoke<boolean>('starts_with_windows').catch(() => false)
export const setStartsWithWindows = (on: boolean) => invoke<boolean>('set_starts_with_windows', { on }).catch(() => false)
