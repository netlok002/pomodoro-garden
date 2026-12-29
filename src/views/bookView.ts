import { openModal } from './modal.ts'
import { playBookClose, playBookOpen } from '../audio/sfx.ts'
import { weatherArt } from '../art/art.ts'
import { PlantView } from '../art/flora.ts'
import { bookProgress, type Book } from '../game/book.ts'
import { SPECIES, getSpecies, type Species } from '../game/species.ts'
import { WEATHER_LABELS } from '../weather/weather.ts'
import { escapeHtml } from '../util/html.ts'
import { seedFromText } from '../util/random.ts'

// One taped-in page per species. Pressed flowers show the actual specimen (normal or
// perfect, tap to switch when there are both); grown-but-unpressed ones are named but
// empty; the rest stay a mystery.
function pageHtml(species: Species, book: Book, known: Set<string>): string {
  const page = book[species.id] ?? {}
  if (!page.normal && !page.perfect) {
    const grown = known.has(species.id)
    return `
      <article class="book-page ${grown ? 'unpressed' : 'undiscovered'}">
        <div class="specimen empty" aria-hidden="true">${grown ? '' : '?'}</div>
        <h3 class="book-name">${grown ? species.name : 'Undiscovered'}</h3>
        <p class="page-note">${grown ? 'Grown, but not pressed yet.' : 'Plant mystery seeds to find it.'}</p>
      </article>
    `
  }

  const normal = page.normal?.count ?? 0
  const perfect = page.perfect?.count ?? 0
  const both = normal > 0 && perfect > 0
  const specimen = both
    ? `<button type="button" class="specimen specimen-toggle" data-species="${species.id}" data-variant="perfect" aria-label="Show normal or perfect ${species.name}" title="Show normal / perfect"></button>`
    : `<div class="specimen" data-species="${species.id}" data-variant="${perfect ? 'perfect' : 'normal'}"></div>`

  // Once a perfect is found, the page reveals which weather the species loves.
  const favourite = perfect
    ? `<span class="fav-art">${weatherArt(species.perfectWeather)}</span> loves ${WEATHER_LABELS[species.perfectWeather].toLowerCase()}`
    : 'favourite weather: ?'
  return `
    <article class="book-page">
      ${specimen}
      <h3 class="book-name">${species.name}</h3>
      <p class="page-notes">${species.notes}</p>
      <p class="page-stats">pressed ×${normal + perfect}${perfect ? ` · <span class="gold">✦ ${perfect} perfect</span>` : ''}</p>
      <p class="page-fav">${favourite}</p>
    </article>
  `
}

// Draws the pressed specimen into a page's frame.
function pressSpecimen(spot: HTMLElement, book: Book) {
  const species = getSpecies(spot.dataset.species!)
  const variant = spot.dataset.variant === 'perfect' ? 'perfect' : 'normal'
  const seed = book[species.id]?.[variant]?.seed ?? seedFromText(species.id)
  const view = new PlantView(species, seed, { ground: false, pressed: true, perfect: variant === 'perfect' })
  view.set(1)
  spot.replaceChildren(view.svg)
}

// What the Settings tab needs from the session. The book never talks to the network itself.
export interface BookSettings {
  zip: string
  weatherStatus: string
  onSaveZip: (zip: string) => Promise<string>
  onClearZip: () => string
  saveCode: string
  // Returns a message, and whether the save was loaded (the book then closes).
  onLoadSaveCode: (code: string) => { loaded: boolean; message: string }
}

function settingsHtml(settings: BookSettings): string {
  return `
    <div class="book-settings">
      <h3 class="page-heading">Weather</h3>
      <p class="page-note">Enter a US zip code to grow your garden under your real local forecast.</p>
      <form class="zip-form">
        <input class="zip-input" name="zip" inputmode="numeric" maxlength="5" placeholder="zip code"
          aria-label="US zip code" value="${escapeHtml(settings.zip)}" />
        <button type="submit" class="paper-button">Save</button>
        <button type="button" class="paper-button zip-clear">Clear</button>
      </form>
      <p class="status-line" role="status">${escapeHtml(settings.weatherStatus)}</p>

      <h3 class="page-heading">Your save</h3>
      <p class="page-note">Copy this code to back up your garden or move it to another device.</p>
      <textarea class="save-code" readonly aria-label="Your save code">${escapeHtml(settings.saveCode)}</textarea>
      <div class="save-actions">
        <button type="button" class="paper-button save-copy">Copy</button>
      </div>
      <p class="page-note">Paste a save code to load it. This replaces your current garden and book.</p>
      <textarea class="save-code save-input" aria-label="Save code to load" placeholder="GARDEN1.…"></textarea>
      <div class="save-actions">
        <button type="button" class="paper-button save-load">Load</button>
      </div>
      <p class="save-status" role="status"></p>
    </div>
  `
}

