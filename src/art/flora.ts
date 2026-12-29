// Procedural ink-and-watercolour plants that grow continuously.
//
// Every plant is drawn from its species plus its own random seed, so no two Glowcaps are
// quite alike (height, lean, leaves, colour, petal count). `set(progress)` moves it
// smoothly from seed (0) to full bloom (1): the seed sinks into the soil, the stem draws
// itself upward, leaves unfurl as the stem passes them, a bud swells, then it opens.
//
// Canvas: 100 x 130, ground line at y = 120. Heads are drawn around (0, 0) = stem tip.
import { rng } from '../util/random.ts'
import type { Species } from '../game/species.ts'

const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const f = (n: number) => n.toFixed(2)

// The pencil wobble and watercolour bleed, shared by every plant on the page. The region
// is kept snug around the 100x130 plant box: Safari draws nothing at all when a filter
// region gets too large in device pixels (as it did on iPhones). Phones get one octave of
// noise instead of two or three: the wobble looks nearly the same and costs far less, as
// every line of every plant runs through these on each frame something moves.
export function plantFilters(light = matchMedia('(pointer: coarse)').matches): string {
  const octaves = (n: number) => (light ? 1 : n)
  const region = 'filterUnits="userSpaceOnUse" x="-40" y="-40" width="180" height="210"'
  return `
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <defs>
    <filter id="pg-ink-a" ${region}>
      <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="${octaves(2)}" seed="3" />
      <feDisplacementMap in="SourceGraphic" scale="1.4" />
    </filter>
    <filter id="pg-ink-b" ${region}>
      <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="${octaves(2)}" seed="11" />
      <feDisplacementMap in="SourceGraphic" scale="2.4" />
    </filter>
    <filter id="pg-wash" ${region}>
      <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="${octaves(3)}" seed="7" result="noise" />
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="3.2" result="bled" />
      <feGaussianBlur in="bled" stdDeviation="0.35" />
    </filter>
  </defs>
</svg>`
}

// A shape painted twice: a slightly offset watercolour wash, then two wobbly ink lines.
export function inked(d: string, fill?: string, cls = ''): string {
  const wash = fill ? `<path class="wash" d="${d}" fill="${fill}" />` : ''
  return `${wash}<path class="ink ${cls}" d="${d}" /><path class="ink echo ${cls}" d="${d}" />`
}

export const circle = (x: number, y: number, r: number) =>
  `M${f(x - r)} ${f(y)} a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0 a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0`

function burst(cx: number, cy: number, inner: number, outer: number, spikes: number): string {
  const pts = Array.from({ length: spikes * 2 }, (_, i) => {
    const r = i % 2 === 0 ? outer : inner
    const a = (Math.PI / spikes) * i - Math.PI / 2
    return `${f(cx + r * Math.cos(a))} ${f(cy + r * Math.sin(a))}`
  })
  return `M${pts.join(' L')} Z`
}

// ---- Colour ------------------------------------------------------------------------------

function shiftColor(hex: string, dHue: number, dLight: number): string {
  const n = parseInt(hex.slice(1), 16)
  let r = ((n >> 16) & 255) / 255
  let g = ((n >> 8) & 255) / 255
  let b = (n & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  let h = 0
  let s = 0
  const l = (max + min) / 2
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
    h /= 6
  }
  h = (h + dHue / 360 + 1) % 1
  const l2 = clamp(l + dLight)
  const q = l2 < 0.5 ? l2 * (1 + s) : l2 + s - l2 * s
  const p = 2 * l2 - q
  const hue = (t: number) => {
    t = (t + 1) % 1
    if (t < 1 / 6) return p + (q - p) * 6 * t
    if (t < 1 / 2) return q
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
    return p
  }
  ;[r, g, b] = s === 0 ? [l2, l2, l2] : [hue(h + 1 / 3), hue(h), hue(h - 1 / 3)]
  return `#${[r, g, b].map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('')}`
}

// ---- Seeds (bottom at y = 0) -------------------------------------------------------------

