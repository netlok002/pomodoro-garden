import { describe, it, expect } from 'vitest'
import { BREAK_MINUTES, FOCUS_MINUTES, advanceBreak, breakSecondsLeft, isBreakDone, startBreak } from './pomodoro.ts'

const T0 = 1_000_000

describe('focus lengths', () => {
  it('add up to round sessions with their break', () => {
    expect(FOCUS_MINUTES.map((minutes) => minutes + BREAK_MINUTES)).toEqual([20, 30, 45, 60])
  })
})

describe('the break', () => {
  it('starts with the full five minutes left', () => {
    expect(breakSecondsLeft(startBreak(T0))).toBe(5 * 60)
  })

  it('counts down in real time, catching up after a locked phone', () => {
    const rest = advanceBreak(startBreak(T0), T0 + 3 * 60_000, 1)
    expect(breakSecondsLeft(rest)).toBe(2 * 60)
    expect(isBreakDone(rest)).toBe(false)
  })

  it('is done after five minutes and never goes below zero', () => {
    const rest = advanceBreak(startBreak(T0), T0 + 9 * 60_000, 1)
    expect(isBreakDone(rest)).toBe(true)
    expect(breakSecondsLeft(rest)).toBe(0)
  })

  it('speeds up for the dev shortcuts and ignores clocks jumping back', () => {
    expect(advanceBreak(startBreak(T0), T0 + 1_000, 20).elapsedSeconds).toBe(20)
    expect(advanceBreak(startBreak(T0), T0 - 5_000, 1).elapsedSeconds).toBe(0)
  })
})
