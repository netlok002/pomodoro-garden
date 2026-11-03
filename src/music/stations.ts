// The radio's stations and their tracks. Every file lives in public/music/<station id>/,
// and every track is public domain or CC0, so the garden may play it freely.
// To add a track: drop a 128 kbps MP3 into the station's folder and add a line here.
// Where each track came from is listed in MUSIC_CREDITS.md.

export type StationId = 'classical' | 'lofi' | 'house'

export interface Track {
  // The file name inside the station's folder; also the track's id.
  file: string
  title: string
  by: string
}

export interface Station {
  id: StationId
  name: string
  // Shown under the track list, to thank the musicians.
  credit: string
  tracks: Track[]
}

const ISHIZAKA = 'J.S. Bach, played by Kimiko Ishizaka'

export const STATIONS: Station[] = [
  {
    id: 'classical',
    name: 'Classical',
    credit:
      "Public-domain recordings from Musopen, Kimiko Ishizaka's Open Goldberg Variations and Open Well-Tempered Clavier, and other Wikimedia Commons musicians.",
    tracks: [
      { file: 'satie-gymnopedie-1.mp3', title: 'Gymnopédie No. 1', by: 'Erik Satie, played by Robin Alciatore' },
      { file: 'bach-goldberg-aria.mp3', title: 'Goldberg Variations: Aria', by: ISHIZAKA },
      { file: 'chopin-nocturne-op15-1.mp3', title: 'Nocturne in F major, Op. 15 No. 1', by: 'Frédéric Chopin, Musopen recording' },
      { file: 'bach-prelude-1-c-major.mp3', title: 'Prelude No. 1 in C major', by: ISHIZAKA },
      { file: 'satie-gnossienne-1.mp3', title: 'Gnossienne No. 1', by: 'Erik Satie, played by La Pianista' },
      { file: 'beethoven-moonlight-1.mp3', title: 'Moonlight Sonata: I. Adagio sostenuto', by: 'Ludwig van Beethoven, Musopen recording' },
      { file: 'chopin-nocturne-op55-1.mp3', title: 'Nocturne in F minor, Op. 55 No. 1', by: 'Frédéric Chopin, Musopen recording' },
      { file: 'bach-prelude-5-d-major.mp3', title: 'Prelude No. 5 in D major', by: ISHIZAKA },
      { file: 'chopin-nocturne-op62-1.mp3', title: 'Nocturne in B major, Op. 62 No. 1', by: 'Frédéric Chopin, played by Olga Gurevich' },
    ],
  },
  {
    id: 'lofi',
    name: 'Lofi',
    credit: 'Music by HoliznaCC0, from Winter Lofi and Spring At Last, shared as CC0 on the Free Music Archive.',
    tracks: [
      { file: 'fire-place.mp3', title: 'Fire Place', by: 'HoliznaCC0' },
      { file: 'first-snow.mp3', title: 'First Snow', by: 'HoliznaCC0' },
      { file: 'snow-drift.mp3', title: 'Snow Drift', by: 'HoliznaCC0' },
      { file: 'winter-blues.mp3', title: 'Winter Blues', by: 'HoliznaCC0' },
      { file: '2-hour-delay.mp3', title: '2 Hour Delay', by: 'HoliznaCC0' },
      { file: 'spring-at-last.mp3', title: 'Spring At Last', by: 'HoliznaCC0' },
      { file: 'april-showers.mp3', title: 'April Showers', by: 'HoliznaCC0' },
      { file: 'sense-of-purpose.mp3', title: 'Sense Of Purpose', by: 'HoliznaCC0' },
      { file: 'kids.mp3', title: 'Kids', by: 'HoliznaCC0' },
    ],
  },
  {
    id: 'house',
    name: 'Focus House',
    credit: 'Music by Play House, shared as CC0 on the Free Music Archive.',
    tracks: [
      { file: 'deep-house-whispers.mp3', title: 'Deep House Whispers', by: 'Play House' },
      { file: 'deep-house-soul.mp3', title: 'Deep House Soul', by: 'Play House' },
      { file: 'morning-assembly.mp3', title: 'Morning Assembly', by: 'Play House' },
      { file: 'on-my-mind.mp3', title: 'On My Mind', by: 'Play House' },
      { file: 'afro-time.mp3', title: 'Afro Time', by: 'Play House' },
      { file: 'dancing-everywhere.mp3', title: 'Dancing Everywhere', by: 'Play House' },
      { file: 'the-power-of-the-beat.mp3', title: 'The Power Of The Beat', by: 'Play House' },
      { file: 'electro-phoenix.mp3', title: 'Electro Phoenix', by: 'Play House' },
    ],
  },
]

export function findStation(id: string | null): Station | null {
  return STATIONS.find((station) => station.id === id) ?? null
}

export function findTrack(station: Station, file: string | null): Track | null {
  return station.tracks.find((track) => track.file === file) ?? null
}
