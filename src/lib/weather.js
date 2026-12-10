// Outdoor weather from Open-Meteo (free, no key), used as AI context.

/** WMO weather code → short description. */
export function weatherDesc(code) {
  if (code === 0) return 'Clear sky'
  if (code <= 3) return 'Partly cloudy'
  if (code <= 48) return 'Foggy'
  if (code <= 55) return 'Drizzle'
  if (code <= 67) return 'Rainy'
  if (code <= 82) return 'Rain showers'
  if (code <= 99) return 'Thunderstorm'
  return 'Unknown'
}

/** Search terms for geocoding: the full text, then the part before the first comma. */
export function placeQueries(location) {
  const full = (location || '').trim()
  const city = full.split(',')[0].trim()
  return [...new Set([full, city].filter(Boolean))]
}

/**
 * Current weather for a place name, preferring a Philippine match.
 * → { location, temperature (°C), humidity (%), description }
 */
export async function fetchWeather(location) {
  let place = null
  for (const term of placeQueries(location)) {
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(term)}&count=5&language=en`)
    const data = await res.json()
    place = data.results?.find((r) => r.country_code === 'PH') || data.results?.[0]
    if (place) break
  }
  if (!place) throw new Error(`Couldn't find "${location}"`)
  const res = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,weather_code`,
  )
  const cur = (await res.json()).current
  if (!cur) throw new Error('No weather data for this place')
  return {
    location: place.name,
    temperature: cur.temperature_2m,
    humidity: cur.relative_humidity_2m,
    description: weatherDesc(cur.weather_code),
  }
}
