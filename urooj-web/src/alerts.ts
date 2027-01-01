// Prayer alerts while Urooj is open in a tab or installed window. The web has no way to schedule a notification for
// later (the Notification Triggers API was abandoned), and Urooj has no server to push one, so the page itself
// watches the clock: when a prayer time arrives it shows a notification and plays a chime made in the browser.
// Wording follows the apps' NotificationPlanner: "Fajr · الفجر", "It is time for Fajr (5:12 AM)."
import { schedules, zoneOf, type DaySchedule, type PrayerTime } from './core/calculator'
import { OBLIGATORY, type PrayerKind, type PrayerSettings } from './core/settings'
import { addingDays, weekdayOfDayKey } from './core/tz'
import { time } from './format'
import { language, t, tf, isRightToLeft } from './i18n'
import type { Place } from './store'

export const ARABIC: Record<PrayerKind, string> = {
  fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء',
}

/** An alert is still worth showing this long after its time (a laptop waking from sleep shouldn't ring for Fajr at noon). */
export const LATE_LIMIT = 10 * 60

/** The times that get an alert: the five prayers, never sunrise. */
export const rings = (days: DaySchedule[]): PrayerTime[] =>
  days
    // With a method that has no Isha time of its own (Najaf), Isha stands at Maghrib: one alert, not two.
    .flatMap((s) => s.times.filter((e) => e.kind !== 'isha' || s.ishaTime !== null))
    .filter((e) => OBLIGATORY.includes(e.kind))

/** The prayer times that arrived in (after, now], at most LATE_LIMIT ago. */
export function dueTimes(after: number, now: number, place: Place, settings: PrayerSettings): PrayerTime[] {
  const tz = zoneOf(place)
  const from = Math.max(after, now - LATE_LIMIT)
  // Tomorrow's Fajr can come before midnight in the far north.
  return rings(schedules(addingDays(now, -1, tz), 3, place, settings))
    .filter((e) => e.date > from && e.date <= now)
    .sort((a, b) => a.date - b.date)
}

/** The name the apps use: Jumuʿah on Fridays, "Asr (prime time)" in the Shia tradition. */
export function alertName(p: PrayerTime, settings: PrayerSettings): string {
  if (p.kind === 'dhuhr' && weekdayOfDayKey(p.dayKey) === 6) return t('Jumuʿah')
  if (p.kind === 'asr' && settings.tradition === 'shia') return t('Asr (prime time)')
  return t({ fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' }[p.kind])
}

export function alertText(p: PrayerTime, place: Place, settings: PrayerSettings): { title: string; body: string } {
  const name = alertName(p, settings)
  return { title: `${name} · ${ARABIC[p.kind]}`, body: tf('It is time for %1$@ (%2$@).', name, time(p.date, zoneOf(place))) }
}

export const notificationsSupported = () => typeof Notification !== 'undefined'

/** A prayer time that moves by more than this after its alert (a change of school or method) gets another alert. */
const MOVED = 10 * 60

/** One tab rings for a prayer: the first to claim it in localStorage. */
function claim(p: PrayerTime): boolean {
  const key = `urooj.web.alerted.${p.dayKey}.${p.kind}`
  try {
    const claimed = localStorage.getItem(key)
    if (claimed && !(Number(claimed) > 1 && Math.abs(p.date - Number(claimed)) > MOVED)) return false
    localStorage.setItem(key, String(p.date))
    // Forget claims more than three days old.
    const prefix = 'urooj.web.alerted.'
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i)
      if (k?.startsWith(prefix) && Date.parse(p.dayKey) - Date.parse(k.slice(prefix.length, prefix.length + 10)) > 3 * 86400_000) {
        localStorage.removeItem(k)
      }
    }
  } catch {
    // No storage: ring anyway.
  }
  return true
}

export async function ring(p: PrayerTime, place: Place, settings: PrayerSettings, sound: boolean): Promise<void> {
  if (!claim(p)) return
  const { title, body } = alertText(p, place, settings)
  if (sound) chime()
  if (!notificationsSupported() || Notification.permission !== 'granted') return
  const options: NotificationOptions = {
    body, tag: `urooj-${p.dayKey}-${p.kind}`, icon: './icons/icon-192.png', badge: './icons/icon-192.png',
    lang: language(), dir: isRightToLeft(language()) ? 'rtl' : 'ltr', silent: sound,
  }
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) return void (await reg.showNotification(title, options))
  } catch {
    // Fall through to a page notification.
  }
  new Notification(title, options)
}

let audio: AudioContext | null = null

/** Browsers only let a page make sound after the person has used it; call this from a click. */
export function unlockSound() {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume()
  } catch {
    audio = null
  }
}

/** A soft three-note bell, synthesised (no recording, nothing to license). */
export function chime() {
  try {
    audio ??= new AudioContext()
    const ctx = audio
    if (ctx.state === 'suspended') void ctx.resume()
    const master = ctx.createGain()
    master.gain.value = 0.25
    master.connect(ctx.destination)
    const notes = [659.25, 783.99, 987.77] // E5, G5, B5
    notes.forEach((f, i) => {
      const start = ctx.currentTime + 0.05 + i * 0.45
      for (const [mult, level] of [[1, 1], [2.76, 0.25], [5.4, 0.08]] as const) {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.value = f * mult
        gain.gain.setValueAtTime(0, start)
        gain.gain.linearRampToValueAtTime(level, start + 0.01)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 2.4 / mult)
        osc.connect(gain).connect(master)
        osc.start(start)
        osc.stop(start + 2.5)
      }
    })
  } catch {
    // No audio here: the notification still shows.
  }
}
