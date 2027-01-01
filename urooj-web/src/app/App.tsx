import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { moment } from '../core/calculator'
import type { PrayerKind } from '../core/settings'
import { deviceLanguage, loadLanguage, t, tf } from '../i18n'
import { ASR_TITLES, HIGH_LATITUDE_TITLES, METHOD_TITLES } from '../labels'
import { AlertWatcher } from './AlertWatcher'
import { isDesktop, useDesktopPlan } from '../desktop'
import { type State, useNow, useStore } from '../store'
import { hasUnsaved, onUnsaved } from '../stored'
import { Onboarding } from './Onboarding'
import { Qibla } from './Qibla'
import { Calendar } from './Calendar'
import { BackLink, Guides } from './Guides'
import { More } from './More'
import { PlaceWatcher } from './PlaceWatcher'
import { PlayerBar, Quran } from './Quran'
import { Ramadan } from './Ramadan'
import { Settings } from './Settings'
import { Sun } from './Sun'
import { Today } from './Today'
import { Tracker } from './Tracker'

type Tab = 'today' | 'sun' | 'qibla' | 'tracker' | 'calendar' | 'ramadan' | 'quran' | 'guides' | 'settings' | 'more'
// Icons drawn after the apps' SF Symbols (sun.horizon, sun.max, location.north.line, moon.haze, checkmark.seal, text.book.closed, book,
// gearshape, square.grid.2x2, moon.stars).
const ICONS: Record<Tab, string> = {
  sun: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8',
  tracker: 'M12 2.8l2.4 1.6l2.9.1l1 2.7l2.3 1.8l-.8 2.8l.8 2.8l-2.3 1.8l-1 2.7l-2.9.1L12 21.2l-2.4-1.6l-2.9-.1l-1-2.7l-2.3-1.8l.8-2.8l-.8-2.8l2.3-1.8l1-2.7l2.9-.1zM8.5 12.2l2.4 2.4l4.6-4.6',
  calendar: 'M12.5 4a7.5 7.5 0 1 0 7 10.5A6.5 6.5 0 0 1 12.5 4zM17.5 3v3M16 4.5h3M20.5 8.5v2M19.5 9.5h2',
  ramadan: 'M13.5 3a6 6 0 1 0 5.5 8.2A4.8 4.8 0 0 1 13.5 3zM3 16.5h18M5 19.5h14M8 22.5h8',
  more: 'M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM13.5 13.5h6v6h-6z',
  today: 'M3 17h18M6.5 17a5.5 5.5 0 0 1 11 0M12 6.5v2.5M5.3 9.3l1.6 1.6M18.7 9.3l-1.6 1.6M7 20.5h10',
  qibla: 'M12 3l3.5 15L12 15.5L8.5 18zM5 21h14',
  quran: 'M5 4.5h10.5a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h10.5M9 8.5h6',
  guides: 'M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5c2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5V19',
  settings: 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3a1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5a1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8a1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1a1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5a1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z',
}
const LABELS: Record<Tab, string> = { today: 'Today', sun: 'Sun', qibla: 'Qibla', tracker: 'Tracker', calendar: 'Calendar', ramadan: 'Ramadan', quran: 'Quran', guides: 'Guides', settings: 'Settings', more: 'More' }
/** The sidebar's list, in the Mac app's order; Settings sits at its foot, as on the Mac. */
const MAIN: Tab[] = ['today', 'sun', 'qibla', 'tracker', 'calendar', 'ramadan', 'quran', 'guides']
/** The tab bar on narrow screens keeps to five, as on iPhone; the rest are under More (the apps' MoreView). */
const TABS: Tab[] = ['today', 'qibla', 'quran', 'more', 'settings']
const IN_MORE: Tab[] = MAIN.filter((id) => !TABS.includes(id))

