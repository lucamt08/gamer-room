// Menu en jeu : la MUSIQUE. Ce qui joue (Apple Music ou Spotify s'ils sont reliés, sinon ce que Windows en dit), ses
// boutons, et les playlists. Mêmes sources que le Lecteur du hub (components/MediaPanel.tsx, MusicNow.tsx).
import { useEffect, useRef, useState } from 'react'
import type { MusicPlaylist, NowPlaying } from '@shared/types'
import { t } from '@shared/i18n'
import { currentTrack, type Track } from '../../components/MusicNow'
import { useAppleWeb } from '../../components/useAppleWeb'
import { useSpotify, type MusicView } from '../../components/useSpotify'

/** Windows met une seconde à répondre à la première ouverture : ensuite, on repart de ce qu'on savait. */
let lastNowPlaying: NowPlaying | null = null

type Button = 'playPause' | 'next' | 'previous' | 'shuffle'

export interface MenuMusic {
  /** null : rien ne joue. */
  track: Track | null
  /** Un service est relié (Apple Music, Spotify) : ses playlists sont là, et ses boutons marchent à coup sûr. */
  connected: boolean
  playlists: MusicPlaylist[]
  press: (button: Button) => void
  play: (playlist: MusicPlaylist) => void
  /** Où en est le morceau, de 0 à 1 (null : le service ne le dit pas). À appeler à chaque image : la barre avance toute seule. */
  progress: () => number | null
  /** Le temps écoulé, en ms (null : inconnu). */
  elapsed: () => number | null
}

export function useMusic(say: (text: string) => void): MenuMusic {
  const spotify = useSpotify()
  const apple = useAppleWeb()
  const service: MusicView = apple.connected && (!spotify.connected || apple.playback?.playing) ? apple : spotify
  const [nowPlaying, setNowPlaying] = useState(lastNowPlaying)
  useEffect(() => {
    const stop = window.api.onNowPlaying((state) => setNowPlaying((lastNowPlaying = state)))
    void window.api.watchNowPlaying(true)
    return () => {
      stop()
      void window.api.watchNowPlaying(false)
    }
  }, [])

  /**
   * « Pause » vient d'être pressé : l'icône change tout de suite, sans attendre que le service l'ait dit. Sa prochaine
   * réponse la remplace (au plus tard au bout de 3 s, si le bouton n'a rien fait).
   */
  const [guess, setGuess] = useState<{ playing: boolean; at: number; ms: number } | null>(null)
  useEffect(() => {
    if (!guess) return
    if (service.playbackAt > guess.at + 250 && service.playback?.playing === guess.playing) return setGuess(null)
    const timer = setTimeout(() => setGuess(null), Math.max(0, guess.at + 3000 - Date.now()))
    return () => clearTimeout(timer)
  }, [guess, service.playbackAt, service.playback?.playing])

  const known = currentTrack(service, nowPlaying, () => null)
  const track = known && guess && known.controlled ? { ...known, playing: guess.playing } : known

  /** Où on en est, compté depuis la dernière réponse du service (il répond toutes les 2 s, la barre avance entre deux). */
  const place = useRef<() => number | null>(() => null)
  place.current = (): number | null => {
    if (!known?.controlled || !known.durationMs) return null
    if (guess && !guess.playing) return guess.ms
    const from = guess ? { ms: guess.ms, at: guess.at } : { ms: known.progressMs, at: service.playbackAt }
    const ms = from.ms + (track?.playing ? Math.max(0, Date.now() - from.at) : 0)
    return Math.min(known.durationMs, ms)
  }

  const press = (button: Button): void => {
    if (!known?.controlled) {
      if (button === 'shuffle') return
      if (button === 'playPause' && nowPlaying) setNowPlaying((lastNowPlaying = { ...nowPlaying, playing: !nowPlaying.playing }))
      return void window.api.mediaKey(button)
    }
    if (button === 'playPause') setGuess({ playing: !track?.playing, at: Date.now(), ms: place.current() ?? 0 })
    const control = service.service === 'applemusic' ? window.api.appleWebControl : window.api.spotifyControl
    void control(button).then((result) => {
      if (result.ok) return
      setGuess(null)
      say(result.message)
    })
  }

  const play = (playlist: MusicPlaylist): void => {
    if (service.service === 'applemusic') {
      void window.api.appleWebPlay(playlist.uri).then((result) => !result.ok && say(result.message))
      return
    }
    void window.api.spotifyPlay(playlist.uri).then((result) => {
      if (!result.ok) say(result.message)
      else if (result.waiting) say(t("Spotify s'ouvre : « {name} » démarre dès qu'il est prêt.", { name: playlist.name }))
    })
  }

  return {
    track,
    connected: service.connected,
    playlists: Array.isArray(service.playlists) ? service.playlists : [],
    press,
    play,
    progress: () => {
      const ms = place.current()
      return ms === null || !known?.durationMs ? null : ms / known.durationMs
    },
    elapsed: () => place.current()
  }
}
