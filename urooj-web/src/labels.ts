// English keys (translated with t()) for the settings' options, as the apps word them (Settings.swift, Tradition.swift).
import type { AsrMethod, CalculationMethodOption, HighLatitudeOption, PolarRule, PrayerKind, School, Tradition } from './core/settings'

export const PRAYER_NAMES: Record<PrayerKind, string> = {
  fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha',
}

export const METHOD_TITLES: Record<CalculationMethodOption, [string, string]> = {
  isna: ['ISNA (North America)', 'Fajr 15°, Isha 15°'],
  muslimWorldLeague: ['Muslim World League', 'Fajr 18°, Isha 17°'],
  moonsightingCommittee: ['Moonsighting Committee', 'Fajr 18°, Isha 18°, seasonal adjustment'],
  egyptian: ['Egyptian General Authority', 'Fajr 19.5°, Isha 17.5°'],
  karachi: ['Karachi (Islamic Sciences)', 'Fajr 18°, Isha 18°'],
  ummAlQura: ['Umm al-Qura (Makkah)', 'Fajr 18.5°, Isha 90 min after Maghrib'],
  dubai: ['Dubai (UAE)', 'Fajr 18.2°, Isha 18.2°'],
  kuwait: ['Kuwait', 'Fajr 18°, Isha 17.5°'],
  qatar: ['Qatar', 'Fajr 18°, Isha 90 min after Maghrib'],
  singapore: ['Singapore (MUIS)', 'Fajr 20°, Isha 18°'],
  tehran: ['Tehran (Geophysics)', 'Fajr 17.7°, Isha 14°, Maghrib 4.5°'],
  turkey: ['Diyanet (Turkey, approx.)', 'Fajr 18°, Isha 17°, Diyanet offsets'],
  leva: ['Leva Institute, Qum', 'Fajr 16°, Isha 14°, Maghrib 4°'],
  najaf: ["Najaf (Sistani's office)", 'Fajr 18°, Maghrib 4.5°'],
  custom: ['Custom angles', 'Your own Fajr, Isha and Maghrib settings'],
}

export const ASR_TITLES: Record<AsrMethod, [string, string]> = {
  standard: ['Standard', 'Shafiʿi, Maliki, Hanbali: shadow = 1× object'],
  hanafi: ['Hanafi', 'Shadow = 2× object (later Asr)'],
}

export const HIGH_LATITUDE_TITLES: Record<HighLatitudeOption, [string, string]> = {
  automatic: ['Automatic', 'One-seventh above 48°, middle of the night below'],
  seventhOfTheNight: ['One-seventh of the night', 'Fajr no earlier than the last seventh; Isha no later than the first seventh'],
  middleOfTheNight: ['Middle of the night', 'Fajr and Isha never cross the midpoint of the night'],
  twilightAngle: ['Twilight angle', 'Night portion derived from the twilight angle (angle ÷ 60)'],
}

export const POLAR_TITLES: Record<PolarRule, string> = {
  nearestPlace: 'Nearest place with a day and a night',
  nearestDay: 'Nearest day with a sunrise and sunset',
  none: 'Show no times',
}

export const TRADITION_TITLES: Record<Tradition, string> = { sunni: 'Sunni', shia: 'Shia (Jaʿfari)' }

export const SCHOOL_TITLES: Record<School, string> = {
  unspecified: 'No particular school',
  hanafi: 'Hanafi',
  maliki: 'Maliki',
  shafii: 'Shafiʿi',
  hanbali: 'Hanbali',
  salafi: 'Salafi (Ahl al-Hadith)',
  jafari: 'Jaʿfari',
}
