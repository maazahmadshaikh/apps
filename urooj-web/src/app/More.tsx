import { Fragment } from 'preact'
import { useRef } from 'preact/hooks'
import { schedule, timeOf, zoneOf } from '../core/calculator'
import { HORIZON, sunCrossings, sunPath, sunPosition } from '../core/astronomy'
import { type UpcomingEvent, upcoming } from '../core/events'
import { hijriDate, HIJRI_MONTHS } from '../core/hijri'
import { daysBetween, ramadanDays } from '../core/ramadan'
import type { Tradition } from '../core/settings'
import { addingDays, dayKey, startOfDay } from '../core/tz'
import { dateFormat } from '../dates'
import { longDate, time } from '../format'
import { guideFiles } from '../guides'
import { formatNumber, language, locale, t, tf } from '../i18n'
import { useNow, useStore } from '../store'
import { effectiveStatus, type Obligatory, OBLIGATORY, selectableStatuses, setStatus, useTracker } from '../tracker'
import { GuideTiles } from './Guides'
import { NAMES, StatusPick } from './Tracker'

const DISPUTED = 'Dates differ between sources'

/** Keeps the last answer: the cards redraw each minute, but these year-long scans change once a day. */
function lastOnly<A extends (string | number)[], R>(f: (...args: A) => R): (key: string, ...args: A) => R {
  let last: { key: string; value: R } | null = null
  return (key, ...args) => {
    const full = [key, ...args.slice(1)].join('|')
    if (last?.key !== full) last = { key: full, value: f(...args) }
    return last.value
  }
}
const ramadanOf = lastOnly(ramadanDays)
/** The events of the next day that has any (most are within two months, so the full year is rarely scanned). */
const nextEvents = lastOnly((now: number, tz: string, offset: number, tradition: Tradition): UpcomingEvent[] => {
  let list = upcoming(now, tz, offset, tradition, 60)
  if (!list.length) list = upcoming(now, tz, offset, tradition)
  return list.filter((e) => e.date === list[0]!.date)
})

/**
 * The pages that are not on the narrow-screen tab bar. Each card shows today's content of the page it opens
 * (today's prayers, the Hijri date, the sun where it is now), so it explains itself without a description.
 */
export function More() {
  const { place, settings, guidesOther } = useStore()
  const { own, other } = guideFiles(settings.tradition, guidesOther)
  if (!place) return null
  return (
    <section class="more">
      <h1 class="serif">{t('More')}</h1>
      <div class="more-cards">
        <TrackerCard />
        <CalendarCard />
        <RamadanCard />
        <SunCard />
      </div>
      {/* The Guides page has the search and the switch for the other tradition's guides. */}
      <h2 class="group veil">
        <a href="#guides">
          {t('Guides')}
          <Chevron />
        </a>
      </h2>
      <GuideTiles files={own} />
      {other.length > 0 && (
        <>
          <h2 class="group veil">{t(settings.tradition === 'shia' ? 'Sunni guides' : 'Shia guides')}</h2>
          <GuideTiles files={other} />
        </>
      )}
    </section>
  )
}

/** Says that a card or heading opens a page. */
const Chevron = () => <svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>

/**
 * Today's five prayers, marked right here once their time has begun; the rest of the card opens the tracker.
 * Until Fajr it keeps the day before, so Isha can still be marked after midnight.
 */
