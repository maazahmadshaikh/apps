import { useEffect, useRef } from 'preact/hooks'
import { dueTimes, ring } from '../alerts'
import { getState } from '../store'

/**
 * Checks the clock every few seconds while alerts are on. Hidden tabs are throttled by the browser to about once a
 * minute, so an alert can come up to a minute late there; that's the most a page can do without a server.
 */
export function AlertWatcher() {
  const last = useRef(Date.now() / 1000)
  useEffect(() => {
    const check = () => {
      const now = Date.now() / 1000
      const { place, settings, alertSound } = getState()
      if (place) for (const p of dueTimes(last.current, now, place, settings)) void ring(p, place, settings, alertSound)
      last.current = now
    }
    const id = setInterval(check, 5000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return null
}
