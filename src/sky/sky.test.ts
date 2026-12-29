import { describe, expect, it } from 'vitest'
import { tintFor } from './sky.ts'

const at = (hours: number, minutes = 0) => new Date(2026, 11, 29, hours, minutes)

describe('tintFor', () => {
  it('is night late and early, and day at noon', () => {
    expect(tintFor(at(23)).night).toBe(true)
    expect(tintFor(at(3)).night).toBe(true)
    expect(tintFor(at(12)).night).toBe(false)
  })

  it('blends smoothly between the hours', () => {
    expect(tintFor(at(12, 30)).top).toMatch(/^rgb\(\d+, \d+, \d+\)$/)
    expect(tintFor(at(6)).top).not.toBe(tintFor(at(12)).top)
  })
})
