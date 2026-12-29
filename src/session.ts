// The game's screens: idle (choose a seed and a timer, tend the garden) → growing (the
// timer runs) → celebrating (the bloom waits to be planted or pressed, while a short
// break counts down). The saved game lives in gameState and the weather in
// weatherController; this file only drives the screens.
//
// Every region under the plant (caption, timer, controls) keeps a fixed height, so moving
// between screens never shifts the page.
import { formatTime } from './views/timer.ts'
import { nextEmptySlot, isFull, placePlant, plantSeed, removePlant, type PendingBloom } from './game/garden.ts'
import { recordPick } from './game/book.ts'
import { localDateKey } from './game/dates.ts'
import { SPECIES, getSpecies, type Species } from './game/species.ts'
import { grownSpecies } from './game/discovery.ts'
import { bloomStageFor, growthStage, stageName } from './game/growth.ts'
import {
  BREAK_MINUTES,
  DEFAULT_FOCUS_MINUTES,
  FOCUS_MINUTES,
  advanceBreak,
  breakSecondsLeft,
  isBreakDone,
  startBreak,
} from './game/pomodoro.ts'
import { WEATHER_LABELS, isPerfect } from './weather/weather.ts'
import { requestPersistentStorage } from './save/storage.ts'
import { decodeSave, encodeSave } from './save/saveCode.ts'
import { createGameState, type GameChanges } from './game/gameState.ts'
import { advanceRun, isRunDone, startRun, type GrowingRun } from './game/growingRun.ts'
import { getSpeed } from './util/devSpeed.ts'
import { newSeed, seedFromText } from './util/random.ts'
import { createWeatherController } from './weather/weatherController.ts'
import { createSky, tintFor } from './sky/sky.ts'
import { playTimerDone, playTimerStart } from './audio/sfx.ts'
import { openSeedPicker } from './views/seedPicker.ts'
import { openWeatherPicker } from './views/weatherPicker.ts'
import { openBook } from './views/bookView.ts'
import { renderGarden } from './views/gardenView.ts'
import { renderForecast } from './views/forecastView.ts'
import { choiceSeed, createHero, createToast, flyToBook, seedLabel } from './views/heroView.ts'

// How often the timers catch up with real time.
const TICK_MS = 250

// True on devices with a mouse or trackpad; false on phones and tablets.
const canHover = () => matchMedia('(hover: hover)').matches

// The round main action (Plant, Pause, Skip break) and the rounded secondary ones.
const roundButton = (id: string, label: string, { soft = false, disabled = false } = {}) =>
  `<button type="button" id="${id}" class="round-button${soft ? ' soft' : ''}"${disabled ? ' disabled' : ''}>${label}</button>`
const pillButton = (id: string, label: string, primary = false) =>
  `<button type="button" id="${id}" class="pill-button${primary ? ' primary' : ''}">${label}</button>`
const hint = (text: string) => `<span class="keys">${text}</span>`

export interface SessionElements {
  sky: HTMLCanvasElement
  forecast: HTMLButtonElement
  hero: HTMLElement
  heroPlant: HTMLElement
  ring: SVGCircleElement
  burst: HTMLElement
  prevSeed: HTMLElement
  nextSeed: HTMLElement
  name: HTMLElement
  sub: HTMLElement
  display: HTMLElement
  controls: HTMLElement
  garden: HTMLElement
  toast: HTMLElement
  bookButton: HTMLElement
}

// Optional listeners for when focus starts and ends (used for music).
export interface SessionHooks {
  onFocusStart?: () => void
  onFocusEnd?: () => void
}

type Screen = 'idle' | 'growing' | 'celebrating'

const stageOf = (elapsedSeconds: number, durationMinutes: number) => {
  const durationSeconds = durationMinutes * 60
  return stageName(growthStage(elapsedSeconds, durationSeconds), bloomStageFor(durationSeconds))
}

