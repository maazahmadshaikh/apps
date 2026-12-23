import { useState } from 'preact/hooks'
import { hijriNow, type RowKind, moment, momentProgress, rows, schedule, zoneOf } from '../core/calculator'
import { arabicDigits, hijriDate, HIJRI_MONTHS_AR } from '../core/hijri'
import { fastingLabel, isRamadan } from '../core/ramadan'
import { addingDays } from '../core/tz'
import { ARABIC, alertName } from '../alerts'
import { countdown, hijriText, longDate, time } from '../format'
import { language, t, tf } from '../i18n'
import { useNow, useStore } from '../store'

// Line icons after the SF Symbols the apps show beside each row (ShownTimes.symbol).
const SUN = 'M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7'
const ICON: Record<RowKind, string> = {
  imsak: 'M14.5 4a6.5 6.5 0 1 0 5.5 9.5A6 6 0 0 1 14.5 4zM4 19h7M14 19h6M7 22h10',
  fajr: 'M3 17h18M7 17a5 5 0 0 1 10 0M12 7v2.5M5.6 10.6l1.6 1.6M18.4 10.6l-1.6 1.6M7 20.5h10',
  sunrise: 'M3 18h18M7 18a5 5 0 0 1 10 0M12 3v6M9.5 5.5L12 3l2.5 2.5M5 11.5l1.5 1.5M19 11.5L17.5 13',
  duha: `${SUN}M12 3v2M5.6 5.6L7 7M3 12h2M19 12h2M18.4 5.6L17 7M4 19h7M14 19h6M7 22h10`,
  dhuhr: `${SUN}M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8`,
  asr: 'M12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5M12 5v1.5M12 17.5V19M5 12h1.5M17.5 12H19M7 7l1 1M16 16l1 1M7 17l1-1M16 8l1-1',
  sunset: 'M3 18h18M7 18a5 5 0 0 1 10 0M12 9V3M9.5 6.5L12 9l2.5-2.5M5 11.5l1.5 1.5M19 11.5L17.5 13',
  maghrib: 'M3 18h18M7 18a5 5 0 0 1 10 0M12 9V3M9.5 6.5L12 9l2.5-2.5M5 11.5l1.5 1.5M19 11.5L17.5 13',
  isha: 'M13 4a7.5 7.5 0 1 0 7 10.5A6.5 6.5 0 0 1 13 4zM18 3.5v3M16.5 5h3M20.5 9v2M19.5 10h2',
  firstThird: 'M14 4a7.5 7.5 0 1 0 6 11.5A6.5 6.5 0 0 1 14 4z',
  midnight: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M13.5 7.5a4.5 4.5 0 1 0 3 7A4 4 0 0 1 13.5 7.5z',
  lastThird: 'M10 3.5l1.6 4.4L16 9.5l-4.4 1.6L10 15.5l-1.6-4.4L4 9.5l4.4-1.6zM17.5 13.5l.8 2.2l2.2.8l-2.2.8l-.8 2.2l-.8-2.2l-2.2-.8l2.2-.8zM18 3l.5 1.5L20 5l-1.5.5L18 7l-.5-1.5L16 5l1.5-.5z',
}

const Icon = ({ kind }: { kind: RowKind }) => (
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={ICON[kind]} /></svg>
)