function seedShape(s: Species): string {
  const c = s.color
  switch (s.id) {
    case 'glowcap':
      return inked(circle(0, -6.5, 6.5), c) + inked(`${circle(-2, -8, 1)} ${circle(2.5, -6, 1.1)} ${circle(0, -3, 0.8)}`, s.accent)
    case 'zipbloom':
      return inked('M-8 -5 C-8 -11 8 -11 8 -5 C8 1 -8 1 -8 -5 Z', c) + inked('M-6.5 -5 L-4 -7.5 L-1.5 -3 L1 -7.5 L3.5 -3 L6.5 -6')
    case 'murkmoss':
      return inked('M-7 -5 C-8 -10 -4 -12 -1 -11 C2 -13 7 -11 7 -7 C9 -4 6 0 2 -1 C-1 1 -6 0 -7 -5 Z', c) +
        inked('M-8 -9 L-10 -10.5 M-3 -11.8 L-4 -14 M3 -12.2 L4 -14.2 M8 -8 L10 -9.5')
    case 'prismpetal':
      return inked('M0 -15 L7 -8 L0 0 L-7 -8 Z', c) + inked('M-7 -8 L7 -8 M0 -15 L-3 -8 L0 0 M0 -15 L3 -8 L0 0')
    case 'driptongue':
      return inked('M0 -15 C3 -10 6 -7 6 -4 C6 -0.5 -6 -0.5 -6 -4 C-6 -7 -3 -10 0 -15 Z', c) + inked('M-3 -4 C-3 -6 -2 -7 -1 -8')
    case 'veilvine':
      return inked(circle(0, -6.5, 6), c) +
        inked('M0 -7 C0 -8 2 -8 2 -6.5 C2 -4.5 -2 -4.5 -2 -7 C-2 -10.5 4.5 -10.5 4.5 -6.5 C4.5 -2 -4.5 -2 -4.5 -7 C-4.5 -12 0 -13.5 3 -12.5 C6 -13 7 -15 6 -17')
    case 'gloomorchid':
      return inked('M-9 -6 C-5 -12 5 -12 9 -6 C5 0 -5 0 -9 -6 Z', c) + inked(circle(0, -6, 2.2), '#5b4e3f') +
        inked('M-4 -11 L-5 -13 M0 -11.6 L0 -14 M4 -11 L5 -13')
    case 'solar-thistle':
      return inked(burst(0, -8, 4, 8.5, 9), c) + inked(circle(0, -8, 2), s.accent)
    default:
      return inked(circle(0, -5, 5), c)
  }
}

// ---- Leaves (pointing right from the stem) -------------------------------------------------

const LEAVES = {
  round: 'M0 0 C5 -7 15 -7 20 0 C15 5 5 5 0 0 Z',
  spiky: 'M0 0 L6 -4 L8 -0.5 L13 -5 L15 -1 L21 -4 L18 2 L10 3 Z',
  thin: 'M0 0 C8 -3 16 -4 24 -8 C16 -1 8 1 0 0 Z',
}
const LEAF_VEIN = { round: 'M1 0 L17 -0.5', spiky: 'M1 0 L17 -1', thin: 'M1 0 C8 -1.5 15 -3 21 -6' }

// ---- Heads ---------------------------------------------------------------------------------

interface Quirks {
  color: string
  accent: string
  petals: number
  random: () => number
}

