import type { Weather } from '../weather/weather.ts'

// Any seed can grow under any timer; the species decides the flower and its favourite weather.
export interface Species {
  id: string
  name: string
  perfectWeather: Weather
}

export const SPECIES: Species[] = [
  { id: 'glowcap', name: 'Glowcap', perfectWeather: 'rainy' },
  { id: 'zipbloom', name: 'Zipbloom', perfectWeather: 'partly-cloudy' },
  { id: 'murkmoss', name: 'Murkmoss', perfectWeather: 'overcast' },
  { id: 'prismpetal', name: 'Prismpetal', perfectWeather: 'clear' },
  { id: 'driptongue', name: 'Driptongue', perfectWeather: 'rainy' },
  { id: 'veilvine', name: 'Veilvine', perfectWeather: 'partly-cloudy' },
  { id: 'gloomorchid', name: 'Gloomorchid', perfectWeather: 'overcast' },
  { id: 'solar-thistle', name: 'Solar Thistle', perfectWeather: 'clear' },
]

export function getSpecies(id: string): Species {
  const species = SPECIES.find((candidate) => candidate.id === id)
  if (!species) throw new Error(`Unknown species: ${id}`)
  return species
}
