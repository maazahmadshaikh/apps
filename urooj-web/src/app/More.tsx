import { schedule, timeOf, zoneOf } from '../core/calculator'
import { sunPath, sunPosition } from '../core/astronomy'
import { upcoming } from '../core/events'
import { hijriDate, HIJRI_MONTHS } from '../core/hijri'
import { daysBetween, timetable } from '../core/ramadan'
import { addingDays, dayKey, startOfDay } from '../core/tz'
import { longDate, time } from '../format'
import { type GuideFile, guideFiles } from '../guides'
import { formatNumber, locale, t, tf } from '../i18n'
import { useNow, useStore } from '../store'
import { countsAsPrayed, effectiveStatus, OBLIGATORY, selectableStatuses, useTracker } from '../tracker'
import { NAMES, StatusPick } from './Tracker'

// The apps' GuideKind titles and symbols (drop, book, airplane, sun.horizon), so the tiles need no guide text loaded.
const DROP = 'M12 3.5c3.2 4 6 7.2 6 10.6a6 6 0 0 1-12 0c0-3.4 2.8-6.6 6-10.6zM9 14.5a3 3 0 0 0 2.5 2.8'
const BOOK = 'M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5c2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5V19'
const PLANE = 'M10.5 13.5L3.5 11l1.3-1.3l7 .6l4.7-4.7c1-1 2.7-1.5 3.4-.8s.2 2.4-.8 3.4l-4.7 4.7l.6 7l-1.3 1.3l-2.5-7l-3.2 3.2l.3 2.3l-1 1l-1.5-3l-3-1.5l1-1l2.3.3z'
const HORIZON = 'M3 17h18M6.5 17a5.5 5.5 0 0 1 11 0M12 6.5v2.5M5.3 9.3l1.6 1.6M18.7 9.3l-1.6 1.6M7 20.5h10'
const GUIDES: Record<GuideFile, [title: string, icon: string]> = {
  wudu_guide: ['Wudu and Tayammum', DROP],
  sunnah_guide: ['Sunnah of Prayer', BOOK],
  travel_guide: ['Prayer While Travelling', PLANE],
  high_latitude_guide: ['Prayer at High Latitudes', HORIZON],
  shia_wudu_guide: ['Wudu and Tayammum', DROP],
  shia_prayer_guide: ['The Prayer in Jaʿfari Practice', BOOK],
  shia_travel_guide: ['Prayer While Travelling', PLANE],
  shia_high_latitude_guide: ['Prayer at High Latitudes', HORIZON],
}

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
      <h2 class="group">{t('Guides')}</h2>
      <GuideTiles files={own} />
      {other.length > 0 && (
        <>
          <h2 class="group">{t(settings.tradition === 'shia' ? 'Sunni guides' : 'Shia guides')}</h2>
          <GuideTiles files={other} />
        </>
      )}
    </section>
  )
}

function GuideTiles({ files }: { files: readonly GuideFile[] }) {
  return (
    <ul class="guide-tiles">
      {files.map((file) => (
        <li key={file}>
          <a class="card" href={`#guides/${file}`}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={GUIDES[file][1]} /></svg>
            <span>{t(GUIDES[file][0])}</span>
          </a>
        </li>
      ))}
    </ul>
  )
}

