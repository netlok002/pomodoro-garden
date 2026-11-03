import { describe, it, expect } from 'vitest'
import { DEFAULT_SETTINGS, parseMusicSettings } from './musicStore.ts'

describe('parseMusicSettings', () => {
  it('starts with the radio off when nothing is saved or the save is broken', () => {
    expect(parseMusicSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(parseMusicSettings('{oops')).toEqual(DEFAULT_SETTINGS)
    expect(parseMusicSettings('"just a string"')).toEqual(DEFAULT_SETTINGS)
  })

  it('restores the station, picked track and repeat setting', () => {
    const saved = { stationId: 'lofi', startTrack: 'snow-drift.mp3', repeatOne: true }
    expect(parseMusicSettings(JSON.stringify(saved))).toEqual(saved)
  })

  it('forgets a station or track that no longer exists', () => {
    expect(parseMusicSettings(JSON.stringify({ stationId: 'polka', startTrack: 'x.mp3' }))).toEqual(DEFAULT_SETTINGS)
    expect(parseMusicSettings(JSON.stringify({ stationId: 'lofi', startTrack: '../../evil.mp3' }))).toEqual({
      stationId: 'lofi',
      startTrack: null,
      repeatOne: false,
    })
  })

  it('does not accept a track from a different station', () => {
    expect(parseMusicSettings(JSON.stringify({ stationId: 'house', startTrack: 'snow-drift.mp3' })).startTrack).toBeNull()
  })
})
