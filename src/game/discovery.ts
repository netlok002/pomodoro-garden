// Which seeds the player knows. A seed stays a mystery (no name, nothing about it) until
// its flower has bloomed once. A bloom is always either waiting, in the garden or
// pressed in the book, so the answer can be worked out from the save without new fields.
import type { Book } from './book.ts'
import type { Garden, PendingBloom } from './garden.ts'

export function grownSpecies(book: Book, garden: Garden, pendingBloom: PendingBloom | null): Set<string> {
  const grown = new Set(Object.keys(book))
  for (const plant of garden) if (plant?.kind === 'flower') grown.add(plant.speciesId)
  if (pendingBloom) grown.add(pendingBloom.speciesId)
  return grown
}
