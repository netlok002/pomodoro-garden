// The radio's settings live apart from the game save, like the old Spotify login did,
// so save codes stay about the garden only.
import { isObject } from '../util/typeGuards.ts'
import { findStation, findTrack, type StationId } from './stations.ts'

const STORAGE_KEY = 'pomodoro-garden-radio'
// Spotify used to be the radio. Its saved login is no longer needed, so it's cleared away.
const OLD_SPOTIFY_KEY = 'pomodoro-garden-spotify'

export interface MusicSettings {
  // The station that plays while a flower grows; null means the radio is off.
  stationId: StationId | null
  // A track picked to start from; null means shuffle the station.
  startTrack: string | null
  // Play the same track over and over.
  repeatOne: boolean
}

export const DEFAULT_SETTINGS: MusicSettings = { stationId: null, startTrack: null, repeatOne: false }

// Anything unknown (a removed station, a renamed track, a broken save) falls back to the defaults.
export function parseMusicSettings(raw: string | null): MusicSettings {
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : {}
    if (!isObject(parsed)) return DEFAULT_SETTINGS
    const station = findStation(typeof parsed.stationId === 'string' ? parsed.stationId : null)
    const track = station && typeof parsed.startTrack === 'string' ? findTrack(station, parsed.startTrack) : null
    return { stationId: station?.id ?? null, startTrack: track?.file ?? null, repeatOne: parsed.repeatOne === true }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function loadMusicSettings(): MusicSettings {
  localStorage.removeItem(OLD_SPOTIFY_KEY)
  return parseMusicSettings(localStorage.getItem(STORAGE_KEY))
}

export function saveMusicSettings(settings: MusicSettings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
}
