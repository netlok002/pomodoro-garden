import './styles/index.css'
import { initSession } from './session.ts'
import { initDevSpeed } from './util/devSpeed.ts'
import { initClickSounds } from './audio/clickSounds.ts'
import { createMusicPlayer } from './music/musicPlayer.ts'
import { openRadio } from './views/radioView.ts'
import { SKETCH_FILTERS, bookArt, flowerboxArt, noteArt, radioArt } from './art/art.ts'
import { PLANT_FILTERS, trackGaze } from './art/flora.ts'

// Speed-up shortcuts (Ctrl+Shift+1–4) only exist when running locally, not on the live site.
if (import.meta.env.DEV) initDevSpeed()
initClickSounds()

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  ${SKETCH_FILTERS}
  ${PLANT_FILTERS}
  <canvas id="sky" class="sky" aria-hidden="true"></canvas>
  <main class="app">
    <header class="top">
      <button id="book-button" class="book-button" title="Flower Book (B)" aria-label="Flower Book">${bookArt()}</button>
      <button id="forecast" class="forecast" type="button"></button>
      <span class="top-end" aria-hidden="true"></span>
    </header>

    <section class="stage">
      <div class="hero-row">
        <button type="button" id="prev-seed" class="nav" aria-label="Previous seed (←)">‹</button>
        <div id="hero" class="hero">
          <div class="breath" aria-hidden="true"></div>
          <svg class="ring" viewBox="0 0 100 100" aria-hidden="true">
            <circle class="ring-track" cx="50" cy="50" r="47" />
            <circle id="ring" class="ring-fill" cx="50" cy="50" r="47" pathLength="1" />
          </svg>
          <button type="button" id="hero-plant" class="hero-plant"></button>
          <div id="burst" class="burst" aria-hidden="true"></div>
        </div>
        <button type="button" id="next-seed" class="nav" aria-label="Next seed (→)">›</button>
      </div>
      <div class="caption" aria-live="polite">
        <div id="plant-name" class="plant-name"></div>
        <div id="plant-sub" class="plant-sub"></div>
      </div>
      <div id="timer-display" class="timer"></div>
      <div id="controls" class="controls"></div>
    </section>

    <footer class="garden-wrap">
      <div id="garden" class="garden"></div>
      <div class="flowerbox">${flowerboxArt()}</div>
      <button id="radio-button" class="radio-button" aria-label="Radio" aria-describedby="radio-bubble">${radioArt()}</button>
      <div id="radio-bubble" class="radio-bubble" role="status" hidden>
        <span class="radio-bubble-heading">Now playing</span>
        <span class="radio-bubble-text"></span>
        <button type="button" class="radio-bubble-settings">Radio settings ›</button>
      </div>
      <div id="music-notes" class="music-notes" aria-hidden="true" hidden>
        <span class="music-note note-1">${noteArt('single')}</span>
        <span class="music-note note-2">${noteArt('pair')}</span>
        <span class="music-note note-3">${noteArt('single')}</span>
      </div>
    </footer>
  </main>
  <div id="toast" class="toast" role="status"></div>
`

const element = (id: string) => document.querySelector<HTMLElement>(`#${id}`)!

const music = createMusicPlayer(import.meta.env.BASE_URL)

trackGaze()

initSession(
  {
    sky: element('sky') as HTMLCanvasElement,
    forecast: element('forecast') as HTMLButtonElement,
    hero: element('hero'),
    heroPlant: element('hero-plant'),
    ring: document.querySelector<SVGCircleElement>('#ring')!,
    burst: element('burst'),
    prevSeed: element('prev-seed'),
    nextSeed: element('next-seed'),
    name: element('plant-name'),
    sub: element('plant-sub'),
    display: element('timer-display'),
    controls: element('controls'),
    garden: element('garden'),
    toast: element('toast'),
    bookButton: element('book-button'),
  },
  {
    onFocusStart: music.focusStart,
    onFocusEnd: music.focusEnd,
  },
)

// The radio works by tap, so it behaves the same on phones and computers:
// the first tap shows what's playing; a second tap (or "Radio settings") opens the radio.
const radio = element('radio-button')
const bubble = element('radio-bubble')
const bubbleText = bubble.querySelector<HTMLElement>('.radio-bubble-text')!

const showNowPlaying = () => {
  bubbleText.textContent = music.nowPlayingText()
  bubble.hidden = false
}
const hideNowPlaying = () => {
  bubble.hidden = true
}
const openRadioSettings = () => {
  hideNowPlaying()
  openRadio(music)
}

radio.addEventListener('click', () => (bubble.hidden ? showNowPlaying() : openRadioSettings()))
bubble.querySelector('.radio-bubble-settings')!.addEventListener('click', openRadioSettings)
// Tapping anywhere else, or Escape, closes the bubble.
document.addEventListener('click', (event) => {
  const target = event.target as Element
  if (!radio.contains(target) && !bubble.contains(target)) hideNowPlaying()
})
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') hideNowPlaying()
})

// Music notes float above the radio while music plays, and the bubble follows the song.
const notes = element('music-notes')
music.onChange(() => {
  notes.hidden = !music.isPlaying()
  if (!bubble.hidden) bubbleText.textContent = music.nowPlayingText()
})

// Offline support for the installed app (published site only; it would get in the way
// of the dev server's live reloading).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
}
