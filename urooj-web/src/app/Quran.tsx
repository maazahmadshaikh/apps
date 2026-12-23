import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { arabicDigits } from '../core/hijri'
import { language, locale, t, tf } from '../i18n'
import {
  type Reciter, OWN_COPIES_CREDIT, OWN_COPIES_URL, RECITERS, YALDOSRY_SITE_NAME, YALDOSRY_URL, canPlayFromAyah, hasSurah, surahName,
  isPlayingAyah, pause, play, setContinueToNext, setReciter, setSurahNames, stop, usePlayer,
} from '../quran/audio'
import {
  type AyahRef, type SurahInfo, TANZIL_URL, filterSurahs, isArabicScript, isMissingReference, juzOf,
  type SearchIndex, type TranslatedAyah, quranEncBrowseURL, searchAyahs, searchesAyahs, showsBasmalaHeader, splitBasmala,
  translationIndex, typedReference,
} from '../quran/data'
import { type Quran as QuranData, isBookmarked, lastRead, setLastRead, toggleBookmark, useBookmarks, useQuran } from '../quran/load'
import {
  type TranslationInfo, DOWNLOADABLE, ENGLISH, availableList, cancel, checkForUpdates, download, downloadableFor, isInstalled,
  isRightToLeftTranslation, loadTranslation, remove, select, selectedInfo, statusOf, updateOf, useTranslations,
} from '../quran/translations'
import { MaroofNote } from './Maroof'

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

/** The translation chosen (or the one for the interface language), its ayahs once loaded, and its search index. */
const indexes = new Map<string, SearchIndex>()
function useSelectedTranslation(quran: QuranData): { info: TranslationInfo; ayahs: TranslatedAyah[][] | null; index: () => SearchIndex } {
  useTranslations()
  const info = selectedInfo(language())
  const english = info.key === ENGLISH.key
  const [state, setState] = useState<{ key: string; ayahs: TranslatedAyah[][] } | null>(null)
  useEffect(() => {
    if (english) return
    let live = true
    loadTranslation(info).then((ayahs) => live && setState({ key: info.key + info.version, ayahs })).catch(() => { /* dropped: English is shown */ })
    return () => { live = false }
  }, [info.key, info.version])
  const ayahs = english ? quran.english : state?.key === info.key + info.version ? state.ayahs : null
  const index = () => {
    if (english || !ayahs) return quran.englishIndex()
    const id = info.key + info.version
    let i = indexes.get(id)
    if (!i) indexes.set(id, (i = translationIndex(ayahs, isRightToLeftTranslation(info))))
    return i
  }
  return { info, ayahs, index }
}

const languageName = (info: TranslationInfo) => {
  try { return new Intl.DisplayNames([locale()], { type: 'language' }).of(info.language) ?? info.language } catch { return info.language }
}
const translationDir = (info: TranslationInfo) => (isRightToLeftTranslation(info) ? 'rtl' : 'ltr')

/**
 * QuranEnc's condition for using its translations (IslamHouse.com, 20 Dec 2026): the translation's name, its version
 * and "Source: QuranEnc.com" shown with the text. Kept in English as QuranEnc wrote it, like the titles themselves.
 */
function TranslationSource({ info }: { info: TranslationInfo }) {
  return (
    <p class="translation-source small muted" lang="en" dir="ltr">
      {info.title} · Version {info.version} · Source: <a href={quranEncBrowseURL(info.key)} rel="noopener">QuranEnc.com</a>
    </p>
  )
}

export function Quran({ surah, ayah }: { surah?: string; ayah?: string }) {
  const { quran, retry } = useQuran()
  if (!quran || quran === 'failed') return <section class="quran"><h1>{t('Quran')}</h1><Loading quran={quran} retry={retry} /></section>
  setSurahNames((n) => `${quran.meta.surahs[n - 1]!.transliteration} · ${quran.meta.surahs[n - 1]!.arabicName}`)
  if (surah === 'translations') return <Translations />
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
  const tr = useSelectedTranslation(quran)
  const [query, setQuery] = useState('')
  const [view, setView] = useState<'surahs' | 'juz' | 'bookmarks'>('surahs')
  const marks = useBookmarks()
  const last = lastRead()
  const q = query.trim()
  const ref = typedReference(q)
  const surahs = q ? filterSurahs(quran.meta.surahs, q) : quran.meta.surahs
  const ayahs = useMemo(() => {
    if (!searchesAyahs(q)) return []
    // Arabic script searches the Quran text, unless the translation itself is in Arabic script (Urdu, Persian, Pashto).
    const arabic = isArabicScript(q) && !(tr.ayahs && isRightToLeftTranslation(tr.info) && searchAyahs(tr.index(), q, 1).length)
    return searchAyahs(arabic ? quran.arabicIndex() : tr.index(), q, 50)
  }, [q, tr.info.key, tr.ayahs])
  const snippetSource = tr.ayahs ?? quran.english
  const snippetInfo = tr.ayahs ? tr.info : ENGLISH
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
              <TranslationSource info={snippetInfo} />
              <ul class="card links">
                {ayahs.map((r) => (
                  <li key={`${r.surah}:${r.ayah}`}>
                    <a href={surahHref(r.surah, r.ayah)}>
                      <strong>{name(r)} {r.surah}:{r.ayah}</strong>
                      <span class="small snippet" lang={snippetInfo.language} dir={translationDir(snippetInfo)}>{snippetSource[r.surah - 1]![r.ayah - 1]!.translation}</span>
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
          <ul class="card links translations-link"><li><a href="#quran/translations"><strong>{t('Translations')}</strong><span class="muted small">{tr.info.title}</span></a></li></ul>
          <MaroofNote />
          <Credits />
        </>
      )}
    </section>
  )
}

