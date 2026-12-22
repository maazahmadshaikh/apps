import { useEffect, useRef } from 'preact/hooks'
import { zoneOf } from '../core/calculator'
import { hijriDate } from '../core/hijri'
import { daysBetween, timetable } from '../core/ramadan'
import { dayKey } from '../core/tz'
import { countFasts, effectiveFast, FAST_STATUSES, FAST_TITLES, type FastStatus, fastStatus, owedFasts, setFast, useFasting } from '../fasting'
import { time } from '../format'
import { formatNumber, locale, t, tf } from '../i18n'
import { useNow, useStore } from '../store'

// Line icons after the SF Symbols of FastStatus.symbolName (circle, checkmark.circle.fill, xmark.circle,
// arrow.uturn.backward.circle).
const RING = 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18'
const FAST_ICON: Record<FastStatus, string> = {
  none: RING,
  fasted: `${RING}M8 12.3l2.7 2.7L16.2 9.4`,
  notFasted: `${RING}M9 9l6 6M15 9l-6 6`,
  excused: `${RING}M9.5 8.5L7 11l2.5 2.5M7 11h6.5a3 3 0 0 1 0 6H11`,
}

const dayFormat = (tz: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale(), { timeZone: tz, ...options })

/** Suhoor and iftar for every day of the current (or next) Ramadan, with a fasting log (the apps' RamadanView). */
export function Ramadan() {
  const { place, settings } = useStore()
  const log = useFasting()
  // Redrawn each minute so "today" moves on at midnight while the page stays open.
  const now = useNow(60_000)
  const todayRow = useRef<HTMLLIElement>(null)
  useEffect(() => todayRow.current?.scrollIntoView({ block: 'center' }), [])
  if (!place) return null
  const tz = zoneOf(place)
  const table = timetable(now, place, settings)
  const todayKey = dayKey(now, tz)
  const first = table[0]
  const last = table[table.length - 1]
  const longDay = dayFormat(tz, { weekday: 'long', day: 'numeric', month: 'long' })
  const shortDay = dayFormat(tz, { weekday: 'short', day: 'numeric', month: 'short' })

  let lead = null
  if (first && last) {
    const year = new Intl.NumberFormat(locale(), { useGrouping: false }).format(hijriDate(first.date, tz, settings.hijriOffset).year)
    let status
    if (first.dayKey > todayKey) {
      const days = daysBetween(now, first.date, tz)
      status = <p class="begins">{days === 1 ? t('Begins tomorrow, in shā’ Allāh') : tf('Begins in %lld days, in shā’ Allāh', days)}</p>
    } else {
      // Days so far (later days can't be logged yet).
      const past = table.map((d) => d.dayKey).filter((k) => k <= todayKey)
      status = (
        <div class="stats">
          <p><strong>{formatNumber(countFasts('fasted', past, log))}</strong><span>{t('Fasted')}</span></p>
          <p><strong>{formatNumber(owedFasts(past, log))}</strong><span>{t('Fasts to make up')}</span></p>
        </div>
      )
    }
    lead = (
      <>
        <div class="card pad ramadan-head">
          <h2 class="serif">{tf('Ramadan %@', year)}</h2>
          <p class="muted"><bdi>{longDay.format(first.date * 1000)}</bdi> – <bdi>{longDay.format(last.date * 1000)}</bdi></p>
          {status}
        </div>
        <p class="small muted note">{t("Suhoor ends at Fajr and iftar is at Maghrib, using your calculation settings. The start and end of Ramadan follow the Hijri calendar; adjust it in Settings to match your community's moon sighting.")}</p>
      </>
    )
  }

  return (
    <section class="ramadan">
      <h1>{t('Ramadan')}</h1>
      {lead}
      {table.length > 0 && (
        <>
          <h2 class="group">{t('Timetable')}</h2>
          <ul class="card ramadan-days">
            {table.map((day) => {
              const isToday = day.dayKey === todayKey
              const open = day.dayKey <= todayKey
              return (
                <li key={day.dayKey} class={isToday ? 'today-row' : undefined} ref={isToday ? todayRow : undefined} aria-current={isToday ? 'date' : undefined}>
                  <span class="when">
                    <strong>{tf('%lld Ramadan', day.hijriDay)}</strong>
                    <small class="muted">{shortDay.format(day.date * 1000)}</small>
                  </span>
                  <span class="at">
                    <small class="muted">{t('Suhoor ends')}</small>
                    <bdi>{time(day.suhoorEnds, tz)}</bdi>
                  </span>
                  <span class="at iftar">
                    <small class="muted">{t('Iftar')}</small>
                    <bdi>{time(day.iftar, tz)}</bdi>
                  </span>
                  <FastPick day={day.dayKey} label={`${tf('%lld Ramadan', day.hijriDay)}, ${shortDay.format(day.date * 1000)}`}
                    status={open ? effectiveFast(day.dayKey, log) : fastStatus(day.dayKey, log)} enabled={open} />
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}

/** The fast-status menu: the status icon, over a native menu of the four statuses. */
function FastPick({ day, label, status, enabled }: { day: string; label: string; status: FastStatus; enabled: boolean }) {
  return (
    <label class={`fast-pick ${status}`} title={t(FAST_TITLES[status])}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={FAST_ICON[status]} /></svg>
      <select aria-label={`${label}: ${t(FAST_TITLES[status])}`} disabled={!enabled} value={status}
        onChange={(e) => setFast((e.target as HTMLSelectElement).value as FastStatus, day)}>
        {FAST_STATUSES.map((s) => <option key={s} value={s}>{t(FAST_TITLES[s])}</option>)}
      </select>
    </label>
  )
}
