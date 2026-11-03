import { describe, it, expect } from 'vitest'
import { STATIONS } from './stations.ts'

// Every MP3 in public/music, listed by Vite (the files aren't loaded, only named).
const musicFiles = new Set(Object.keys(import.meta.glob('/public/music/**/*.mp3')))

// Catches a typo in a file name, a track listed here but never added, or a file nobody plays.
describe('stations', () => {
  it('has a music file for every listed track', () => {
    for (const station of STATIONS) {
      for (const track of station.tracks) {
        expect(musicFiles.has(`/public/music/${station.id}/${track.file}`), `${station.id}/${track.file}`).toBe(true)
      }
    }
  })

  it('lists every music file in a station', () => {
    const listed = STATIONS.flatMap((station) => station.tracks.map((track) => `/public/music/${station.id}/${track.file}`))
    expect([...musicFiles].sort()).toEqual(listed.sort())
  })

  it('lists each track only once per station', () => {
    for (const station of STATIONS) {
      const files = station.tracks.map((track) => track.file)
      expect(new Set(files).size).toBe(files.length)
    }
  })
})
