// Small, repeatable randomness for drawing plants: the same seed always gives the same plant.

// mulberry32: a tiny seeded random number generator (0 <= n < 1).
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// A fresh seed for a newly planted plant.
export function newSeed(): number {
  return Math.floor(Math.random() * 2 ** 31)
}

// Plants saved before plants had seeds get one worked out from where they are, so they
// keep the same look every time the game loads.
export function seedFromText(text: string): number {
  let value = 2166136261
  for (let i = 0; i < text.length; i++) {
    value ^= text.charCodeAt(i)
    value = Math.imul(value, 16777619)
  }
  return value >>> 0
}
