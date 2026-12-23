import { markableFrom, schedule, zoneOf } from '../core/calculator'
import { dayKey } from '../core/tz'
import { dateFormat } from '../dates'
import { formatNumber, locale, t, tf } from '../i18n'
import { useNow, useStore } from '../store'
import {
  addDays, completionRate, countStatus, dayKeys, effectiveStatus, importMissed, MAKE_UP_PRAYERS, makeUpCount, type MakeUpPrayer,
  missedToImportCount, type Obligatory, OBLIGATORY, type PrayerStatus, selectableStatuses, changeMakeUp, setStatus, STATUS_TITLES,
  streak, totalMakeUpPrayers, useTracker,
} from '../tracker'

export const NAMES: Record<Obligatory, string> = { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' }
const MAKE_UP_NAMES: Record<MakeUpPrayer, string> = { ...NAMES, witr: 'Witr' }

// Line icons after the SF Symbols of PrayerStatus.symbolName.
const RING = 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18'
const STATUS_ICON: Record<PrayerStatus, string> = {
  none: RING,
  onTime: `${RING}M8 12.3l2.7 2.7L16.2 9.4`,
  congregation: 'M12 6a2.2 2.2 0 1 0 0 4.4a2.2 2.2 0 1 0 0-4.4M6 8.5a1.8 1.8 0 1 0 0 3.6a1.8 1.8 0 1 0 0-3.6M18 8.5a1.8 1.8 0 1 0 0 3.6a1.8 1.8 0 1 0 0-3.6M7.5 18.5a4.5 4.5 0 0 1 9 0M2.5 17.5a3.6 3.6 0 0 1 5.3-3.1M21.5 17.5a3.6 3.6 0 0 0-5.3-3.1',
  late: 'M19.5 12.5a8 8 0 1 1-8-8M11.5 8v4.5l3 1.8M15 6.5l2 2l3.5-3.5',
  missed: `${RING}M9 9l6 6M15 9l-6 6`,
  excused: 'M13 4a7.5 7.5 0 1 0 7 10.5A6.5 6.5 0 0 1 13 4zM16 3h3.5L16 7h3.5',
  missedNotOwed: 'M12 2.8l2.4 1.6l2.9 0.1l1 2.7l2.3 1.8l-.8 2.8l.8 2.8l-2.3 1.8l-1 2.7l-2.9.1L12 21.2l-2.4-1.6l-2.9-.1l-1-2.7l-2.3-1.8l.8-2.8l-.8-2.8l2.3-1.8l1-2.7l2.9-.1zM9.5 9.5l5 5M14.5 9.5l-5 5',
}
const FLAME = 'M12 21c-3.6 0-6-2.5-6-5.8c0-3.4 2.6-5.3 3.6-8.7c.2-.7 1-.9 1.4-.3c.9 1.3 1.3 2.6 1.3 3.8c1-.6 1.6-1.6 1.8-2.6c.1-.6.9-.8 1.3-.3C17.2 9.3 18 11.7 18 14.6C18 18.3 15.6 21 12 21z'

const percent = (v: number) => new Intl.NumberFormat(locale(), { style: 'percent', maximumFractionDigits: 0 }).format(v)

/** The prayer tracker (the apps' TrackerView / MacTrackerView) and the make-up counts (MakeUpView). */
export function Tracker() {
  const { place, settings } = useStore()
  const { log, makeUp } = useTracker()
  // Redrawn each minute so today, and which of today's prayers can be marked, move on.
  const now = useNow(60_000)
  if (!place) return null
  const tz = zoneOf(place)
  const today = dayKey(now, tz)
  const last30 = dayKeys(today, 30)
  const last14 = last30.slice(-14)
  const last7 = last30.slice(-7)
  const days = streak(today, log)
  const todaySchedule = schedule(now, place, settings)
  const options = selectableStatuses(settings.school)
  const weekday = dateFormat('UTC', { calendar: 'gregory', weekday: 'narrow' })
  // Gregorian in every language, like the day numbers and the days themselves (Persian and Pashto would name their own).
  const longDay = dateFormat('UTC', { calendar: 'gregory', weekday: 'long', day: 'numeric', month: 'long' })
  const utcNoon = (key: string) => Date.parse(`${key}T12:00:00Z`)
  // Earlier days, and today's prayers once their time has begun.
  const editable = (key: string, kind: Obligatory) => {
    if (key < today) return true
    if (key > today) return false
    const start = todaySchedule ? markableFrom(todaySchedule, kind) : null
    return start !== null && start <= now
  }

  return (
    <section class="tracker">
      <header class="tracker-head">
        <h1 class="serif">{t('Prayer Tracker')}</h1>
        <p class={`streak${days > 0 ? ' on' : ''}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={FLAME} /></svg>
          {tf('%lld day streak', days)}
        </p>
      </header>

      <div class="stats-row">
        <Stat title={t('Last 7 days')} value={percent(completionRate(last7, log))} />
        <Stat title={t('Last 30 days')} value={percent(completionRate(last30, log))} />
        <Stat title={t('In congregation')} value={formatNumber(countStatus('congregation', last30, log))} />
        <Stat title={t('Missed')} value={formatNumber(countStatus('missed', last30, log) + countStatus('missedNotOwed', last30, log))} />
      </div>

      <div class="card week" role="table" aria-label={t('Prayer Tracker')}>
        <div class="week-row head" role="row">
          <span role="columnheader" />
          {last14.map((key, i) => (
            <span key={key} role="columnheader" class={`${i < 7 ? 'older' : ''}${key === today ? ' today' : ''}`} aria-label={longDay.format(utcNoon(key))}>
              <strong>{weekday.format(utcNoon(key))}</strong>
              {/* The day number straight from the key, so it always matches the weekday above. */}
              <small>{formatNumber(Number(key.slice(8)))}</small>
            </span>
          ))}
        </div>
        {OBLIGATORY.map((kind) => (
          <div key={kind} class="week-row" role="row">
            <span role="rowheader" class="name">{t(NAMES[kind])}</span>
            {last14.map((key, i) => (
              <span key={key} role="cell" class={i < 7 ? 'older' : ''}>
                <StatusPick day={key} kind={kind} status={effectiveStatus(key, kind, log)} options={options}
                  enabled={editable(key, kind)} label={`${t(NAMES[kind])}, ${longDay.format(utcNoon(key))}`} />
              </span>
            ))}
          </div>
        ))}
      </div>

      <div class="card pad by-prayer">
        <h2>{t('Last 30 days by prayer')}</h2>
        {OBLIGATORY.map((kind) => {
          const rate = completionRate(last30, log, [kind])
          return (
            <div key={kind} class="bar-row">
              <span>{t(NAMES[kind])}</span>
              <span class="bar" role="progressbar" aria-label={t(NAMES[kind])} aria-valuenow={Math.round(rate * 100)} aria-valuemin={0} aria-valuemax={100}>
                <span style={{ width: `${rate * 100}%` }} />
              </span>
              <bdi>{percent(rate)}</bdi>
            </div>
          )
        })}
      </div>

      <MakeUp today={today} total={totalMakeUpPrayers(makeUp)} fasts={makeUp.fasts} missed={missedToImportCount(addDays(today, -1), log, makeUp)} />
    </section>
  )
}

const Stat = ({ title, value }: { title: string; value: string }) => (
  <p class="card stat"><strong>{value}</strong><span>{title}</span></p>
)

/** A prayer's status: its icon, over a native menu of the statuses the user's school offers. */
export function StatusPick({ day, kind, status, options, enabled, label }: {
  day: string; kind: Obligatory; status: PrayerStatus; options: PrayerStatus[]; enabled: boolean; label: string
}) {
  const list = options.includes(status) ? options : [...options, status]
  return (
    <label class={`status-pick ${status}`} title={t(STATUS_TITLES[status])}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={STATUS_ICON[status]} /></svg>
      <select aria-label={`${label}: ${t(STATUS_TITLES[status])}`} disabled={!enabled} value={status}
        onChange={(e) => setStatus((e.target as HTMLSelectElement).value as PrayerStatus, day, kind)}>
        {list.map((s) => <option key={s} value={s} disabled={s === 'excused'}>{t(STATUS_TITLES[s])}</option>)}
      </select>
    </label>
  )
}

/** Counts of prayers and fasts owed from the past (qaḍāʾ), with − / + and a typed number (MakeUpView). */
function MakeUp({ today, total, fasts, missed }: { today: string; total: number; fasts: number; missed: number }) {
  const row = (title: string, target: MakeUpPrayer | 'fasts', count: number) => (
    <li key={target} class="counter">
      <span>{title}</span>
      <button type="button" class="round" aria-label={`${t('Remove one')}: ${title}`} disabled={count === 0} onClick={() => changeMakeUp(target, (c) => c - 1)}>−</button>
      <input type="text" inputMode="numeric" aria-label={`${title}: ${t('Type a number')}`} value={formatNumber(count)}
        onChange={(e) => {
          const el = e.target as HTMLInputElement
          const n = parseDigits(el.value)
          if (n === null) el.value = formatNumber(count)
          else changeMakeUp(target, () => n)
        }} />
      <button type="button" class="round" aria-label={`${t('Add one')}: ${title}`} onClick={() => changeMakeUp(target, (c) => c + 1)}>+</button>
    </li>
  )
  return (
    <div class="card pad make-up" id="make-up">
      <h2>{t('Make-up prayers')}</h2>
      <p class="small muted">{total === 0 && fasts === 0 ? t('Keep count of prayers and fasts owed from the past.') : tf('%lld prayers · %lld fasts', total, fasts)}</p>
      {missed > 0 && (
        <div class="import">
          <button type="button" onClick={() => importMissed(addDays(today, -1))}>{tf('Add missed prayers from my tracker (%lld)', missed)}</button>
          <p class="small muted">{t('Adds the prayers marked missed in your tracker, up to yesterday. Each one is only added once.')}</p>
        </div>
      )}
      <h3>{t('Prayers')}</h3>
      <ul class="plain counters">{MAKE_UP_PRAYERS.map((p) => row(t(MAKE_UP_NAMES[p]), p, makeUpCount(p)))}</ul>
      <p class="small muted">{t('Witr is listed for those who make it up; schools differ on whether it is required.')}</p>
      <ul class="plain counters">{row(t('Fasts'), 'fasts', fasts)}</ul>
    </div>
  )
}

/** A whole number typed with Western or local digits (e.g. Arabic-Indic or Devanagari); null if it isn't one. */
export function parseDigits(text: string): number | null {
  const western = text.trim().replace(/[\u0660-\u0669\u06F0-\u06F9\u0966-\u096F\u09E6-\u09EF\u0AE6-\u0AEF\u0BE6-\u0BEF\u0D66-\u0D6F]/g, (d) => {
    const c = d.charCodeAt(0)
    for (const zero of [0x0660, 0x06f0, 0x0966, 0x09e6, 0x0ae6, 0x0be6, 0x0d66]) if (c >= zero && c <= zero + 9) return String(c - zero)
    return d
  })
  // Separators only where they group digits (1,234 or 1,23,456), so "1.5" isn't read as 15.
  if (!/^(\d+|\d{1,3}([,.\u066C\u00A0\u202F\s]\d{2,3})*[,.\u066C\u00A0\u202F\s]\d{3})$/.test(western)) return null
  return parseInt(western.replace(/\D/g, ''), 10)
}
