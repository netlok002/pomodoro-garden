import { describe, it, expect } from 'vitest'
import { grownSpecies } from './discovery.ts'
import { emptyGarden, placePlant } from './garden.ts'

describe('grownSpecies', () => {
  it('knows nothing in a brand-new garden', () => {
    expect(grownSpecies({}, emptyGarden(), null).size).toBe(0)
  })

  it('knows flowers pressed in the book, blooming in the garden, or just bloomed', () => {
    const book = { murkmoss: { normal: { count: 1, firstFound: '2026-11-01' } } }
    const garden = placePlant(emptyGarden(), { kind: 'flower', speciesId: 'glowcap', perfect: false })
    const grown = grownSpecies(book, garden, { speciesId: 'veilvine', perfect: true, slotIndex: 0 })
    expect([...grown].sort()).toEqual(['glowcap', 'murkmoss', 'veilvine'])
  })

  it('does not count a sprout that has not bloomed yet', () => {
    const garden = placePlant(emptyGarden(), { kind: 'sprout', speciesId: 'zipbloom', durationMinutes: 25, elapsedSeconds: 60, weatherSeconds: {} })
    expect(grownSpecies({}, garden, null).has('zipbloom')).toBe(false)
  })
})
