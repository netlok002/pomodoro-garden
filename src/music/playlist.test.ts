import { describe, it, expect } from 'vitest'
import { nextInOrder, playOrder, shuffled } from './playlist.ts'

const TRACKS = ['a', 'b', 'c', 'd']

// A repeatable "random" sequence, so shuffles can be checked.
const seeded = (...values: number[]) => {
  let i = 0
  return () => values[i++ % values.length]
}

describe('shuffled', () => {
  it('keeps every track exactly once and leaves the original alone', () => {
    const result = shuffled(TRACKS, seeded(0.9, 0.1, 0.5))
    expect([...result].sort()).toEqual(TRACKS)
    expect(TRACKS).toEqual(['a', 'b', 'c', 'd'])
  })

  it('really changes the order', () => {
    expect(shuffled(TRACKS, seeded(0))).not.toEqual(TRACKS)
  })
})

describe('playOrder', () => {
  it('starts at the picked track and wraps around the station', () => {
    expect(playOrder(TRACKS, 'c')).toEqual(['c', 'd', 'a', 'b'])
  })

  it('shuffles when nothing is picked', () => {
    const order = playOrder(TRACKS, null, seeded(0))
    expect([...order].sort()).toEqual(TRACKS)
    expect(order).not.toEqual(TRACKS)
  })

  it('shuffles when the picked track is not in this station', () => {
    expect([...playOrder(TRACKS, 'zzz')].sort()).toEqual(TRACKS)
  })
})

describe('nextInOrder', () => {
  it('moves to the following track and wraps at the end', () => {
    expect(nextInOrder(['c', 'd', 'a'], 'c')).toBe('d')
    expect(nextInOrder(['c', 'd', 'a'], 'a')).toBe('c')
  })

  it('starts from the top when nothing has played yet', () => {
    expect(nextInOrder(['c', 'd', 'a'], null)).toBe('c')
    expect(nextInOrder(['c', 'd', 'a'], 'gone')).toBe('c')
  })

  it('has nothing to play for an empty station', () => {
    expect(nextInOrder([], null)).toBeNull()
  })
})
