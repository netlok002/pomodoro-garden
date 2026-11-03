// The garden's radio: plays the chosen station with the browser's own audio player.
// Full volume while a flower grows, turned down between sessions, never stopping the timer.
// Problems (a missing file, a browser that blocks sound) only change the status line.
import { STATIONS, findStation, findTrack, type Station, type StationId, type Track } from './stations.ts'
import { nextInOrder, playOrder } from './playlist.ts'
import { loadMusicSettings, saveMusicSettings, type MusicSettings } from './musicStore.ts'

// How loud the music is between sessions, as a share of full volume.
// (iPhones ignore volume set by a web page, so there the music stays at the phone's volume.)
const BREAK_VOLUME = 0.5

export interface NowPlaying {
  station: Station
  track: Track
}

export interface MusicPlayer {
  stations: Station[]
  settings: () => MusicSettings
  current: () => NowPlaying | null
  isPlaying: () => boolean
  // A short line for the radio's speech bubble.
  nowPlayingText: () => string
  status: () => string
  // Choosing a station (or turning it off with null) takes effect straight away.
  chooseStation: (id: StationId | null) => void
  // Plays the picked track now and carries on from it; null goes back to shuffle.
  chooseTrack: (file: string | null) => void
  setRepeatOne: (repeat: boolean) => void
  togglePlay: () => void
  skip: () => void
  focusStart: () => void
  focusEnd: () => void
  // Told whenever playback or the track changes. Returns a way to stop listening.
  onChange: (listener: () => void) => () => void
}

// base: where the site is served from (the music lives under <base>music/).
export function createMusicPlayer(base: string): MusicPlayer {
  let settings = loadMusicSettings()
  let order: string[] = []
  let current: NowPlaying | null = null
  let growing = false
  let problem = ''
  const listeners: (() => void)[] = []

  const audio = new Audio()
  audio.preload = 'none'
  audio.loop = settings.repeatOne

  const changed = () => listeners.forEach((listener) => listener())
  const update = (changes: Partial<MusicSettings>) => {
    settings = { ...settings, ...changes }
    saveMusicSettings(settings)
  }
  const station = () => findStation(settings.stationId)
  const setVolume = () => (audio.volume = growing ? 1 : BREAK_VOLUME)

  // play() must be called straight from a tap (not after waiting on anything), or phones
  // may refuse to start the sound.
  const startPlaying = () => {
    setVolume()
    audio.play().then(
      () => (problem = ''),
      (error: DOMException) => {
        // AbortError just means another track was chosen before this one began.
        if (error.name === 'AbortError') return
        problem = 'Your browser held the music back. Tap play on the radio to start it.'
        changed()
      },
    )
  }

  const load = (target: Station, track: Track) => {
    current = { station: target, track }
    audio.src = `${base}music/${target.id}/${track.file}`
    showOnLockScreen(current)
    startPlaying()
    changed()
  }

  // Plays the next track in the station's order, building a fresh order when needed.
  const playNext = () => {
    const target = station()
    if (!target) return
    if (order.length === 0 || current?.station.id !== target.id) {
      order = playOrder(target.tracks.map((track) => track.file), settings.startTrack)
      const first = findTrack(target, order[0])
      if (first) load(target, first)
      return
    }
    const next = findTrack(target, nextInOrder(order, current.track.file))
    if (next) load(target, next)
  }

  const play = () => {
    if (current && current.station.id === settings.stationId) startPlaying()
    else playNext()
  }

  audio.addEventListener('ended', playNext)
  audio.addEventListener('play', changed)
  audio.addEventListener('pause', changed)
  audio.addEventListener('error', () => {
    if (!current) return
    problem = `Couldn't load "${current.track.title}". Check your connection, or skip to the next track.`
    changed()
  })

  // The phone's lock screen and headphone buttons can pause and skip.
  const showOnLockScreen = ({ station: from, track }: NowPlaying) => {
    if (!('mediaSession' in navigator)) return
    navigator.mediaSession.metadata = new MediaMetadata({ title: track.title, artist: track.by, album: `Pomodoro Garden · ${from.name}` })
  }
  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('play', play)
    navigator.mediaSession.setActionHandler('pause', () => audio.pause())
    navigator.mediaSession.setActionHandler('nexttrack', playNext)
  }

  return {
    stations: STATIONS,
    settings: () => settings,
    current: () => current,
    isPlaying: () => !audio.paused && current !== null,

    nowPlayingText: () => {
      const target = station()
      if (!target) return 'The radio is off.'
      if (!current || current.station.id !== target.id) return `${target.name} plays when you plant a seed.`
      const line = `${current.track.title} — ${current.track.by}`
      return audio.paused ? `Paused: ${line}` : line
    },

    status: () => {
      if (problem) return problem
      const target = station()
      if (!target) return 'Choose a station to play while you grow.'
      return `${target.name} plays while you grow.`
    },

    chooseStation: (id) => {
      update({ stationId: id, startTrack: null })
      problem = ''
      order = []
      if (id === null) {
        audio.pause()
        current = null
        changed()
        return
      }
      playNext()
    },

    chooseTrack: (file) => {
      update({ startTrack: file })
      problem = ''
      order = []
      playNext()
    },

    setRepeatOne: (repeat) => {
      update({ repeatOne: repeat })
      audio.loop = repeat
      changed()
    },

    togglePlay: () => {
      if (!station()) return
      if (audio.paused || !current) play()
      else audio.pause()
    },

    skip: () => {
      problem = ''
      playNext()
    },

    focusStart: () => {
      growing = true
      if (station()) play()
    },

    focusEnd: () => {
      growing = false
      setVolume()
    },

    onChange: (listener) => {
      listeners.push(listener)
      return () => listeners.splice(listeners.indexOf(listener), 1)
    },
  }
}