// The opened head, drawn at openness o (0 = closed, 1 = fully open).
function head(s: Species, o: number, q: Quirks): string {
  const { color, accent, petals } = q
  const r = rng(petals * 97 + s.id.length) // stable details within this head

  switch (s.id) {
    case 'zipbloom': {
      const petal = 'M0 0 L2.2 -5 L-1 -9 L1.6 -13 L0 -19 L-1.6 -13 L1 -9 L-2.2 -5 Z'
      const ps = Array.from({ length: petals }, (_, i) => {
        const angle = lerp((i - (petals - 1) / 2) * 5, (i / petals) * 360, o)
        return `<g transform="translate(0 -14) rotate(${f(angle)}) scale(${f(lerp(0.55, 1, o))})">${inked(petal, color)}</g>`
      }).join('')
      return `${ps}<g transform="translate(0 -14) scale(${f(o)})">${inked(circle(0, 0, 3.4), accent)}</g>`
    }
    case 'prismpetal': {
      const petal = 'M0 0 L5 -9 L0 -21 L-5 -9 Z'
      const ps = Array.from({ length: petals }, (_, i) => {
        const angle = (i - (petals - 1) / 2) * (150 / (petals - 1)) * o
        return `<g transform="rotate(${f(angle)}) scale(${f(lerp(0.6, 1, o))})">${inked(petal, color)}${inked('M0 -1 L0 -20 M-4.5 -9 L4.5 -9')}<path class="glint" d="M1.5 -12 L3 -9 L1.5 -6" /></g>`
      }).join('')
      return `${ps}${inked(burst(0, 0, 1.6, 3.4, 6), accent)}`
    }
    case 'solar-thistle': {
      const rays = Array.from({ length: 16 }, (_, i) => `<g transform="rotate(${i * 22.5})">${inked('M-1.4 -8.5 L0 -16.5 L1.4 -8.5 Z', accent)}</g>`).join('')
      return `<g transform="translate(0 -14)">
        <g class="spin"><g transform="scale(${f(o)})">${rays}</g></g>
        ${inked(circle(0, 0, 7.5), color)}${inked('M-7 0 L7 0 M0 -7 L0 7 M-5 -5 L5 5 M-5 5 L5 -5')}
      </g>`
    }
    case 'murkmoss': {
      const puffs: [number, number, number][] = [
        [0, -15, 7.5], [-7.5, -10, 5.5], [7.5, -10, 5.5], [-4.5, -21, 5.2], [4.5, -21, 5.2],
      ]
      const body = puffs
        .map(([x, y, rad], i) => {
          const k = clamp(o * 1.5 - i * 0.12)
          return k > 0 ? `<g transform="translate(${x} ${y}) scale(${f(k)})">${inked(circle(0, 0, rad), color)}</g>` : ''
        })
        .join('')
      const spores = o > 0.9
        ? Array.from({ length: 3 }, (_, i) => `<circle class="spore" style="animation-delay:${f(i * 1.7 + r() * 2)}s" cx="${f(-8 + r() * 16)}" cy="-22" r="0.9" fill="${accent}" />`).join('')
        : ''
      return body + spores
    }
    case 'glowcap': {
      const freckles = Array.from({ length: 5 }, (_, i) => {
        const x = -10 + (i / 4) * 20 + (r() - 0.5) * 3
        const y = -11 - (1 - Math.abs(x) / 12) * 7 + r() * 2
        return `<circle class="freckle" style="animation-delay:${f(r() * 3)}s" cx="${f(x)}" cy="${f(y)}" r="${f(1.1 + r() * 0.6)}" fill="${accent}" />`
      }).join('')
      return `<g transform="translate(0 -6) scale(${f(lerp(0.35, 1, o))} ${f(lerp(0.5, 1, o))}) translate(0 6)">
        ${inked('M-17 -6 C-16 -27 16 -27 17 -6 C9 -9 -9 -9 -17 -6 Z', color)}
        ${inked('M-10 -7 L-8 -4 M-4 -7.6 L-3.6 -4 M2 -7.6 L2.4 -4 M8 -7 L9.5 -4')}
        ${o > 0.6 ? freckles : ''}
      </g>`
    }
    case 'driptongue':
      return `<g transform="translate(0 -10) scale(${f(lerp(0.4, 1, o))}) translate(0 10)">
        ${inked('M-13 -22 C-13 -8 13 -8 13 -22 C8 -19 -8 -19 -13 -22 Z', color)}
        ${inked('M-13 -22 C-8 -25 8 -25 13 -22')}
        ${inked(`M6 -12 C${f(lerp(7, 12, o))} -8 13 -3 10 ${f(lerp(-8, 1, o))}`)}
        ${o > 0.95 ? `<circle class="drip" cx="10" cy="3" r="1.4" fill="${accent}" />` : ''}
      </g>`
    case 'veilvine': {
      // Short tendrils from the bell's rim, hanging either side of the stem.
      const tendrils = [-10, -5, 5, 10]
        // Position in the outer group; the inner one sways (a CSS transform would replace an SVG one).
        .map((x, i) => `<g transform="translate(${x} -12) scale(0.6 ${f(o * 0.6)})"><g class="tendril" style="animation-delay:${f(i * 0.6)}s">${inked(`M0 0 C-3 6 3 9 0 15 C-2 19 2 21 ${f(-1 + i * 0.6)} 24`)}</g></g>`)
        .join('')
      return `${tendrils}<g transform="translate(0 -12) scale(${f(lerp(0.4, 1, o))}) translate(0 12)">
        ${inked('M-12 -12 C-12 -33 12 -33 12 -12 C6 -14.5 -6 -14.5 -12 -12 Z', color)}
        ${inked('M-6 -24 C-2 -27 2 -27 6 -24')}
      </g>`
    }
    case 'gloomorchid':
      return `<g transform="translate(0 -16) scale(1 ${f(lerp(0.08, 1, o))})">
        ${inked('M-18 0 C-9 -12 9 -12 18 0 C9 12 -9 12 -18 0 Z', color)}
        <g class="iris">${inked(circle(0, 0, 5.6), accent)}<g class="pupil">${inked(circle(0, 0, 2.5), '#3e342a')}</g></g>
      </g>
      <g transform="translate(0 -16)" opacity="${f(smooth(0.5, 1, o))}">${inked('M-12 -7 L-15 -12 M-5 -9.5 L-6 -15 M5 -9.5 L6 -15 M12 -7 L15 -12')}</g>`
    default:
      return inked(circle(0, -10, 8), color)
  }
}