/** Today's five prayers, marked right here once their time has begun; the rest of the card opens the tracker. */
function TrackerCard() {
  const { place, settings } = useStore()
  const { log } = useTracker()
  const now = useNow(60_000)
  if (!place) return null
  const today = dayKey(now, zoneOf(place))
  const s = schedule(now, place, settings)
  const options = selectableStatuses(settings.school)
  const statuses = OBLIGATORY.map((kind) => ({ kind, status: effectiveStatus(today, kind, log), start: s ? timeOf(s, kind) : null }))
  return (
    <div class="card preview wide" data-sky="isha">
      <h2><a class="cover" href="#tracker">{t('Prayer Tracker')}</a></h2>
      <div class="five">
        {statuses.map(({ kind, status, start }) => (
          <span key={kind}>
            <StatusPick day={today} kind={kind} status={status} options={options} enabled={start !== null && start <= now} label={t(NAMES[kind])} />
            <span aria-hidden="true">{t(NAMES[kind])}</span>
          </span>
        ))}
      </div>
      <p>{tf('%lld of 5 prayers logged today', statuses.filter((x) => countsAsPrayed(x.status)).length)}</p>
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
  const h = hijriDate(now, tz, settings.hijriOffset, s ? timeOf(s, 'maghrib') : null)
  const event = upcoming(now, tz, settings.hijriOffset, settings.tradition)[0]
  // The Ramadan card beside this one already counts down to 1 Ramadan.
  const next = event && !(event.event.month === 9 && event.event.day === 1) ? event : null
  return (
    <a class="card preview" data-sky="maghrib" href="#calendar">
      <h2>{t('Hijri Calendar')}</h2>
      <p class="hijri-today">
        <strong>{formatNumber(h.day)}</strong>
        <span>{t(HIJRI_MONTHS[h.month - 1] ?? '')} {new Intl.NumberFormat(locale(), { useGrouping: false }).format(h.year)}</span>
      </p>
      <p>{longDate(now, tz)}</p>
      {next && (
        <p>
          <b>{t(next.event.title)}</b>
          <span>{next.daysAway === 0 ? t('Today') : next.daysAway === 1 ? t('Tomorrow') : tf('in %lld days', next.daysAway)}</span>
        </p>
      )}
    </a>
  )
}

/** The days left until Ramadan or, during it, today's suhoor and iftar. */
function RamadanCard() {
  const { place, settings } = useStore()
  const now = useNow(60_000)
  if (!place) return null
  const tz = zoneOf(place)
  const table = timetable(now, place, settings)
  const todayKey = dayKey(now, tz)
  const today = table.find((d) => d.dayKey === todayKey)
  const first = table[0]
  const days = first ? daysBetween(now, first.date, tz) : 0
  return (
    <a class="card preview" data-sky="fajr" href="#ramadan">
      <h2>{t('Ramadan')}</h2>
      <svg class="crescent" viewBox="7 4 40 40" aria-hidden="true">
        <path d="M29 5a19 19 0 1 0 14 26A16 16 0 0 1 29 5z" />
        <path d="M37 11l1.5 4.2l4.2 1.5l-4.2 1.5l-1.5 4.2l-1.5-4.2l-4.2-1.5l4.2-1.5z" />
      </svg>
      {today ? (
        <dl>
          <div><dt>{t('Suhoor ends')}</dt><dd><bdi>{today.suhoorEnds !== null ? time(today.suhoorEnds, tz) : '—'}</bdi></dd></div>
          <div><dt>{t('Iftar')}</dt><dd><bdi>{today.iftar !== null ? time(today.iftar, tz) : '—'}</bdi></dd></div>
        </dl>
      ) : (
        first && <p>{days === 1 ? t('Begins tomorrow, in shā’ Allāh') : tf('Begins in %lld days, in shā’ Allāh', days)}</p>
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
  const sunrise = s ? timeOf(s, 'sunrise') : null
  const sunset = s ? s.sunset ?? timeOf(s, 'maghrib') : null
  const altitudes = path.map((p) => p.position.altitude)
  // Both ends of the scale take in the horizon, so it stays in view in polar day and night.
  const top = Math.max(...altitudes, 5)
  const bottom = Math.min(...altitudes, -5)
  // In polar day and night the schedule holds estimated times; say what the sun really does instead.
  const polar = Math.max(...altitudes) < -0.833 ? "Polar night: the sun doesn't rise" : Math.min(...altitudes) > -0.833 ? "Midnight sun: the sun doesn't set" : null
  const x = (at: number) => 8 + (304 * (at - start)) / (end - start)
  const y = (altitude: number) => 10 + (74 * (top - altitude)) / (top - bottom)
  const altitude = sunPosition(now, latitude, longitude).altitude
  return (
    <a class="card preview wide sun-preview" data-sky="dhuhr" href="#sun">
      <h2>{t('The Sun')}</h2>
      {/* Left to right in every language, as the dial is. */}
      <svg viewBox="0 0 320 94" aria-hidden="true">
        <line x1="8" x2="312" y1={y(0)} y2={y(0)} />
        <path d={path.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)} ${y(p.position.altitude).toFixed(1)}`).join('')} />
        <circle class={altitude > -0.833 ? 'glow up' : 'glow'} cx={x(now)} cy={y(altitude)} r="9" />
        <circle class={altitude > -0.833 ? 'disc up' : 'disc'} cx={x(now)} cy={y(altitude)} r="5" />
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
