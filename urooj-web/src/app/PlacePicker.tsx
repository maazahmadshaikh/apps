import { useEffect, useRef, useState } from 'preact/hooks'
import { type City, locate, placeFromCity, searchCities } from '../places'
import { t } from '../i18n'
import type { Place } from '../store'

export function PlacePicker({ onPick }: { onPick: (p: Place) => void }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<City[]>([])
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const seq = useRef(0)
  // Raised when a city is chosen or the picker closes: a location that arrives later must not replace that choice.
  const asked = useRef(0)
  useEffect(() => () => void asked.current++, [])

  useEffect(() => {
    const n = ++seq.current
    if (!query.trim()) return setResults([])
    const id = setTimeout(() => {
      searchCities(query).then((r) => n === seq.current && setResults(r)).catch(() => n === seq.current && setResults([]))
    }, 150)
    return () => clearTimeout(id)
  }, [query])

  const useMine = async () => {
    const n = ++asked.current
    setBusy(true)
    setFailed(false)
    const found = await locate().catch(() => null)
    if (n !== asked.current) return
    setBusy(false)
    if (found) onPick(found)
    else setFailed(true)
  }

  return (
    <div class="picker">
      <button type="button" class="primary" onClick={useMine} disabled={busy}>{t('Use my location')}</button>
      {failed && <p class="muted small">{t('Choose a city instead')}</p>}
      <label class="search">
        <span class="visually-hidden">{t('Choose a city')}</span>
        <input type="search" placeholder={t('Choose a city')} value={query} onInput={(e) => setQuery((e.target as HTMLInputElement).value)} autocomplete="off" />
      </label>
      {results.length > 0 && (
        <ul class="card results">
          {results.map((c) => (
            <li key={`${c.name}|${c.latitude}|${c.longitude}`}>
              <button type="button" onClick={() => { asked.current++; setBusy(false); onPick(placeFromCity(c)) }}>
                <strong>{c.name}</strong>
                <span class="muted small">{[c.region, c.country].filter(Boolean).join(', ')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
