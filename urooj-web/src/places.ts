// Finding the place: the browser's location, or a search of an offline city list (GeoNames, CC BY 4.0). The list is
// fetched from this site only when someone searches; no location ever leaves the device.
import { distanceKm } from './core/settings'
import type { Place } from './store'

export interface City {
  name: string
  latitude: number
  longitude: number
  countryCode: string
  country: string
  region: string
  population: number
  timeZone: string
}

interface CityData {
  countries: Record<string, string>
  regions: string[]
  cities: [string, number, number, string, number, number, string][]
}

let cities: Promise<{ list: City[]; keys: string[] }> | null = null

export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function loadCities() {
  cities ??= fetch('./data/cities.json')
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status))
      return r.json() as Promise<CityData>
    })
    .then((data) => {
      const list = data.cities.map(([name, latitude, longitude, countryCode, region, population, timeZone]) => ({
        name, latitude, longitude, countryCode, population, timeZone,
        country: data.countries[countryCode] ?? countryCode,
        region: data.regions[region] ?? '',
      }))
      // Each key starts with a space and has one between words, so a typed word matches the start of a word only.
      const words = (s: string) => ' ' + fold(s).replace(/[\s\-'’()/.,]+/g, ' ').trim()
      return { list, keys: list.map((c) => `${words(c.name)}\n${words(c.region)}\n${words(c.country)}`) }
    })
  cities.catch(() => (cities = null))
  return cities
}

/** Cities where every word typed starts a word of the name, region or country; exact and starting names first, larger first. */
export async function searchCities(query: string, limit = 20): Promise<City[]> {
  const words = fold(query).split(/[\s\-'’()/.,]+/).filter(Boolean)
  if (!words.length) return []
  const { list, keys } = await loadCities()
  const q = ' ' + words.join(' ')
  const starts = words.map((w) => ' ' + w)
  const hits: { city: City; rank: number }[] = []
  for (let i = 0; i < list.length; i++) {
    const key = keys[i]!
    if (!starts.every((w) => key.includes(w))) continue
    const name = key.slice(0, key.indexOf('\n'))
    const rank = name === q ? 0 : name.startsWith(q) ? 1 : 2
    hits.push({ city: list[i]!, rank })
  }
  // The list is sorted by population, so a stable sort keeps the larger city first within each rank.
  return hits.sort((a, b) => a.rank - b.rank).slice(0, limit).map((h) => h.city)
}

/** The nearest listed city, to name a place found by the browser's location. */
export async function nearestCity(latitude: number, longitude: number): Promise<City | null> {
  const { list } = await loadCities()
  let best: City | null = null
  let bestD = Infinity
  const r = Math.PI / 180
  for (const c of list) {
    const dLat = (c.latitude - latitude) * r
    const dLon = (c.longitude - longitude) * r * Math.cos(latitude * r)
    const d = dLat * dLat + dLon * dLon
    if (d < bestD) { bestD = d; best = c }
  }
  return best
}

export const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

export function placeFromCity(c: City): Place {
  return { name: c.name, latitude: c.latitude, longitude: c.longitude, timeZoneID: c.timeZone, followsDevice: false }
}

function position(): Promise<{ latitude: number; longitude: number }> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('unavailable'))
    navigator.geolocation.getCurrentPosition(
      ({ coords: { latitude, longitude } }) => resolve({ latitude, longitude }),
      reject,
      { enableHighAccuracy: false, maximumAge: 10 * 60_000, timeout: 20_000 },
    )
  })
}

/** The browser's location, in the device's time zone. */
export async function locate(at = position()): Promise<Place> {
  const { latitude, longitude } = await at
  let name = ''
  try {
    name = (await nearestCity(latitude, longitude))?.name ?? ''
  } catch {
    // Name it later; the times don't need it.
  }
  return { name, latitude, longitude, timeZoneID: deviceTimeZone(), followsDevice: true }
}

/**
 * Where the device is now, if `place` follows it and it has moved (over 2 km, or to another time zone); otherwise null.
 * Never asks: it looks only when the browser already lets Urooj use the location.
 */
export async function movedPlace(place: Place): Promise<Place | null> {
  if (!place.followsDevice) return null
  try {
    if ((await navigator.permissions.query({ name: 'geolocation' })).state !== 'granted') return null
    const here = await position()
    const near = distanceKm(place, here.latitude, here.longitude) < 2
    if (near && place.name && place.timeZoneID === deviceTimeZone()) return null
    return await locate(Promise.resolve(here))
  } catch {
    return null
  }
}
