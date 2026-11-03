// The order a station's tracks play in. Pure rules, no audio, so they're easy to test.
// - Shuffle (no track picked): every track once in a random order, then round again.
// - A picked track: that track first, then the rest of the station in order, wrapping around.

// A copy of items in random order (Fisher–Yates). random() is 0..1, like Math.random.
export function shuffled<T>(items: T[], random: () => number = Math.random): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

// The play order for a station: rotated to start at the picked track, or shuffled when
// nothing is picked (or the picked track isn't in this station).
export function playOrder(trackIds: string[], startId: string | null, random: () => number = Math.random): string[] {
  const start = startId === null ? -1 : trackIds.indexOf(startId)
  if (start === -1) return shuffled(trackIds, random)
  return [...trackIds.slice(start), ...trackIds.slice(0, start)]
}

// The track after the current one, wrapping back to the start. An unknown current track
// (or none yet) starts the order from the top.
export function nextInOrder(order: string[], currentId: string | null): string | null {
  if (order.length === 0) return null
  const index = currentId === null ? -1 : order.indexOf(currentId)
  return order[(index + 1) % order.length]
}
