import { render } from 'preact'
import { App } from './app/App'
import { isDesktop } from './desktop'
import './styles.css'

render(<App />, document.getElementById('app')!)

// Works offline after the first visit (public/sw.js caches the app and its data). The Windows app carries its own files.
if (!isDesktop && 'serviceWorker' in navigator && import.meta.env.PROD) {
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}))
}
