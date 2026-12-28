// La musique, pour sa ligne du menu sous le carrousel (musicLine.tsx) : ce qui joue, les playlists du compte relié, les
// radios préférées, les applis du PC. Les mêmes données que le Lecteur (components/MediaPanel.tsx).
//
// Suivre ce qui joue a un coût (Windows, Spotify et Apple Music sont interrogés sans arrêt) : <MusicWatch /> n'est là que
// quand on s'approche de la ligne Musique (useFloorLines.tsx), et le menu garde sa dernière réponse le reste du temps.
import { useEffect, useState } from 'react'
import type { MediaApp, MusicPlaylist, NowPlaying, RadioState, RadioStation } from '@shared/types'
import { useAppleWeb } from '../components/useAppleWeb'
import { useSpotify } from '../components/useSpotify'
import { currentTrack, type Track } from '../components/MusicNow'

export interface FloorMusic {
  service: 'spotify' | 'applemusic'
  serviceName: string
  connected: boolean
  playlists: MusicPlaylist[]
  track: Track | null
  radio: RadioState | null
  stations: RadioStation[]
  apps: MediaApp[]
}

/** Les radios préférées du joueur (RadioBrowser.tsx les range là) ; sans favorite, celles que tout le monde écoute. */
const FAVORITES_KEY = 'radioFavorites'
const STATIONS = 4
let popular: RadioStation[] | null = null
function favorites(): RadioStation[] {
  try {
    const list = JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? '[]') as RadioStation[]
    return Array.isArray(list) ? list.slice(0, STATIONS) : []
  } catch {
    return []
  }
}

let last: { nowPlaying: NowPlaying | null; radio: RadioState | null; apps: MediaApp[] } = { nowPlaying: null, radio: null, apps: [] }

export function MusicWatch({ onMusic }: { onMusic: (music: FloorMusic) => void }) {
  const spotify = useSpotify()
  const apple = useAppleWeb()
  // (le même choix que le Lecteur : Apple Music s'il est connecté, sauf si c'est Spotify qui joue)
  const service = apple.connected && (!spotify.connected || apple.playback?.playing) ? apple : spotify
  const [nowPlaying, setNowPlaying] = useState(last.nowPlaying)
  const [radio, setRadio] = useState(last.radio)
  const [apps, setApps] = useState(last.apps)
  const [stations, setStations] = useState(() => favorites())
  last = { nowPlaying, radio, apps }

  useEffect(() => {
    void window.api.watchNowPlaying(true)
    const stopNow = window.api.onNowPlaying(setNowPlaying)
    void window.api.radioState().then(setRadio)
    const stopRadio = window.api.onRadioState(setRadio)
    window.api.mediaApps().then(setApps, () => undefined)
    if (stations.length === 0) {
      if (popular) setStations(popular)
      else
        window.api.searchRadios('top', 'top').then(
          (list) => {
            popular = list.slice(0, STATIONS)
            setStations(popular)
          },
          () => undefined
        )
    }
    return () => {
      void window.api.watchNowPlaying(false)
      stopNow()
      stopRadio()
    }
  }, [])

  const appName = (id: string | null): string | null => apps.find((app) => app.id === id)?.name ?? null
  const track = currentTrack(service, nowPlaying, appName)
  const playlists = Array.isArray(service.playlists) ? service.playlists : []
  // (l'avancement du morceau change toutes les secondes et ne se voit pas ici : il ne redessine rien)
  const state = JSON.stringify([track && { ...track, progressMs: 0 }, radio, stations, apps, playlists, service.connected, service.service])
  useEffect(() => {
    onMusic({
      service: service.service,
      serviceName: service.name,
      connected: service.connected,
      playlists,
      track,
      radio,
      stations,
      apps
    })
  }, [state])
  return null
}