// How far each head is lowered so its base sits on the stem tip instead of floating
// above it (the drawings were made around a centre point, not their base).
const HEAD_DROP: Record<string, number> = {
  glowcap: 7.5,
  zipbloom: 4,
  murkmoss: 6,
  'solar-thistle': 6,
  driptongue: 11,
  veilvine: 12,
  gloomorchid: 7,
}

// Base petal counts for the flowers drawn as rings of petals; each plant adds 0–2.
const PETALS: Record<string, number> = { zipbloom: 7, prismpetal: 5 }

const BUD = 'M0 0 C-6 -4 -6 -12 0 -19 C6 -12 6 -4 0 0 Z'
const SEPALS = 'M0 0 C-4 -2 -6 -5 -6.5 -8 M0 0 C4 -2 6 -5 6.5 -8'

export interface PlantOptions {
  // Draw the patch of soil it stands on (off inside the flowerbox).
  ground?: boolean
  // Flat and a little faded, for the Flower Book.
  pressed?: boolean
  perfect?: boolean
}

export class PlantView {
  readonly svg: SVGSVGElement
  readonly species: Species
  private readonly quirks: Quirks
  private readonly stemPaths: SVGPathElement[]
  private readonly leaves: { el: SVGGElement; at: number; side: number; size: number; x: number; y: number }[] = []
  private readonly seedEl: SVGGElement
  private readonly budEl: SVGGElement
  private readonly headEl: SVGGElement
  private lastOpen = -1
  progress = -1

