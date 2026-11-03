import { openModal } from './modal.ts'
import type { MusicPlayer } from '../music/musicPlayer.ts'

// The radio's page: pick a station, then shuffle it or tap a track to start from.
export function openRadio(player: MusicPlayer) {
  openModal((body) => {
    body.innerHTML = `
      <div class="paper-page radio">
        <h2 class="page-title">Radio</h2>
        <p class="radio-now">
          <span class="radio-bubble-heading">Now playing</span>
          <span class="radio-now-text"></span>
        </p>
        <p class="page-note">Your station plays while a flower grows, and turns down between sessions.</p>
        <div class="radio-stations" role="group" aria-label="Station"></div>
        <div class="radio-controls"></div>
        <p class="status-line radio-status" role="status"></p>
        <ol class="radio-tracks" aria-label="Tracks"></ol>
        <p class="page-note radio-note"></p>
      </div>
    `
    const element = (selector: string) => body.querySelector<HTMLElement>(selector)!
    const stations = element('.radio-stations')
    const controls = element('.radio-controls')
    const tracks = element('.radio-tracks')

    const button = (label: string, onClick: () => void, pressed?: boolean) => {
      const element = document.createElement('button')
      element.type = 'button'
      element.className = 'paper-button'
      element.textContent = label
      if (pressed !== undefined) element.setAttribute('aria-pressed', String(pressed))
      element.addEventListener('click', onClick)
      return element
    }

    const render = () => {
      const settings = player.settings()
      const station = player.stations.find((candidate) => candidate.id === settings.stationId) ?? null
      const current = player.current()

      element('.radio-now-text').textContent = player.nowPlayingText()
      element('.radio-status').textContent = player.status()

      stations.replaceChildren(
        ...player.stations.map((option) => button(option.name, () => player.chooseStation(option.id), option.id === station?.id)),
        button('Off', () => player.chooseStation(null), station === null),
      )

      controls.replaceChildren()
      tracks.replaceChildren()
      element('.radio-note').textContent = station?.credit ?? ''
      if (!station) return

      const repeat = document.createElement('label')
      repeat.className = 'radio-repeat'
      const repeatBox = document.createElement('input')
      repeatBox.type = 'checkbox'
      repeatBox.checked = settings.repeatOne
      repeatBox.addEventListener('change', () => player.setRepeatOne(repeatBox.checked))
      repeat.append(repeatBox, ' Repeat this track')
      controls.append(button(player.isPlaying() ? 'Pause' : 'Play', player.togglePlay), button('Skip', player.skip), repeat)

      // "Shuffle" first, then every track; the one playing is marked with a note.
      const row = (label: string, by: string, chosen: boolean, playing: boolean, onClick: () => void) => {
        const item = document.createElement('li')
        const choose = document.createElement('button')
        choose.type = 'button'
        choose.className = 'radio-track'
        choose.setAttribute('aria-pressed', String(chosen))
        if (playing) choose.setAttribute('aria-current', 'true')
        const title = document.createElement('span')
        title.className = 'radio-track-title'
        title.textContent = playing ? `♪ ${label}` : label
        const artist = document.createElement('span')
        artist.className = 'radio-track-by'
        artist.textContent = by
        choose.append(title, artist)
        choose.addEventListener('click', onClick)
        item.append(choose)
        return item
      }
      tracks.append(
        row('Shuffle the station', `${station.tracks.length} tracks`, settings.startTrack === null, false, () => player.chooseTrack(null)),
        ...station.tracks.map((track) =>
          row(
            track.title,
            track.by,
            settings.startTrack === track.file,
            current?.station.id === station.id && current.track.file === track.file,
            () => player.chooseTrack(track.file),
          ),
        ),
      )
    }

    // The page keeps itself up to date while it's open (a track ending, a pause from the lock screen).
    const stopListening = player.onChange(render)
    render()
    return () => void stopListening()
  }, { panelClass: 'modal-page', closeButton: true })
}
