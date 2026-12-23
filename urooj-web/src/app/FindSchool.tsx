import { useRef, useState } from 'preact/hooks'
import { schedule, timeOf, zoneOf } from '../core/calculator'
import { FINDER_QUESTIONS, type FinderAnswers, type FoundSchool, suggestSchools } from '../core/findSchool'
import type { AsrMethod } from '../core/settings'
import { time } from '../format'
import { t } from '../i18n'
import { SCHOOL_TITLES } from '../labels'
import { useStore } from '../store'

/** "Help me find out": five questions on practice, then the closest school, two, or none. Answers are never stored. */
export function FindSchool({ onChoose, onSeeAll, onSkip }: { onChoose: (school: FoundSchool) => void; onSeeAll: () => void; onSkip: () => void }) {
  const [answers, setAnswers] = useState<FinderAnswers>({})
  const [index, setIndex] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const go = (n: number) => { setIndex(n); requestAnimationFrame(() => heading.current?.focus()) }
  const previous = index > 0 && <button type="button" class="plain" onClick={() => go(index - 1)}>{t('Previous')}</button>

  const question = FINDER_QUESTIONS[index]
  if (question) {
    return (
      <div class="finder">
        {index === 0 && <p class="muted small">{t("Think of the people you learnt to pray from. If they prayed in different ways or you can't remember, choose “Not sure”.")}</p>}
        <p class="muted small count" dir="ltr">{index + 1} / {FINDER_QUESTIONS.length}</p>
        <h2 ref={heading} tabIndex={-1}>{t(question.title)}</h2>
        <div class="stack">
          {question.answers.map((a) => (
            <button key={question.id + a.id} type="button" class={answers[question.id] === a.id ? 'big on' : 'big'} onClick={() => {
              setAnswers({ ...answers, [question.id]: a.id })
              go(index + 1)
            }}>{t(a.title)}</button>
          ))}
        </div>
        {previous}
        <p class="muted small">{t('Your answers never leave this device and are not saved.')}</p>
      </div>
    )
  }

  const found = suggestSchools(answers)
  return (
    <div class="finder">
      <h2 ref={heading} tabIndex={-1}>{t(found.length ? 'Closest to what you described' : 'No clear match')}</h2>
      <div class="stack">
        {found.map((s) => <button key={s} type="button" class="big primary" onClick={() => onChoose(s)}>{t(SCHOOL_TITLES[s])}</button>)}
      </div>
      <p>{t(found.length
        ? 'Muslims of other schools may pray this way too. This is only a suggestion, and an imam or teacher you trust can help you check.'
        : 'Your answers do not point to one school, and that is common. You can continue without choosing, or ask an imam or teacher you trust.')}</p>
      {found.includes('hanafi') && <AsrTimes />}
      {found.length > 0 && <p class="muted small">{t("The guides show your school's view first, with the others below it. Hanafi also sets the later Asr time. You can change this any time in Settings.")}</p>}
      <div class="stack">
        <button type="button" class="big" onClick={onSeeAll}>{t('See all schools')}</button>
        <button type="button" class="big" onClick={onSkip}>{t('Continue without choosing')}</button>
      </div>
      {previous}
    </div>
  )
}

/** Hanafi moves Asr later, so today's two times are shown before anything changes (once a place is set). */
function AsrTimes() {
  const { settings, place } = useStore()
  if (!place) return null
  const at = (asrMethod: AsrMethod) => {
    const day = schedule(Date.now() / 1000, place, { ...settings, asrMethod })
    return day && timeOf(day, 'asr')
  }
  const [standard, hanafi] = [at('standard'), at('hanafi')]
  if (standard == null || hanafi == null) return null
  const zone = zoneOf(place)
  return (
    <div class="asr-times">
      <p class="small">{t('Asr time')}</p>
      <dl>
        <div><dt>{t('Standard')}</dt><dd>{time(standard, zone)}</dd></div>
        <div><dt>{t('Hanafi')}</dt><dd>{time(hanafi, zone)}</dd></div>
      </dl>
    </div>
  )
}