  constructor(species: Species, seed: number, opts: PlantOptions = {}) {
    this.species = species
    const r = rng(seed)
    const height = species.height * lerp(0.88, 1.12, r())
    const lean = lerp(-7, 7, r())
    const bend = lerp(-7, 7, r())
    const leafCount = r() < 0.5 ? 2 : 3
    const leafScale = lerp(0.8, 1.1, r())
    this.quirks = {
      color: shiftColor(species.color, lerp(-12, 12, r()), lerp(-0.04, 0.04, r())),
      accent: shiftColor(species.accent, lerp(-8, 8, r()), 0),
      petals: (PETALS[species.id] ?? 0) + Math.floor(r() * 3),
      random: r,
    }
    const swayDelay = -r() * 6

    // Stem: a gentle quadratic curve from the soil to the head.
    const x0 = 50, y0 = 120
    const tipX = 50 + lean, tipY = 120 - height
    const cx = 50 + lean * 0.2 + bend, cy = 120 - height * 0.55
    const along = (t: number) => ({
      x: (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * tipX,
      y: (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * tipY,
    })
    const stemD = `M${x0} ${y0} Q${f(cx)} ${f(cy)} ${f(tipX)} ${f(tipY)}`

    const leafSpots = leafCount === 2 ? [0.32, 0.56] : [0.26, 0.46, 0.66]
    const firstSide = r() < 0.5 ? 1 : -1
    const leafMarkup = leafSpots
      .map((spot, i) => {
        const at = spot + lerp(-0.04, 0.04, r())
        const p = along(at)
        const side = i % 2 === 0 ? firstSide : -firstSide
        this.leaves.push({ el: null as unknown as SVGGElement, at, side, size: leafScale * lerp(1, 0.75, at), x: p.x, y: p.y })
        const shape = species.leaf
        return `<g class="leaf"><g>${inked(LEAVES[shape], '#b4c2a0')}${inked(LEAF_VEIN[shape])}</g></g>`
      })
      .join('')

    const ground = opts.ground !== false
      ? `<g class="soil">${inked('M28 120.5 C38 116.5 62 116.5 72 120.5', '#d9c9a3')}${inked('M10 120.5 C30 119.8 70 121 90 120.3')}</g>`
      : ''

    const ns = 'http://www.w3.org/2000/svg'
    this.svg = document.createElementNS(ns, 'svg')
    this.svg.setAttribute('viewBox', '0 0 100 130')
    this.svg.setAttribute('class', `plant${opts.pressed ? ' pressed' : ''}${opts.perfect ? ' perfect' : ''}`)
    this.svg.setAttribute('aria-hidden', 'true')
    this.svg.innerHTML = `
      <g class="sway" style="animation-delay:${f(swayDelay)}s">
        <path class="ink stem" d="${stemD}" pathLength="1" />
        <path class="ink echo stem" d="${stemD}" pathLength="1" />
        ${leafMarkup}
        <g transform="translate(${f(tipX)} ${f(tipY)}) scale(1.25)">
          <g class="bud">${inked(BUD, this.quirks.color)}${inked(SEPALS)}</g>
          <g class="head"></g>
        </g>
      </g>
      ${ground}
      <g class="seed" transform="translate(50 120)"><g>${seedShape(species)}</g></g>
    `
    this.stemPaths = [...this.svg.querySelectorAll<SVGPathElement>('.stem')]
    this.svg.querySelectorAll<SVGGElement>('.leaf').forEach((el, i) => (this.leaves[i].el = el))
    this.seedEl = this.svg.querySelector('.seed > g')!
    this.budEl = this.svg.querySelector('.bud')!
    this.headEl = this.svg.querySelector('.head')!
  }

  // Moves the plant to a point in its life: 0 = seed, 1 = full bloom.
  set(progress: number) {
    const p = clamp(progress)
    if (p === this.progress) return
    this.progress = p

    // The seed starts big and sinks into the soil as the shoot appears.
    const seedScale = lerp(1.9, 1, smooth(0, 0.05, p)) * (1 - smooth(0.08, 0.16, p) * 0.4)
    this.seedEl.setAttribute('transform', `scale(${f(seedScale)})`)
    this.seedEl.style.opacity = f(1 - smooth(0.08, 0.16, p))

    // The stem draws itself upward.
    const g = smooth(0.03, 0.56, p)
    for (const path of this.stemPaths) {
      path.style.strokeDasharray = '1 1'
      path.style.strokeDashoffset = f(1 - g)
      path.style.visibility = g > 0 ? 'visible' : 'hidden'
    }

    // Each leaf unfurls once the stem has grown past it.
    for (const leaf of this.leaves) {
      const s = smooth(leaf.at, leaf.at + 0.22, g) * leaf.size
      leaf.el.style.visibility = s > 0.01 ? 'visible' : 'hidden'
      leaf.el.setAttribute(
        'transform',
        `translate(${f(leaf.x)} ${f(leaf.y)}) scale(${leaf.side} 1) rotate(${f(lerp(-75, -22, s / leaf.size))}) scale(${f(s)})`,
      )
    }

    // A bud swells at the tip, then gives way to the opening head.
    const o = smooth(0.8, 1, p)
    const bud = smooth(0.52, 0.68, p) * (1 - smooth(0.8, 0.88, p))
    this.budEl.setAttribute('transform', `scale(${f(lerp(0.5, 1, smooth(0.6, 0.8, p)) * bud)})`)
    this.budEl.style.visibility = bud > 0.01 ? 'visible' : 'hidden'

    const step = Math.round(o * 60) / 60
    if (step !== this.lastOpen) {
      this.lastOpen = step
      this.headEl.innerHTML =
        step > 0 ? `<g transform="translate(0 ${HEAD_DROP[this.species.id] ?? 0})">${head(this.species, step, this.quirks)}</g>` : ''
      this.headEl.style.opacity = f(smooth(0.8, 0.86, p))
    }
  }
}

// The Gloomorchid's pupils follow the pointer, wherever it is on the page.
let pointer: { x: number; y: number } | null = null
let queued = false
export function trackGaze() {
  window.addEventListener('pointermove', (e) => {
    pointer = { x: e.clientX, y: e.clientY }
    if (queued) return
    queued = true
    requestAnimationFrame(() => {
      queued = false
      if (!pointer) return
      for (const pupil of document.querySelectorAll<SVGGElement>('.pupil')) {
        const box = pupil.parentElement!.getBoundingClientRect()
        const dx = pointer.x - (box.left + box.width / 2)
        const dy = pointer.y - (box.top + box.height / 2)
        const len = Math.hypot(dx, dy) || 1
        const reach = Math.min(1, len / 200) * 2.6
        pupil.setAttribute('transform', `translate(${f((dx / len) * reach)} ${f((dy / len) * reach)})`)
      }
    })
  })
}
