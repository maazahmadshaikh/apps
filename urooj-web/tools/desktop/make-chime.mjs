// Writes src-tauri/assets/chime.wav: the web app's chime (src/alerts.ts, chime()), note for note, for the Windows app.
import { writeFileSync } from 'node:fs'
const rate = 44100, seconds = 3.5
const mix = new Float64Array(rate * seconds)
;[659.25, 783.99, 987.77].forEach((f, i) => { // E5, G5, B5
  const start = 0.05 + i * 0.45
  for (const [mult, level] of [[1, 1], [2.76, 0.25], [5.4, 0.08]]) {
    const end = 2.4 / mult
    for (let n = Math.ceil(start * rate); n < mix.length; n++) {
      const t = n / rate - start
      if (t > 2.5) break
      // Linear to the peak in 10 ms, then exponential down to 0.0001.
      const gain = t < 0.01 ? level * t / 0.01 : t < end ? level * (0.0001 / level) ** ((t - 0.01) / (end - 0.01)) : 0.0001
      mix[n] += 0.25 * gain * Math.sin(2 * Math.PI * f * mult * t)
    }
  }
})
for (let n = 0; n < 2205; n++) mix[mix.length - 1 - n] *= n / 2205 // ends in silence
const data = Buffer.alloc(mix.length * 2)
mix.forEach((v, n) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), n * 2))
const head = Buffer.alloc(44)
head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16)
head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28)
head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40)
writeFileSync(new URL('../../src-tauri/assets/chime.wav', import.meta.url), Buffer.concat([head, data]))
console.log(`chime.wav: ${data.length + 44} bytes, peak ${mix.reduce((a, v) => Math.max(a, Math.abs(v)), 0).toFixed(2)}`)
