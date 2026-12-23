import { useEffect, useRef, useState } from 'preact/hooks'
import { cardinal, type DaySchedule, type PrayerTime, schedule, timeOf, zoneOf } from '../core/calculator'
import { moon, MOON_PHASE_TITLES, shadowRatio, solarNoon, sunCrossings, type SunSample, sunPath, sunPosition } from '../core/astronomy'
import { HIJRI_MONTHS, hijriDate } from '../core/hijri'
import type { PrayerKind } from '../core/settings'
import { addingDays, startOfDay, weekdayOfDayKey } from '../core/tz'
import { dateFormat } from '../dates'
import { time } from '../format'
import { formatNumber, locale, t, tf } from '../i18n'
import { useNow, useStore } from '../store'

const NAMES: Record<PrayerKind, string> = { fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' }
const percent = (v: number) => new Intl.NumberFormat(locale(), { style: 'percent', maximumFractionDigits: 0 }).format(v)

interface DialData {
  start: number
  end: number
  samples: SunSample[]
  noon: SunSample
  markers: { time: PrayerTime; altitude: number }[]
  schedule: DaySchedule
}

/** The day's times that have a moment of their own (ShownTimes.markers): Shia with no Isha angle gets no Isha. */
const markers = (s: DaySchedule) => s.times.filter((p) => !(s.tradition === 'shia' && p.kind === 'isha' && s.ishaTime === null))

/** A prayer's label on the dial (ShownTimes.label). */
const label = (kind: PrayerKind, s: DaySchedule) => (s.tradition === 'shia' && kind === 'asr' ? t('Asr (prime time)') : t(NAMES[kind]))

/** Short description of what part of the prayer day `at` falls in (SunDialData.periodDescription). */
function periodDescription(d: DialData, at: number): string {
  if (Math.abs(at - d.noon.date) <= 300) return t('Sun at its zenith (zawāl)')
  const last = markers(d.schedule).filter((p) => p.date <= at).pop()
  if (!last) return t('Night · Isha time')
  switch (last.kind) {
    case 'fajr': return t('Fajr time')
    case 'sunrise': return at < d.noon.date ? t('Morning (ḍuḥā)') : t('Approaching Dhuhr')
    case 'dhuhr': return tf('%@ time', t(weekdayOfDayKey(d.schedule.dayKey) === 6 ? 'Jumuʿah' : 'Dhuhr'))
    // Shia: Dhuhr and Asr share their time; this marker is the start of Asr's prime time.
    case 'asr': return d.schedule.tradition === 'shia' ? t('Asr (prime time)') : t('Asr time')
    case 'maghrib': return t('Maghrib time')
    case 'isha': return t('Isha time')
  }
}

/** Today's sun dial, the moon, and the sun's facts for the day (the apps' Sun screen; other days are a Supporter extra). */
export function Sun() {
  const { place, settings } = useStore()
  const now = useNow(30_000)
  const [hover, setHover] = useState<number | null>(null)
  if (!place) return null
  const tz = zoneOf(place)
  const s = schedule(now, place, settings)
  if (!s) return <section class="sun"><h1 class="serif">{t('The Sun')}</h1><p class="card pad muted">{t('Show no times')}</p></section>
  const start = startOfDay(now, tz)
  const end = addingDays(start, 1, tz)
  const { latitude, longitude } = place
  const data: DialData = {
    start, end, schedule: s,
    samples: sunPath(start, end, latitude, longitude, 10),
    noon: solarNoon(start, end, latitude, longitude),
    markers: markers(s).map((p) => ({ time: p, altitude: sunPosition(p.date, latitude, longitude).altitude })),
  }
  const selected = hover ?? now
  const pos = sunPosition(selected, latitude, longitude)
  const touch = typeof matchMedia === 'function' && !matchMedia('(hover: hover)').matches

  return (
    <section class="sun">
      <header class="sun-head">
        <h1 class="serif">{t('The Sun')}</h1>
        <p class="muted">{dateFormat(tz, { weekday: 'long', day: 'numeric', month: 'long' }).format(now * 1000)}</p>
      </header>
      <div class="card pad dial-card">
        <div class="dial-top">
          <strong class="dial-time"><bdi>{time(selected, tz)}</bdi></strong>
          <span class="muted">{periodDescription(data, selected)}</span>
          <span class="dial-pos">{tf('Altitude %.1f°  ·  Direction %.0f° %@', pos.altitude, pos.azimuth, t(cardinal(pos.azimuth)))}</span>
        </div>
        <SunDial data={data} selected={selected} onHover={setHover} tz={tz} label={tf(pos.altitude >= 0 ? 'Sun %.0f degrees above the horizon. %@.' : 'Sun %.0f degrees below the horizon. %@.', Math.abs(pos.altitude), periodDescription(data, selected))} />
        <p class="small muted">{touch
          ? t("Drag across the dial to move through the day. Dots mark each prayer where it falls on the sun's path; the peak is the zenith (urooj), and Dhuhr begins just after it.")
          : t('Move the pointer across the dial to see where the sun is at any moment. The peak is the zenith (urooj); Dhuhr begins just after it.')}</p>
      </div>
      <div class="sun-cards">
        <MoonCard at={selected} />
        <SunFacts data={data} />
      </div>
    </section>
  )
}

function SunDial({ data, selected, onHover, tz, label: aria }: { data: DialData; selected: number; onHover: (t: number | null) => void; tz: string; label: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(700)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(Math.max(260, el.clientWidth)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const { place } = useStore()
  if (!place) return null
  const compact = width < 480
  const height = compact ? 240 : 300
  const top = Math.max(data.noon.position.altitude + (compact ? 14 : 18), 30)
  const bottom = compact ? -22 : -26
  const insetX = compact ? 4 : 10
  const w = width - insetX * 2
  const labelSpace = 16
  const plot = height - labelSpace
  const span = Math.max(1, data.end - data.start)
  const x = (at: number) => insetX + (w * (Math.min(Math.max(at, data.start), data.end) - data.start)) / span
  const y = (alt: number) => (plot * (top - Math.min(Math.max(alt, bottom), top))) / (top - bottom)
  const curve = data.samples.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)} ${y(p.position.altitude).toFixed(1)}`).join('')
  const peak = { x: x(data.noon.date), y: y(data.noon.position.altitude) }
  const sel = Math.min(Math.max(selected, data.start), data.end)
  const selPos = sunPosition(sel, place.latitude, place.longitude)
  const up = selPos.altitude > -0.833

  // Labels with simple collision avoidance: one that would overlap a placed label moves up (above the curve) or down.
  const placed: { x: number; y: number; w: number; h: number }[] = []
  const labels: preact.JSX.Element[] = []
  const place_ = (text: string, px: number, py: number, above: boolean, cls: string) => {
    const lw = [...text].length * (compact ? 5.6 : 6.4) + 4
    const lh = 13
    const r = { x: Math.min(Math.max(px - lw / 2, 0), Math.max(0, width - lw)), y: above ? py - lh : py, w: lw, h: lh }
    for (let i = 0; i < 6 && placed.some((p) => r.x < p.x + p.w + 3 && p.x < r.x + r.w + 3 && r.y < p.y + p.h + 1 && p.y < r.y + r.h + 1); i++) {
      r.y += above ? -(lh + 1) : lh + 1
    }
    placed.push(r)
    labels.push(<text key={`${text}-${px}`} class={cls} x={r.x + r.w / 2} y={r.y + lh - 3} text-anchor="middle">{text}</text>)
  }
  const dots = data.markers.map(({ time: p, altitude }) => {
    const px = x(p.date)
    const py = y(altitude)
    const r = compact ? 2.5 : 4
    const above = altitude >= 0 || p.kind === 'sunrise' || p.kind === 'maghrib'
    const name = label(p.kind, data.schedule)
    place_(compact ? [...name][0]! : name, px, above ? py - r - 2 : py + r + 2, above, 'marker-label')
    return <circle key={p.kind} cx={px} cy={py} r={r} class={p.kind === 'sunrise' ? 'marker extra' : 'marker'} />
  })
  if (!compact) place_(tf('Urooj %@', `${formatNumber(data.noon.position.altitude, 0)}°`), peak.x, peak.y - 6, true, 'zenith-label')

  const hours = [0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => (h === 24 ? data.end : data.start + h * 3600))
  const hourFormat = new Intl.DateTimeFormat(locale(), { timeZone: tz, hour: 'numeric' })
  const move = (clientX: number) => {
    const rect = box.current!.getBoundingClientRect()
    // The dial runs left to right in every language, as in the apps.
    const f = (clientX - rect.left - insetX) / Math.max(1, rect.width - insetX * 2)
    onHover(data.start + span * Math.min(Math.max(f, 0), 1))
  }

  return (
    <div class="dial" ref={box} dir="ltr" role="img" aria-label={aria}
      onPointerMove={(e) => move(e.clientX)} onPointerDown={(e) => move(e.clientX)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && onHover(null)}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        <defs>
          <clipPath id="dial-above"><rect x="0" y="0" width={width} height={y(0)} /></clipPath>
          <clipPath id="dial-below"><rect x="0" y={y(0)} width={width} height={plot - y(0)} /></clipPath>
        </defs>
        {/* Twilight bands: civil, nautical, astronomical. */}
        {[[0, -6, 0.1], [-6, -12, 0.065], [-12, -18, 0.035]].map(([a, b, o]) => (
          <rect key={a} x={insetX} y={y(a!)} width={w} height={y(b!) - y(a!)} fill={`rgba(255,255,255,${o})`} />
        ))}
        <line x1={insetX} x2={insetX + w} y1={y(0)} y2={y(0)} class="horizon" />
        <path d={curve} class="path-below" clip-path="url(#dial-below)" />
        <path d={curve} class="path-above" clip-path="url(#dial-above)" />
        <line x1={peak.x} x2={peak.x} y1={peak.y} y2={y(0)} class="zenith" />
        {dots}
        {labels}
        <line x1={x(sel)} x2={x(sel)} y1={0} y2={plot} class="cursor" />
        <circle cx={x(sel)} cy={y(selPos.altitude)} r={compact ? 9 : 13} class={up ? 'glow up' : 'glow'} />
        <circle cx={x(sel)} cy={y(selPos.altitude)} r={compact ? 5 : 7} class={up ? 'sun-dot up' : 'sun-dot'} />
        {hours.map((h, i) => (compact && i % 2 ? null : <text key={h} x={x(h)} y={plot + 12} class="hour" text-anchor={i === 0 ? 'start' : i === hours.length - 1 ? 'end' : 'middle'}>{hourFormat.format(h * 1000)}</text>))}
      </svg>
    </div>
  )
}

/** The moon's phase drawn as lit and dark parts of a disc (the apps use the moonphase SF Symbols). */
function MoonIcon({ illumination, waxing }: { illumination: number; waxing: boolean }) {
  const r = 24
  const c = 26
  const rx = r * Math.abs(1 - 2 * illumination)
  const crescent = illumination < 0.5
  // Lit half-disc on the lit side, closed by the terminator (an ellipse).
  const d = waxing
    ? `M${c} ${c - r}A${r} ${r} 0 0 1 ${c} ${c + r}A${rx} ${r} 0 0 ${crescent ? 0 : 1} ${c} ${c - r}Z`
    : `M${c} ${c - r}A${r} ${r} 0 0 0 ${c} ${c + r}A${rx} ${r} 0 0 ${crescent ? 1 : 0} ${c} ${c - r}Z`
  return (
    <svg class="moon-icon" viewBox="0 0 52 52" width="56" height="56" aria-hidden="true">
      <circle cx={c} cy={c} r={r} class="moon-dark" />
      <path d={d} class="moon-lit" />
    </svg>
  )
}

function MoonCard({ at }: { at: number }) {
  const { place, settings } = useStore()
  if (!place) return null
  const tz = zoneOf(place)
  const m = moon(at, place.latitude, place.longitude)
  const s = settings.hijriAdvancesAtMaghrib ? schedule(at, place, settings) : null
  const h = hijriDate(at, tz, settings.hijriOffset, s ? timeOf(s, 'maghrib') : null)
  return (
    <div class="card pad moon-card">
      <MoonIcon illumination={m.illumination} waxing={m.isWaxing} />
      <div>
        <h2>{t(MOON_PHASE_TITLES[m.phase])}</h2>
        <p>{tf('%@ lit · %@ days old', percent(m.illumination), formatNumber(m.age, 1))}</p>
        <p class="small muted">{m.position.altitude > 0 ? tf('Up now: %.0f° high, %@', m.position.altitude, t(cardinal(m.position.azimuth))) : t('Below the horizon')}</p>
        <p class="small muted">{tf('%@ · day %lld of the lunar month', `${formatNumber(h.day)} ${t(HIJRI_MONTHS[h.month - 1] ?? '')}`, h.day)}</p>
      </div>
    </div>
  )
}

function SunFacts({ data }: { data: DialData }) {
  const { place, settings } = useStore()
  if (!place) return null
  const tz = zoneOf(place)
  // On estimated days (near polar day and night) the schedule's times are not the sun's; use the sun's own.
  const real = data.schedule.estimate ? sunCrossings(data.start, data.end, place.latitude, place.longitude) : null
  const sunrise = real ? real.rise : timeOf(data.schedule, 'sunrise')
  // The real sunset, not Maghrib (Shia Maghrib comes minutes later; Maghrib can also be adjusted).
  const sunset = real ? real.set : data.schedule.sunset ?? timeOf(data.schedule, 'maghrib')
  const shadow = shadowRatio(data.noon.position.altitude)
  const at = (moment: number) => {
    const az = sunPosition(moment, place.latitude, place.longitude).azimuth
    return `${time(moment, tz)} · ${formatNumber(az, 0)}° ${t(cardinal(az))}`
  }
  const duration = (seconds: number) => {
    const minutes = Math.max(0, Math.ceil(seconds / 60))
    return minutes >= 60 ? tf('%d h %02d min', Math.floor(minutes / 60), minutes % 60) : tf('%lld min', minutes)
  }
  const rows: [string, string][] = [
    [t('Sunrise'), sunrise !== null ? at(sunrise) : '—'],
    [t('Zenith'), `${time(data.noon.date, tz)} · ${tf('%.1f° high', data.noon.position.altitude)}`],
    [t('Sunset'), sunset !== null ? at(sunset) : '—'],
    ...(sunrise !== null && sunset !== null && sunset > sunrise ? [[t('Daylight'), duration(sunset - sunrise)] as [string, string]] : []),
    [t('Noon shadow'), shadow !== null ? tf('%.2f× height (Asr at %.2f×)', shadow, shadow + (settings.asrMethod === 'hanafi' ? 2 : 1)) : '—'],
  ]
  return (
    <dl class="card pad sun-facts">
      {rows.map(([k, v]) => <div key={k}><dt class="muted">{k}</dt><dd><bdi>{v}</bdi></dd></div>)}
    </dl>
  )
}