function Reader({ quran, surah, target }: { quran: QuranData; surah: number; target: number | null }) {
  const info = quran.meta.surahs[surah - 1]!
  const ayahs = quran.text.ayahs[surah - 1]!
  const tr = useSelectedTranslation(quran)
  const translated = tr.ayahs?.[surah - 1] ?? null
  const choices = availableList()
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
  const inSet = hasSurah(player.reciter, surah)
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
          {inSet ? (
            <button type="button" class="primary" onClick={() => (thisSurahPlaying ? pause() : play(surah))}>
              {t(thisSurahPlaying ? 'Pause recitation' : 'Play recitation')}
            </button>
          ) : (
            <span class="not-in-set">
              <button type="button" class="primary" disabled>{t('Play recitation')}</button>
              <select aria-label={t('Reciter')} value={player.reciter.id} onChange={(e) => setReciter(Number((e.target as HTMLSelectElement).value))}>
                {RECITERS.map((r) => <option key={r.id} value={r.id}>{reciterLabel(r)}</option>)}
              </select>
              <span class="small muted">{t('Not in this recitation')}</span>
            </span>
          )}
          <label class="toggle inline">
            <span>{t('Translation')}</span>
            <input type="checkbox" role="switch" checked={showTranslation} onChange={(e) => {
              const on = (e.target as HTMLInputElement).checked
              setShowTranslation(on)
              try { localStorage.setItem('urooj.web.quran.translation', on ? 'on' : 'off') } catch { /* private window */ }
            }} />
          </label>
          {showTranslation && choices.length > 1 && (
            <select class="translation-pick" aria-label={t('Translation')} value={tr.info.key} onChange={(e) => select((e.target as HTMLSelectElement).value)}>
              {choices.map((c) => <option key={c.key} value={c.key}>{languageName(c)}</option>)}
            </select>
          )}
          {showTranslation && <a class="small" href="#quran/translations">{t('Translations')}</a>}
        </div>
      </header>
      {showTranslation && translated && <TranslationSource info={tr.info} />}
      {split && <p class="basmala" lang="ar" dir="rtl">{split.basmala}</p>}
      <ol class="ayahs" ref={list}>
        {ayahs.map((text, i) => {
          const n = i + 1
          const ref = { surah, ayah: n }
          const shown = n === 1 && split ? split.rest : text
          const row = translated?.[i]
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
                  {canPlayFromAyah(player.reciter, surah) && <button type="button" role="menuitem" onClick={() => { void play(surah, n); setMenu(null) }}>{t('Play from this ayah')}</button>}
                </div>
              )}
              {showTranslation && row && (
                <div class="ayah-en" lang={tr.info.language} dir={translationDir(tr.info)}>
                  <p><bdi dir="ltr" class="muted small">{surah}:{n}</bdi> {row.translation}</p>
                  {row.footnotes && <details><summary class="muted small">{t('Notes')}</summary><p class="small muted footnotes">{row.footnotes}</p></details>}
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
  useTranslations()
  return (
    <details class="card pad credits">
      <summary>{t('About')}</summary>
      <p class="small"><strong>{t('Quran text')}:</strong> Tanzil Quran Text (Uthmani, Version 1.1), CC BY 3.0, <a href={TANZIL_URL} rel="noopener">tanzil.net</a></p>
      {availableList().map((e) => (
        <p key={e.key} class="small"><strong>{t('Translation')}:</strong> {e.title}. {e.issuer} {tf('Version %@', e.version)}. <span lang="en" dir="ltr">Source: <a href={quranEncBrowseURL(e.key)} rel="noopener">QuranEnc.com</a></span> · <a href={quranEncBrowseURL(e.key)} rel="noopener">{t('Report an error in the translation')}</a></p>
      ))}
      <p class="small"><strong>{t('Recitations')}:</strong> {t('Recitations come from mp3quran.net, which lets anyone share its recordings. Urooj plays them unchanged.')} {t('Taraweeh recordings come from QuranicAudio.com (Quran Foundation). Urooj plays them unchanged.')}</p>
      <p class="small">
        {tf("Yasser al-Dosari's Taraweeh 1425 recordings are courtesy of %@. Urooj plays them unchanged.", `\u2068${YALDOSRY_SITE_NAME}\u2069`)}{' '}
        <a href={YALDOSRY_URL} rel="noopener">yaldosry.com</a>
      </p>
      <p class="small">
        {t("One surah of this set, al-Mu'minun (23), comes from Assabile instead and plays from Urooj's copy on GitHub.")}{' '}
        <a href={OWN_COPIES_URL} rel="noopener"><bdi dir="ltr">{OWN_COPIES_CREDIT.replace(' · 1425', '\u200E · 1425')}</bdi></a>
      </p>
      <p class="small muted">Amiri Quran font, SIL Open Font License 1.1 (<a href="./fonts/AmiriQuran-OFL.txt">licence</a>)</p>
      <label class="toggle">
        <span>{t('Continue to the next surah')}</span>
        <input type="checkbox" role="switch" checked={p.continueToNext} onChange={(e) => setContinueToNext((e.target as HTMLInputElement).checked)} />
      </label>
    </details>
  )
}

const megabytes = (bytes: number) =>
  new Intl.NumberFormat(locale(), { style: 'unit', unit: 'megabyte', maximumFractionDigits: 1 }).format(bytes / 1_000_000)

/** Download button, progress with Cancel, or what went wrong with Try again (the apps' DownloadControl). */
function DownloadControl({ catalog, label }: { catalog: TranslationInfo; label: string }) {
  const st = statusOf(catalog.key)
  const name = languageName(catalog)
  if (st?.state === 'downloading') {
    return (
      <div class="download-row">
        <progress value={st.progress} max={1} aria-label={name} />
        <button type="button" onClick={() => cancel(catalog.key)} aria-label={`${t('Cancel')}, ${name}`}>{t('Cancel')}</button>
      </div>
    )
  }
  if (st?.state === 'failed') {
    return (
      <div>
        <p class="small muted">{t(st.reason === 'network' ? "The download didn't finish. Check your connection and try again." : "The downloaded file didn't match the published translation, so it wasn't kept.")}</p>
        <button type="button" onClick={() => void download(catalog)} aria-label={`${t('Try again')}, ${name}`}>{t('Try again')}</button>
      </div>
    )
  }
  return <button type="button" onClick={() => void download(catalog)} aria-label={`${label}, ${name}`}>{label}</button>
}

function TranslationLabel({ info }: { info: TranslationInfo }) {
  return (
    <span class="names">
      <strong>{languageName(info)}</strong>
      <span class="muted small" lang="en" dir="ltr">{info.title}</span>
      <span class="muted small">{tf('Version %@', info.version)}</span>
    </span>
  )
}

/** Translations kept in this browser (pick one, delete, update) and those available from QuranEnc. */
function Translations() {
  useTranslations()
  useEffect(() => { void checkForUpdates() }, [])
  const current = selectedInfo(language()).key
  const own = downloadableFor(language())
  const notInstalled = DOWNLOADABLE.filter((d) => !isInstalled(d.key)).sort((a, b) => Number(b.key === own?.key) - Number(a.key === own?.key))
  return (
    <section class="quran translations">
      <a class="back" href="#quran">
        <svg class="chev" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
        {t('Quran')}
      </a>
      <h1>{t('Translations')}</h1>
      <h2 class="group">{t('On this device')}</h2>
      <ul class="card plain" role="radiogroup" aria-label={t('Translation')}>
        {availableList().map((info) => {
          const catalog = DOWNLOADABLE.find((d) => d.key === info.key)
          const update = updateOf(info.key)
          return (
            <li key={info.key}>
              <div class="translation-row">
                <button type="button" role="radio" aria-checked={current === info.key} class="choose" onClick={() => select(info.key)}>
                  <TranslationLabel info={info} />
                  {current === info.key && <span class="check" aria-hidden="true">✓</span>}
                </button>
                {catalog && <button type="button" class="delete" onClick={() => void remove(info.key)} aria-label={`${t('Delete')}, ${languageName(info)}`}>{t('Delete')}</button>}
              </div>
              {catalog && update && <DownloadControl catalog={catalog} label={tf('Update to version %@', update.version)} />}
            </li>
          )
        })}
      </ul>
      {notInstalled.length > 0 && (
        <>
          <h2 class="group">{t('Available to download')}</h2>
          <ul class="card plain">
            {notInstalled.map((info) => (
              <li key={info.key} class="translation-row">
                <TranslationLabel info={info} />
                <DownloadControl catalog={info} label={`${t('Download')} · ${megabytes(info.byteCount)}`} />
              </li>
            ))}
          </ul>
        </>
      )}
      <p class="small muted">{t('Translations download from QuranEnc.com exactly as published. QuranEnc sees the request like any website visit; Urooj adds nothing about you.')}</p>
    </section>
  )
}