export function openBook(book: Book, known: Set<string>, settings: BookSettings) {
  playBookOpen()
  openModal((body, close) => {
    const { found, total } = bookProgress(book, SPECIES.length)
    const pressed = Object.values(book).reduce((sum, page) => sum + (page.normal?.count ?? 0) + (page.perfect?.count ?? 0), 0)
    body.innerHTML = `
      <div class="paper-page">
        <h2 class="page-title">Flower Book</h2>
        <div class="book-tabs" role="tablist">
          <button class="book-tab active" data-tab="flowers" role="tab">Flowers</button>
          <button class="book-tab" data-tab="settings" role="tab">Settings</button>
        </div>
        <div class="book-panel" data-panel="flowers">
          <p class="book-progress">${found} of ${total} found · ${pressed} pressed</p>
          <div class="book-grid">
            ${SPECIES.map((species) => pageHtml(species, book, known)).join('')}
          </div>
        </div>
        <div class="book-panel" data-panel="settings" hidden>${settingsHtml(settings)}</div>
      </div>
    `

    body.querySelectorAll<HTMLElement>('.specimen[data-species]').forEach((spot) => pressSpecimen(spot, book))

    const status = body.querySelector<HTMLElement>('.status-line')!
    const input = body.querySelector<HTMLInputElement>('.zip-input')!
    const saveStatus = body.querySelector<HTMLElement>('.save-status')!
    const saveInput = body.querySelector<HTMLTextAreaElement>('.save-input')!
    let confirmingLoad = false

    const copySaveCode = async () => {
      const codeBox = body.querySelector<HTMLTextAreaElement>('.save-code')!
      try {
        await navigator.clipboard.writeText(settings.saveCode)
        saveStatus.textContent = 'Save code copied.'
      } catch {
        codeBox.select()
        saveStatus.textContent = 'Select the code above and copy it.'
      }
    }

    // Loading replaces everything, so the first press only asks for confirmation.
    const loadSaveCode = () => {
      if (!confirmingLoad) {
        confirmingLoad = true
        saveStatus.textContent = 'This replaces your current garden and book. Press Load again to confirm.'
        return
      }
      confirmingLoad = false
      const result = settings.onLoadSaveCode(saveInput.value)
      saveStatus.textContent = result.message
      if (result.loaded) close()
    }

    const showTab = (tab: string) => {
      body.querySelectorAll<HTMLElement>('.book-tab').forEach((button) => {
        button.classList.toggle('active', button.dataset.tab === tab)
      })
      body.querySelectorAll<HTMLElement>('.book-panel').forEach((panel) => {
        panel.hidden = panel.dataset.panel !== tab
      })
    }

    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement
      const tab = target.closest<HTMLElement>('.book-tab')
      if (tab) showTab(tab.dataset.tab!)
      const toggle = target.closest<HTMLElement>('.specimen-toggle')
      if (toggle) {
        toggle.dataset.variant = toggle.dataset.variant === 'perfect' ? 'normal' : 'perfect'
        pressSpecimen(toggle, book)
      }
      if (target.closest('.zip-clear')) {
        input.value = ''
        status.textContent = settings.onClearZip()
      }
      if (target.closest('.save-copy')) void copySaveCode()
      if (target.closest('.save-load')) loadSaveCode()
    }

    // Editing the pasted code cancels a pending confirmation.
    const onSaveInput = () => {
      confirmingLoad = false
    }

    const onSubmit = async (event: SubmitEvent) => {
      event.preventDefault()
      status.textContent = 'Looking up your zip code…'
      status.textContent = await settings.onSaveZip(input.value)
    }

    const form = body.querySelector<HTMLFormElement>('.zip-form')!
    body.addEventListener('click', onClick)
    form.addEventListener('submit', onSubmit)
    saveInput.addEventListener('input', onSaveInput)
    return () => {
      body.removeEventListener('click', onClick)
      form.removeEventListener('submit', onSubmit)
      saveInput.removeEventListener('input', onSaveInput)
    }
  }, { panelClass: 'modal-page', onClose: playBookClose, closeButton: true })
}
