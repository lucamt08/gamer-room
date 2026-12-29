// Spotify vu par l'interface (main/spotify/) : la connexion, ce qui joue et les playlists du joueur.
// Ce qui joue n'est demandé à Spotify que tant qu'un composant qui l'utilise est affiché (watchSpotify).
// Les dernières réponses sont gardées d'une ouverture à l'autre : le lecteur s'affiche tout de suite complet.
import { useEffect, useState } from 'react'
import type { MusicPlayback, MusicPlaylist, SpotifyStatus } from '@shared/types'

let lastStatus: SpotifyStatus | null = null
let lastPlayback: { state: MusicPlayback | null; at: number } | null = null
let lastPlaylists: MusicPlaylist[] | null = null

/** Un service de musique vu par le Lecteur : Spotify (useSpotify) ou Apple Music sur le web (useAppleWeb.ts). */
export interface MusicView {
  service: 'spotify' | 'applemusic'
  /** « Spotify », « Apple Music » */
  name: string
  connected: boolean
  /** On sait où il en est (faux : Gamer Room vient de le demander, il n'a pas encore répondu). */
  known: boolean
  /** Ce qui joue (null : rien), et quand Spotify l'a dit (pour faire avancer la barre entre deux lectures) */
  playback: MusicPlayback | null
  playbackAt: number
  /** null : pas encore lues ; string : le problème */
  playlists: MusicPlaylist[] | string | null
  /** Pas de compte relié (appli Gamer Room pas inscrite chez Spotify) : le Lecteur propose les sites web */
  offerWeb: boolean
  /** Petite phrase sous les boutons des sites (« connecte-toi dans la fenêtre d'Apple Music »…) */
  note?: string
}

/** `live` : on suit ce qui joue (faux : on garde la dernière réponse). */
export function useSpotify(live = true): MusicView {
  const [status, setStatus] = useState<SpotifyStatus | null>(lastStatus)
  const [playback, setPlayback] = useState(lastPlayback)
  const [playlists, setPlaylists] = useState<MusicPlaylist[] | string | null>(lastPlaylists)
  const connected = status?.state === 'connected'

  useEffect(() => {
    const keep = (next: SpotifyStatus): void => {
      lastStatus = next
      setStatus(next)
    }
    void window.api.spotifyStatus().then(keep)
    return window.api.onSpotifyStatus(keep)
  }, [])

  // Connecté : les playlists, et ce qui joue (toutes les 2 s, côté main)
  useEffect(() => {
    if (!connected) return
    void window.api.spotifyPlaylists().then((list) => {
      if (Array.isArray(list)) lastPlaylists = list
      setPlaylists(Array.isArray(list) ? list : list.error)
    })
  }, [connected])
  useEffect(() => {
    if (!connected || !live) return
    const stop = window.api.onSpotifyPlayback((state) => {
      lastPlayback = { state, at: Date.now() }
      setPlayback(lastPlayback)
    })
    void window.api.watchSpotify(true)
    return () => {
      stop()
      void window.api.watchSpotify(false)
    }
  }, [connected, live])

  return {
    service: 'spotify',
    name: 'Spotify',
    offerWeb: status?.state === 'missing-id',
    connected,
    known: status !== null,
    playback: connected ? (playback?.state ?? null) : null,
    playbackAt: playback?.at ?? 0,
    playlists: connected ? playlists : null
  }
}

/** 3:07 */
export function formatTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}
