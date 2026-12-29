// Apple Music sur le web vu par l'interface (main/appleMusicWeb.ts) : connecté ou pas, ce qui joue et les playlists,
// lus DANS la page d'Apple Music (le navigateur à part que Gamer Room démarre, main/webPlayers.ts).
// Ce qui joue n'est lu que tant qu'un composant qui l'utilise est affiché (watchAppleWeb).
// Les dernières réponses sont gardées d'une ouverture à l'autre : le lecteur s'affiche tout de suite complet.
import { useEffect, useState } from 'react'
import type { AppleWebStatus, MusicPlayback, MusicPlaylist } from '@shared/types'
import type { MusicView } from './useSpotify'

let lastStatus: AppleWebStatus | null = null
let lastPlayback: { state: MusicPlayback | null; at: number } | null = null
let lastPlaylists: MusicPlaylist[] | null = null

/** `live` : on suit ce qui joue (faux : on garde la dernière réponse). */
export function useAppleWeb(live = true): MusicView & { state: AppleWebStatus['state'] | null } {
  const [status, setStatus] = useState<AppleWebStatus | null>(lastStatus)
  const [playback, setPlayback] = useState(lastPlayback)
  const [playlists, setPlaylists] = useState<MusicPlaylist[] | string | null>(lastPlaylists)
  const connected = status?.state === 'connected'

  useEffect(() => {
    const keep = (next: AppleWebStatus): void => {
      lastStatus = next
      setStatus(next)
    }
    void window.api.appleWebStatus().then(keep)
    return window.api.onAppleWebStatus(keep)
  }, [])

  // Fenêtre ouverte : on suit ce qui joue (le main regarde aussi si le joueur s'est connecté) ; connecté : playlists
  const open = status !== null && status.state !== 'closed'
  useEffect(() => {
    if (!open || !live) return
    const stop = window.api.onAppleWebPlayback((state) => {
      lastPlayback = { state, at: Date.now() }
      setPlayback(lastPlayback)
    })
    void window.api.watchAppleWeb(true)
    return () => {
      stop()
      void window.api.watchAppleWeb(false)
    }
  }, [open, live])

  useEffect(() => {
    if (!connected) return
    void window.api.appleWebPlaylists().then((list) => {
      if (Array.isArray(list)) lastPlaylists = list
      setPlaylists(Array.isArray(list) ? list : list.error)
    })
  }, [connected])

  return {
    service: 'applemusic',
    name: 'Apple Music',
    state: status?.state ?? null,
    connected,
    known: status !== null,
    offerWeb: !connected,
    playback: connected ? (playback?.state ?? null) : null,
    playbackAt: playback?.at ?? 0,
    playlists: connected ? playlists : null
  }
}
