import { useEffect, useState } from 'preact/hooks'
import { deviceLanguage, loadLanguage, t } from '../i18n'
import { AlertWatcher } from './AlertWatcher'
import { useStore } from '../store'
import { Onboarding } from './Onboarding'
import { Qibla } from './Qibla'
import { Guides } from './Guides'
import { PlayerBar, Quran } from './Quran'
import { Settings } from './Settings'
import { Today } from './Today'

type Tab = 'today' | 'qibla' | 'quran' | 'guides' | 'settings'
const TABS: [Tab, string, string][] = [
  ['today', 'Today', 'M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8'],
  ['qibla', 'Qibla', 'M12 2l3 9l-3 11l-3-11zM12 11v.01'],
  ['quran', 'Quran', 'M12 7c-2.5-2-5.5-2.5-8-2v13c2.5-.5 5.5 0 8 2c2.5-2 5.5-2.5 8-2V5c-2.5-.5-5.5 0-8 2zM12 7v13'],
  ['guides', 'Guides', 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01'],
  ['settings', 'Settings', 'M4 6h16M4 12h16M4 18h16M8 4v4M16 10v4M10 16v4'],
]

// #today, #qibla, #settings, #guides, #guides/<guide>, #guides/<guide>/<item>
const route = () => location.hash.replace(/^#/, '').split('/').map(decodeURIComponent)
const tabFromHash = (): Tab => {
  const h = route()[0]
  return h === 'qibla' || h === 'settings' || h === 'guides' || h === 'quran' ? h : 'today'
}

export function App() {
  const state = useStore()
  // The language whose strings are loaded; a change re-renders every screen once its strings arrive.
  const [loaded, setLoaded] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>(tabFromHash())
  const [path, setPath] = useState(route())
  const lang = state.language ?? deviceLanguage()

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

  if (loaded === null) return null
  if (!state.onboarded || !state.place) return <main class="app"><Onboarding /></main>

  return (
    <div class="app">
      {state.alerts && <AlertWatcher />}
      <main>{tab === 'today' ? <Today /> : tab === 'qibla' ? <Qibla /> : tab === 'quran' ? <Quran surah={path[1]} ayah={path[2]} /> : tab === 'guides' ? <Guides file={path[1]} item={path[2]} /> : <Settings />}</main>
      <PlayerBar />
      <nav class="tabs" aria-label="Urooj">
        {TABS.map(([id, label, icon]) => (
          <a key={id} href={`#${id}`} class={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>
            <span>{t(label)}</span>
          </a>
        ))}
      </nav>
    </div>
  )
}
