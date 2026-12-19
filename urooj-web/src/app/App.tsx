import { useEffect, useState } from 'preact/hooks'
import { deviceLanguage, loadLanguage, t } from '../i18n'
import { AlertWatcher } from './AlertWatcher'
import { useStore } from '../store'
import { Onboarding } from './Onboarding'
import { Qibla } from './Qibla'
import { Guides } from './Guides'
import { Settings } from './Settings'
import { Today } from './Today'

type Tab = 'today' | 'qibla' | 'guides' | 'settings'
const TABS: [Tab, string, string][] = [
  ['today', 'Today', 'M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8'],
  ['qibla', 'Qibla', 'M12 2l3 9l-3 11l-3-11zM12 11v.01'],
  ['guides', 'Guides', 'M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5V19c-2.5-1-5.5-1-8 .5c-2.5-1.5-5.5-1.5-8-.5zM12 6v13.5'],
  ['settings', 'Settings', 'M4 6h16M4 12h16M4 18h16M8 4v4M16 10v4M10 16v4'],
]

// #today, #qibla, #settings, #guides, #guides/<guide>, #guides/<guide>/<item>
const route = () => location.hash.replace(/^#/, '').split('/').map(decodeURIComponent)
const tabFromHash = (): Tab => {
  const h = route()[0]
  return h === 'qibla' || h === 'settings' || h === 'guides' ? h : 'today'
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
      <main>{tab === 'today' ? <Today /> : tab === 'qibla' ? <Qibla /> : tab === 'guides' ? <Guides file={path[1]} item={path[2]} /> : <Settings />}</main>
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