function TrackerCard() {
  const { place, settings } = useStore()
  const { log } = useTracker()
  const now = useNow(60_000)
  if (!place) return null
  const tz = zoneOf(place)
  const today = schedule(now, place, settings)
  const fajr = today ? timeOf(today, 'fajr') : null
  const beforeFajr = fajr !== null && now < fajr
  const day = beforeFajr ? addingDays(now, -1, tz) : now
  const key = dayKey(day, tz)
  const s = beforeFajr ? schedule(day, place, settings) : today
  const options = selectableStatuses(settings.school)
  const prayers = OBLIGATORY.map((kind) => {
    const start = s ? timeOf(s, kind) : null
    return { kind, status: effectiveStatus(key, kind, log), begun: start !== null && start <= now }
  })
  // The prayer whose time it is, while it isn't marked, invites a tap.
  const current = prayers.filter((p) => p.begun).pop()
  const circles = useRef<HTMLDivElement>(null)
  const mark = (kind: Obligatory) => {
    setStatus('onTime', key, kind)
    // The button goes away once used; its prayer's circle, where the choice can be changed, takes the focus.
    circles.current?.querySelectorAll('select')[OBLIGATORY.indexOf(kind)]?.focus({ preventScroll: true })
  }
  return (
    <div class="card preview wide" data-sky="isha">
      <h2><a class="cover" href="#tracker">{t('Prayer Tracker')}</a><Chevron /></h2>
      <div class="five" ref={circles}>
        {prayers.map(({ kind, status, begun }) => (
          <span key={kind} class={begun ? (kind === current?.kind && status === 'none' ? 'invite' : '') : 'later'}>
            <StatusPick day={key} kind={kind} status={status} options={options} enabled={begun} label={t(NAMES[kind])} />
            <span aria-hidden="true">{t(NAMES[kind])}</span>
          </span>
        ))}
      </div>
      <p>{beforeFajr ? longDate(day, tz) : tf('%lld of 5 prayers logged today', prayers.filter((p) => p.status !== 'none').length)}</p>
      {current?.status === 'none' && (
        <button type="button" class="mark-prayed" onClick={() => mark(current.kind)}>{tf('Mark %@ as prayed', t(NAMES[current.kind]))}</button>
      )}
    </div>
  )
}

/** Today's Hijri date, large, with the everyday date under it, and the next event. */
function CalendarCard() {
  const { place, settings } = useStore()
  const now = useNow(60_000)
  if (!place) return null
  const tz = zoneOf(place)
  const s = settings.hijriAdvancesAtMaghrib ? schedule(now, place, settings) : null
  const maghrib = s ? timeOf(s, 'maghrib') : null
  const h = hijriDate(now, tz, settings.hijriOffset, maghrib)
  const year = new Intl.NumberFormat(locale(), { useGrouping: false }).format(h.year)
  const month = t(HIJRI_MONTHS[h.month - 1] ?? '')
  const events = nextEvents(dayKey(now, tz), now, tz, settings.hijriOffset, settings.tradition)
  const first = events[0]
  // The Ramadan card beside this one already counts down to 1 Ramadan.
  const shown = first && !(first.hijri.month === 9 && first.hijri.day === 1) ? events : []
  // Once the Hijri date has moved on at Maghrib, "Tomorrow" would contradict it; give the everyday day instead.
  const evening = maghrib !== null && now >= maghrib
  const when = (e: UpcomingEvent) =>
    evening && e.daysAway < 2 ? dateFormat(tz, { weekday: 'long', day: 'numeric', month: 'long' }).format(e.date * 1000)
      : e.daysAway === 0 ? t('Today') : e.daysAway === 1 ? t('Tomorrow') : tf('in %lld days', e.daysAway)
  return (
    <a class="card preview" data-sky="maghrib" href="#calendar">
      <h2>{t('Hijri Calendar')}<Chevron /></h2>
      <p class="hijri-today">
        <strong>{formatNumber(h.day)}</strong>
        <span>{['ja', 'ko', 'zh-Hans', 'zh-Hant'].includes(language()) ? `${year} ${month}` : `${month} ${year}`}</span>
      </p>
      <p>{longDate(now, tz)}</p>
      {shown.length > 0 && (
        <p>
          {shown.map(({ event }) => (
            <Fragment key={event.title}>
              <b>{t(event.title)}</b>
              {/* A disputed date never stands alone; the other notes are on the calendar page. */}
              {event.note === DISPUTED && <small>{t(DISPUTED)}</small>}
            </Fragment>
          ))}
          <span>{when(shown[0]!)}{shown[0]!.event.kind === 'night' && ` · ${t('At sunset')}`}</span>
        </p>
      )}
    </a>
  )
}

