// Saves can come from a pasted save code, so every field is treated as untrusted:
// anything unexpected is dropped rather than trusted. Missing fields from older saves
// get sensible defaults.
import { isObject } from '../util/typeGuards.ts'
import { GARDEN_CAPACITY, type PendingBloom, type Plant } from '../game/garden.ts'
import type { Book, BookEntry, Variant } from '../game/book.ts'
import type { CachedForecast, Place } from '../weather/realWeather.ts'
import type { GrowingRun } from '../game/growingRun.ts'
import type { RestBreak } from '../game/pomodoro.ts'
import { SPECIES } from '../game/species.ts'
import { WEATHERS, type Forecast, type Weather, type WeatherOverride, type WeatherTally } from '../weather/weather.ts'

const isKnownSpecies = (id: unknown): id is string => SPECIES.some((species) => species.id === id)
const isWeather = (value: unknown): value is Weather => WEATHERS.includes(value as Weather)
const isDateKey = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
const isCount = (value: unknown): value is number => Number.isFinite(value) && (value as number) >= 0

// A plant's look. Optional: older saves don't have one, and it's left out rather than guessed.
const withSeed = (value: unknown) =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) < 2 ** 32 ? { seed: value as number } : {}

// Before the timer was its own choice, each seed had a fixed length. Sprouts and runs
// saved back then keep the length they were planted with.
const OLD_SEED_MINUTES: Record<string, number> = {
  glowcap: 15,
  zipbloom: 15,
  murkmoss: 30,
  prismpetal: 30,
  driptongue: 45,
  veilvine: 45,
  gloomorchid: 60,
  'solar-thistle': 60,
}

function cleanDuration(value: unknown, speciesId: string): number {
  if (Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 120) return value as number
  return OLD_SEED_MINUTES[speciesId] ?? 25
}

function cleanTally(value: unknown): WeatherTally {
  if (!isObject(value)) return {}
  const tally: WeatherTally = {}
  for (const weather of WEATHERS) {
    if (isCount(value[weather]) && value[weather] > 0) tally[weather] = value[weather]
  }
  return tally
}

export function cleanPlant(value: unknown): Plant | null {
  if (!isObject(value) || !isKnownSpecies(value.speciesId)) return null
  if (value.kind === 'flower') {
    return { kind: 'flower', speciesId: value.speciesId, perfect: value.perfect === true, ...withSeed(value.seed) }
  }
  if (value.kind === 'sprout' && isCount(value.elapsedSeconds)) {
    return {
      kind: 'sprout',
      speciesId: value.speciesId,
      durationMinutes: cleanDuration(value.durationMinutes, value.speciesId),
      elapsedSeconds: value.elapsedSeconds,
      weatherSeconds: cleanTally(value.weatherSeconds),
      ...withSeed(value.seed),
    }
  }
  return null
}

function cleanEntry(value: unknown): BookEntry | null {
  if (!isObject(value) || !isCount(value.count) || !isDateKey(value.firstFound)) return null
  return { count: value.count, firstFound: value.firstFound, ...withSeed(value.seed) }
}

export function cleanBook(value: unknown): Book {
  if (!isObject(value)) return {}
  const book: Book = {}
  for (const [speciesId, page] of Object.entries(value)) {
    if (!isKnownSpecies(speciesId) || !isObject(page)) continue
    const cleaned: Partial<Record<Variant, BookEntry>> = {}
    for (const variant of ['normal', 'perfect'] as const) {
      const entry = cleanEntry(page[variant])
      if (entry) cleaned[variant] = entry
    }
    if (cleaned.normal || cleaned.perfect) book[speciesId] = cleaned
  }
  return book
}

export function cleanOverride(value: unknown): WeatherOverride | null {
  if (!isObject(value) || !isDateKey(value.date) || !isWeather(value.weather)) return null
  return { date: value.date, weather: value.weather }
}

export function cleanPendingBloom(value: unknown): PendingBloom | null {
  if (!isObject(value) || !isKnownSpecies(value.speciesId)) return null
  const slot = value.slotIndex
  if (!Number.isInteger(slot) || slot < 0 || slot >= GARDEN_CAPACITY) return null
  return { speciesId: value.speciesId, perfect: value.perfect === true, slotIndex: slot, ...withSeed(value.seed) }
}

export function cleanPlace(value: unknown): Place | null {
  if (!isObject(value) || typeof value.zip !== 'string' || !/^\d{5}$/.test(value.zip)) return null
  if (!Number.isFinite(value.latitude) || !Number.isFinite(value.longitude)) return null
  return {
    zip: value.zip,
    name: String(value.name ?? '').slice(0, 80),
    state: String(value.state ?? '').slice(0, 20),
    latitude: value.latitude,
    longitude: value.longitude,
  }
}

function cleanForecast(value: unknown): Forecast | null {
  if (!isObject(value)) return null
  const { yesterday, today, tomorrow } = value
  if (!isWeather(yesterday) || !isWeather(today) || !isWeather(tomorrow)) return null
  return { yesterday, today, tomorrow }
}

export function cleanForecastCache(value: unknown): CachedForecast | null {
  if (!isObject(value) || !isDateKey(value.date) || typeof value.zip !== 'string') return null
  const forecast = cleanForecast(value.forecast)
  return forecast ? { date: value.date, zip: value.zip, forecast } : null
}

export function cleanRun(value: unknown): GrowingRun | null {
  if (!isObject(value) || !isKnownSpecies(value.speciesId)) return null
  if (!isCount(value.elapsedSeconds) || !Number.isFinite(value.lastTickAt)) return null
  const slot = value.slotIndex
  const slotIsValid = slot === null || (Number.isInteger(slot) && slot >= 0 && slot < GARDEN_CAPACITY)
  if (!slotIsValid) return null
  return {
    speciesId: value.speciesId,
    durationMinutes: cleanDuration(value.durationMinutes, value.speciesId),
    elapsedSeconds: value.elapsedSeconds,
    weatherSeconds: cleanTally(value.weatherSeconds),
    slotIndex: slot,
    lastTickAt: value.lastTickAt,
    ...withSeed(value.seed),
  }
}

export function cleanBreak(value: unknown): RestBreak | null {
  if (!isObject(value) || !isCount(value.elapsedSeconds) || !Number.isFinite(value.lastTickAt)) return null
  return { elapsedSeconds: value.elapsedSeconds, lastTickAt: value.lastTickAt }
}
