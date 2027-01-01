import { useEffect } from 'preact/hooks'
import { isDesktop } from '../desktop'
import { movedPlace } from '../places'
import { getState, update } from '../store'

/**
 * Keeps a place that follows the device up to date: when Urooj opens, and when it comes back to the front. The Windows
 * app sends alerts from the tray for weeks without its window, so there it also looks while hidden: every half hour, and
 * when the computer wakes up (src-tauri/src/main.rs).
 */
export function PlaceWatcher() {
  useEffect(() => {
    let last = 0
    const check = async () => {
      const { place } = getState()
      if ((document.hidden && !isDesktop) || !place?.followsDevice || Date.now() - last < 60_000) return
      last = Date.now()
      const moved = await movedPlace(place)
      // Another place may have been chosen meanwhile.
      if (moved && getState().place?.followsDevice) update({ place: moved })
    }
    void check()
    document.addEventListener('visibilitychange', check)
    addEventListener('urooj-awake', check)
    const id = isDesktop ? setInterval(check, 30 * 60_000) : undefined
    return () => {
      document.removeEventListener('visibilitychange', check)
      removeEventListener('urooj-awake', check)
      clearInterval(id)
    }
  }, [])
  return null
}
