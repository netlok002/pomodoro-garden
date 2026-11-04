// The pomodoro rhythm: a focus timer the player picks, then a short break.
// Each focus length plus its 5-minute break makes a round 20, 30, 45 or 60 minutes.

export const FOCUS_MINUTES = [15, 25, 40, 55] as const
export const DEFAULT_FOCUS_MINUTES = 25
export const BREAK_MINUTES = 5

// The break after a bloom, kept in real time like a growing run, so a locked phone or
// a reload carries on counting.
export interface RestBreak {
  elapsedSeconds: number
  lastTickAt: number
}

export function startBreak(now: number): RestBreak {
  return { elapsedSeconds: 0, lastTickAt: now }
}

// speed is 1 except with the dev speed-up shortcuts.
export function advanceBreak(rest: RestBreak, now: number, speed: number): RestBreak {
  const passed = (Math.max(0, now - rest.lastTickAt) / 1000) * speed
  return { elapsedSeconds: rest.elapsedSeconds + passed, lastTickAt: now }
}

export function breakSecondsLeft(rest: RestBreak): number {
  return Math.max(0, Math.ceil(BREAK_MINUTES * 60 - rest.elapsedSeconds))
}

export function isBreakDone(rest: RestBreak): boolean {
  return breakSecondsLeft(rest) === 0
}
