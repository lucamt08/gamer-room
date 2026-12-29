// Le BANDEAU du hub (DA principale) : en haut à droite de l'écran, « toi et l'appli ». Le hub est une croix :
//  - au milieu, le carrousel des jeux (gauche / droite) ;
//  - en bas, le MENU (HubFloors.tsx) : ce jeu, la musique, les amis ;
//  - en haut, ce BANDEAU : Rechercher, Musique, Amis, Son, Paramètres ; et devant eux, tant que des jeux s'installent, où en
//    sont les téléchargements (downloads/downloadsBand.ts).
// Chaque mot ouvre SA page, en plein écran (fullpage/), tout de suite : rien ne se déroule en passant dessus. À la manette :
// stick vers le haut depuis le carrousel, puis gauche / droite (navigation dans App.tsx, affichage dans HubBand.tsx).
// Fiches : docs/decisions/0035-hub-en-croix.md, 0075-….
import { useMemo, type MutableRefObject } from 'react'
import { t, tn } from '@shared/i18n'
import type { PageId } from '@shared/pages'
import type { Friend } from '@shared/types'
import type { TileIconName } from '../home/TileIcon'
import { useLanguage } from '../i18n/language'
import { openPage } from '../panels/openPage'
import type { FloorActions } from './floorTypes'

export type BandWord = 'downloads' | 'search' | 'music' | 'friends' | 'sound' | 'settings'

/** Une case du bandeau. */
export interface BandEntry {
  id: BandWord
  label: string
  icon: TileIconName
  /** Petite pastille (« 2 en ligne », « Invitation »). */
  badge?: string
  /** Un anneau autour de son icône, qui se remplit (téléchargements en cours, 0 à 100). */
  ring?: { progress: number; waiting: boolean; paused: boolean }
  /** Elle s'en va (tout est téléchargé) : elle s'efface. */
  leaving?: boolean
  run: () => void
}

/** Le mot de chaque page : tant qu'elle est ouverte, il garde son trait. */
export const WORD_OF_PAGE: Partial<Record<PageId, BandWord>> = {
  music: 'music',
  service: 'music',
  friends: 'friends',
  volume: 'sound',
  settings: 'settings',
  download: 'downloads'
}
/** Pareil pour les fenêtres du hub (App.tsx, `modal`) : on y va depuis Rechercher et les Paramètres. */
export const WORD_OF_WINDOW: Record<string, BandWord> = { search: 'search', pc: 'settings', manage: 'settings', controllers: 'settings' }

export function useHubBand(friends: Friend[], invited: boolean, downloads: BandEntry | null, actions: MutableRefObject<FloorActions>): BandEntry[] {
  const lang = useLanguage()
  const online = friends.filter((friend) => friend.status === 'ok' && friend.online).length
  return useMemo(
    () => [
      ...(downloads ? [downloads] : []),
      { id: 'search', label: t('Rechercher'), icon: 'search', run: () => actions.current.openSearch() },
      { id: 'music', label: t('Musique'), icon: 'note', run: () => openPage('music') },
      {
        id: 'friends',
        label: t('Amis'),
        icon: 'users',
        badge: invited ? t('Invitation') : online > 0 ? tn(online, '{n} en ligne', '{n} en ligne¦plusieurs') : undefined,
        run: () => openPage('friends')
      },
      { id: 'sound', label: t('Son'), icon: 'speaker', run: () => openPage('volume') },
      { id: 'settings', label: t('Paramètres'), icon: 'gear', run: () => openPage('settings') }
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [online, invited, downloads, lang]
  )
}
