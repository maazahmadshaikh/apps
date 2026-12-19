# Urooj for the web (Windows, Linux, ChromeOS and any browser)

Source of the Urooj web app: an installable web app (PWA) for prayer times, Qibla, the guides and the Quran, built from
the same data and rules as the Urooj iPhone, Mac and Android apps. No account, no tracking, no server: everything is
worked out and kept in the browser.

Status: phase 1, the prayer engine. The site itself is not built yet.

## Prayer engine (`src/core`)

- `adhan.ts`: TypeScript port of [adhan-swift](https://github.com/batoulapps/adhan-swift) 1.4.0 (MIT licence,
  Copyright (c) 2015 Batoul Apps), the library the apps pin
- `calculator.ts`: port of PrayerCore's `PrayerCalculator.swift` from Urooj 1.8.1 (build 36): the date-line fix,
  Shia rules (Najaf, Leva, Maghrib minutes, Fajr precaution, Asr prime time), Duha and the night thirds, and the
  polar-day rules (nearest place, nearest day)
- `settings.ts`, `astronomy.ts`, `hijri.ts`, `tz.ts`: settings, PrayerCore's solar position, Umm al-Qura dates and
  time-zone arithmetic

## Parity with the apps

The web engine must give the same times as the apps to the second. `tools/make-cases.mjs` writes
`test/parity/cases.json` (61 places, including the date line, the polar circles and time zones whose clocks change at
midnight; 30 settings; about 76 days each = 139,740 day schedules, plus Hijri dates, next-prayer moments and Qibla).
`tools/swift/WebParityDumpTests.swift` runs those cases through the app's own PrayerCore and writes its answers;
`tools/parity.ts` compares them field by field:

```
node tools/make-cases.mjs
# in a copy of PrayerCore with WebParityDumpTests.swift added to its tests:
URO_CASES=cases.json URO_OUT=swift-out.json swift test -c release --filter WebParityDumpTests
npx tsx tools/parity.ts swift-out.json
```

The only differences allowed are from different time-zone database versions (they move the local-noon reference
instant, never a prayer time).

## The web app

Preact + Vite, no server and no tracking: prayer times, Qibla and settings, in the apps' 32 languages, working offline
once loaded (service worker in `public/sw.js`, file list written by `tools/postbuild.mjs`).

- `npm run dev`: local server; `npm run build`: type check, build to `dist/`, write the precache list
- `npm run strings -- <Localizable.xcstrings>`: copies the apps' own reviewed translations for the keys the web app
  uses into `public/i18n/` (the web app adds no strings of its own without a translation round)
- `npm run cities`: rebuilds `public/data/cities.json` from i18n-cities (GeoNames, CC BY 4.0; cities over 10,000
  people). Fetched only when someone searches; the search runs on the device
