import { GARDEN_CAPACITY, type Garden } from '../game/garden.ts'
import { getSpecies } from '../game/species.ts'
import { plantArt } from './plantView.ts'
import { speciesArt } from '../art/art.ts'

// Plants grow from the flowerbox's soil, so they skip their own patch of ground.
const IN_BOX = { ground: false }

export interface GardenHandlers {
  onSproutClick: (slotIndex: number) => void
  onFlowerClick: (slotIndex: number) => void
  // Called with a slot when the pointer moves onto a sprout, and null when it leaves.
  onSproutHover: (slotIndex: number | null) => void
}

// Handlers are omitted while a timer runs, so nothing can be resumed or picked mid-session.
// known: species that have bloomed before; other sprouts stay nameless.
export function renderGarden(container: HTMLElement, garden: Garden, known: Set<string>, handlers?: GardenHandlers) {
  const clickable = handlers ? ' clickable' : ''

  const slots = Array.from({ length: GARDEN_CAPACITY }, (_, index) => {
    const plant = garden[index]
    if (!plant) return '<div class="garden-slot empty"></div>'

    const species = getSpecies(plant.speciesId)
    if (plant.kind === 'flower') {
      const title = handlers ? `Pick ${species.name}` : species.name
      const perfect = plant.perfect ? ' perfect' : ''
      return `<div class="garden-slot flower${perfect}${clickable}" data-slot="${index}" title="${title}">${speciesArt(species.id, IN_BOX)}</div>`
    }

    const minutesLeft = Math.ceil((plant.durationMinutes * 60 - plant.elapsedSeconds) / 60)
    const name = known.has(species.id) ? `${species.name} sprout` : 'Mystery sprout'
    return `
      <div class="garden-slot sprout${clickable}" data-slot="${index}" aria-label="${name}, ${minutesLeft} minutes left">
        ${plantArt(species, plant.elapsedSeconds, plant.durationMinutes, IN_BOX)}
        <span class="garden-slot-minutes">${minutesLeft}m</span>
      </div>
    `
  }).join('')

  container.innerHTML = slots

  if (!handlers) return
  container.querySelectorAll<HTMLElement>('.garden-slot.sprout').forEach((slot) => {
    slot.addEventListener('click', () => handlers.onSproutClick(Number(slot.dataset.slot)))
    slot.addEventListener('mouseenter', () => handlers.onSproutHover(Number(slot.dataset.slot)))
    slot.addEventListener('mouseleave', () => handlers.onSproutHover(null))
  })
  container.querySelectorAll<HTMLElement>('.garden-slot.flower').forEach((slot) => {
    slot.addEventListener('click', () => handlers.onFlowerClick(Number(slot.dataset.slot)))
  })
}
