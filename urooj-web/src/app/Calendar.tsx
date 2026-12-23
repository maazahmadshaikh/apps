import { useState } from 'preact/hooks'
import { rows, schedule, zoneOf } from '../core/calculator'
import { type EventKind, eventsOn, hijriDay, isWhiteDay, upcoming } from '../core/events'
import { arabicDigits, HIJRI_MONTHS, HIJRI_MONTHS_AR, type HijriDate } from '../core/hijri'
import { addingDays, dayKey, fromWallTime, wallTime } from '../core/tz'
import { type DateFormat, dateFormat } from '../dates'
import { hijriText, time } from '../format'
import { formatNumber, locale, t, tf } from '../i18n'
import { useNow, useStore } from '../store'

/** The apps' eventColor (TraditionSettings.swift). */
const EVENT_COLOR: Record<EventKind, string> = {
  eid: '#f4ce80',            // Theme.gold
  fasting: '#5ccc8f',        // Theme.success
  sacred: '#8cb3ff',
  night: '#c79eff',
  birth: '#73dbcc',
  martyrdom: '#e67373',
  passing: '#bfbfbf',
  commemoration: '#f2bf73',
}

const monthName = (h: HijriDate) => t(HIJRI_MONTHS[h.month - 1] ?? '')
const year = (n: number) => new Intl.NumberFormat(locale(), { useGrouping: false }).format(n)
/** The grid is a Gregorian month, so its dates are too, also in languages whose own calendar is another (Persian, Pashto). */
const fmt = (tz: string, options: Intl.DateTimeFormatOptions) => dateFormat(tz, { calendar: 'gregory', ...options })

/** First day of the week for the browser's region, 1 = Monday … 7 = Sunday (as Calendar.current.firstWeekday). */
function firstWeekday(): number {
  try {
    const l = new Intl.Locale(navigator.language) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } }
    const info = l.getWeekInfo?.() ?? l.weekInfo
    if (info?.firstDay) return info.firstDay
  } catch {
    // Older browsers: guess from the region below.
  }
  const region = navigator.language.split('-')[1]?.toUpperCase() ?? ''
  return ['US', 'CA', 'MX', 'BR', 'JP', 'IN', 'PH', 'IL', 'SA', 'ZA', 'KR', 'TW', 'HK'].includes(region) ? 7 : 1
}

