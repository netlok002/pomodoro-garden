import { describe, it, expect } from 'vitest'
import { bookArt, flowerboxArt, noteArt, radioArt, seedArt, sparkleArt, weatherArt } from './art.ts'
import { WEATHERS } from '../weather/weather.ts'
import { SPECIES } from '../game/species.ts'

describe('seedArt', () => {
  it('has a different seed drawing for every species', () => {
    const drawings = SPECIES.map((species) => seedArt(species.id))
    for (const drawing of drawings) expect(drawing).toContain('<svg')
    expect(new Set(drawings).size).toBe(SPECIES.length)
  })
})

describe('weatherArt', () => {
  it('has a drawing for every weather', () => {
    for (const weather of WEATHERS) {
      expect(weatherArt(weather)).toContain('<svg')
    }
  })
})

describe('sparkleArt', () => {
  it('is a drawing', () => {
    expect(sparkleArt()).toContain('<svg')
  })
})

describe('bookArt', () => {
  it('is a drawing', () => {
    expect(bookArt()).toContain('<svg')
  })
})

describe('ground lines', () => {
  const GROUND = 'M9 44 C17 43 31 45 39 44'

  it('draws seeds on a patch of ground by default', () => {
    expect(seedArt('glowcap')).toContain(GROUND)
  })

  it('leaves the ground out when the seed sits in the flowerbox', () => {
    expect(seedArt('glowcap', { ground: false })).not.toContain(GROUND)
  })
})

describe('flowerboxArt', () => {
  it('is a drawing', () => {
    expect(flowerboxArt()).toContain('<svg')
  })
})

describe('radioArt', () => {
  it('is a drawing', () => {
    expect(radioArt()).toContain('<svg')
  })
})

describe('noteArt', () => {
  it('has a drawing for each kind of note', () => {
    expect(noteArt('single')).toContain('<svg')
    expect(noteArt('pair')).toContain('<svg')
  })
})
