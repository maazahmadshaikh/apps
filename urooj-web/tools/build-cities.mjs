// Writes public/data/cities.json from the GeoNames-derived list in i18n-cities (cities of 10,000+ people, with time
// zones). Data: GeoNames, CC BY 4.0 (credited in the app's About screen). Run: node tools/build-cities.mjs
import { writeFileSync } from 'node:fs'
const pkg = new URL('../node_modules/i18n-cities/', import.meta.url).pathname
const { default: data } = await import(pkg + 'dist/data/cities-10000.js')
// [name, latitude, longitude, countryCode, region, population, timezone]; regions and countries de-duplicated.
const regions = []
const regionIndex = new Map()
const rows = data.cities.map(([, name, lat, lon, cc, admin1, pop, tz]) => {
  const region = data.regions[`${cc}.${admin1}`] ?? ''
  if (!regionIndex.has(region)) { regionIndex.set(region, regions.length); regions.push(region) }
  return [name, lat, lon, cc, regionIndex.get(region), pop, tz]
})
const out = { source: 'GeoNames (geonames.org), CC BY 4.0, via i18n-cities 1.3.0', countries: data.countries, regions, cities: rows }
writeFileSync('public/data/cities.json', JSON.stringify(out))
console.log(rows.length, 'cities', regions.length, 'regions')