/** The Hijri calendar: a Gregorian month with its Hijri days and events, the chosen day, and upcoming events. */
export function Calendar() {
  const { place, settings } = useStore()
  // Redrawn each minute so today and the upcoming list move on while the page stays open.
  const now = useNow(60_000)
  const [monthOffset, setMonthOffset] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [showAll, setShowAll] = useState(false)
  if (!place) return null
  const tz = zoneOf(place)
  const offset = settings.hijriOffset
  const tradition = settings.tradition
  // The white days note is from the Sunni list (al-Ayyām al-Bīḍ); shown with the Sunni calendar.
  const showsWhiteDays = tradition === 'sunni'

  const w = wallTime(now, tz)
  const first = new Date(Date.UTC(w.year, w.month - 1 + monthOffset, 1))
  const y = first.getUTCFullYear()
  const m = first.getUTCMonth() + 1
  const dayCount = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const noons = Array.from({ length: dayCount }, (_, i) => fromWallTime(tz, y, m, i + 1, 12))
  const fw = firstWeekday()
  // Monday-first index of the 1st (getUTCDay: 0 = Sunday).
  const weekday1 = (first.getUTCDay() + 6) % 7 + 1
  const leading = (weekday1 - fw + 7) % 7
  const narrow = fmt('UTC', { weekday: 'short' })
  // 2024-01-01 was a Monday.
  const symbols = Array.from({ length: 7 }, (_, i) => narrow.format(Date.UTC(2024, 0, ((fw - 1 + i) % 7) + 1)))

  const firstHijri = hijriDay(noons[0]!, tz, offset).hijri
  const lastHijri = hijriDay(noons[dayCount - 1]!, tz, offset).hijri
  const hijriTitle = firstHijri.month === lastHijri.month
    ? `${monthName(firstHijri)} ${year(firstHijri.year)}`
    : `${monthName(firstHijri)} – ${monthName(lastHijri)} ${year(lastHijri.year)}`
  const todayKey = dayKey(now, tz)
  const selectedKey = selected !== null ? dayKey(selected, tz) : null
  const items = upcoming(now, tz, offset, tradition, 380)
  const shown = showAll ? items : items.slice(0, 12)
  const longDay = fmt(tz, { weekday: 'long', day: 'numeric', month: 'long' })
  const shortDay = fmt(tz, { weekday: 'short', day: 'numeric', month: 'short' })
  const relative = (days: number) => (days === 0 ? t('Today') : days === 1 ? t('Tomorrow') : tf('in %lld days', days))
  const move = (by: number) => { setMonthOffset(by === 0 ? 0 : monthOffset + by); setSelected(null) }

  return (
    <section class="calendar">
      <h1 class="serif">{t('Hijri Calendar')}</h1>
      <div class="card month">
        <div class="month-head">
          <button type="button" onClick={() => move(-1)} aria-label={t('Previous')}><svg class="chev" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
          <button type="button" class="title" onClick={() => move(0)}>
            <strong>{fmt('UTC', { month: 'long', year: 'numeric' }).format(Date.UTC(y, m - 1, 15))}</strong>
            <small>{hijriTitle}</small>
          </button>
          <button type="button" onClick={() => move(1)} aria-label={t('Next')}><svg class="chev" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
        </div>
        <div class="grid" role="grid">
          {symbols.map((s, i) => <span key={`w${i}`} class="weekday" aria-hidden="true">{s}</span>)}
          {Array.from({ length: leading }, (_, i) => <span key={`b${i}`} />)}
          {noons.map((noon, i) => {
            const { hijri } = hijriDay(noon, tz, offset)
            const event = eventsOn(noon, tz, offset, tradition)[0]
            const key = dayKey(noon, tz)
            const dot = event ? EVENT_COLOR[event.kind] : showsWhiteDays && isWhiteDay(hijri) ? 'rgba(255,255,255,0.5)' : 'transparent'
            return (
              <button key={key} type="button" class={`day${key === todayKey ? ' today' : ''}${key === selectedKey ? ' selected' : ''}`}
                aria-pressed={key === selectedKey} aria-current={key === todayKey ? 'date' : undefined}
                aria-label={`${longDay.format(noon * 1000)}, ${hijriText(noon, tz, offset, null)}${event ? `, ${t(event.title)}` : ''}`}
                title={event ? t(event.title) : hijriText(noon, tz, offset, null)}
                onClick={() => setSelected(noon)}>
                <span class="g">{formatNumber(i + 1)}</span>
                <span class={`h${hijri.day === 1 ? ' first' : ''}`}>{hijri.day === 1 ? [...monthName(hijri)].slice(0, 3).join('') : formatNumber(hijri.day)}</span>
                <span class="dot" style={{ background: dot }} />
              </button>
            )
          })}
        </div>
      </div>

      <div class="calendar-cards">
        {selected !== null && <DayDetail noon={selected} showsWhiteDays={showsWhiteDays} longDay={longDay} />}
        <div class="card pad upcoming">
          <h2>{t('Upcoming')}</h2>
          <ul class="plain">
            {shown.map((item) => (
              <li key={`${item.event.title}-${item.date}`}>
                <span class="dot" style={{ background: EVENT_COLOR[item.event.kind] }} />
                <span class="what">
                  <strong>{t(item.event.title)}</strong>
                  {/* Disputed Shia dates: "Dates differ between sources". */}
                  {item.event.note && <small class="muted">{t(item.event.note)}</small>}
                  {/* A night comes before its day: 19 Ramadan's begins at sunset on the 18th. */}
                  <small class="muted">{shortDay.format(item.date * 1000)}{item.event.kind === 'night' && ` · ${t('At sunset')}`} · {formatNumber(item.hijri.day)} {monthName(item.hijri)}</small>
                </span>
                <span class="away">{relative(item.daysAway)}</span>
              </li>
            ))}
          </ul>
          {items.length > 12 && <button type="button" class="link" onClick={() => setShowAll(!showAll)}>{showAll ? t('Show fewer') : t('Show all')}</button>}
        </div>
      </div>
      <p class="small muted note">{t('Hijri dates follow the Umm al-Qura calculation; adjust them in Settings to match local moon sighting.')}</p>
    </section>
  )
}

function DayDetail({ noon, showsWhiteDays, longDay }: { noon: number; showsWhiteDays: boolean; longDay: DateFormat }) {
  const { place, settings } = useStore()
  if (!place) return null
  const tz = zoneOf(place)
  const { hijri } = hijriDay(noon, tz, settings.hijriOffset)
  const events = eventsOn(noon, tz, settings.hijriOffset, settings.tradition)
  const s = schedule(noon, place, settings)
  const prayers = s ? rows(s, settings).filter((r) => r.prayer && r.prayer !== 'sunrise' && r.date !== null) : []
  return (
    <div class="card pad day-detail" aria-live="polite">
      <h2>{longDay.format(noon * 1000)}</h2>
      <p>{hijriText(noon, tz, settings.hijriOffset, null)}</p>
      <p class="muted" lang="ar" dir="rtl">{arabicDigits(hijri.day)} {HIJRI_MONTHS_AR[hijri.month - 1]} {arabicDigits(hijri.year)} هـ</p>
      {events.map((e) => (
        <p key={e.title} class="event">
          <span class="dot" style={{ background: EVENT_COLOR[e.kind] }} />
          <span><strong>{t(e.title)}</strong>{e.note && <small class="muted">{t(e.note)}</small>}
            {e.kind === 'night' && <small class="muted">{t('The evening before')} · {longDay.format(addingDays(noon, -1, tz) * 1000)}</small>}</span>
        </p>
      ))}
      {showsWhiteDays && isWhiteDay(hijri) && <p class="small white-day">{t('One of the white days (al-Ayyām al-Bīḍ), recommended for fasting')}</p>}
      {prayers.length > 0 && (
        <ul class="day-times">
          {prayers.map((r) => <li key={r.kind}><small class="muted">{t(r.title)}</small><bdi>{time(r.date!, tz)}</bdi></li>)}
        </ul>
      )}
    </div>
  )
}
