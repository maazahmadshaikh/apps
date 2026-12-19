import { useState } from 'preact/hooks'
import { moment, momentProgress, rows, schedule, timeOf, zoneOf } from '../core/calculator'
import { addingDays } from '../core/tz'
import { countdown, hijriText, longDate, time } from '../format'
import { t } from '../i18n'
import { PRAYER_NAMES } from '../labels'
import { useNow, useStore } from '../store'

export function Today() {
  const { settings, place } = useStore()
  const now = useNow(1000)
  const [offset, setOffset] = useState(0)
  if (!place) return null
  const tz = zoneOf(place)
  const day = offset === 0 ? now : addingDays(now, offset, tz)
  const s = schedule(day, place, settings)
  const m = offset === 0 ? moment(now, place, settings) : null
  const maghrib = s ? timeOf(s, 'maghrib') : null
  const hijri = hijriText(day, tz, settings.hijriOffset, settings.hijriAdvancesAtMaghrib && offset === 0 ? maghrib : null)
  const list = s ? rows(s, settings) : []
  const currentKind = m?.current.dayKey === s?.dayKey ? m?.current.kind : null

  return (
    <section class="today">
      <header class="place">
        <h1>{place.name || t('Current location')}</h1>
        <p class="muted">{longDate(day, tz)}</p>
        <p class="hijri">{hijri}</p>
      </header>

      {m && (
        <div class="card next" aria-live="polite">
          <p class="label">{t('Next prayer')}</p>
          <p class="next-name">
            {t(PRAYER_NAMES[m.nextPrayer.kind])}
            <bdi class="next-time">{time(m.nextPrayer.date, tz)}</bdi>
          </p>
          <p class="next-count" dir="ltr">{countdown(m.nextPrayer.date - now)}</p>
          {m.next.kind !== m.nextPrayer.kind && (
            <p class="muted small">{t(PRAYER_NAMES[m.next.kind])} · <bdi>{time(m.next.date, tz)}</bdi></p>
          )}
          <div class="progress" role="presentation"><span style={{ width: `${momentProgress(m, now) * 100}%` }} /></div>
        </div>
      )}

      <nav class="days" aria-label={t('Prayer times')}>
        <button type="button" onClick={() => setOffset(offset - 1)} aria-label={t('Previous')}><svg class="chev" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg></button>
        <button type="button" class={offset === 0 ? 'on' : ''} onClick={() => setOffset(0)}>{t('Today')}</button>
        <button type="button" onClick={() => setOffset(offset + 1)} aria-label={t('Next')}><svg class="chev" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg></button>
      </nav>

      {s ? (
        <ul class="card times">
          {list.map((r) => (
            <li key={r.kind} class={`${r.prayer ? 'prayer' : 'extra'}${r.prayer === currentKind ? ' current' : ''}`}>
              <span class="name">
                {t(r.title)}
                {r.note && <small class="muted">{t(r.note)}</small>}
              </span>
              <bdi class="at">{r.date === null ? t('After Maghrib') : time(r.date, tz)}</bdi>
            </li>
          ))}
        </ul>
      ) : (
        <p class="card muted">{t('Show no times')}</p>
      )}
      {s?.estimate && <p class="muted small">{t('Estimated times')}</p>}
    </section>
  )
}
