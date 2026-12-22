import { useState } from 'preact/hooks'
import { type School, type Tradition, chooseSchool, chooseTradition, schoolOptions } from '../core/settings'
import { t } from '../i18n'
import { SCHOOL_TITLES, TRADITION_TITLES } from '../labels'
import { update, updateSettings, useStore } from '../store'
import { FindSchool } from './FindSchool'
import { PlacePicker } from './PlacePicker'

/** First run, as in the apps: tradition, school, then the place. */
export function Onboarding() {
  const { settings } = useStore()
  const [step, setStep] = useState<'tradition' | 'school' | 'find' | 'place'>('tradition')

  const pick = (v: School) => {
    updateSettings((s) => chooseSchool(s, v))
    setStep('place')
  }

  return (
    <section class="onboarding">
      <img src="./icons/icon-192.png" alt="" width="96" height="96" class="logo" />
      <h1 class="serif">Urooj <span class="ar" lang="ur" dir="rtl">عروج</span></h1>
      {step === 'tradition' && (
        <>
          <h2>{t('Which tradition do you follow?')}</h2>
          <div class="stack">
            {(['sunni', 'shia'] as Tradition[]).map((v) => (
              <button key={v} type="button" class="big" onClick={() => {
                updateSettings((s) => chooseTradition(s, v))
                setStep(v === 'shia' ? 'place' : 'school')
              }}>{t(TRADITION_TITLES[v])}</button>
            ))}
          </div>
          <p class="muted small">{t('You can change this any time in Settings.')}</p>
        </>
      )}
      {step === 'school' && (
        <>
          <h2>{t('Which school (madhhab) do you follow?')}</h2>
          <div class="stack">
            {schoolOptions(settings.tradition).map((v: School) => (
              <button key={v} type="button" class="big" onClick={() => pick(v)}>{t(SCHOOL_TITLES[v])}</button>
            ))}
            <button type="button" class="big" onClick={() => setStep('find')}>{t("I don't know, help me find out")}</button>
          </div>
          <p class="muted small">{t('You can change this any time in Settings.')}</p>
        </>
      )}
      {step === 'find' && <FindSchool onChoose={pick} onSeeAll={() => setStep('school')} onSkip={() => pick('unspecified')} />}
      {step === 'place' && (
        <>
          <h2>{t('Set location')}</h2>
          <PlacePicker onPick={(p) => update({ place: p, onboarded: true })} />
          <p class="muted small">{t("Times are computed on your device from the sun's position. For congregational prayers, follow your masjid's timetable.")}</p>
        </>
      )}
    </section>
  )
}
