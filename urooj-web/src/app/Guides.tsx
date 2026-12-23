import { useEffect, useState } from 'preact/hooks'
import {
  type Guide, type GuideFile, type GuideItem, type Hit, type Reference, guideFiles, guideLanguage, guideTitle, isGuideFile,
  loadGuide, orderedPositions, searchGuides,
} from '../guides'
import { isRightToLeft, t, tf } from '../i18n'
import { update, useStore } from '../store'
import { MaroofNote } from './Maroof'

const RAKAH_NAMES: Record<string, string> = {
  fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha', jumuah: 'Jumuʿah', witr: 'Witr',
  night: 'Tahajjud (night prayer)',
}

// The apps' GuideKind titles and symbols (drop, book, airplane; a globe for high latitudes, as Today has the horizon), so the tiles need no guide text loaded.
const DROP = 'M12 3.5c3.2 4 6 7.2 6 10.6a6 6 0 0 1-12 0c0-3.4 2.8-6.6 6-10.6zM9 14.5a3 3 0 0 0 2.5 2.8'
const BOOK = 'M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5c2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5V19'
const PLANE = 'M10.5 13.5L3.5 11l1.3-1.3l7 .6l4.7-4.7c1-1 2.7-1.5 3.4-.8s.2 2.4-.8 3.4l-4.7 4.7l.6 7l-1.3 1.3l-2.5-7l-3.2 3.2l.3 2.3l-1 1l-1.5-3l-3-1.5l1-1l2.3.3z'
const GLOBE = 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9s1.3-6.4 3.8-9'
const TILES: Record<GuideFile, [title: string, icon: string]> = {
  wudu_guide: ['Wudu and Tayammum', DROP],
  sunnah_guide: ['Sunnah of Prayer', BOOK],
  travel_guide: ['Prayer While Travelling', PLANE],
  high_latitude_guide: ['Prayer at High Latitudes', GLOBE],
  shia_wudu_guide: ['Wudu and Tayammum', DROP],
  shia_prayer_guide: ['The Prayer in Jaʿfari Practice', BOOK],
  shia_travel_guide: ['Prayer While Travelling', PLANE],
  shia_high_latitude_guide: ['Prayer at High Latitudes', GLOBE],
}

/** Loads the given guides in the guide language; null while loading, 'failed' if any can't be fetched. */
function useGuides(files: readonly GuideFile[]) {
  const [state, setState] = useState<{ key: string; guides: { file: GuideFile; guide: Guide }[] | 'failed' } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const key = `${guideLanguage()}|${files.join(',')}|${attempt}`
  useEffect(() => {
    let live = true
    Promise.all(files.map((file) => loadGuide(file).then((guide) => ({ file, guide }))))
      .then((guides) => live && setState({ key, guides }))
      .catch(() => live && setState({ key, guides: 'failed' }))
    return () => { live = false }
  }, [key])
  return { guides: state?.key === key ? state.guides : null, retry: () => setAttempt((n) => n + 1) }
}

/** Guide text is in the guide language, which can differ from the interface (English fallback). */
function GuideText({ children }: { children: preact.ComponentChildren }) {
  const lang = guideLanguage()
  return <div lang={lang} dir={isRightToLeft(lang) ? 'rtl' : 'ltr'}>{children}</div>
}

function Failed({ retry }: { retry: () => void }) {
  return (
    <div class="card">
      <p><strong>{t('Guide unavailable')}</strong></p>
      <p class="muted small">{t("The guide's content couldn't be loaded.")}</p>
      <button type="button" onClick={retry}>{t('Try again')}</button>
    </div>
  )
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <a class="back" href={href}>
      <svg class="chev" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
      {label}
    </a>
  )
}

/** One tile per guide, on the Guides page and on More. */
export function GuideTiles({ files }: { files: readonly GuideFile[] }) {
  return (
    <ul class="guide-tiles">
      {files.map((file) => (
        <li key={file}>
          <a class="card" href={`#guides/${file}`}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={TILES[file][1]} /></svg>
            <span>{t(TILES[file][0])}</span>
          </a>
        </li>
      ))}
    </ul>
  )
}

export function Guides({ file, item }: { file?: string; item?: string }) {
  if (file && isGuideFile(file)) return item ? <ItemView file={file} id={item} /> : <GuideView file={file} />
  return <GuideList />
}

function GuideList() {
  const { settings, guidesOther } = useStore()
  const { own, other } = guideFiles(settings.tradition, guidesOther)
  const { guides, retry } = useGuides([...own, ...other])
  const [query, setQuery] = useState('')
  const shia = settings.tradition === 'shia'
  const hits: Hit[] = guides && guides !== 'failed' ? searchGuides(query, guides) : []

  return (
    <section class="guides">
      <h1>{t('Guides')}</h1>
      <label class="search">
        <span class="visually-hidden">{t('Search')}</span>
        <input type="search" placeholder={t('Search')} value={query} onInput={(e) => setQuery((e.target as HTMLInputElement).value)} />
      </label>
      {guides === 'failed' && <Failed retry={retry} />}
      {query.trim() ? (
        hits.length ? (
          <ul class="card links">
            {hits.map((h) => (
              <li key={`${h.file}/${h.item.id}`}>
                <a href={`#guides/${h.file}/${encodeURIComponent(h.item.id)}`}>
                  <GuideText>
                    <strong>{h.item.title}</strong>
                    <span class="muted small">{guideTitle(h.guide, t)} · {h.section.title}</span>
                  </GuideText>
                </a>
              </li>
            ))}
          </ul>
        ) : guides && <p class="muted">{t("The guides don't cover this yet")}</p>
      ) : (
        <>
          <h2 class="group">{t(shia ? 'Shia guides' : 'Sunni guides')}</h2>
          <GuideTiles files={own} />
          {other.length > 0 && <h2 class="group">{t(shia ? 'Sunni guides' : 'Shia guides')}</h2>}
          {other.length > 0 && <GuideTiles files={other} />}
          <label class="toggle card">
            <span>{t(shia ? 'Include Sunni guides' : 'Include Shia guides')}</span>
            <input type="checkbox" role="switch" checked={guidesOther} onChange={(e) => update({ guidesOther: (e.target as HTMLInputElement).checked })} />
          </label>
          <MaroofNote />
        </>
      )}
    </section>
  )
}

