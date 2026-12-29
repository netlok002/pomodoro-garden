import { describe, expect, it } from 'vitest'
import { newSeed, rng, seedFromText } from './random.ts'

describe('rng', () => {
  it('repeats for the same seed and stays between 0 and 1', () => {
    const a = rng(42)
    const b = rng(42)
    const values = [a(), a(), a()]
    expect(values).toEqual([b(), b(), b()])
    for (const value of values) expect(value).toBeGreaterThanOrEqual(0)
    for (const value of values) expect(value).toBeLessThan(1)
  })

  it('differs between seeds', () => {
    expect(rng(1)()).not.toBe(rng(2)())
  })
})

describe('seeds', () => {
  it('works out the same seed from the same text', () => {
    expect(seedFromText('glowcap:2')).toBe(seedFromText('glowcap:2'))
    expect(seedFromText('glowcap:2')).not.toBe(seedFromText('glowcap:3'))
  })

  it('makes whole-number seeds', () => {
    expect(Number.isInteger(newSeed())).toBe(true)
  })
})
