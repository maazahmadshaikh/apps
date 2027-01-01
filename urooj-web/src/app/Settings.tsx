import { useEffect, useState } from 'preact/hooks'
import type { ComponentChildren, JSX } from 'preact'
import {
  type AsrMethod, type CalculationMethodOption, type HighLatitudeOption, type PolarRule, type PrayerKind, type School, type Tradition,
  CustomRanges, HIGH_LATITUDE_OPTIONS, PRAYER_KINDS, ShiaDefaults, chooseSchool, chooseTradition, methodOptions, schoolOptions,
} from '../core/settings'
import { chime, notificationsSupported, unlockSound } from '../alerts'
import { isDesktop, playChime, setStartsWithWindows, SITE, startsWithWindows } from '../desktop'
import { UMM_AL_QURA_RAMADAN_ISHA } from '../core/calculator'
import { LANGUAGES, nativeName, t, tf } from '../i18n'
import { ASR_TITLES, HIGH_LATITUDE_TITLES, METHOD_TITLES, POLAR_TITLES, PRAYER_NAMES, SCHOOL_TITLES, TRADITION_TITLES } from '../labels'
import { update, updateSettings, useStore } from '../store'
import { FindSchool } from './FindSchool'
import { PlacePicker } from './PlacePicker'

function Section({ title, children }: { title: string; children: ComponentChildren }) {
  return (
    <section class="card setting">
      <h2>{title}</h2>
      {children}
    </section>
  )
}

function Choice<T extends string>({ name, label, value, options, onChange }: {
  name: string
  /** The heading above, for screen readers. */
  label: string
  value: T
  options: [T, string, (string | JSX.Element)?][]
  onChange: (v: T) => void
}) {
  return (
    <div class="choices" role="radiogroup" aria-label={label}>
      {options.map(([v, title, detail]) => (
        <label key={v} class={v === value ? 'on' : ''}>
          <input type="radio" name={name} checked={v === value} onChange={() => onChange(v)} />
          <span>
            {t(title)}
            {detail && <small class="muted">{typeof detail === 'string' ? t(detail) : detail}</small>}
          </span>
        </label>
      ))}
    </div>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label class="toggle">
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange((e.target as HTMLInputElement).checked)} />
    </label>
  )
}

function NumberField({ label, value, min, max, step = 1, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void
}) {
  return (
    <label class="number">
      <span>{label}</span>
      <input type="number" inputMode="decimal" value={value} min={min} max={max} step={step}
        onChange={(e) => {
          const v = Number((e.target as HTMLInputElement).value)
          if (Number.isFinite(v)) onChange(Math.min(Math.max(v, min), max))
        }} />
    </label>
  )
}

/** Prayer alerts in the Windows app, where they come from the tray, with the window open or closed. */
function DesktopAlerts() {
  const { alerts, alertSound } = useStore()
  const [atStart, setAtStart] = useState(false)
  useEffect(() => { void startsWithWindows().then(setAtStart) }, [])
  const startWithWindows = (on: boolean) => void setStartsWithWindows(on).then(setAtStart)
  return (
    <Section title={t('Prayer alerts')}>
      <Toggle label={t('Turn on prayer alerts')} checked={alerts} onChange={(on) => {
        update({ alerts: on })
        // Alerts that stop after the next restart would surprise people; the switch below shows it and turns it off.
        if (on) startWithWindows(true)
      }} />
      <Toggle label={t('Alert sound')} checked={alertSound} onChange={(v) => update({ alertSound: v })} />
      <button type="button" onClick={playChime}>{t('Preview')}</button>
      <Toggle label={t('Open Urooj when I log in')} checked={atStart} onChange={startWithWindows} />
      <p class="muted small">{tf('Urooj stays near the clock when you close its window, so alerts still come. To stop it, right-click its icon there and choose %@.', t('Quit'))}</p>
    </Section>
  )
}

