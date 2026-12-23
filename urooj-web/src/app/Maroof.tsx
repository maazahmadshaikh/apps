import { t } from '../i18n'

/** The coming app for learning the Arabic of the Quran: a note without a link until it is in the store. */
export function MaroofNote() {
  return (
    <aside class="card pad maroof">
      <h2>
        <bdi>Maroof</bdi> <span lang="ar" dir="rtl">معروف</span>
        <small>{t('Coming soon')}</small>
      </h2>
      <p>{t('If you know Urdu, you already recognise many words of the Quran. Maroof, a new app from the maker of Urooj, builds on them to teach you Quranic Arabic.')}</p>
      <p class="small muted">{t('It will come to iPhone first.')}</p>
    </aside>
  )
}
