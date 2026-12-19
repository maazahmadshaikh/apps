// Keeps every 97th day schedule (and every 11th moment) of a Swift parity output as a small test fixture.
// Usage: node tools/make-sample.mjs <swift-out.json> test/parity/expected-sample.json
import { readFileSync, writeFileSync } from 'node:fs'
const out = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const keep = { rows: out.rows.filter((_, i) => i % 97 === 0), moments: out.moments.filter((_, i) => i % 11 === 0), hijri: out.hijri.filter((_, i) => i % 7 === 0), qibla: out.qibla }
writeFileSync(process.argv[3], JSON.stringify(keep))
console.log(keep.rows.length, 'rows', keep.moments.length, 'moments', keep.hijri.length, 'hijri')
