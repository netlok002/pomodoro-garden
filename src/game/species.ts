import type { Weather } from '../weather/weather.ts'

export type LeafShape = 'round' | 'spiky' | 'thin'

// Any seed can grow under any timer; the species decides the flower and its favourite weather.
export interface Species {
  id: string
  name: string
  perfectWeather: Weather
  // Watercolour wash for the bloom, and its accent (centre, freckles, drips).
  color: string
  accent: string
  leaf: LeafShape
  // Stem height on the 100-wide plant canvas.
  height: number
  // A line of field notes for the Flower Book.
  notes: string
}

export const SPECIES: Species[] = [
  {
    id: 'glowcap',
    name: 'Glowcap',
    perfectWeather: 'rainy',
    color: '#e8cf86',
    accent: '#fff3b0',
    leaf: 'round',
    height: 50,
    notes: 'Its freckles brighten when the sky goes grey and the drops start falling.',
  },
  {
    id: 'zipbloom',
    name: 'Zipbloom',
    perfectWeather: 'partly-cloudy',
    color: '#efc46f',
    accent: '#d98f86',
    leaf: 'thin',
    height: 66,
    notes: 'Twitches open between clouds, as if it can’t decide whether to trust the sun.',
  },
  {
    id: 'murkmoss',
    name: 'Murkmoss',
    perfectWeather: 'overcast',
    color: '#b4c2a0',
    accent: '#8fa27c',
    leaf: 'round',
    height: 44,
    notes: 'Puffs up like a sleepy cloud. Prefers days when nothing much happens.',
  },
  {
    id: 'prismpetal',
    name: 'Prismpetal',
    perfectWeather: 'clear',
    color: '#a9c6d8',
    accent: '#e9f3f8',
    leaf: 'spiky',
    height: 62,
    notes: 'Each crystal petal bends a little light. On clear days it throws rainbows.',
  },
  {
    id: 'driptongue',
    name: 'Driptongue',
    perfectWeather: 'rainy',
    color: '#d9a5a8',
    accent: '#a9c6d8',
    leaf: 'round',
    height: 56,
    notes: 'Drinks the rain and gives a little back, one slow drop at a time.',
  },
  {
    id: 'veilvine',
    name: 'Veilvine',
    perfectWeather: 'partly-cloudy',
    color: '#c1b2d3',
    accent: '#e2d8ec',
    leaf: 'thin',
    height: 64,
    notes: 'Its tendrils drift like a jellyfish in a current nobody else can feel.',
  },
  {
    id: 'gloomorchid',
    name: 'Gloomorchid',
    perfectWeather: 'overcast',
    color: '#b893b0',
    accent: '#c1b2d3',
    leaf: 'spiky',
    height: 58,
    notes: 'Watches. Not unkindly. It just likes to know where you are.',
  },
  {
    id: 'solar-thistle',
    name: 'Solar Thistle',
    perfectWeather: 'clear',
    color: '#eab38f',
    accent: '#efd88e',
    leaf: 'spiky',
    height: 60,
    notes: 'A slow-turning crown of rays that drinks every minute of sun it can get.',
  },
]

export function getSpecies(id: string): Species {
  const species = SPECIES.find((candidate) => candidate.id === id)
  if (!species) throw new Error(`Unknown species: ${id}`)
  return species
}
