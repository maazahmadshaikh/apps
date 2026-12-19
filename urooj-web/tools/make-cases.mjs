// Writes test/parity/cases.json: places, settings and dates that the Swift app (PrayerCore) and the web port both
// compute, for the parity check. Run: node tools/make-cases.mjs
import { writeFileSync, mkdirSync } from 'node:fs'

const places = [
  // Everyday places
  ['Edmonton', 53.5461, -113.4938, 'America/Edmonton'],
  ['Toronto', 43.6532, -79.3832, 'America/Toronto'],
  ['New York', 40.7128, -74.006, 'America/New_York'],
  ['Los Angeles', 34.0522, -118.2437, 'America/Los_Angeles'],
  ['Mexico City', 19.4326, -99.1332, 'America/Mexico_City'],
  ['Havana', 23.1136, -82.3666, 'America/Havana'],
  ['Sao Paulo', -23.5505, -46.6333, 'America/Sao_Paulo'],
  ['Santiago', -33.4489, -70.6693, 'America/Santiago'],
  ['Asuncion', -25.2637, -57.5759, 'America/Asuncion'],
  ['London', 51.5072, -0.1276, 'Europe/London'],
  ['Paris', 48.8566, 2.3522, 'Europe/Paris'],
  ['Istanbul', 41.0082, 28.9784, 'Europe/Istanbul'],
  ['Moscow', 55.7558, 37.6173, 'Europe/Moscow'],
  ['Cairo', 30.0444, 31.2357, 'Africa/Cairo'],
  ['Casablanca', 33.5731, -7.5898, 'Africa/Casablanca'],
  ['Lagos', 6.5244, 3.3792, 'Africa/Lagos'],
  ['Nairobi', -1.2921, 36.8219, 'Africa/Nairobi'],
  ['Cape Town', -33.9249, 18.4241, 'Africa/Johannesburg'],
  ['Makkah', 21.4225, 39.8262, 'Asia/Riyadh'],
  ['Madinah', 24.5247, 39.5692, 'Asia/Riyadh'],
  ['Dubai', 25.2048, 55.2708, 'Asia/Dubai'],
  ['Doha', 25.2854, 51.531, 'Asia/Qatar'],
  ['Kuwait City', 29.3759, 47.9774, 'Asia/Kuwait'],
  ['Beirut', 33.8938, 35.5018, 'Asia/Beirut'],
  ['Tehran', 35.6892, 51.389, 'Asia/Tehran'],
  ['Najaf', 32.0, 44.3333, 'Asia/Baghdad'],
  ['Qom', 34.6416, 50.8746, 'Asia/Tehran'],
  ['Kabul', 34.5553, 69.2075, 'Asia/Kabul'],
  ['Karachi', 24.8607, 67.0011, 'Asia/Karachi'],
  ['Lahore', 31.5204, 74.3587, 'Asia/Karachi'],
  ['Delhi', 28.6139, 77.209, 'Asia/Kolkata'],
  ['Kathmandu', 27.7172, 85.324, 'Asia/Kathmandu'],
  ['Dhaka', 23.8103, 90.4125, 'Asia/Dhaka'],
  ['Jakarta', -6.2088, 106.8456, 'Asia/Jakarta'],
  ['Kuala Lumpur', 3.139, 101.6869, 'Asia/Kuala_Lumpur'],
  ['Singapore', 1.3521, 103.8198, 'Asia/Singapore'],
  ['Beijing', 39.9042, 116.4074, 'Asia/Shanghai'],
  ['Kashgar', 39.4704, 75.9898, 'Asia/Shanghai'],
  ['Tokyo', 35.6762, 139.6503, 'Asia/Tokyo'],
  ['Sydney', -33.8688, 151.2093, 'Australia/Sydney'],
  ['Perth', -31.9505, 115.8605, 'Australia/Perth'],
  ['Auckland', -36.8485, 174.7633, 'Pacific/Auckland'],
  // Date line
  ['Apia', -13.8333, -171.7667, 'Pacific/Apia'],
  ['Nukualofa', -21.1394, -175.2018, 'Pacific/Tongatapu'],
  ['Kiritimati', 1.8721, -157.4278, 'Pacific/Kiritimati'],
  ['Suva', -18.1248, 178.4501, 'Pacific/Fiji'],
  ['Chatham', -43.9535, -176.5597, 'Pacific/Chatham'],
  ['Adak', 51.88, -176.6581, 'America/Adak'],
  ['Honolulu', 21.3069, -157.8583, 'Pacific/Honolulu'],
  // High latitudes
  ['Oslo', 59.9139, 10.7522, 'Europe/Oslo'],
  ['Stockholm', 59.3293, 18.0686, 'Europe/Stockholm'],
  ['Helsinki', 60.1699, 24.9384, 'Europe/Helsinki'],
  ['Reykjavik', 64.1466, -21.9426, 'Atlantic/Reykjavik'],
  ['Anchorage', 61.2181, -149.9003, 'America/Anchorage'],
  ['Fairbanks', 64.8378, -147.7164, 'America/Anchorage'],
  ['Tromso', 69.6492, 18.9553, 'Europe/Oslo'],
  ['Murmansk', 68.9585, 33.0827, 'Europe/Moscow'],
  ['Iqaluit', 63.7467, -68.517, 'America/Iqaluit'],
  ['Longyearbyen', 78.2232, 15.6267, 'Arctic/Longyearbyen'],
  ['Ushuaia', -54.8019, -68.303, 'America/Argentina/Ushuaia'],
  ['McMurdo', -77.8463, 166.6683, 'Antarctica/McMurdo'],
]

