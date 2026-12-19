import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { arabicDigits } from '../core/hijri'
import { language, t, tf } from '../i18n'
import { type Reciter, RECITERS, hasTimings, surahName, isPlayingAyah, pause, play, setContinueToNext, setReciter, setSurahNames, stop, usePlayer } from '../quran/audio'
import {
  type AyahRef, type SurahInfo, SOURCES, TANZIL_URL, filterSurahs, isArabicScript, isMissingReference, juzOf,
  quranEncBrowseURL, searchAyahs, searchesAyahs, showsBasmalaHeader, splitBasmala, typedReference,
} from '../quran/data'
import { type Quran as QuranData, isBookmarked, lastRead, setLastRead, toggleBookmark, useBookmarks, useQuran } from '../quran/load'

const surahHref = (s: number, a?: number) => `#quran/${s}${a ? `/${a}` : ''}`
const reciterLabel = (r: Reciter) => `${r.name}${r.taraweeh ? ` · ${t('Taraweeh')}${r.year ? ` ${r.year}` : ''}` : ''}`

function Loading({ quran, retry }: { quran: 'failed' | null; retry: () => void }) {
  if (quran === null) return <p class="muted">{t('Loading the Quran…')}</p>
  return (
    <div class="card pad">
      <p>{t('The Quran text could not be loaded.')}</p>
      <button type="button" onClick={retry}>{t('Try again')}</button>
    </div>
  )
}

export function Quran({ surah, ayah }: { surah?: string; ayah?: string }) {
  const { quran, retry } = useQuran()
  if (!quran || quran === 'failed') return <section class="quran"><h1>{t('Quran')}</h1><Loading quran={quran} retry={retry} /></section>
  setSurahNames((n) => `${quran.meta.surahs[n - 1]!.transliteration} · ${quran.meta.surahs[n - 1]!.arabicName}`)
  const n = Number(surah)
  if (Number.isInteger(n) && n >= 1 && n <= 114) return <Reader quran={quran} surah={n} target={Number(ayah) || null} />
  return <Home quran={quran} />
}

function SurahRow({ s }: { s: SurahInfo }) {
  return (
    <li>
      <a href={surahHref(s.number)} class="surah-row">
        <span class="num">{s.number}</span>
        <span class="names">
          <strong>{s.transliteration}</strong>
          <span class="muted small">
            {language() === 'en' ? `${s.englishName} · ` : ''}{t(s.isMeccan ? 'Meccan' : 'Medinan')} · {tf('Ayahs: %lld', s.ayahCount)}
          </span>
        </span>
        <span class="ar-name" lang="ar" dir="rtl">{s.arabicName}</span>
      </a>
    </li>
  )
}

