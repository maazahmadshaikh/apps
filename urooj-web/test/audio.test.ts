import { describe, expect, it } from 'vitest'
import { RECITERS, audioURL, ayahAt, hasTimings, parseTimings, reciter } from '../src/quran/audio'

describe('recitations', () => {
  it('builds the same URLs as the apps', () => {
    expect(audioURL(reciter(123), 1)).toBe('https://cdn.mp3quran.net/audio/mishary-alafasy/r1/001.mp3')
    expect(audioURL(reciter(100024), 114)).toBe('https://download.quranicaudio.com/quran/abdullaah_alee_jaabir/114.mp3')
    expect(new Set(RECITERS.map((r) => r.id)).size).toBe(RECITERS.length)
    expect(RECITERS.some((r) => r.folder.includes('yaldosry'))).toBe(false)
  })
  it('skips timing lists known to be wrong', () => {
    expect(hasTimings(reciter(31), 9)).toBe(false)
    expect(hasTimings(reciter(31), 10)).toBe(true)
    expect(hasTimings(reciter(102), 1)).toBe(false)
  })
  it('reads timing lists strictly', () => {
    const rows = [{ ayah: 0, start_time: 0, end_time: 100 }, { ayah: 1, start_time: 100, end_time: 900 }, { ayah: 2, start_time: 900, end_time: 2000 }]
    const t = parseTimings(structuredClone(rows), 2)!
    expect(t).toEqual([{ ayah: 1, start: 100, end: 900 }, { ayah: 2, start: 900, end: 2000 }])
    expect(parseTimings(structuredClone(rows), 3)).toBeNull()
    expect(parseTimings([{ ayah: 2, start_time: 0, end_time: 1 }], 1)).toBeNull()
    expect(parseTimings('nope', 1)).toBeNull()
    expect(ayahAt(50, t)).toBeNull()
    expect(ayahAt(100, t)).toBe(1)
    expect(ayahAt(1500, t)).toBe(2)
  })
})