const base = {
  method: 'isna', asrMethod: 'standard', highLatitude: 'automatic', adjustments: {}, hijriOffset: 0,
  hijriAdvancesAtMaghrib: false, tradition: 'sunni', school: 'unspecified', maghribRule: { rule: 'angle' },
  imsakMinutes: 10, fajrPrecautionMinutes: 0, showAsr: false, showIsha: false, showFirstThird: false, showImsak: false,
  showDuha: false, showMidnight: false, showLastThird: false, duhaMinutes: 15,
  customMethod: { fajrAngle: 18, ishaAngle: 17 }, qiblaMethod: 'greatCircle', polarRule: 'nearestPlace',
}
const s = (label, patch) => [label, { ...base, ...patch }]
const shia = { tradition: 'shia', method: 'najaf', school: 'jafari', showImsak: true, showMidnight: true, hijriAdvancesAtMaghrib: true }

const settings = [
  ...['isna', 'muslimWorldLeague', 'moonsightingCommittee', 'egyptian', 'karachi', 'ummAlQura', 'dubai', 'kuwait', 'qatar', 'singapore', 'tehran', 'turkey']
    .map((m) => s(m, { method: m })),
  s('isna-hanafi', { asrMethod: 'hanafi', school: 'hanafi' }),
  s('karachi-hanafi', { method: 'karachi', asrMethod: 'hanafi', school: 'hanafi' }),
  s('mwl-hl-seventh', { method: 'muslimWorldLeague', highLatitude: 'seventhOfTheNight' }),
  s('mwl-hl-middle', { method: 'muslimWorldLeague', highLatitude: 'middleOfTheNight' }),
  s('mwl-hl-angle', { method: 'muslimWorldLeague', highLatitude: 'twilightAngle' }),
  s('mwl-polar-day', { method: 'muslimWorldLeague', polarRule: 'nearestDay' }),
  s('mwl-polar-none', { method: 'muslimWorldLeague', polarRule: 'none' }),
  s('isna-adjusted', { adjustments: { fajr: 2, sunrise: -1, dhuhr: 3, asr: 1, maghrib: 2, isha: -3 }, duhaMinutes: 20, imsakMinutes: 15 }),
  s('custom-angles', { method: 'custom', customMethod: { fajrAngle: 16.5, ishaAngle: 15 } }),
  s('custom-isha-minutes', { method: 'custom', customMethod: { fajrAngle: 19, ishaAngle: 17, ishaMinutes: 75, maghribMinutes: 3 } }),
  s('custom-maghrib-angle', { method: 'custom', customMethod: { fajrAngle: 18, ishaAngle: 17, maghribAngle: 4 } }),
  s('shia-najaf', shia),
  s('shia-leva', { ...shia, method: 'leva' }),
  s('shia-tehran', { ...shia, method: 'tehran' }),
  s('shia-najaf-minutes', { ...shia, maghribRule: { rule: 'minutesAfterSunset', minutes: 15 }, fajrPrecautionMinutes: 15 }),
  s('shia-leva-precaution-adjusted', { ...shia, method: 'leva', fajrPrecautionMinutes: 10, adjustments: { asr: 2, maghrib: 1 } }),
  s('shia-custom', { ...shia, method: 'custom', customMethod: { fajrAngle: 17, ishaAngle: 14, maghribAngle: 4.5 } }),
  s('shia-najaf-polar-day', { ...shia, polarRule: 'nearestDay' }),
]

// Every 11th day through 2026 and 2027, shifted per place so different places see different days; plus fixed days.
const fixed = ['2026-03-20', '2026-06-21', '2026-09-23', '2026-12-21', '2027-02-08', '2027-03-28', '2026-03-08', '2026-11-01', '2026-10-25', '2026-04-05', '2026-09-27']
function dates(i) {
  const out = new Set(fixed)
  for (let d = (i * 3) % 11; d < 730; d += 11) {
    out.add(new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(0, 10))
  }
  return [...out].sort()
}

// Instants for "next prayer" checks: every 7 h 13 min through a few days of the year.
const instants = []
for (const start of [Date.UTC(2026, 0, 14), Date.UTC(2026, 5, 19), Date.UTC(2026, 9, 24), Date.UTC(2027, 2, 26)]) {
  for (let k = 0; k < 12; k++) instants.push(Math.round(start / 1000) + k * (7 * 3600 + 13 * 60))
}

const cases = {
  places: places.map(([name, latitude, longitude, timeZoneID], i) => ({ name, latitude, longitude, timeZoneID, dates: dates(i) })),
  settings: settings.map(([label, value]) => ({ label, value })),
  instants,
  instantSettings: ['isna', 'shia-najaf', 'mwl-polar-day'],
}
mkdirSync('test/parity', { recursive: true })
writeFileSync('test/parity/cases.json', JSON.stringify(cases, null, 1))
const n = cases.places.reduce((a, p) => a + p.dates.length, 0) * cases.settings.length
console.log(`${cases.places.length} places, ${cases.settings.length} settings, ${n} day schedules`)