export function Settings() {
  const { settings: s, place, language, alerts, alertSound } = useStore()
  const [permission, setPermission] = useState(notificationsSupported() ? Notification.permission : 'unsupported')
  const [picking, setPicking] = useState(false)
  const [finding, setFinding] = useState(false)
  const shia = s.tradition === 'shia'
  const c = s.customMethod
  const minutesRule = s.maghribRule.rule === 'minutesAfterSunset'

  return (
    <div class="settings">
      <h1>{t('Settings')}</h1>

      <Section title={t('Location')}>
        <p>{place?.name || t('Current location')} {place?.followsDevice && <small class="muted">· {t('Follows your location')}</small>}</p>
        {picking ? (
          <PlacePicker onPick={(p) => { update({ place: p }); setPicking(false) }} />
        ) : (
          <button type="button" onClick={() => setPicking(true)}>{t('Change')}</button>
        )}
      </Section>

      {isDesktop ? <DesktopAlerts /> : <Section title={t('Prayer alerts')}>
        <Toggle label={t('Turn on prayer alerts')} checked={alerts} onChange={async (on) => {
          unlockSound()
          if (on && notificationsSupported() && Notification.permission === 'default') {
            setPermission(await Notification.requestPermission())
          }
          update({ alerts: on })
        }} />
        <Toggle label={t('Alert sound')} checked={alertSound} onChange={(v) => { unlockSound(); update({ alertSound: v }) }} />
        <button type="button" onClick={() => { unlockSound(); chime() }}>{t('Preview')}</button>
        {alerts && permission === 'denied' && <p class="small warn">{t("Notifications are blocked for this site. Allow them in your browser's site settings, then turn alerts on again.")}</p>}
        {alerts && permission === 'unsupported' && <p class="small warn">{t("This browser can't show notifications. Urooj will still play the chime while it's open.")}</p>}
        <p class="muted small">{t("Alerts come only while Urooj is open, in a browser tab or as an installed app. A minimised window still rings; a closed one doesn't.")}</p>
      </Section>}

      <Section title={t('Tradition')}>
        <Choice<Tradition> name="tradition" label={t('Tradition')} value={s.tradition}
          options={(['sunni', 'shia'] as Tradition[]).map((v) => [v, TRADITION_TITLES[v]])}
          onChange={(v) => updateSettings((x) => chooseTradition(x, v))} />
      </Section>

      <Section title={t('School (madhhab)')}>
        <Choice<School> name="school" label={t('School (madhhab)')} value={s.school}
          options={schoolOptions(s.tradition).map((v) => [v, SCHOOL_TITLES[v]])}
          onChange={(v) => updateSettings((x) => chooseSchool(x, v))} />
        {s.tradition === 'sunni' && (finding
          ? <FindSchool onSeeAll={() => setFinding(false)} onSkip={() => setFinding(false)}
              onChoose={(v) => { updateSettings((x) => chooseSchool(x, v)); setFinding(false) }} />
          : <button type="button" onClick={() => setFinding(true)}>{t("I don't know, help me find out")}</button>)}
      </Section>

      <Section title={t('Method')}>
        <Choice<CalculationMethodOption> name="method" label={t('Method')} value={s.method}
          options={methodOptions(s.tradition).map((v) => [v, METHOD_TITLES[v][0], v === 'ummAlQura' ? <>{t(METHOD_TITLES[v][1])}<br />{t('Ramadan')}: {tf('%lld min after Maghrib', UMM_AL_QURA_RAMADAN_ISHA)}</> : METHOD_TITLES[v][1]])}
          onChange={(v) => updateSettings({ method: v })} />
        {s.method === 'custom' && (
          <div class="fields">
            <NumberField label={t('Fajr angle')} value={c.fajrAngle} min={CustomRanges.angle[0]} max={CustomRanges.angle[1]} step={0.1}
              onChange={(v) => updateSettings({ customMethod: { ...c, fajrAngle: v } })} />
            <Toggle label={t('Minutes after Maghrib')} checked={c.ishaMinutes !== null}
              onChange={(on) => updateSettings({ customMethod: { ...c, ishaMinutes: on ? 90 : null } })} />
            {c.ishaMinutes === null ? (
              <NumberField label={t('Isha angle')} value={c.ishaAngle} min={CustomRanges.angle[0]} max={CustomRanges.angle[1]} step={0.1}
                onChange={(v) => updateSettings({ customMethod: { ...c, ishaAngle: v } })} />
            ) : (
              <NumberField label={t('Minutes after Maghrib')} value={c.ishaMinutes} min={CustomRanges.ishaMinutes[0]} max={CustomRanges.ishaMinutes[1]}
                onChange={(v) => updateSettings({ customMethod: { ...c, ishaMinutes: v } })} />
            )}
            <Toggle label={t('Maghrib angle')} checked={c.maghribAngle !== null}
              onChange={(on) => updateSettings({ customMethod: { ...c, maghribAngle: on ? 4 : null, maghribMinutes: on ? null : c.maghribMinutes } })} />
            {c.maghribAngle !== null ? (
              <NumberField label={t('Maghrib angle')} value={c.maghribAngle} min={CustomRanges.maghribAngle[0]} max={CustomRanges.maghribAngle[1]} step={0.1}
                onChange={(v) => updateSettings({ customMethod: { ...c, maghribAngle: v } })} />
            ) : (
              <NumberField label={t('Minutes after sunset')} value={c.maghribMinutes ?? 0} min={CustomRanges.maghribMinutes[0]} max={CustomRanges.maghribMinutes[1]}
                onChange={(v) => updateSettings({ customMethod: { ...c, maghribMinutes: v || null } })} />
            )}
          </div>
        )}
      </Section>

      {shia && (
        <Section title={t('Shia times')}>
          {/* A custom method has its own Maghrib settings above. */}
          {s.method !== 'custom' && <Choice<'angle' | 'minutes'> name="maghrib" label={t('Maghrib')} value={minutesRule ? 'minutes' : 'angle'}
            options={[['angle', "By the method's angle"], ['minutes', 'Minutes after sunset']]}
            onChange={(v) => updateSettings({ maghribRule: v === 'angle' ? { rule: 'angle' } : { rule: 'minutesAfterSunset', minutes: ShiaDefaults.maghribMinutesAfterSunset } })} />}
          {s.method !== 'custom' && s.maghribRule.rule === 'minutesAfterSunset' && (
            <NumberField label={t('Minutes after sunset')} value={s.maghribRule.minutes} min={ShiaDefaults.maghribMinutesRange[0]} max={ShiaDefaults.maghribMinutesRange[1]}
              onChange={(v) => updateSettings({ maghribRule: { rule: 'minutesAfterSunset', minutes: v } })} />
          )}
          <NumberField label={t('Fajr precaution')} value={s.fajrPrecautionMinutes} min={ShiaDefaults.fajrPrecautionRange[0]} max={ShiaDefaults.fajrPrecautionRange[1]}
            onChange={(v) => updateSettings({ fajrPrecautionMinutes: v })} />
          <Toggle label={t('Show Asr (prime time)')} checked={s.showAsr} onChange={(v) => updateSettings({ showAsr: v })} />
          <Toggle label={t('Show Isha')} checked={s.showIsha} onChange={(v) => updateSettings({ showIsha: v })} />
        </Section>
      )}

      {!shia && (
        <Section title={t('Asr')}>
          <Choice<AsrMethod> name="asr" label={t('Asr')} value={s.asrMethod}
            options={(['standard', 'hanafi'] as AsrMethod[]).map((v) => [v, ...ASR_TITLES[v]])}
            onChange={(v) => updateSettings({ asrMethod: v })} />
        </Section>
      )}

      <Section title={t('High-latitude rule')}>
        <Choice<HighLatitudeOption> name="hl" label={t('High-latitude rule')} value={s.highLatitude}
          options={HIGH_LATITUDE_OPTIONS.map((v) => [v, ...HIGH_LATITUDE_TITLES[v]])}
          onChange={(v) => updateSettings({ highLatitude: v })} />
      </Section>

      <Section title={t('Prayer at High Latitudes')}>
        <Choice<PolarRule> name="polar" label={t('Prayer at High Latitudes')} value={s.polarRule}
          options={(['nearestPlace', 'nearestDay', 'none'] as PolarRule[]).map((v) => [v, POLAR_TITLES[v]])}
          onChange={(v) => updateSettings({ polarRule: v })} />
      </Section>

      <Section title={t('Adjust times (minutes)')}>
        <div class="fields">
          {PRAYER_KINDS.map((k: PrayerKind) => (
            <NumberField key={k} label={t(PRAYER_NAMES[k])} value={s.adjustments[k] ?? 0} min={-60} max={60}
              onChange={(v) => updateSettings((x) => {
                const adjustments = { ...x.adjustments }
                if (v === 0) delete adjustments[k]
                else adjustments[k] = v
                return { ...x, adjustments }
              })} />
          ))}
        </div>
      </Section>

      <Section title={t('Times shown')}>
        <Toggle label={t('Imsak')} checked={s.showImsak} onChange={(v) => updateSettings({ showImsak: v })} />
        <Toggle label={t('Duha')} checked={s.showDuha} onChange={(v) => updateSettings({ showDuha: v })} />
        <Toggle label={t('First third of the night')} checked={s.showFirstThird} onChange={(v) => updateSettings({ showFirstThird: v })} />
        <Toggle label={t(shia ? 'Islamic midnight' : 'Middle of the night')} checked={s.showMidnight} onChange={(v) => updateSettings({ showMidnight: v })} />
        <Toggle label={t('Last third of the night')} checked={s.showLastThird} onChange={(v) => updateSettings({ showLastThird: v })} />
      </Section>

      <Section title={t('Hijri date')}>
        <NumberField label={t('Date adjustment')} value={s.hijriOffset} min={-2} max={2}
          onChange={(v) => updateSettings({ hijriOffset: v })} />
        <Toggle label={t('Hijri date changes at Maghrib')} checked={s.hijriAdvancesAtMaghrib}
          onChange={(v) => updateSettings({ hijriAdvancesAtMaghrib: v })} />
        <p class="muted small">{t('Hijri dates follow the Umm al-Qura calculation; adjust them in Settings to match local moon sighting.')}</p>
      </Section>

      <Section title={t('Language')}>
        <select aria-label={t('Language')} value={language ?? ''} onChange={(e) => update({ language: (e.target as HTMLSelectElement).value || null })}>
          <option value="">{t('Same as device')}</option>
          {LANGUAGES.map((code) => <option key={code} value={code}>{nativeName(code)}</option>)}
        </select>
      </Section>

      <Section title={t('About')}>
        <p class="small">{t("Times are computed on your device from the sun's position. For congregational prayers, follow your masjid's timetable.")}</p>
        <p class="small">{t('No ads, now or ever. No account is needed, and your prayer times are worked out on your device.')}</p>
        <p class="small muted" dir="ltr">
          {t('Calculations: Adhan library (MIT)')} · <a href="https://www.geonames.org/" rel="noopener">GeoNames</a> (CC BY 4.0)
        </p>
        <p class="small"><a href={`${SITE}privacy/`}>{t('Privacy Policy')}</a> · <a href={`${SITE}support/`}>{t('Support')}</a></p>
        <p class="small muted">{tf('Version %@', __APP_VERSION__)}</p>
      </Section>
    </div>
  )
}