function GuideView({ file }: { file: GuideFile }) {
  const { guides, retry } = useGuides([file])
  if (guides === 'failed') return <section class="guides"><BackLink href="#guides" label={t('Guides')} /><Failed retry={retry} /></section>
  const guide = guides?.[0]?.guide
  if (!guide) return null
  return (
    <section class="guides">
      <BackLink href="#guides" label={t('Guides')} />
      <GuideText>
        <h1>{guideTitle(guide, t)}</h1>
        <p class="muted small">{guide.disclaimer}</p>
        {guide.sections.map((s) => (
          <div key={s.id} class="guide-section">
            <h2 class="group">{s.title}</h2>
            {s.intro && <p class="small">{s.intro}</p>}
            {s.prayers && (
              <div class="card">
                <table class="rakahs">
                  <thead><tr><th /><th>{t('Sunnah before')}</th><th>{t('Farḍ')}</th><th>{t('Sunnah after')}</th></tr></thead>
                  <tbody>
                    {s.prayers.map((r) => (
                      <tr key={r.prayer}>
                        <th scope="row">{t(RAKAH_NAMES[r.prayer] ?? r.prayer)}</th>
                        <td>{r.sunnahBefore || '–'}</td><td>{r.fard || '–'}</td><td>{r.sunnahAfter || '–'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {s.prayers.map((r) => r.notes && <p key={r.prayer} class="small"><strong>{t(RAKAH_NAMES[r.prayer] ?? r.prayer)}:</strong> {r.notes}</p>)}
              </div>
            )}
            {s.places && (
              <ul class="card plain">
                {s.places.map((p) => (
                  <li key={p.name}><strong>{p.name}</strong> <span class="muted small">{p.region}</span>{p.note && <p class="small">{p.note}</p>}</li>
                ))}
              </ul>
            )}
            {s.items.length > 0 && (
              <ul class="card links">
                {s.items.map((i) => <li key={i.id}><a href={`#guides/${file}/${encodeURIComponent(i.id)}`}>{i.title}</a></li>)}
              </ul>
            )}
          </div>
        ))}
      </GuideText>
    </section>
  )
}

function References({ refs }: { refs: Reference[] }) {
  return (
    <ul class="refs">
      {refs.map((r, i) => (
        <li key={i} class="small" dir="auto">
          <a href={r.url} target="_blank" rel="noopener noreferrer">{r.collection}{r.number ? `, ${r.number}` : ''}</a>
          {r.grade && <span class="muted"> · {r.grade}</span>}
        </li>
      ))}
    </ul>
  )
}

function ItemView({ file, id }: { file: GuideFile; id: string }) {
  const { settings } = useStore()
  const { guides, retry } = useGuides([file])
  if (guides === 'failed') return <section class="guides"><BackLink href={`#guides/${file}`} label={t('Guides')} /><Failed retry={retry} /></section>
  const guide = guides?.[0]?.guide
  if (!guide) return null
  let item: GuideItem | undefined
  for (const s of guide.sections) item ??= s.items.find((i) => i.id === id)
  if (!item) return <section class="guides"><BackLink href={`#guides/${file}`} label={guideTitle(guide, t)} /></section>
  const positions = item.positions ? orderedPositions(item.positions, settings.school) : []

  return (
    <section class="guides item">
      <BackLink href={`#guides/${file}`} label={guideTitle(guide, t)} />
      <GuideText>
        <h1>{item.title}</h1>
        <p>{item.summary}</p>
        {item.arabic && <p class="arabic" lang="ar" dir="rtl">{item.arabic}</p>}
        {item.transliteration && <p class="translit" dir="ltr">{item.transliteration}</p>}
        {item.meaning && <p>{item.meaning}</p>}
        {item.when && <p class="muted small">{item.when}</p>}
        {item.repeat !== undefined && item.repeat > 1 && <p class="muted small">{tf('Repeat %lld times', item.repeat)}</p>}
        {positions.length > 0 && (
          <>
            <h2 class="group">{t('What the schools say')}</h2>
            {positions.map((p, i) => (
              <div key={i} class={`card position${p.schools?.includes(settings.school) ? ' mine' : ''}`}>
                <p><strong>{p.school}</strong>{p.schools?.includes(settings.school) && <span class="badge">{t('Your school')}</span>}</p>
                <p class="small">{p.view}</p>
                {p.references && <References refs={p.references} />}
              </div>
            ))}
          </>
        )}
        {item.differences && (
          <>
            <h2 class="group">{t('Differences between schools')}</h2>
            <p class="small">{item.differences}</p>
          </>
        )}
        {item.references && item.references.length > 0 && (
          <>
            <h2 class="group">{t('References')}</h2>
            <References refs={item.references} />
          </>
        )}
      </GuideText>
    </section>
  )
}