/** Today, laid out as on the Mac (MacTodayView): the date at the top, the next prayer beside the day's times. */
export function Today() {
  const { settings, place } = useStore()
  const now = useNow(1000)
  const [offset, setOffset] = useState(0)
  if (!place) return null
  const tz = zoneOf(place)
  const day = offset === 0 ? now : addingDays(now, offset, tz)
  const s = schedule(day, place, settings)
  const m = offset === 0 ? moment(now, place, settings) : null
  const h = offset === 0 ? hijriNow(now, place, settings) : hijriDate(day, tz, settings.hijriOffset)
  const arabicHijri = `${arabicDigits(h.day)} ${HIJRI_MONTHS_AR[h.month - 1] ?? ''} ${arabicDigits(h.year)} هـ`
  const list = s ? rows(s, settings) : []
  // Isha without a time of its own (Najaf) begins with Maghrib: that row stays current unless Isha is shown.
  const kind = m?.current.dayKey === s?.dayKey ? m?.current.kind : null
  const currentKind = kind === 'isha' && s?.ishaTime === null && !list.some((r) => r.prayer === 'isha') ? 'maghrib' : kind
  const next = m?.next
  // During Ramadan, the next Fajr is the end of suhoor and the next Maghrib is iftar.
  const fasting = next ? fastingLabel(next.kind, next.date, tz, settings) : null
  // A Fajr delayed by the Shia precaution comes after the fast has begun, so Ramadan's Fajr says when suhoor ends.
  const suhoor = (fajr: number, dawn: number | undefined) =>
    dawn !== undefined && dawn < fajr && isRamadan(fajr, tz, settings.hijriOffset) ? <small>{t('Suhoor ends')} · <bdi>{time(dawn, tz)}</bdi></small> : null
  const nextSuhoor = next?.kind === 'fajr' ? suhoor(next.date, schedule(next.date, place, settings)?.dawn) : null
  // The Arabic names would only repeat the titles in an Arabic interface.
  const showArabic = language() !== 'ar'

  return (
    <section class="today">
      <header class="day-head veil">
        <p class="place-line">{place.name || t('Current location')}</p>
        <h1>{longDate(day, tz)}</h1>
        <p class="hijri">{hijriText(h)}</p>
        <p class="hijri-ar" lang="ar" dir="rtl">{arabicHijri}</p>
      </header>

      <nav class="days" aria-label={t('Prayer times')}>
        <button type="button" onClick={() => setOffset(offset - 1)} aria-label={t('Previous')}><svg class="chev" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg></button>
        <button type="button" class={offset === 0 ? 'on' : ''} onClick={() => setOffset(0)}>{t('Today')}</button>
        <button type="button" onClick={() => setOffset(offset + 1)} aria-label={t('Next')}><svg class="chev" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg></button>
      </nav>

      <div class={`pair${m && next ? '' : ' single'}`}>
        {m && next && (
          <div class="card next">
            {/* Read out when the next prayer changes, not with every second of the countdown. */}
            <p class="visually-hidden" aria-live="polite">{`${alertName(next, settings)} ${tf('at %@', time(next.date, tz))}`}</p>
            <p class="label">{fasting ? tf('%@ · Ramadan', t(fasting)) : next.kind === 'sunrise' ? t('Fajr ends at sunrise') : t('Next prayer')}</p>
            <p class="next-name">
              <span class="serif">{alertName(next, settings)}</span>
              {showArabic && <span class="ar" lang="ar" dir="rtl">{ARABIC[next.kind]}</span>}
            </p>
            <p class="next-count" dir="ltr">{countdown(next.date - now)}</p>
            <p class="at">{tf('at %@', time(next.date, tz))}</p>
            {nextSuhoor && <p class="at">{nextSuhoor}</p>}
            <div class="progress" role="presentation"><span style={{ width: `${momentProgress(m, now) * 100}%` }} /></div>
          </div>
        )}

        {s ? (
          <ul class="card times">
            {list.map((r) => (
              <li key={r.kind} aria-current={r.prayer && r.prayer === currentKind ? 'true' : undefined} class={`${r.prayer ? 'prayer' : 'extra'}${r.prayer && r.prayer === currentKind ? ' current' : ''}`}>
                <Icon kind={r.kind} />
                <span class="name">
                  <span class="title">{t(r.title)}</span>
                  {r.prayer && showArabic && <span class="ar" lang="ar" dir="rtl">{ARABIC[r.prayer]}</span>}
                  {r.note && r.date !== null && <small>{t(r.note)}</small>}
                  {r.kind === 'fajr' && r.date !== null && suhoor(r.date, s.dawn)}
                </span>
                <bdi class="at">{r.date === null ? t('After Maghrib') : time(r.date, tz)}</bdi>
              </li>
            ))}
          </ul>
        ) : (
          <p class="card muted">{t('Show no times')}</p>
        )}
      </div>

      {s && !settings.showMidnight && !settings.showLastThird && s.middleOfTheNight !== null && s.lastThirdOfTheNight !== null && (
        <div class="card night">
          <div>
            <p class="label"><Icon kind="imsak" />{t('Middle of the night')}</p>
            <bdi class="at">{time(s.middleOfTheNight, tz)}</bdi>
          </div>
          <div class="divider" />
          <div>
            <p class="label"><Icon kind="lastThird" />{t('Last third begins')}</p>
            <bdi class="at">{time(s.lastThirdOfTheNight, tz)}</bdi>
          </div>
        </div>
      )}
      {(s?.estimate || s?.maghribAtSunset) && <p class="veil small">{t('Estimated times')}</p>}
    </section>
  )
}
