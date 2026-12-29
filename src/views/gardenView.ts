import { GARDEN_CAPACITY, plantSeed, type Garden } from '../game/garden.ts'
import { getSpecies } from '../game/species.ts'
import { PlantView } from '../art/flora.ts'

export interface GardenHandlers {
  onSproutClick: (slotIndex: number) => void
  onFlowerClick: (slotIndex: number) => void
  // Called with a slot when the pointer moves onto a sprout, and null when it leaves.
  onSproutHover: (slotIndex: number | null) => void
}

// Handlers are omitted while a timer runs, so nothing can be resumed or picked mid-session.
// known: species that have bloomed before; other sprouts stay nameless.
// reserved: the empty slot held for the plant growing now (or the bloom waiting), which glows.
export function renderGarden(container: HTMLElement, garden: Garden, known: Set<string>, handlers?: GardenHandlers, reserved = -1) {
  const slots = Array.from({ length: GARDEN_CAPACITY }, (_, index) => {
    const plant = garden[index]
    const slot = document.createElement(plant && handlers ? 'button' : 'div')
    slot.className = 'garden-slot'
    slot.dataset.slot = String(index)
    if (slot instanceof HTMLButtonElement) slot.type = 'button'

    if (!plant) {
      slot.classList.add(index === reserved ? 'reserved' : 'empty')
      return slot
    }

    const species = getSpecies(plant.speciesId)
    const view = new PlantView(species, plantSeed(plant, index), { ground: false, perfect: plant.kind === 'flower' && plant.perfect })
    slot.append(view.svg)

    if (plant.kind === 'flower') {
      view.set(1)
      slot.classList.add('flower')
      if (plant.perfect) slot.classList.add('perfect')
      const name = `${plant.perfect ? 'Perfect ' : ''}${species.name}`
      slot.title = handlers ? `${name} · tap to press into your book` : name
      slot.setAttribute('aria-label', handlers ? `${name}. Press into the Flower Book` : name)
    } else {
      view.set(plant.elapsedSeconds / (plant.durationMinutes * 60))
      slot.classList.add('sprout')
      const minutesLeft = Math.ceil((plant.durationMinutes * 60 - plant.elapsedSeconds) / 60)
      const name = known.has(species.id) ? `${species.name} sprout` : 'Mystery sprout'
      slot.setAttribute('aria-label', `${name}, ${minutesLeft} minutes left${handlers ? '. Keep growing' : ''}`)
      slot.insertAdjacentHTML('beforeend', `<span class="garden-slot-minutes" aria-hidden="true">${minutesLeft}m</span>`)
    }

    if (handlers) {
      slot.classList.add('clickable')
      if (plant.kind === 'flower') slot.addEventListener('click', () => handlers.onFlowerClick(index))
      else {
        slot.addEventListener('click', () => handlers.onSproutClick(index))
        slot.addEventListener('mouseenter', () => handlers.onSproutHover(index))
        slot.addEventListener('mouseleave', () => handlers.onSproutHover(null))
      }
    }
    return slot
  })

  container.replaceChildren(...slots)
}
