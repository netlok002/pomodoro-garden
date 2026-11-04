import { openModal } from './modal.ts'
import { BREAK_MINUTES, FOCUS_MINUTES } from '../game/pomodoro.ts'
import { pointOnCircle, wedgePath } from './wheel.ts'

const INNER_RADIUS = 38
const LABEL_RADIUS = 64
const WEDGE_DEGREES = 360 / FOCUS_MINUTES.length

// A ring of focus lengths around a reminder that every one ends with a short break.
export function openTimerPicker(currentMinutes: number, onSelect: (minutes: number) => void) {
  openModal((body, close) => {
    const wedges = FOCUS_MINUTES.map((minutes, index) => {
      const startAngle = index * WEDGE_DEGREES - WEDGE_DEGREES / 2
      const label = pointOnCircle(startAngle + WEDGE_DEGREES / 2, LABEL_RADIUS)
      return `
        <path
          class="wheel-wedge${minutes === currentMinutes ? ' selected' : ''}"
          data-minutes="${minutes}"
          d="${wedgePath(startAngle, startAngle + WEDGE_DEGREES, INNER_RADIUS)}"
          role="button"
          aria-label="${minutes} minutes"
        ><title>${minutes} minutes</title></path>
        <text class="wheel-label timer-wheel-minutes" x="${label.x}" y="${label.y - 4}">${minutes}</text>
        <text class="wheel-label timer-wheel-unit" x="${label.x}" y="${label.y + 9}">min</text>
      `
    }).join('')

    body.innerHTML = `
      <svg class="wheel" viewBox="0 0 200 200">
        ${wedges}
        <text class="wheel-label timer-wheel-centre" x="100" y="96">then a</text>
        <text class="wheel-label timer-wheel-centre" x="100" y="110">${BREAK_MINUTES} min break</text>
      </svg>
    `

    const onClick = (event: MouseEvent) => {
      const target = (event.target as SVGElement).closest<SVGPathElement>('.wheel-wedge')
      if (!target) return
      onSelect(Number(target.dataset.minutes))
      close()
    }

    body.addEventListener('click', onClick)
    return () => body.removeEventListener('click', onClick)
  })
}