// A plant still growing in a save from before plants had seeds gets a steady one.
const runSeed = (run: GrowingRun) => run.seed ?? seedFromText(`${run.speciesId}:${run.slotIndex ?? 'new'}`)

export function initSession(elements: SessionElements, hooks: SessionHooks = {}) {
  const game = createGameState()
  const weather = createWeatherController(game, { onChange: () => renderWeather() })
  const hero = createHero({ hero: elements.hero, plant: elements.heroPlant, ring: elements.ring, burst: elements.burst })
  const toast = createToast(elements.toast)
  const sky = createSky(elements.sky)
  let seedIndex = 0
  let focusMinutes = DEFAULT_FOCUS_MINUTES
  let screen: Screen = 'idle'
  // A sprout shown in the window instead of the chosen seed (hover, or a tap on touch screens).
  let previewing: number | null = null

  const todayKey = () => localDateKey(new Date())
  const selected = () => SPECIES[seedIndex]
  const known = () => grownSpecies(game.current.book, game.current.garden, game.current.pendingBloom)
  const knowsFavourite = (species: Species) => Boolean(game.current.book[species.id]?.perfect)
  const onClick = (id: string, handler: () => void) => elements.controls.querySelector(`#${id}`)!.addEventListener('click', handler)

  const setMode = (mode: string) => {
    document.body.dataset.mode = mode
    const choosing = (mode === 'idle' || mode === 'break') && previewing === null
    elements.prevSeed.style.visibility = elements.nextSeed.style.visibility = choosing ? 'visible' : 'hidden'
    elements.heroPlant.toggleAttribute('disabled', !choosing)
  }

  // ---- Weather and sky ----------------------------------------------------------------

  // The paper's tint follows the time of day; the sky shows today's weather.
  const updateSky = () => {
    const tint = tintFor(new Date())
    document.body.style.setProperty('--tint-top', tint.top)
    document.body.style.setProperty('--tint-bottom', tint.bottom)
    sky.set(weather.now(), tint.night)
  }

  const renderWeather = () => {
    renderForecast(elements.forecast, weather.forecast(), weather.overrideToday() !== null, () => {
      openWeatherPicker(weather.overrideToday(), (choice) => {
        // Count the time so far under the old weather before switching.
        if (game.current.growing) game.update({ growing: advanceRun(game.current.growing, Date.now(), getSpeed(), weather.now()) })
        weather.setOverride(choice)
      })
    })
    updateSky()
  }

  const pressIntoBook = (speciesId: string, perfect: boolean, seed: number) => {
    game.update({ book: recordPick(game.current.book, speciesId, perfect ? 'perfect' : 'normal', todayKey(), seed) })
    return `Pressed a ${perfect ? 'perfect ' : ''}${getSpecies(speciesId).name} into your book.`
  }

  const pickFlower = (slotIndex: number) => {
    const flower = game.current.garden[slotIndex]
    if (flower?.kind !== 'flower') return
    const slot = elements.garden.querySelector(`[data-slot="${slotIndex}"]`)
    if (slot) flyToBook(slot, elements.bookButton)
    const note = pressIntoBook(flower.speciesId, flower.perfect, plantSeed(flower, slotIndex))
    game.update({ garden: removePlant(game.current.garden, slotIndex) })
    goIdle(note)
  }

  // ---- The break ----------------------------------------------------------------------
  // Starts the moment a flower blooms. It keeps counting on every screen, survives a
  // reload, and can be skipped. Planting again (or resuming a sprout) ends it too.

  const breakDisplay = (withSkipLink: boolean) => {
    const rest = game.current.rest!
    elements.display.innerHTML = `
      <span class="timer-label">Break${withSkipLink ? ' · <button type="button" class="text-button skip-break">skip</button>' : ''}</span>
      <span class="time muted break-time">${formatTime(breakSecondsLeft(rest))}</span>
    `
    elements.display.querySelector('.skip-break')?.addEventListener('click', () => endBreak(false))
  }

  const breakOverDisplay = () => {
    elements.display.innerHTML = `
      <span class="timer-label">Break’s over</span>
      <span class="timer-hint">plant again whenever you’re ready</span>
    `
  }

  // While resting on the idle screen the window breathes: 5 s in, 5 s out.
  const breathe = () => {
    if (screen !== 'idle' || previewing !== null || !game.current.rest) return
    elements.sub.textContent = (Date.now() / 1000) % 10 < 5 ? 'breathe in…' : 'and out…'
    hero.setRing(1 - breakSecondsLeft(game.current.rest) / (BREAK_MINUTES * 60))
  }

  const endBreak = (finished: boolean) => {
    if (!game.current.rest) return
    game.update({ rest: null })
    if (finished) playTimerStart()
    const note = finished ? "Break's over. Ready when you are." : ''
    if (screen === 'idle') goIdle(note)
    if (screen === 'celebrating') {
      breakOverDisplay()
      toast(note)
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
    breathe()
    document.title = `Break ${formatTime(breakSecondsLeft(next))} · Pomodoro Garden`
  }

  // One steady ticker for the break; it does nothing while there's no break.
  setInterval(tickBreak, TICK_MS)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    tickBreak()
    updateSky()
  })
  setInterval(updateSky, 60_000)

  // ---- Idle -------------------------------------------------------------------------

  // The middle of the screen while idle: the chosen seed in the window, the timer under
  // it. During a break the timer shows the break instead.
  const renderIdleCenter = () => {
    previewing = null
    document.title = 'Pomodoro Garden'
    const species = selected()
    const isKnown = known().has(species.id)
    hero.show(species, choiceSeed(seedIndex), 0)
    elements.heroPlant.setAttribute('aria-label', `${seedLabel(species, isKnown)}. Choose a seed`)
    elements.name.textContent = seedLabel(species, isKnown)
    elements.sub.textContent = !isKnown
      ? 'plant it to find out what grows'
      : knowsFavourite(species)
        ? `grows perfect in ${WEATHER_LABELS[species.perfectWeather].toLowerCase()} weather`
        : 'its favourite weather is still a secret'

    if (game.current.rest) {
      setMode('break')
      breakDisplay(false)
      elements.controls.innerHTML = roundButton('skip-break-button', 'Skip break') + hint('breathe with the circle')
      onClick('skip-break-button', () => endBreak(false))
      // Puts the breathing glow in step with the clock, so the words and the glow agree.
      elements.hero.querySelector<HTMLElement>('.breath')!.style.animationDelay = `-${(Date.now() / 1000) % 10}s`
      breathe()
      return
    }

    setMode('idle')
    hero.setRing(0)
    elements.display.innerHTML = `
      <span class="time">${formatTime(focusMinutes * 60)}</span>
      <span class="timer-hint">then a ${BREAK_MINUTES} min break</span>
    `
    const full = isFull(game.current.garden)
    elements.controls.innerHTML = `
      <div class="chips" role="radiogroup" aria-label="Focus length">
        ${FOCUS_MINUTES.map(
          (minutes, i) =>
            `<button type="button" role="radio" class="chip" data-minutes="${minutes}" aria-checked="${minutes === focusMinutes}" title="${minutes} minutes (${i + 1})">${minutes}</button>`,
        ).join('')}
      </div>
      ${roundButton('start-button', 'Plant', { disabled: full })}
      ${hint(full ? 'your garden is full — tap a flower to press it' : canHover() ? 'space to plant · ← → to change seed' : 'swipe the window to change seed')}
    `
    elements.controls.querySelectorAll<HTMLElement>('.chip').forEach((chip) => {
      chip.addEventListener('click', () => setFocus(Number(chip.dataset.minutes)))
    })
    onClick('start-button', plant)
  }

  // Hovering a sprout previews it in the window: how far it has grown and the time left.
  const previewSprout = (slotIndex: number | null) => {
    const sprout = slotIndex === null ? null : game.current.garden[slotIndex]
    if (sprout?.kind !== 'sprout') {
      renderIdleCenter()
      return
    }
    const species = getSpecies(sprout.speciesId)
    const progress = sprout.elapsedSeconds / (sprout.durationMinutes * 60)
    previewing = slotIndex
    setMode('idle')
    hero.show(species, plantSeed(sprout, slotIndex!), progress)
    hero.setRing(progress)
    elements.name.textContent = known().has(species.id) ? species.name : 'Mystery plant'
    elements.sub.textContent = `${stageOf(sprout.elapsedSeconds, sprout.durationMinutes)} · waiting in the garden`
    elements.display.innerHTML = `
      <span class="time muted">${formatTime(Math.ceil(sprout.durationMinutes * 60 - sprout.elapsedSeconds))}</span>
      <span class="timer-hint">left to grow</span>
    `
  }

  const goIdle = (note = '') => {
    screen = 'idle'
    renderWeather()
    void weather.refresh()
    renderIdleCenter()
    renderGarden(elements.garden, game.current.garden, known(), {
      // With a mouse, hovering previews and a click resumes. On a touch screen there's
      // no hover, so a tap previews first and the player confirms with Keep growing.
      onSproutClick: (slotIndex) => (canHover() ? resumeSprout(slotIndex) : chooseSprout(slotIndex)),
      onFlowerClick: pickFlower,
      onSproutHover: previewSprout,
    })
    toast(note)
  }

  const plant = () => {
    if (screen !== 'idle' || game.current.rest || isFull(game.current.garden)) return
    beginGrowing(startRun(selected().id, focusMinutes, Date.now(), undefined, newSeed()))
  }

  const cycleSeed = (step: number) => {
    if (screen !== 'idle' || previewing !== null) return
    seedIndex = (seedIndex + step + SPECIES.length) % SPECIES.length
    renderIdleCenter()
  }

  const setFocus = (minutes: number) => {
    if (screen !== 'idle' || game.current.rest) return
    focusMinutes = minutes
    renderIdleCenter()
  }

  const resumeSprout = (slotIndex: number) => {
    const sprout = game.current.garden[slotIndex]
    if (sprout?.kind !== 'sprout') return
    const { elapsedSeconds, weatherSeconds } = sprout
    const resume = { elapsedSeconds, weatherSeconds, slotIndex }
    beginGrowing(startRun(sprout.speciesId, sprout.durationMinutes, Date.now(), resume, plantSeed(sprout, slotIndex)))
  }

  // Touch screens: show the tapped sprout in the window with Keep growing and Back.
  const chooseSprout = (slotIndex: number) => {
    previewSprout(slotIndex)
    elements.controls.innerHTML = `${pillButton('resume-button', 'Keep growing', true)} ${pillButton('back-button', 'Back')}`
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

  // Stops the growing screen's timers; set while it's showing.
  let stopGrowing: (() => void) | null = null

  // The growing screen. The run is saved and kept in real time: each tick adds the time
  // that really passed, so a locked phone or a backgrounded tab catches up on its own.
  // Between ticks the plant keeps growing smoothly, frame by frame.
  const goGrowing = () => {
    screen = 'growing'
    previewing = null
    setMode('growing')
    const { speciesId, durationMinutes, slotIndex } = game.current.growing!
    const species = getSpecies(speciesId)
    const isKnown = known().has(speciesId)
    const totalSeconds = durationMinutes * 60
    const seed = runSeed(game.current.growing!)

    renderWeather()
    renderGarden(elements.garden, game.current.garden, known(), undefined, slotIndex ?? nextEmptySlot(game.current.garden))
    elements.name.textContent = isKnown ? species.name : 'Mystery plant'
    elements.display.innerHTML = `
      <span class="time countdown"></span>
      <span class="timer-hint weather-note"></span>
    `
    elements.controls.innerHTML = roundButton('pause-button', 'Pause', { soft: true }) + hint('space to pause · it waits in the garden')
    const countdown = elements.display.querySelector('.countdown')!
    const weatherNote = elements.display.querySelector('.weather-note')!

    const catchUp = () => {
      const run = advanceRun(game.current.growing!, Date.now(), getSpeed(), weather.now())
      game.update({ growing: run })
      return run
    }

    const render = (run: GrowingRun) => {
      const time = formatTime(Math.max(0, Math.ceil(totalSeconds - run.elapsedSeconds)))
      countdown.textContent = time
      const today = weather.now()
      const loving = knowsFavourite(species) && today === species.perfectWeather
      elements.sub.textContent = `${stageOf(run.elapsedSeconds, durationMinutes)}${loving ? ' · loving this weather' : ''}`
      weatherNote.textContent = `${WEATHER_LABELS[today].toLowerCase()} today`
      document.title = `${time} · ${isKnown ? species.name : 'Mystery plant'}`
    }

    // How far the plant has grown right now, between saved ticks. Redrawing the plant is
    // the costly part (every line runs through the ink filters), and at normal speed it
    // moves a few hundredths of a percent a second, so a few redraws a second look just as
    // smooth. Faster dev speeds redraw every frame.
    let lastDraw = 0
    const frame = (now: number) => {
      const run = game.current.growing
      if (!run) return
      animation = requestAnimationFrame(frame)
      if (getSpeed() <= 4 && now - lastDraw < 400) return
      lastDraw = now
      const elapsed = run.elapsedSeconds + (Math.max(0, Date.now() - run.lastTickAt) / 1000) * getSpeed()
      const progress = Math.min(1, elapsed / totalSeconds)
      hero.grow(progress)
      hero.setRing(progress)
    }

    const stop = () => {
      clearInterval(ticker)
      cancelAnimationFrame(animation)
      document.removeEventListener('visibilitychange', onVisible)
      stopGrowing = null
      hooks.onFocusEnd?.()
    }

    // The bloom waits (saved, so a reload can't lose it) until the player chooses, and
    // the break starts right away. A resumed sprout's slot is cleared and held for it.
    const finish = (run: GrowingRun) => {
      stop()
      playTimerDone()
      const firstTime = !isKnown
      const { garden } = game.current
      const bloom: PendingBloom = {
        speciesId: species.id,
        perfect: isPerfect(run.weatherSeconds, species.perfectWeather),
        slotIndex: run.slotIndex ?? nextEmptySlot(garden),
        seed,
      }
      game.update({
        garden: run.slotIndex !== null ? removePlant(garden, run.slotIndex) : garden,
        pendingBloom: bloom,
        growing: null,
        rest: startBreak(Date.now()),
      })
      goCelebrating(bloom)
      hero.celebrate(species, bloom.perfect)
      if (firstTime) toast(`New species discovered: ${species.name}!`)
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

    const pause = () => {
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
          seed,
        }
        update.garden = placePlant(game.current.garden, sprout, run.slotIndex ?? undefined)
      }
      game.update(update)
      goIdle(run.elapsedSeconds >= 1 ? 'Paused. It’s waiting in the garden — tap it to keep growing.' : '')
    }

    hero.show(species, seed, game.current.growing!.elapsedSeconds / totalSeconds)
    const ticker = setInterval(tick, TICK_MS)
    let animation = requestAnimationFrame(frame)
    document.addEventListener('visibilitychange', onVisible)
    onClick('pause-button', pause)
    stopGrowing = pause

    tick()
  }

  // ---- Celebrating ------------------------------------------------------------------

  // The fresh bloom is shown off first; it only reaches the garden or the book once chosen.
  const goCelebrating = (bloom: PendingBloom) => {
    screen = 'celebrating'
    previewing = null
    setMode('celebrating')
    document.title = 'Pomodoro Garden'
    const species = getSpecies(bloom.speciesId)
    const seed = plantSeed(bloom, bloom.slotIndex)
    renderWeather()
    hero.show(species, seed, 1, bloom.perfect)
    hero.setRing(1)
    renderGarden(elements.garden, game.current.garden, known(), undefined, bloom.slotIndex)
    elements.name.textContent = bloom.perfect ? `A perfect ${species.name}!` : `A ${species.name} bloomed`
    elements.sub.textContent = bloom.perfect
      ? `it grew mostly in ${WEATHER_LABELS[species.perfectWeather].toLowerCase()} weather — its favourite`
      : species.notes
    if (game.current.rest) breakDisplay(true)
    else breakOverDisplay()
    elements.controls.innerHTML = `${pillButton('keep-button', 'Plant in garden', true)} ${pillButton('pick-button', 'Press into book')}`
    onClick('keep-button', () => {
      const flower = { kind: 'flower' as const, speciesId: bloom.speciesId, perfect: bloom.perfect, seed }
      game.update({ garden: placePlant(game.current.garden, flower, bloom.slotIndex), pendingBloom: null })
      goIdle(`Planted a ${bloom.perfect ? 'perfect ' : ''}${species.name} in your garden.`)
    })
    onClick('pick-button', () => {
      flyToBook(elements.heroPlant, elements.bookButton)
      const note = pressIntoBook(bloom.speciesId, bloom.perfect, seed)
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

  const showBook = () =>
    openBook(game.current.book, known(), {
      zip: game.current.place?.zip ?? '',
      weatherStatus: weather.status(),
      onSaveZip: weather.saveZip,
      onClearZip: weather.clearZip,
      saveCode: encodeSave(game.current),
      onLoadSaveCode: loadSaveCode,
    })

  // ---- Input ------------------------------------------------------------------------

  elements.bookButton.addEventListener('click', showBook)
  elements.prevSeed.addEventListener('click', () => cycleSeed(-1))
  elements.nextSeed.addEventListener('click', () => cycleSeed(1))
  // Tapping the seed in the window opens the seed wheel.
  elements.heroPlant.addEventListener('click', () => {
    if (screen !== 'idle' || previewing !== null) return
    openSeedPicker(selected().id, known(), (speciesId) => {
      seedIndex = SPECIES.findIndex((species) => species.id === speciesId)
      renderIdleCenter()
    })
  })

  // Swiping the window changes seeds on touch screens.
  let swipeFrom: number | null = null
  elements.hero.addEventListener('pointerdown', (event) => (swipeFrom = event.pointerType === 'touch' ? event.clientX : null))
  elements.hero.addEventListener('pointerup', (event) => {
    if (swipeFrom === null) return
    const dx = event.clientX - swipeFrom
    swipeFrom = null
    if (Math.abs(dx) > 40) cycleSeed(dx < 0 ? 1 : -1)
  })
  // A swipe shouldn't also count as a tap on the seed.
  elements.heroPlant.addEventListener('pointerup', (event) => {
    if (swipeFrom !== null && Math.abs(event.clientX - swipeFrom) > 40) event.preventDefault()
  })

  // Space plants or pauses, ← → change seed, 1–4 pick a timer, B opens the book.
  document.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    if (document.querySelector('.modal-overlay')) return
    const target = event.target as HTMLElement
    if (target.closest('input, textarea, select')) return
    switch (event.key) {
      case ' ':
        if (target.closest('button')) return
        event.preventDefault()
        if (screen === 'idle') plant()
        else if (screen === 'growing') stopGrowing?.()
        break
      case 'ArrowLeft':
        cycleSeed(-1)
        break
      case 'ArrowRight':
        cycleSeed(1)
        break
      case '1':
      case '2':
      case '3':
      case '4':
        setFocus(FOCUS_MINUTES[Number(event.key) - 1])
        break
      case 'b':
      case 'B':
        showBook()
        break
    }
  })

  sky.start()
  showCurrentScreen()
}
