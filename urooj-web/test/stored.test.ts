import { beforeEach, describe, expect, it, vi } from 'vitest'

// Two copies of the modules stand for two open tabs over one browser storage.
const store = new Map<string, string>()
beforeEach(() => {
  store.clear()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  })
})
const tab = async <T>(load: () => Promise<T>) => {
  vi.resetModules()
  return load()
}

describe('two tabs open', () => {
  it('keeps what both logged in the tracker', async () => {
    const a = await tab(() => import('../src/tracker'))
    const b = await tab(() => import('../src/tracker'))
    b.setStatus('onTime', '2026-12-22', 'fajr')
    b.changeMakeUp('fajr', (n) => n + 1)
    a.setStatus('late', '2026-12-22', 'dhuhr')
    a.changeMakeUp('fajr', (n) => n + 1)
    const c = await tab(() => import('../src/tracker'))
    expect(c.status('2026-12-22', 'fajr')).toBe('onTime')
    expect(c.status('2026-12-22', 'dhuhr')).toBe('late')
    expect(c.makeUpCount('fajr')).toBe(2)
  })
  it('keeps what both logged as fasts', async () => {
    const a = await tab(() => import('../src/fasting'))
    const b = await tab(() => import('../src/fasting'))
    b.setFast('fasted', '2027-02-08')
    a.setFast('notFasted', '2027-02-09')
    const c = await tab(() => import('../src/fasting'))
    expect(c.fastStatus('2027-02-08')).toBe('fasted')
    expect(c.fastStatus('2027-02-09')).toBe('notFasted')
  })
  it('keeps settings changed in both', async () => {
    const a = await tab(() => import('../src/store'))
    const b = await tab(() => import('../src/store'))
    b.updateSettings({ asrMethod: 'hanafi', method: 'muslimWorldLeague' })
    a.updateSettings({ showDuha: true })
    expect(a.getState().settings).toMatchObject({ asrMethod: 'hanafi', method: 'muslimWorldLeague', showDuha: true })
  })
})

describe('make-up counts', () => {
  it('adds each missed prayer once, also one marked missed after an import', async () => {
    const { importMissed, makeUpCount, setStatus } = await tab(() => import('../src/tracker'))
    setStatus('missed', '2026-12-20', 'fajr')
    expect(importMissed('2026-12-21')).toBe(1)
    expect(importMissed('2026-12-21')).toBe(0)
    setStatus('missed', '2026-12-19', 'asr')
    expect(importMissed('2026-12-21')).toBe(1)
    expect([makeUpCount('fajr'), makeUpCount('asr')]).toEqual([1, 1])
  })
  it('reads counts saved by earlier versions without adding them again', async () => {
    store.set('urooj.web.prayers', JSON.stringify({ '2026-12-19': { asr: { status: 'missed', updatedAt: 200 } }, '2026-12-20': { fajr: { status: 'missed', updatedAt: 50 } } }))
    store.set('urooj.web.makeup', JSON.stringify({ prayers: { fajr: 1 }, fasts: 0, importedMissedThrough: '2026-12-21', updatedAt: 100 }))
    const { missedToImport } = await tab(() => import('../src/tracker'))
    expect(missedToImport('2026-12-21')).toEqual({ asr: 1 })
  })
})

describe('damaged storage', () => {
  it('replaces only the damaged fields', async () => {
    const { parseState } = await tab(() => import('../src/store'))
    const place = { name: 'Edmonton', latitude: 53.5, longitude: -113.5, timeZoneID: 'America/Edmonton', followsDevice: false }
    const s = parseState({ onboarded: true, place, settings: { method: 'gone', adjustments: null, maghribRule: null, asrMethod: 'hanafi', hijriOffset: 'x', customMethod: { ishaMinutes: 90 } } })
    expect(s).toMatchObject({ onboarded: true, place, alertSound: true })
    expect(s.settings).toMatchObject({ method: 'isna', adjustments: {}, maghribRule: { rule: 'angle' }, asrMethod: 'hanafi', hijriOffset: 0 })
    expect(s.settings.customMethod).toEqual({ fajrAngle: 18, ishaAngle: 17, ishaMinutes: 90, maghribAngle: null, maghribMinutes: null })
    for (const bad of [undefined, null, [], 'x', { place: { latitude: 'a' } }]) expect(parseState(bad).place).toBeNull()
  })
  it('keeps every sound setting as it was', async () => {
    const { cleanSettings, chooseTradition, defaultSettings } = await import('../src/core/settings')
    const s = { ...chooseTradition(defaultSettings(), 'shia'), maghribRule: { rule: 'minutesAfterSunset' as const, minutes: 12 }, adjustments: { fajr: -2 }, polarRule: 'none' as const, showLastThird: true }
    expect(cleanSettings(JSON.parse(JSON.stringify(s)))).toEqual(s)
  })
})

describe('damaged storage', () => {
  it('never keeps the app from opening', async () => {
    store.set('urooj.web.fasting', '{"2027-02-08":{"status":"fasted","updatedAt":{"valueOf":1,"toString":1}}}')
    store.set('urooj.web.makeup', '{"prayers":{"fajr":{"valueOf":1,"toString":1},"asr":3},"fasts":[]}')
    store.set('urooj.web.v1', '{"settings":{"hijriOffset":1e12,"adjustments":{"isha":1e15,"fajr":2.4}}}')
    const fasting = await tab(() => import('../src/fasting'))
    expect(fasting.fastStatus('2027-02-08')).toBe('fasted')
    const tracker = await tab(() => import('../src/tracker'))
    expect([tracker.makeUpCount('fajr'), tracker.makeUpCount('asr')]).toEqual([0, 3])
    const { getState } = await tab(() => import('../src/store'))
    expect(getState().settings).toMatchObject({ hijriOffset: 2, adjustments: { isha: 60, fajr: 2 } })
  })
})

describe('a browser that refuses to save', () => {
  it('says so until a later change is saved', async () => {
    const tracker = await tab(() => import('../src/tracker'))
    const { hasUnsaved, onUnsaved } = await import('../src/stored')
    let told = 0
    onUnsaved(() => told++)
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError') } })
    tracker.setStatus('onTime', '2026-12-22', 'fajr')
    tracker.setStatus('late', '2026-12-22', 'dhuhr')
    expect([hasUnsaved(), told, tracker.status('2026-12-22', 'fajr')]).toEqual([true, 1, 'onTime'])
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) })
    tracker.setStatus('onTime', '2026-12-22', 'asr')
    expect([hasUnsaved(), told]).toEqual([false, 2])
    expect(store.get('urooj.web.prayers')).toContain('late')
  })
})
