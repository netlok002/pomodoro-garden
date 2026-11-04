import { openModal } from './modal.ts'
import { SPECIES } from '../game/species.ts'
import { seedArt } from '../art/art.ts'
import { pointOnCircle, wedgePath } from './wheel.ts'
import { seedLabel } from './plantView.ts'

const ART_RADIUS = 60
const ART_SIZE = 40
const WEDGE_DEGREES = 360 / SPECIES.length

// A wheel of seeds, each drawn so it can be told apart by eye. Seeds that haven't
// bloomed yet are only "Mystery seed" (shown when hovering or read by a screen reader).
export function openSeedPicker(currentSpeciesId: string, known: Set<string>, onSelect: (speciesId: string) => void) {
  openModal((body, close) => {
    const wedges = SPECIES.map((species, index) => {
      const startAngle = index * WEDGE_DEGREES
      const art = pointOnCircle(startAngle + WEDGE_DEGREES / 2, ART_RADIUS)
      const isSelected = species.id === currentSpeciesId
      return `
        <path
          class="wheel-wedge${isSelected ? ' selected' : ''}"
          data-species-id="${species.id}"
          d="${wedgePath(startAngle, startAngle + WEDGE_DEGREES)}"
          role="button"
          aria-label="${seedLabel(species, known.has(species.id))}"
        ><title>${seedLabel(species, known.has(species.id))}</title></path>
        <foreignObject class="wheel-art" x="${art.x - ART_SIZE / 2}" y="${art.y - ART_SIZE / 2}" width="${ART_SIZE}" height="${ART_SIZE}">${seedArt(species.id)}</foreignObject>
      `
    }).join('')

    body.innerHTML = `
      <svg class="wheel" viewBox="0 0 200 200">
        ${wedges}
      </svg>
    `

    const onClick = (event: MouseEvent) => {
      const target = (event.target as SVGElement).closest<SVGPathElement>('.wheel-wedge')
      if (!target) return
      onSelect(target.dataset.speciesId!)
      close()
    }

    body.addEventListener('click', onClick)
    return () => body.removeEventListener('click', onClick)
  })
}
