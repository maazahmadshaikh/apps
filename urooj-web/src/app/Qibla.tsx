import { useEffect, useState } from 'preact/hooks'
import { cardinal, qiblaBearing, qiblaDistanceKm } from '../core/calculator'
import { formatNumber, t, tf } from '../i18n'
import { useStore } from '../store'

/** Compass heading from the device's orientation sensor, where it has one (phones, some tablets). */
function useHeading(): number | null {
  const [heading, setHeading] = useState<number | null>(null)
  useEffect(() => {
    const onAbsolute = (e: DeviceOrientationEvent) => {
      if (e.alpha !== null) setHeading((360 - e.alpha) % 360)
    }
    const onWebkit = (e: DeviceOrientationEvent & { webkitCompassHeading?: number }) => {
      if (typeof e.webkitCompassHeading === 'number') setHeading(e.webkitCompassHeading)
    }
    window.addEventListener('deviceorientationabsolute' as 'deviceorientation', onAbsolute)
    window.addEventListener('deviceorientation', onWebkit)
    return () => {
      window.removeEventListener('deviceorientationabsolute' as 'deviceorientation', onAbsolute)
      window.removeEventListener('deviceorientation', onWebkit)
    }
  }, [])
  return heading
}

export function Qibla() {
  const { place, settings } = useStore()
  const heading = useHeading()
  if (!place) return null
  const bearing = qiblaBearing(place, settings.qiblaMethod)
  const km = qiblaDistanceKm(place)
  const dial = heading === null ? 0 : -heading
  const facing = heading !== null && Math.abs(((bearing - heading + 540) % 360) - 180) < 3

  return (
    <section class="qibla">
      <header class="veil">
        <h1 class="serif">{t('Qibla')}</h1>
        <p class="ar" lang="ar" dir="rtl">القبلة</p>
        <p class="muted">{place.name || t('Current location')}</p>
      </header>
      <div class={`dial${facing ? ' facing' : ''}`} aria-hidden="true">
        <svg viewBox="-110 -110 220 220" style={{ transform: `rotate(${dial}deg)` }}>
          <circle r="100" class="ring" />
          {Array.from({ length: 72 }, (_, i) => (
            <line key={i} x1="0" y1={-100} x2="0" y2={i % 18 === 0 ? -86 : i % 2 === 0 ? -93 : -96} transform={`rotate(${i * 5})`} class="tick" />
          ))}
          <text y="-70" class="north">{t('N')}</text>
          <g transform={`rotate(${bearing})`}>
            <line x1="0" y1="10" x2="0" y2="-78" class="needle" />
            <path d="M0,-92 l-9,16 h18 z" class="needle-head" />
            <rect x="-7" y="-106" width="14" height="14" rx="2" class="kaaba" />
          </g>
          <circle r="5" class="hub" />
        </svg>
      </div>
      <div class="card info">
      <p class="bearing">{tf('%.1f° from true north (%@)', bearing, t(cardinal(bearing)))}</p>
      <p class="muted">{tf('%@ km to Makkah', formatNumber(Math.round(km)))}</p>
      {heading === null ? (
        <p class="muted small">{tf('This device has no compass. Face %lld° from north.', Math.round(bearing))}</p>
      ) : facing ? (
        <p class="ok">{t('You are facing the Qibla')}</p>
      ) : (
        <p class="muted small">{t('Directions come from the compass; keep away from metal and magnets.')}</p>
      )}
      </div>
    </section>
  )
}
