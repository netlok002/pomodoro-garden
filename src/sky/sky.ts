// The living backdrop: the paper's tint follows the time of day, and a canvas drifts the
// day's weather across it (rain streaks, slow clouds, sun motes, fireflies after dark).
import type { Weather } from '../weather/weather.ts'

// Paper tints through the day: [hour, top colour, bottom colour].
const TINTS: [number, string, string][] = [
  [0, '#cfcbd6', '#ddd3c4'],
  [5, '#e9d6cc', '#f1e3c8'],
  [7, '#f7ead2', '#f3e7cc'],
  [12, '#f8f1de', '#f2e8cf'],
  [17, '#f6e4cc', '#efdcc0'],
  [19, '#ecd2c6', '#e6d0bd'],
  [21, '#d6d0da', '#ddd3c4'],
  [24, '#cfcbd6', '#ddd3c4'],
]

const mix = (a: string, b: string, t: number) => {
  const pa = parseInt(a.slice(1), 16)
  const pb = parseInt(b.slice(1), 16)
  const ch = (shift: number) => Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t)
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`
}

export function tintFor(date: Date): { top: string; bottom: string; night: boolean } {
  const h = date.getHours() + date.getMinutes() / 60
  const i = TINTS.findIndex(([hour], idx) => h >= hour && h < TINTS[idx + 1][0])
  const [h0, t0, b0] = TINTS[i]
  const [h1, t1, b1] = TINTS[i + 1]
  const t = (h - h0) / (h1 - h0)
  return { top: mix(t0, t1, t), bottom: mix(b0, b1, t), night: h < 5.5 || h >= 20.5 }
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  life: number
  phase: number
}

// Phones get a lighter sky: one canvas pixel per CSS pixel and 30 frames a second. It is
// all soft shapes, so it looks the same, and it leaves the phone free to keep the timer and
// plant smooth.
const isLight = () => matchMedia('(pointer: coarse)').matches

// A soft round blob drawn once onto its own small canvas, then stamped wherever needed:
// far cheaper than building a fresh gradient for every cloud and firefly every frame.
function blob(radius: number, inner: string, outer: string): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = Math.ceil(radius * 2)
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(radius, radius, 0, radius, radius, radius)
  grad.addColorStop(0, inner)
  grad.addColorStop(1, outer)
  g.fillStyle = grad
  g.fillRect(0, 0, c.width, c.height)
  return c
}

export function createSky(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const LIGHT = isLight()
  const minFrame = LIGHT ? 1000 / 30 - 2 : 0
  let weather: Weather = 'clear'
  let night = false
  let particles: Particle[] = []
  let clouds: Particle[] = []
  let width = 0
  let height = 0
  let last = performance.now()
  let running = false
  let sun: HTMLCanvasElement | null = null
  let puff: HTMLCanvasElement | null = null
  const firefly = blob(16, 'rgba(255, 240, 150, 0.75)', 'rgba(255, 240, 150, 0)')

  const resize = () => {
    const dpr = LIGHT ? 1 : Math.min(2, devicePixelRatio || 1)
    width = innerWidth
    height = innerHeight
    canvas.width = width * dpr
    canvas.height = height * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    sun = blob(Math.max(width, height) * 0.5, 'rgba(255, 236, 170, 0.32)', 'rgba(255, 236, 170, 0)')
  }

  const spawn = (anywhere: boolean): Particle => {
    if (weather === 'rainy') {
      return { x: Math.random() * (width + 200), y: anywhere ? Math.random() * height : -20, vx: -90, vy: 520 + Math.random() * 180, size: 10 + Math.random() * 10, life: 1, phase: 0 }
    }
    if (night) {
      return { x: Math.random() * width, y: height * (0.35 + Math.random() * 0.6), vx: 0, vy: 0, size: 1.6 + Math.random() * 1.4, life: 1, phase: Math.random() * 10 }
    }
    // Sun motes / pollen.
    return { x: Math.random() * width, y: anywhere ? Math.random() * height : height + 10, vx: 6 + Math.random() * 8, vy: -(8 + Math.random() * 12), size: 1 + Math.random() * 1.8, life: 1, phase: Math.random() * 10 }
  }

  const reset = () => {
    const count = weather === 'rainy' ? (LIGHT ? 60 : 90) : night ? 22 : weather === 'clear' ? 34 : weather === 'partly-cloudy' ? 18 : 8
    particles = Array.from({ length: count }, () => spawn(true))
    const cloudCount = { clear: 0, 'partly-cloudy': 3, overcast: 7, rainy: 6 }[weather]
    clouds = Array.from({ length: cloudCount }, (_, i) => ({
      x: Math.random() * width,
      y: 30 + (i / Math.max(1, cloudCount)) * height * 0.35 + Math.random() * 30,
      vx: 4 + Math.random() * 6,
      vy: 0,
      size: 90 + Math.random() * 120,
      life: 1,
      phase: Math.random(),
    }))
    const grey = weather === 'partly-cloudy' ? 255 : 236
    const colour = `${grey}, ${grey - 4}, ${grey - 12}`
    // Drawn at the largest cloud size and scaled down per cloud.
    puff = cloudCount ? blob(116, `rgba(${colour}, ${weather === 'partly-cloudy' ? 0.45 : 0.35})`, `rgba(${colour}, 0)`) : null
  }

  const drawCloud = (c: Particle) => {
    const r = c.size * 0.55
    for (let k = 0; k < 4; k++) {
      const ox = (k - 1.5) * c.size * 0.35
      const oy = Math.sin(k * 1.7 + c.phase * 6) * c.size * 0.12
      ctx.drawImage(puff!, c.x + ox - r, c.y + oy - r, r * 2, r * 2)
    }
  }

  const frame = (now: number) => {
    if (!reduced) requestAnimationFrame(frame)
    else running = false
    if (!reduced && now - last < minFrame) return
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    ctx.clearRect(0, 0, width, height)

    // A soft sun glow on clear-ish days.
    if (!night && sun && (weather === 'clear' || weather === 'partly-cloudy')) {
      const r = sun.width / 2
      ctx.drawImage(sun, width * 0.82 - r, height * 0.08 - r)
    }

    if (puff) {
      for (const c of clouds) {
        c.x += c.vx * dt
        if (c.x - c.size > width) c.x = -c.size * 1.5
        drawCloud(c)
      }
    }

    if (weather === 'rainy') {
      // Every streak in one path, stroked once.
      ctx.strokeStyle = 'rgba(110, 130, 150, 0.28)'
      ctx.lineWidth = 1
      ctx.beginPath()
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]
        p.x += p.vx * dt
        p.y += p.vy * dt
        ctx.moveTo(p.x, p.y)
        ctx.lineTo(p.x + (p.vx / p.vy) * p.size, p.y + p.size)
        if (p.y > height) particles[i] = spawn(false)
      }
      ctx.stroke()
    } else if (night) {
      for (const p of particles) {
        p.phase += dt
        p.x += Math.sin(p.phase * 0.7) * 10 * dt
        p.y += Math.cos(p.phase * 0.5) * 8 * dt
        const r = p.size * 5
        ctx.globalAlpha = (Math.sin(p.phase * 1.6) + 1) / 2
        ctx.drawImage(firefly, p.x - r, p.y - r, r * 2, r * 2)
      }
      ctx.globalAlpha = 1
    } else {
      ctx.fillStyle = 'rgba(190, 160, 90, 0.35)'
      ctx.beginPath()
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]
        p.phase += dt
        p.x += (p.vx + Math.sin(p.phase) * 6) * dt
        p.y += p.vy * dt
        ctx.moveTo(p.x + p.size, p.y)
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
        if (p.y < -10 || p.x > width + 10) particles[i] = spawn(false)
      }
      ctx.fill()
    }
  }

  const draw = () => {
    if (reduced) frame(performance.now())
  }

  resize()
  addEventListener('resize', () => {
    resize()
    reset()
    draw()
  })

  return {
    set(next: Weather, isNight: boolean) {
      if (next === weather && isNight === night && particles.length) return
      weather = next
      night = isNight
      reset()
      draw()
    },
    start() {
      reset()
      last = performance.now()
      if (running) return
      running = true
      requestAnimationFrame(frame)
    },
  }
}
