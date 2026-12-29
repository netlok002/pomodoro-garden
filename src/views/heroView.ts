// The big round window in the middle of the page: the plant growing inside it, a ring
// that fills as the timer runs, a breathing glow during breaks, and the flourishes
// (a burst of petals on bloom, a pressed flower flying into the book).
import { PlantView } from '../art/flora.ts'
import { sparkleArt } from '../art/art.ts'
import type { Species } from '../game/species.ts'

// What a seed is called on screen: nothing gives it away until it has bloomed once.
export const seedLabel = (species: Species, known: boolean) => (known ? `${species.name} seed` : 'Mystery seed')

// The look of the seed shown while choosing, the same every time, so flicking through is calm.
export const choiceSeed = (speciesIndex: number) => 1000 + speciesIndex * 7919

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export interface HeroElements {
  hero: HTMLElement
  plant: HTMLElement
  ring: SVGCircleElement
  burst: HTMLElement
}

export function createHero({ hero, plant, ring, burst }: HeroElements) {
  let view: PlantView | null = null
  let key = ''

  return {
    // Shows a plant at a point in its life (0 = seed, 1 = full bloom). The same plant
    // only moves on; a different one fades in.
    show(species: Species, seed: number, progress: number, perfect = false) {
      const next = `${species.id}:${seed}:${perfect}`
      if (next !== key) {
        key = next
        view = new PlantView(species, seed, { perfect })
        plant.replaceChildren(view.svg)
        if (!reducedMotion()) {
          view.svg.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], {
            duration: 380,
            easing: 'ease-out',
          })
        }
      }
      view!.set(progress)
      hero.classList.toggle('perfect', perfect && progress >= 1)
    },

    grow(progress: number) {
      view?.set(progress)
    },

    setRing(fraction: number) {
      ring.style.strokeDashoffset = String(1 - Math.min(1, Math.max(0, fraction)))
    },

    // Petals and sparkles thrown out of the window when a flower blooms.
    celebrate(species: Species, perfect: boolean) {
      if (reducedMotion()) return
      const pieces = perfect ? 22 : 14
      for (let i = 0; i < pieces; i++) {
        const bit = document.createElement('span')
        const isSparkle = i % 3 === 0
        bit.className = isSparkle ? 'bit bit-sparkle' : 'bit bit-petal'
        if (isSparkle) bit.innerHTML = sparkleArt()
        else bit.style.background = i % 2 ? species.color : species.accent
        burst.append(bit)
        const angle = (Math.PI * 2 * i) / pieces + Math.random() * 0.4
        const distance = 90 + Math.random() * 70
        const x = Math.cos(angle) * distance
        const y = Math.sin(angle) * distance
        bit.animate(
          [
            { transform: 'translate(-50%, -50%) scale(0.2) rotate(0deg)', opacity: 1 },
            {
              transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y - 20}px)) scale(1) rotate(${Math.random() * 360}deg)`,
              opacity: 1,
              offset: 0.6,
            },
            {
              transform: `translate(calc(-50% + ${x * 1.1}px), calc(-50% + ${y + 40}px)) scale(0.6) rotate(${Math.random() * 540}deg)`,
              opacity: 0,
            },
          ],
          { duration: 1600 + Math.random() * 600, easing: 'cubic-bezier(.2,.7,.3,1)' },
        ).onfinish = () => bit.remove()
      }
    },
  }
}

export type Hero = ReturnType<typeof createHero>

// A pressed flower flies from where it was into the Flower Book button.
export function flyToBook(from: Element, book: HTMLElement) {
  const svg = from.querySelector('svg.plant')
  if (!svg || reducedMotion()) return
  const start = svg.getBoundingClientRect()
  const end = book.getBoundingClientRect()
  const ghost = svg.cloneNode(true) as SVGElement
  ghost.classList.add('flying')
  Object.assign(ghost.style, { left: `${start.left}px`, top: `${start.top}px`, width: `${start.width}px`, height: `${start.height}px` })
  document.body.append(ghost)
  const dx = end.left + end.width / 2 - (start.left + start.width / 2)
  const dy = end.top + end.height / 2 - (start.top + start.height / 2)
  const scale = Math.max(0.12, end.width / start.width)
  ghost.animate(
    [
      { transform: 'none', opacity: 1 },
      { transform: `translate(${dx * 0.4}px, ${dy * 0.4 - 60}px) rotate(-12deg) scale(${(1 + scale) / 2})`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy}px) rotate(-20deg) scale(${scale})`, opacity: 0.2 },
    ],
    { duration: 850, easing: 'cubic-bezier(.5,0,.3,1)' },
  ).onfinish = () => {
    ghost.remove()
    book.animate([{ transform: 'none' }, { transform: 'scale(1.18) rotate(-6deg)' }, { transform: 'none' }], {
      duration: 380,
      easing: 'ease-out',
    })
  }
}

// A short message that slides up from the bottom and fades away.
export function createToast(element: HTMLElement) {
  let timer: number | undefined
  return (text: string) => {
    if (!text) return
    element.textContent = text
    element.classList.add('show')
    clearTimeout(timer)
    timer = window.setTimeout(() => element.classList.remove('show'), 3800)
  }
}
