import { useEffect, useState } from 'preact/hooks'
import { moment } from '../core/calculator'
import type { PrayerKind } from '../core/settings'
import { deviceLanguage, loadLanguage, t, tf } from '../i18n'
import { ASR_TITLES, HIGH_LATITUDE_TITLES, METHOD_TITLES } from '../labels'
import { AlertWatcher } from './AlertWatcher'
import { type State, useNow, useStore } from '../store'
import { Onboarding } from './Onboarding'
import { Qibla } from './Qibla'
import { Guides } from './Guides'
import { PlayerBar, Quran } from './Quran'
import { Settings } from './Settings'
import { Today } from './Today'

type Tab = 'today' | 'qibla' | 'quran' | 'guides' | 'settings'
// Icons drawn after the Mac sidebar's SF Symbols (sun.horizon, location.north.line, text.book.closed, book, gearshape).
const ICONS: Record<Tab, string> = {
  today: 'M3 17h18M6.5 17a5.5 5.5 0 0 1 11 0M12 6.5v2.5M5.3 9.3l1.6 1.6M18.7 9.3l-1.6 1.6M7 20.5h10',
  qibla: 'M12 3l3.5 15L12 15.5L8.5 18zM5 21h14',
  quran: 'M5 4.5h10.5a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h10.5M9 8.5h6',
  guides: 'M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5c2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5V19',
  settings: 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3a1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5a1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8a1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1a1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5a1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z',
}
const LABELS: Record<Tab, string> = { today: 'Today', qibla: 'Qibla', quran: 'Quran', guides: 'Guides', settings: 'Settings' }
/** The sidebar's list, in the Mac app's order; Settings sits at its foot, as on the Mac. */
const MAIN: Tab[] = ['today', 'qibla', 'quran', 'guides']

// #today, #qibla, #settings, #guides, #guides/<guide>, #guides/<guide>/<item>
const route = () => location.hash.replace(/^#/, '').split('/').map(decodeURIComponent)
const tabFromHash = (): Tab => {
  const h = route()[0]
  return h === 'qibla' || h === 'settings' || h === 'guides' || h === 'quran' ? h : 'today'
}

/** The line under the place in the Mac sidebar (AppModel.methodSummary). */
function methodSummary(state: State): string {
  const s = state.settings
  const parts = [s.method === 'isna' ? t('ISNA') : t(METHOD_TITLES[s.method][0]), tf('%@ Asr', t(ASR_TITLES[s.asrMethod][0]))]
  if (state.place && (Math.abs(state.place.latitude) > 48 || s.highLatitude !== 'automatic')) {
    parts.push(s.highLatitude === 'automatic' ? t('1/7 night rule') : t(HIGH_LATITUDE_TITLES[s.highLatitude][0]))
  }
  return parts.join(' · ')
}

/**
 * The page background, as on the Mac: the sky of the part of the day that the current time marker begins
 * (Theme.sky). The Quran, the guides and Settings sit on the plain night colour, as their Mac screens do
 * not use a sky.
 */
function useSky(state: State, tab: Tab): PrayerKind | 'night' {
  const now = useNow(30_000)
  if (!state.onboarded || !state.place) return 'fajr' // the Mac's first-launch screens use the Fajr sky
  if (tab !== 'today' && tab !== 'qibla') return 'night'
  return moment(now, state.place, state.settings)?.current.kind ?? 'isha'
}

export function App() {
  const state = useStore()
  // The language whose strings are loaded; a change re-renders every screen once its strings arrive.
  const [loaded, setLoaded] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>(tabFromHash())
  const [path, setPath] = useState(route())
  const lang = state.language ?? deviceLanguage()
  const sky = useSky(state, tab)

  useEffect(() => {
    let live = true
    loadLanguage(lang).then(() => live && setLoaded(lang))
    return () => { live = false }
  }, [lang])
  useEffect(() => {
    const on = () => { setTab(tabFromHash()); setPath(route()) }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  useEffect(() => { document.documentElement.dataset.sky = sky }, [sky])

  if (loaded === null) return null
  if (!state.onboarded || !state.place) return <main class="app solo"><Onboarding /></main>

  const link = (id: Tab) => (
    <a key={id} href={`#${id}`} class={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[id]} /></svg>
      <span>{t(LABELS[id])}</span>
    </a>
  )

  return (
    <div class="shell">
      {state.alerts && <AlertWatcher />}
      <nav class="sidebar" aria-label="Urooj">
        <div class="brand"><img src="./icons/icon-192.png" alt="" width="28" height="28" />Urooj</div>
        <div class="list">{MAIN.map(link)}</div>
        <div class="foot">
          <p class="where">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 7.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5" /></svg>
            <span>{state.place.name || t('Current location')}</span>
          </p>
          <p class="method">{methodSummary(state)}</p>
          {link('settings')}
        </div>
      </nav>
      <div class="app">
        <main>{tab === 'today' ? <Today /> : tab === 'qibla' ? <Qibla /> : tab === 'quran' ? <Quran surah={path[1]} ayah={path[2]} /> : tab === 'guides' ? <Guides file={path[1]} item={path[2]} /> : <Settings />}</main>
      </div>
      <PlayerBar />
      <nav class="tabs" aria-label="Urooj">{[...MAIN, 'settings' as Tab].map(link)}</nav>
    </div>
  )
}
