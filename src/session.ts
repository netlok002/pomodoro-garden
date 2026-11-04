// The game's screens: idle (choose a seed and a timer, tend the garden) → growing (the
// timer runs) → celebrating (the bloom waits to be planted or picked, while a short
// break counts down). The saved game lives in gameState and the weather in
// weatherController; this file only drives the screens.
import { formatTime } from './views/timer.ts'
import { nextEmptySlot, isFull, placePlant, removePlant, type PendingBloom } from './game/garden.ts'
import { recordPick } from './game/book.ts'
import { localDateKey } from './game/dates.ts'
import { SPECIES, getSpecies } from './game/species.ts'
import { grownSpecies } from './game/discovery.ts'
import { BREAK_MINUTES, DEFAULT_FOCUS_MINUTES, advanceBreak, breakSecondsLeft, isBreakDone, startBreak } from './game/pomodoro.ts'
import { isPerfect } from './weather/weather.ts'
import { requestPersistentStorage } from './save/storage.ts'
import { decodeSave, encodeSave } from './save/saveCode.ts'
import { createGameState, type GameChanges } from './game/gameState.ts'
import { advanceRun, isRunDone, startRun, type GrowingRun } from './game/growingRun.ts'
import { getSpeed } from './util/devSpeed.ts'
import { createWeatherController } from './weather/weatherController.ts'
import { playTimerDone, playTimerStart } from './audio/sfx.ts'
import { openSeedPicker } from './views/seedPicker.ts'
import { openTimerPicker } from './views/timerPicker.ts'
import { openWeatherPicker } from './views/weatherPicker.ts'
import { openBook } from './views/bookView.ts'
import { renderGarden } from './views/gardenView.ts'
import { renderForecast } from './views/forecastView.ts'
import { renderCelebration, renderGrowingPlant, renderSeedChoice } from './views/plantView.ts'

// How often the timers catch up with real time.
const TICK_MS = 250

// True on devices with a mouse or trackpad; false on phones and tablets.
const canHover = () => matchMedia('(hover: hover)').matches

// The round main action (Plant, Stop, Skip break) and the rounded secondary ones.
const roundButton = (id: string, label: string) => `<button type="button" id="${id}" class="round-button">${label}</button>`
const pillButton = (id: string, label: string, primary = false) =>
  `<button type="button" id="${id}" class="pill-button${primary ? ' primary' : ''}">${label}</button>`

export interface SessionElements {
  forecast: HTMLElement
  plant: HTMLElement
  display: HTMLElement
  controls: HTMLElement
  garden: HTMLElement
  note: HTMLElement
  bookButton: HTMLElement
}

// Optional listeners for when focus starts and ends (used for music).
export interface SessionHooks {
  onFocusStart?: () => void
  onFocusEnd?: () => void
}

type Screen = 'idle' | 'growing' | 'celebrating'