// #today, #qibla, #ramadan, #settings, #more, #guides, #guides/<guide>, #guides/<guide>/<item>, #quran/…
const route = () => location.hash.replace(/^#/, '').split('/').map((part) => {
  try {
    return decodeURIComponent(part)
  } catch {
    return '' // a damaged link
  }
})
const tabFromHash = (): Tab => {
  const h = route()[0] as Tab
  return Object.hasOwn(LABELS, h) ? h : 'today'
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
  // The Hijri calendar sits on the Maghrib sky, as on the Mac (MacPage(sky: .maghrib)).
  if (tab === 'calendar') return 'maghrib'
  // The tracker sits on the Isha sky (MacPage(sky: .isha)).
  if (tab === 'tracker') return 'isha'
  if (tab !== 'today' && tab !== 'qibla' && tab !== 'sun' && tab !== 'more') return 'night'
  return moment(now, state.place, state.settings)?.current.kind ?? 'isha'
}

/** Says so when the browser refuses to save: a prayer marked now would be gone at the next visit. */
function SaveWarning() {
  const [, setTick] = useState(0)
  useEffect(() => onUnsaved(() => setTick((n) => n + 1)), [])
  return <div class="unsaved" role="status">{hasUnsaved() && <p>{t("This browser couldn't save your changes. They will be lost when you close Urooj.")}</p>}</div>
}

export function App() {
  const state = useStore()
  // The language whose strings are loaded; a change re-renders every screen once its strings arrive.
  const [loaded, setLoaded] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>(tabFromHash())
  const [path, setPath] = useState(route())
  const lang = state.language ?? deviceLanguage()
  const sky = useSky(state, tab)
  useDesktopPlan(state, loaded)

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
  // A link opens its page at the top; Back and Forward keep the place the browser restores.
  const followed = useRef(false)
  useEffect(() => {
    const on = (e: MouseEvent) => {
      const href = (e.target as Element | null)?.closest?.('a[href^="#"]')?.getAttribute('href')
      if (href && href !== location.hash) followed.current = true
    }
    addEventListener('click', on)
    return () => removeEventListener('click', on)
  }, [])
  // Before the page's own effects, which may scroll to today's row or an ayah.
  useLayoutEffect(() => {
    if (followed.current) scrollTo(0, 0)
    followed.current = false
  }, [path])
  useEffect(() => { document.documentElement.dataset.sky = sky }, [sky])

  if (loaded === null) return null
  if (!state.onboarded || !state.place) return <main class="app solo"><Onboarding /></main>

  // On the tab bar, More stays lit while one of its pages is open.
  const moreLink = () => (
    <a key="more" href="#more" class="on">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS.more} /></svg>
      <span>{t(LABELS.more)}</span>
    </a>
  )
  const link = (id: Tab) => (
    <a key={id} href={`#${id}`} class={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[id]} /></svg>
      <span>{t(LABELS[id])}</span>
    </a>
  )

  return (
    <div class="shell">
      {state.alerts && !isDesktop && <AlertWatcher />}
      <PlaceWatcher />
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
        <SaveWarning />
        {/* The tab bar has no place for these pages, so narrow screens get a way back to More. */}
        {IN_MORE.includes(tab) && !(tab === 'guides' && path[1]) && <div class="to-more"><BackLink href="#more" label={t(LABELS.more)} /></div>}
        <main>{tab === 'today' ? <Today /> : tab === 'qibla' ? <Qibla /> : tab === 'sun' ? <Sun /> : tab === 'tracker' ? <Tracker /> : tab === 'calendar' ? <Calendar /> : tab === 'ramadan' ? <Ramadan /> : tab === 'quran' ? <Quran surah={path[1]} ayah={path[2]} /> : tab === 'guides' ? <Guides file={path[1]} item={path[2]} /> : tab === 'more' ? <More /> : <Settings />}</main>
      </div>
      <PlayerBar />
      <nav class="tabs" aria-label="Urooj">{TABS.map((id) => id === 'more' && IN_MORE.includes(tab) ? moreLink() : link(id))}</nav>
    </div>
  )
}