/** The days left until Ramadan or, during it, suhoor and iftar: today's, and tomorrow's once today's fast is over. */
function RamadanCard() {
  const { place, settings } = useStore()
  const now = useNow(60_000)
  if (!place) return null
  const tz = zoneOf(place)
  const today = dayKey(now, tz)
  const days = ramadanOf(today, now, tz, settings.hijriOffset)
  const first = days[0]
  const s = schedule(now, place, settings)
  const maghrib = s ? timeOf(s, 'maghrib') : null
  const tomorrow = maghrib !== null && now >= maghrib ? dayKey(addingDays(now, 1, tz), tz) : null
  const fast = days.find((d) => dayKey(d, tz) === tomorrow) ?? days.find((d) => dayKey(d, tz) === today)
  const f = fast !== undefined ? schedule(fast, place, settings) : null
  const at = (kind: 'fajr' | 'maghrib') => {
    const date = f ? timeOf(f, kind) : null
    return date !== null ? time(date, tz) : '—'
  }
  const left = first !== undefined ? daysBetween(now, first, tz) : 0
  return (
    <a class="card preview" data-sky="fajr" href="#ramadan">
      <h2>{t('Ramadan')}<Chevron /></h2>
      {fast !== undefined ? (
        <dl class="fast-times">
          <div><dt>{t('Suhoor ends')}</dt><dd><bdi>{at('fajr')}</bdi></dd></div>
          <div><dt>{t('Iftar')}</dt><dd><bdi>{at('maghrib')}</bdi></dd></div>
        </dl>
      ) : (
        <>
          <svg class="crescent" viewBox="5 4 40 40" aria-hidden="true">
            <path d="M29 5a19 19 0 1 0 14 26A16 16 0 0 1 29 5z" />
            <path d="M37 11l1.5 4.2l4.2 1.5l-4.2 1.5l-1.5 4.2l-1.5-4.2l-4.2-1.5l4.2-1.5z" />
          </svg>
          {first !== undefined && <p>{left === 1 ? t('Begins tomorrow, in shā’ Allāh') : tf('Begins in %lld days, in shā’ Allāh', left)}</p>}
        </>
      )}
    </a>
  )
}

/** The sun on today's path, with sunrise and sunset. */
function SunCard() {
  const { place, settings } = useStore()
  const now = useNow(60_000)
  if (!place) return null
  const tz = zoneOf(place)
  const { latitude, longitude } = place
  const start = startOfDay(now, tz)
  const end = addingDays(start, 1, tz)
  const path = sunPath(start, end, latitude, longitude, 15)
  const s = schedule(now, place, settings)
  // On estimated days (near polar day and night) the schedule's times are not the sun's; use the sun's own.
  const real = s?.estimate ? sunCrossings(start, end, latitude, longitude) : null
  const sunrise = real ? real.rise : s ? timeOf(s, 'sunrise') : null
  const sunset = real ? real.set : s ? s.sunset ?? timeOf(s, 'maghrib') : null
  const altitudes = path.map((p) => p.position.altitude)
  // Both ends of the scale take in the horizon, so it stays in view in polar day and night.
  const top = Math.max(...altitudes, 5)
  const bottom = Math.min(...altitudes, -5)
  const polar = Math.max(...altitudes) < HORIZON ? "Polar night: the sun doesn't rise" : Math.min(...altitudes) > HORIZON ? "Midnight sun: the sun doesn't set" : null
  const x = (at: number) => 8 + (304 * (at - start)) / (end - start)
  const y = (altitude: number) => 10 + (74 * (top - altitude)) / (top - bottom)
  const altitude = sunPosition(now, latitude, longitude).altitude
  const up = altitude > HORIZON
  return (
    <a class="card preview wide sun-preview" data-sky={up ? 'dhuhr' : 'isha'} href="#sun">
      <h2>{t('The Sun')}<Chevron /></h2>
      {/* Left to right in every language, as the dial is. */}
      <svg viewBox="0 0 320 94" aria-hidden="true">
        <line x1="8" x2="312" y1={y(0)} y2={y(0)} />
        <path d={path.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)} ${y(p.position.altitude).toFixed(1)}`).join('')} />
        <circle class={up ? 'glow up' : 'glow'} cx={x(now)} cy={y(altitude)} r="9" />
        <circle class={up ? 'disc up' : 'disc'} cx={x(now)} cy={y(altitude)} r="5" />
      </svg>
      {!polar && sunrise !== null && sunset !== null ? (
        <dl dir="ltr">
          <div><dt dir="auto">{t('Sunrise')}</dt><dd><bdi>{time(sunrise, tz)}</bdi></dd></div>
          <div><dt dir="auto">{t('Sunset')}</dt><dd><bdi>{time(sunset, tz)}</bdi></dd></div>
        </dl>
      ) : (
        <p>{t(polar ?? "See the sun's path in the sky")}</p>
      )}
    </a>
  )
}