export function initSession(elements: SessionElements, hooks: SessionHooks = {}) {
  const game = createGameState()
  const weather = createWeatherController(game, { onChange: () => renderWeather() })
  let selectedSpeciesId = SPECIES[0].id
  let focusMinutes = DEFAULT_FOCUS_MINUTES
  let screen: Screen = 'idle'

  const todayKey = () => localDateKey(new Date())
  const known = () => grownSpecies(game.current.book, game.current.garden, game.current.pendingBloom)
  const onClick = (id: string, handler: () => void) => elements.controls.querySelector(`#${id}`)!.addEventListener('click', handler)

  const renderWeather = () => {
    renderForecast(elements.forecast, weather.forecast(), () => {
      openWeatherPicker(weather.overrideToday(), weather.setOverride)
    })
  }

  const pressIntoBook = (speciesId: string, perfect: boolean) => {
    game.update({ book: recordPick(game.current.book, speciesId, perfect ? 'perfect' : 'normal', todayKey()) })
    return `Pressed a ${perfect ? 'perfect ' : ''}${getSpecies(speciesId).name} into your book.`
  }

  const pickFlower = (slotIndex: number) => {
    const flower = game.current.garden[slotIndex]
    if (flower?.kind !== 'flower') return
    const note = pressIntoBook(flower.speciesId, flower.perfect)
    game.update({ garden: removePlant(game.current.garden, slotIndex) })
    goIdle(note)
  }

  // ---- The break ----------------------------------------------------------------------
  // Starts the moment a flower blooms. It keeps counting on every screen, survives a
  // reload, and can be skipped. Planting again (or resuming a sprout) ends it too.

  const breakDisplay = (withSkipLink: boolean) => {
    const rest = game.current.rest!
    elements.display.innerHTML = `
      <span class="break-label">Break</span>
      <span class="timer-value resting break-time">${formatTime(breakSecondsLeft(rest))}</span>
      ${withSkipLink ? '<button type="button" class="text-button skip-break">skip break</button>' : ''}
    `
    elements.display.querySelector('.skip-break')?.addEventListener('click', () => endBreak(false))
  }

  const endBreak = (finished: boolean) => {
    if (!game.current.rest) return
    game.update({ rest: null })
    if (finished) playTimerStart()
    const note = finished ? "Break's over. Ready when you are." : ''
    if (screen === 'idle') goIdle(note)
    if (screen === 'celebrating') {
      elements.display.innerHTML = ''
      elements.note.textContent = note
    }
  }

  const tickBreak = () => {
    const { rest } = game.current
    if (!rest || screen === 'growing') return
    const next = advanceBreak(rest, Date.now(), getSpeed())
    if (isBreakDone(next)) return endBreak(true)
    game.update({ rest: next })
    const time = elements.display.querySelector('.break-time')
    if (time) time.textContent = formatTime(breakSecondsLeft(next))
  }

  // One steady ticker for the break; it does nothing while there's no break.
  setInterval(tickBreak, TICK_MS)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') tickBreak()
  })

  // ---- Idle -------------------------------------------------------------------------

  // The middle of the screen while idle: the chosen seed above the chosen timer.
  // Each opens its own picker. During a break the timer shows the break instead.
  const renderIdleCenter = () => {
    const species = getSpecies(selectedSpeciesId)
    renderSeedChoice(elements.plant, species, known().has(species.id))
    elements.plant.querySelector('.seed-choice')!.addEventListener('click', () => {
      openSeedPicker(selectedSpeciesId, known(), (speciesId) => {
        selectedSpeciesId = speciesId
        goIdle()
      })
    })

    if (game.current.rest) {
      breakDisplay(false)
      return
    }
    elements.display.innerHTML = `
      <button type="button" class="timer-value timer-choice" aria-label="${focusMinutes} minute timer. Choose a timer">${formatTime(focusMinutes * 60)}</button>
      <span class="choice-hint">then a ${BREAK_MINUTES} min break · tap to change timer</span>
    `
    elements.display.querySelector('.timer-choice')!.addEventListener('click', () => {
      openTimerPicker(focusMinutes, (minutes) => {
        focusMinutes = minutes
        goIdle()
      })
    })
  }

  // Hovering a sprout previews it in the middle: how far it has grown and the time it has left.
  const previewSprout = (slotIndex: number | null) => {
    const sprout = slotIndex === null ? null : game.current.garden[slotIndex]
    if (sprout?.kind !== 'sprout') {
      renderIdleCenter()
      return
    }
    const species = getSpecies(sprout.speciesId)
    renderGrowingPlant(elements.plant, species, sprout.elapsedSeconds, sprout.durationMinutes, known().has(species.id))
    const secondsLeft = Math.ceil(sprout.durationMinutes * 60 - sprout.elapsedSeconds)
    elements.display.innerHTML = `<span class="timer-preview">${formatTime(secondsLeft)}</span>`
  }

  const goIdle = (note = '') => {
    screen = 'idle'
    renderWeather()
    void weather.refresh()
    renderIdleCenter()
    renderGarden(elements.garden, game.current.garden, known(), {
      // With a mouse, hovering previews and a click resumes. On a touch screen there's
      // no hover, so a tap previews first and the player confirms with Resume.
      onSproutClick: (slotIndex) => (canHover() ? resumeSprout(slotIndex) : chooseSprout(slotIndex)),
      onFlowerClick: pickFlower,
      onSproutHover: previewSprout,
    })
    elements.note.textContent = note

    if (game.current.rest) {
      elements.controls.innerHTML = roundButton('skip-break-button', 'Skip break')
      onClick('skip-break-button', () => endBreak(false))
      return
    }
    if (isFull(game.current.garden)) {
      elements.controls.innerHTML = '<p class="controls-message">Your garden is full — tap a flower to pick it</p>'
      return
    }
    elements.controls.innerHTML = roundButton('start-button', 'Plant')
    onClick('start-button', () => beginGrowing(startRun(selectedSpeciesId, focusMinutes, Date.now())))
  }

  const resumeSprout = (slotIndex: number) => {
    const sprout = game.current.garden[slotIndex]
    if (sprout?.kind !== 'sprout') return
    const { elapsedSeconds, weatherSeconds } = sprout
    beginGrowing(startRun(sprout.speciesId, sprout.durationMinutes, Date.now(), { elapsedSeconds, weatherSeconds, slotIndex }))
  }

  // Touch screens: show the tapped sprout in the middle with Resume and Back.
  const chooseSprout = (slotIndex: number) => {
    previewSprout(slotIndex)
    elements.controls.innerHTML = `${pillButton('resume-button', 'Resume', true)} ${pillButton('back-button', 'Back')}`
    onClick('resume-button', () => resumeSprout(slotIndex))
    onClick('back-button', () => goIdle())
  }

  // ---- Growing ----------------------------------------------------------------------

  // Starting (or resuming a sprout): save the run, then show it growing. Getting back to
  // work ends any break that was still running.
  const beginGrowing = (run: GrowingRun) => {
    game.update({ growing: run, rest: null })
    playTimerStart()
    hooks.onFocusStart?.()
    requestPersistentStorage()
    goGrowing()
  }

  // The growing screen. The run is saved and kept in real time: each tick adds the time
  // that really passed, so a locked phone or a backgrounded tab catches up on its own.
  const goGrowing = () => {
    screen = 'growing'
    const { speciesId, durationMinutes } = game.current.growing!
    const species = getSpecies(speciesId)
    const isKnown = known().has(speciesId)
    const totalSeconds = durationMinutes * 60

    renderWeather()
    elements.note.textContent = ''
    renderGarden(elements.garden, game.current.garden, known())
    elements.controls.innerHTML = roundButton('cancel-button', 'Stop')

    const catchUp = () => {
      const run = advanceRun(game.current.growing!, Date.now(), getSpeed(), weather.now())
      game.update({ growing: run })
      return run
    }

    const render = (run: GrowingRun) => {
      elements.display.textContent = formatTime(Math.max(0, Math.ceil(totalSeconds - run.elapsedSeconds)))
      renderGrowingPlant(elements.plant, species, run.elapsedSeconds, durationMinutes, isKnown)
    }

    const stop = () => {
      clearInterval(ticker)
      document.removeEventListener('visibilitychange', onVisible)
      hooks.onFocusEnd?.()
    }

    // The bloom waits (saved, so a reload can't lose it) until the player chooses, and
    // the break starts right away. A resumed sprout's slot is cleared and held for it.
    const finish = (run: GrowingRun) => {
      stop()
      playTimerDone()
      const { garden } = game.current
      const slotIndex = run.slotIndex ?? nextEmptySlot(garden)
      const bloom: PendingBloom = {
        speciesId: species.id,
        perfect: isPerfect(run.weatherSeconds, species.perfectWeather),
        slotIndex,
      }
      game.update({
        garden: run.slotIndex !== null ? removePlant(garden, run.slotIndex) : garden,
        pendingBloom: bloom,
        growing: null,
        rest: startBreak(Date.now()),
      })
      goCelebrating(bloom)
    }

    const tick = () => {
      const run = catchUp()
      if (isRunDone(run)) finish(run)
      else render(run)
    }

    // Coming back to the tab (or unlocking the phone) catches up straight away.
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick()
    }

    const ticker = setInterval(tick, TICK_MS)
    document.addEventListener('visibilitychange', onVisible)

    onClick('cancel-button', () => {
      const run = catchUp()
      stop()
      // At least a second of growth leaves a sprout; a mis-tap leaves nothing behind.
      const update: GameChanges = { growing: null }
      if (run.elapsedSeconds >= 1) {
        const sprout = {
          kind: 'sprout' as const,
          speciesId: species.id,
          durationMinutes,
          elapsedSeconds: run.elapsedSeconds,
          weatherSeconds: run.weatherSeconds,
        }
        update.garden = placePlant(game.current.garden, sprout, run.slotIndex ?? undefined)
      }
      game.update(update)
      goIdle()
    })

    tick()
  }

  // ---- Celebrating ------------------------------------------------------------------

  // The fresh bloom is shown off first; it only reaches the garden or the book once chosen.
  const goCelebrating = (bloom: PendingBloom) => {
    screen = 'celebrating'
    const species = getSpecies(bloom.speciesId)
    renderWeather()
    renderCelebration(elements.plant, species, bloom.perfect)
    renderGarden(elements.garden, game.current.garden, known())
    if (game.current.rest) breakDisplay(true)
    else elements.display.innerHTML = ''
    elements.note.textContent = ''
    elements.controls.innerHTML = `${pillButton('keep-button', 'Plant in garden', true)} ${pillButton('pick-button', 'Pick into book')}`
    onClick('keep-button', () => {
      const flower = { kind: 'flower' as const, speciesId: bloom.speciesId, perfect: bloom.perfect }
      game.update({ garden: placePlant(game.current.garden, flower, bloom.slotIndex), pendingBloom: null })
      goIdle(`Planted a ${bloom.perfect ? 'perfect ' : ''}${species.name} in your garden.`)
    })
    onClick('pick-button', () => {
      const note = pressIntoBook(bloom.speciesId, bloom.perfect)
      game.update({ pendingBloom: null })
      goIdle(note)
    })
  }

  // Replaces the whole game with a pasted save code (already cleaned by decodeSave).
  const loadSaveCode = (code: string) => {
    if (game.current.growing) return { loaded: false, message: 'Finish or stop your current planting before loading a save.' }
    const loaded = decodeSave(code, Date.now())
    if (!loaded) return { loaded: false, message: "That doesn't look like a garden save code." }
    game.replace(loaded)
    weather.resetProblems()
    showCurrentScreen('Save loaded. Welcome back to your garden.')
    return { loaded: true, message: 'Save loaded.' }
  }

  // Opening the app picks up wherever the player left off: a plant still growing
  // (which may have finished while they were away), a bloom waiting, or the idle garden.
  // A break that ran out while the app was closed ends quietly.
  const showCurrentScreen = (note = '') => {
    const { growing, pendingBloom, rest } = game.current
    if (rest && isBreakDone(advanceBreak(rest, Date.now(), getSpeed()))) game.update({ rest: null })
    if (growing) goGrowing()
    else if (pendingBloom) goCelebrating(pendingBloom)
    else goIdle(note)
  }

  elements.bookButton.addEventListener('click', () =>
    openBook(game.current.book, {
      zip: game.current.place?.zip ?? '',
      weatherStatus: weather.status(),
      onSaveZip: weather.saveZip,
      onClearZip: weather.clearZip,
      saveCode: encodeSave(game.current),
      onLoadSaveCode: loadSaveCode,
    }),
  )

  showCurrentScreen()
}
