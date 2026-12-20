import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { AYAH_COUNTS } from '../src/quran/data'
import { RECITERS, audioURL, ayahAt, canPlayFromAyah, hasSurah, hasTimings, nextSurah, parseBundledTimings, parseTimings, reciter } from '../src/quran/audio'

describe('recitations', () => {
  it('builds the same URLs as the apps', () => {
    expect(audioURL(reciter(123), 1)).toBe('https://cdn.mp3quran.net/audio/mishary-alafasy/r1/001.mp3')
    expect(audioURL(reciter(100024), 114)).toBe('https://download.quranicaudio.com/quran/abdullaah_alee_jaabir/114.mp3')
    expect(new Set(RECITERS.map((r) => r.id)).size).toBe(RECITERS.length)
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
  it('plays Yasser al-Dosari\'s Taraweeh 1425 as the apps do', () => {
    const r = reciter(200254)
    expect(r.year).toBe('1425')
    expect(audioURL(r, 2)).toBe('https://media.altilawat.com/yaldosry-taraweeh-2794.mp3')
    expect(audioURL(r, 112)).toBe('https://media.altilawat.com/yaldosry-taraweeh-2885.mp3')
    expect(audioURL(r, 23)).toBe('https://github.com/maazahmadshaikh/apps/releases/download/urooj-recitations-1/dosari-1425-023-al-muminun-unedited.mp3')
    expect(audioURL(r, 1)).toBeNull()
    expect(RECITERS.filter((x) => hasSurah(x, 1)).length).toBe(RECITERS.length - 1)
    expect(Array.from({ length: 114 }, (_, i) => i + 1).filter((s) => hasSurah(r, s))).toHaveLength(68)
    expect(nextSurah(r, 23)).toBe(26)
    expect(nextSurah(r, 112)).toBeNull()
    expect(hasTimings(r, 23)).toBe(true)
    expect(hasTimings(r, 2)).toBe(false)
    expect(canPlayFromAyah(r, 23)).toBe(false)
    expect(canPlayFromAyah(r, 18)).toBe(true)
  })
  it('reads the apps\' ayah timings for the 1425 set', () => {
    const file = JSON.parse(readFileSync(new URL('../public/quran/timings/200254.json', import.meta.url), 'utf8'))
    const timed = Object.keys(file).filter((k) => k !== 'version').map(Number).sort((a, b) => a - b)
    expect(timed.length).toBe(59)
    for (const s of timed) {
      expect(hasTimings(reciter(200254), s)).toBe(true)
      expect(parseBundledTimings(file, s, AYAH_COUNTS[s - 1]!)).not.toBeNull()
    }
    const t = parseBundledTimings(file, 23, 118)!
    expect(t[0]).toEqual({ ayah: 1, start: 15, end: 1960 })
    expect(t.at(-1)!.end).toBe(1313220) // the unedited 21:54 copy, not the site's 19:07 file
    expect(parseBundledTimings(file, 23, 117)).toBeNull()
  })
})
