import { seedFromText } from '../util/random.ts'
import type { WeatherTally } from '../weather/weather.ts'

export const GARDEN_CAPACITY = 5

export interface Flower {
  kind: 'flower'
  speciesId: string
  perfect: boolean
  // Decides this plant's own look (height, lean, colour, petals). Older saves have none.
  seed?: number
}

export interface Sprout {
  kind: 'sprout'
  speciesId: string
  // The focus timer it was planted with, so a resumed sprout keeps its length.
  durationMinutes: number
  elapsedSeconds: number
  weatherSeconds: WeatherTally
  seed?: number
}

export type Plant = Flower | Sprout

// A flower that just bloomed, waiting for the player to plant it or pick it.
// slotIndex is the garden slot held for it if planted.
export interface PendingBloom {
  speciesId: string
  perfect: boolean
  slotIndex: number
  seed?: number
}

// A fixed row of slots; null is an empty patch of ground. Plants never move once placed.
export type Slot = Plant | null

export type Garden = Slot[]

export function emptyGarden(): Garden {
  return Array<Slot>(GARDEN_CAPACITY).fill(null)
}

// New plants start in the middle of the box and work outward, left before right.
export const PLANTING_ORDER: number[] = (() => {
  const middle = Math.floor((GARDEN_CAPACITY - 1) / 2)
  const order = [middle]
  for (let step = 1; order.length < GARDEN_CAPACITY; step++) {
    if (middle - step >= 0) order.push(middle - step)
    if (middle + step < GARDEN_CAPACITY) order.push(middle + step)
  }
  return order
})()

export function nextEmptySlot(garden: Garden): number {
  return PLANTING_ORDER.find((slot) => garden[slot] === null) ?? -1
}

export function isFull(garden: Garden): boolean {
  return nextEmptySlot(garden) === -1
}

export function placePlant(garden: Garden, plant: Plant, slotIndex?: number): Garden {
  const target = slotIndex ?? nextEmptySlot(garden)
  if (target === -1) throw new Error('Garden is full')
  return garden.map((existing, index) => (index === target ? plant : existing))
}

export function removePlant(garden: Garden, slotIndex: number): Garden {
  return garden.map((existing, index) => (index === slotIndex ? null : existing))
}

// The seed that decides how a plant looks. Plants saved before seeds existed get one
// worked out from their species and slot, so they look the same on every load.
export function plantSeed(plant: { speciesId: string; seed?: number }, slotIndex: number): number {
  return plant.seed ?? seedFromText(`${plant.speciesId}:${slotIndex}`)
}
