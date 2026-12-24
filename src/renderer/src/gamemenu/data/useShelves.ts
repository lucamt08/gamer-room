// Menu en jeu : les playlists du LECTEUR (player/), rangées par famille. Celles du joueur, et celles qu'Apple Music
// propose : ses mix, les plus écoutées, les classements, par ambiance, pour jouer (main/appleMusicLists.ts).
// Le main les garde déjà en mémoire, et cette page aussi : le lecteur s'ouvre rempli, sans attendre.
import { useEffect, useMemo, useState } from 'react'
import type { MusicPlaylist, MusicShelf, MusicShelfId } from '@shared/types'
import { t } from '@shared/i18n'
import type { MusicView } from '../../components/useSpotify'
import { forgetTracks } from './useTracks'

export interface Shelf {
  id: MusicShelfId
  name: string
  playlists: MusicPlaylist[]
}

function shelfName(id: MusicShelfId): string {
  switch (id) {
    case 'forYou':
      return t('Pour toi')
    case 'mine':
      return t('Tes playlists')
    case 'now':
      return t('En ce moment')
    case 'tops':
      return t('Les tops')
    case 'moods':
      return t('Ambiances')
    case 'games':
      return t('Pour jouer')
  }
}

let last: MusicShelf[] | null = null

export function useShelves(service: MusicView): Shelf[] {
  const apple = service.service === 'applemusic' && service.connected
  const [known, setKnown] = useState(last)
  useEffect(() => {
    // (déconnecté : ces listes étaient peut-être celles d'un autre compte)
    if (!apple) {
      forgetTracks()
      return setKnown((last = null))
    }
    let here = true
    const answer = (list: MusicShelf[]): void => {
      if (list.length > 0) last = list
      if (here) setKnown((old) => (list.length > 0 || !old ? list : old))
    }
    window.api.appleWebShelves().then(answer, () => answer([]))
    return () => {
      here = false
    }
  }, [apple])

  const own = Array.isArray(service.playlists) ? service.playlists : null
  return useMemo(() => {
    // (Apple Music n'a pas encore répondu : rien, plutôt qu'une famille toute seule que les autres pousseraient en arrivant)
    if (apple && !known) return []
    const list = (apple && known) || []
    // (Spotify, ou Apple Music qui ne propose rien : les playlists du joueur, seules)
    const all = list.some((one) => one.id === 'mine') || !own?.length ? list : [{ id: 'mine' as const, playlists: own }, ...list]
    return all.map((one) => ({ ...one, name: shelfName(one.id) }))
  }, [apple, known, own])
}