function Home({ quran }: { quran: QuranData }) {
  const [query, setQuery] = useState('')
  const [view, setView] = useState<'surahs' | 'juz' | 'bookmarks'>('surahs')
  const marks = useBookmarks()
  const last = lastRead()
  const q = query.trim()
  const ref = typedReference(q)
  const surahs = q ? filterSurahs(quran.meta.surahs, q) : quran.meta.surahs
  const ayahs = useMemo(() => {
    if (!searchesAyahs(q)) return []
    return searchAyahs(isArabicScript(q) ? quran.arabicIndex() : quran.englishIndex(), q, 50)
  }, [q])
  const name = (r: AyahRef) => quran.meta.surahs[r.surah - 1]!.transliteration

  return (
    <section class="quran">
      <h1>{t('Quran')}</h1>
      <label class="search">
        <span class="visually-hidden">{t('Search surahs and ayahs')}</span>
        <input type="search" placeholder={t('Search surahs and ayahs')} value={query} onInput={(e) => setQuery((e.target as HTMLInputElement).value)} />
      </label>

      {q ? (
        <>
          {ref && <ul class="card links"><li><a href={surahHref(ref.surah, ref.ayah)}><strong>{name(ref)} {ref.surah}:{ref.ayah}</strong></a></li></ul>}
          {isMissingReference(q) && <p class="muted">{t("This ayah doesn't exist")}</p>}
          {surahs.length > 0 && <><h2 class="group">{t('Surahs')}</h2><ul class="card links">{surahs.map((s) => <SurahRow key={s.number} s={s} />)}</ul></>}
          {ayahs.length > 0 && (
            <>
              <h2 class="group">{t('Ayahs')}</h2>
              <ul class="card links">
                {ayahs.map((r) => (
                  <li key={`${r.surah}:${r.ayah}`}>
                    <a href={surahHref(r.surah, r.ayah)}>
                      <strong>{name(r)} {r.surah}:{r.ayah}</strong>
                      <span class="small snippet" lang="en">{quran.english[r.surah - 1]![r.ayah - 1]!.translation}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      ) : (
        <>
          {last && (
            <a class="card continue" href={surahHref(last.surah, last.ayah)}>
              <span class="muted small">{t('Continue reading')}</span>
              <strong>{name(last)} {last.surah}:{last.ayah}</strong>
            </a>
          )}
          <div class="segmented" role="tablist">
            {(['surahs', 'juz', 'bookmarks'] as const).map((v) => (
              <button key={v} type="button" role="tab" aria-selected={view === v} class={view === v ? 'on' : ''} onClick={() => setView(v)}>
                {t(v === 'surahs' ? 'Surahs' : v === 'juz' ? 'Juz' : 'Bookmarks')}
              </button>
            ))}
          </div>
          {view === 'surahs' && <ul class="card links">{quran.meta.surahs.map((s) => <SurahRow key={s.number} s={s} />)}</ul>}
          {view === 'juz' && (
            <ul class="card links">
              {quran.meta.juz.map((j) => (
                <li key={j.number}>
                  <a href={surahHref(j.start.surah, j.start.ayah)}>
                    <strong>{tf('Juz %lld', j.number)}</strong>
                    <span class="muted small">{name(j.start)} {j.start.surah}:{j.start.ayah}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
          {view === 'bookmarks' && (
            marks.length ? (
              <ul class="card links">
                {marks.map((r) => <li key={`${r.surah}:${r.ayah}`}><a href={surahHref(r.surah, r.ayah)}><strong>{name(r)} {r.surah}:{r.ayah}</strong></a></li>)}
              </ul>
            ) : <p class="muted">{t("Click or tap an ayah's number to bookmark it.")}</p>
          )}
          <Credits />
        </>
      )}
    </section>
  )
}

function Reader({ quran, surah, target }: { quran: QuranData; surah: number; target: number | null }) {
  const info = quran.meta.surahs[surah - 1]!
  const ayahs = quran.text.ayahs[surah - 1]!
  const english = quran.english[surah - 1]!
  const split = showsBasmalaHeader(surah) ? splitBasmala(ayahs[0]!) : null
  const player = usePlayer()
  const [menu, setMenu] = useState<number | null>(null)
  const [showTranslation, setShowTranslation] = useState(() => { try { return localStorage.getItem('urooj.web.quran.translation') !== 'off' } catch { return true } })
  const list = useRef<HTMLOListElement>(null)
  useBookmarks()

  // Open at the ayah asked for, or the top.
  useEffect(() => {
    const el = target ? document.getElementById(`ayah-${target}`) : null
    if (el) el.scrollIntoView({ block: 'start' })
    else window.scrollTo(0, 0)
    setMenu(null)
  }, [surah, target])

  // The reading place is the top-most ayah on screen.
  useEffect(() => {
    const seen = new Map<number, boolean>()
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) seen.set(Number((e.target as HTMLElement).dataset.ayah), e.isIntersecting)
      const top = [...seen].filter(([, v]) => v).map(([k]) => k).sort((a, b) => a - b)[0]
      if (top) setLastRead({ surah, ayah: top })
    }, { rootMargin: '-80px 0px -40% 0px' })
    list.current?.querySelectorAll('li[data-ayah]').forEach((li) => io.observe(li))
    return () => io.disconnect()
  }, [surah])

  // Follow the recitation.
  useEffect(() => {
    if (player.surah === surah && player.ayah && player.playing) {
      document.getElementById(`ayah-${player.ayah}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
  }, [player.ayah])

  const thisSurahPlaying = player.surah === surah && player.playing
  return (
    <section class="quran reader">
      <a class="back" href="#quran">
        <svg class="chev" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
        {t('Quran')}
      </a>
      <header class="surah-head">
        <p class="ar-title" lang="ar" dir="rtl">{info.arabicName}</p>
        <h1><bdi dir="ltr">{info.number}. {info.transliteration}</bdi></h1>
        <p class="muted small">
          {language() === 'en' ? `${info.englishName} · ` : ''}{t(info.isMeccan ? 'Meccan' : 'Medinan')} · {tf('Ayahs: %lld', info.ayahCount)} · {tf('Juz %lld', juzOf(quran.meta, { surah, ayah: 1 }))}
        </p>
        <div class="row-buttons">
          <button type="button" class="primary" onClick={() => (thisSurahPlaying ? pause() : play(surah))}>
            {t(thisSurahPlaying ? 'Pause recitation' : 'Play recitation')}
          </button>
          <label class="toggle inline">
            <span>{t('Translation')}</span>
            <input type="checkbox" role="switch" checked={showTranslation} onChange={(e) => {
              const on = (e.target as HTMLInputElement).checked
              setShowTranslation(on)
              try { localStorage.setItem('urooj.web.quran.translation', on ? 'on' : 'off') } catch { /* private window */ }
            }} />
          </label>
        </div>
      </header>
      {split && <p class="basmala" lang="ar" dir="rtl">{split.basmala}</p>}
      <ol class="ayahs" ref={list}>
        {ayahs.map((text, i) => {
          const n = i + 1
          const ref = { surah, ayah: n }
          const shown = n === 1 && split ? split.rest : text
          const tr = english[i]!
          return (
            <li key={n} id={`ayah-${n}`} data-ayah={n} class={isPlayingAyah(player, ref) ? 'current' : ''}>
              <p class="ayah-ar" lang="ar" dir="rtl">
                {shown}{' '}
                <button type="button" class="ayah-num" aria-label={`${surah}:${n}`} aria-expanded={menu === n} onClick={() => setMenu(menu === n ? null : n)}>
                  {'\u06DD'}{arabicDigits(n)}
                </button>
                {isBookmarked(ref) && <span class="mark" aria-label={t('Bookmarked')}>★</span>}
              </p>
              {menu === n && (
                <div class="ayah-menu" role="menu">
                  <button type="button" role="menuitem" onClick={() => { toggleBookmark(ref); setMenu(null) }}>{t(isBookmarked(ref) ? 'Remove bookmark' : 'Add bookmark')}</button>
                  {hasTimings(player.reciter, surah) && <button type="button" role="menuitem" onClick={() => { void play(surah, n); setMenu(null) }}>{t('Play from this ayah')}</button>}
                </div>
              )}
              {showTranslation && (
                <div class="ayah-en" lang="en" dir="ltr">
                  <p><span class="muted small">{surah}:{n}</span> {tr.translation}</p>
                  {tr.footnotes && <details><summary class="muted small">{t('Notes')}</summary><p class="small muted footnotes">{tr.footnotes}</p></details>}
                </div>
              )}
            </li>
          )
        })}
      </ol>
      <nav class="surah-nav">
        {surah > 1 && <a href={surahHref(surah - 1)}>{t('Previous surah')}</a>}
        {surah < 114 && <a href={surahHref(surah + 1)}>{t('Next surah')}</a>}
      </nav>
    </section>
  )
}

/** The bar that controls the recitation from any screen. */
export function PlayerBar() {
  const p = usePlayer()
  if (!p.surah) return null
  return (
    <div class="player" role="region" aria-label={t('Recitations')}>
      <button type="button" class="play" onClick={() => (p.playing ? pause() : play(p.surah!))} aria-label={t(p.playing ? 'Pause' : 'Play')}>
        {p.playing ? '❚❚' : '▶'}
      </button>
      <a class="what" href={surahHref(p.surah, p.ayah ?? undefined)}>
        <strong><bdi>{surahName(p.surah)}</bdi> <bdi dir="ltr">{p.surah}{p.ayah ? `:${p.ayah}` : ''}</bdi></strong>
        <select aria-label={t('Reciter')} value={p.reciter.id} onClick={(e) => e.preventDefault()} onChange={(e) => setReciter(Number((e.target as HTMLSelectElement).value))}>
          {RECITERS.map((r) => <option key={r.id} value={r.id}>{reciterLabel(r)}</option>)}
        </select>
      </a>
      <button type="button" class="close" onClick={stop} aria-label={t('Close')}>✕</button>
      {p.failed && <p class="small warn">{t("The recitation couldn't be loaded. Check your connection and try again.")}</p>}
    </div>
  )
}

export function Credits() {
  const p = usePlayer()
  const e = SOURCES.englishSaheeh
  return (
    <details class="card pad credits">
      <summary>{t('About')}</summary>
      <p class="small"><strong>{t('Quran text')}:</strong> Tanzil Quran Text (Uthmani, Version 1.1), CC BY 3.0, <a href={TANZIL_URL} rel="noopener">tanzil.net</a></p>
      <p class="small"><strong>{t('Translation')}:</strong> {e.title}. {e.issuer} {e.version}, <a href={quranEncBrowseURL(e.key)} rel="noopener">QuranEnc.com</a> · <a href={quranEncBrowseURL(e.key)} rel="noopener">{t('Report an error in the translation')}</a></p>
      <p class="small"><strong>{t('Recitations')}:</strong> {t('Recitations come from mp3quran.net, which lets anyone share its recordings. Urooj plays them unchanged.')} {t('Taraweeh recordings come from QuranicAudio.com (Quran Foundation). Urooj plays them unchanged.')}</p>
      <p class="small muted">Amiri Quran font, SIL Open Font License 1.1 (<a href="./fonts/AmiriQuran-OFL.txt">licence</a>)</p>
      <label class="toggle">
        <span>{t('Continue to the next surah')}</span>
        <input type="checkbox" role="switch" checked={p.continueToNext} onChange={(e) => setContinueToNext((e.target as HTMLInputElement).checked)} />
      </label>
    </details>
  )
}
