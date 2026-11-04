import { bloomStageFor, growthStage, stageName } from '../game/growth.ts'
import { seedArt, sparkleArt, speciesArt, stageArt, type PlantArtOptions } from '../art/art.ts'
import type { Species } from '../game/species.ts'

// What a seed is called on screen: nothing gives it away until it has bloomed once.
export const seedLabel = (species: Species, known: boolean) => (known ? `${species.name} seed` : 'Mystery seed')

function stageOf(elapsedSeconds: number, durationMinutes: number) {
  const durationSeconds = durationMinutes * 60
  return stageName(growthStage(elapsedSeconds, durationSeconds), bloomStageFor(durationSeconds))
}

// A planted seed still looks like its own species' seed until it sprouts.
export function plantArt(species: Species, elapsedSeconds: number, durationMinutes: number, options: PlantArtOptions = {}): string {
  const stage = stageOf(elapsedSeconds, durationMinutes)
  if (stage === 'bloom') return speciesArt(species.id, options)
  if (stage === 'seed') return seedArt(species.id, options)
  return stageArt(stage, options)
}

export function renderGrowingPlant(container: HTMLElement, species: Species, elapsedSeconds: number, durationMinutes: number, known: boolean) {
  const stage = stageOf(elapsedSeconds, durationMinutes)
  container.innerHTML = `
    <div class="plant-art">${plantArt(species, elapsedSeconds, durationMinutes)}</div>
    <p>${known ? species.name : 'Mystery plant'} · ${stage}</p>
  `
}

// The chosen seed while idle. The whole thing is a button that opens the seed picker.
export function renderSeedChoice(container: HTMLElement, species: Species, known: boolean) {
  container.innerHTML = `
    <button type="button" class="seed-choice" aria-label="${seedLabel(species, known)}. Choose a seed">
      <span class="plant-art">${seedArt(species.id)}</span>
      <span class="seed-choice-label">${seedLabel(species, known)}</span>
      <span class="choice-hint">tap to change seed</span>
    </button>
  `
}

// Where the twinkles sit around the bloom, as % of the stage, with staggered timing.
const SPARKLES = [
  { left: 12, top: 18, delay: 0 },
  { left: 84, top: 12, delay: 0.7 },
  { left: 90, top: 58, delay: 1.4 },
  { left: 6, top: 62, delay: 2.1 },
  { left: 50, top: 2, delay: 1.1 },
]

export function renderCelebration(container: HTMLElement, species: Species, perfect: boolean) {
  const sparkles = SPARKLES.map(
    ({ left, top, delay }) =>
      `<span class="sparkle" style="left: ${left}%; top: ${top}%; animation-delay: ${delay}s">${sparkleArt()}</span>`,
  ).join('')

  container.innerHTML = `
    <div class="celebration">
      ${sparkles}
      <div class="plant-art celebration-art${perfect ? ' perfect' : ''}">${speciesArt(species.id)}</div>
    </div>
    <p>${perfect ? 'A perfect ' : 'A '}${species.name} bloomed!</p>
  `
}
