// Le BANDEAU du hub (DA principale) : en haut à droite de l'écran, « toi et l'appli ». Le hub est une croix :
//  - au milieu, le carrousel des jeux (gauche / droite) ;
//  - en bas, les ÉTAGES (floorList.ts) : ce qu'il y a à voir et à jouer ;
//  - en haut, ce BANDEAU : Rechercher, Amis, Son, Paramètres, Plein écran ; et devant eux, tant que des jeux
//    s'installent, où en sont les téléchargements (downloads/downloadsBand.ts).
// Un coup de stick vers le haut depuis le carrousel et le bandeau s'allume : gauche / droite passent d'une case à
// l'autre, et la case choisie DÉROULE SON TIROIR dessous tout de suite, sans rien valider (ses amis en ligne, ses
// sorties du son, les onglets des Paramètres…). Bas entre dans le tiroir et le descend ; tout en bas, on retombe sur
// le carrousel (navigation dans App.tsx, affichage dans HubBand.tsx). Fiche : docs/decisions/0035-hub-en-croix.md.
//
// Les onglets des Paramètres viennent de la section « Paramètres » de home/sections.ts : une seule liste pour la DA
// principale et la Nouvelle DA.

import { useEffect, useMemo, useState, type MutableRefObject } from 'react'
import type { AudioDevice, AudioVolume, Friend } from '@shared/types'
import { formatPercent, t, tn } from '@shared/i18n'
import { useLanguage } from '../i18n/language'
import type { TileIconName } from '../home/TileIcon'
import { freshFriendEntries, type Section } from '../home/sections'
import { useCarnet } from '../carnet/useCarnet'
import type { FloorActions, FloorTile } from './floorList'

/** Une case du bandeau. */
export interface BandEntry {
  id: string
  label: string
  icon: TileIconName
  /** Petite pastille (« 2 en ligne », « Invitation »). */
  badge?: string
  /** Un anneau autour de son icône, qui se remplit (téléchargements en cours, 0 à 100). */
  ring?: { progress: number; waiting: boolean; paused: boolean }
  /** Elle s'en va (tout est téléchargé) : elle s'efface. */
  leaving?: boolean
  /** Son tiroir (une liste qui se déroule dessous) ; sans tiroir, A fait `run`. */
  items?: FloorTile[]
  /** Texte du tiroir quand il est vide (liste des sorties du son en cours de lecture…). */
  emptyText?: string
  run?: () => void
}

/** Ce que le bandeau sait faire en plus des tuiles des étages. */
export interface BandActions extends FloorActions {
  /** Fait sortir le son par cet appareil (casque, enceintes…). */
  setAudioOutput: (device: AudioDevice) => Promise<void>
  /** Va sur ce jeu dans le carrousel. */
  goToGame: (gameId: string) => void
}

/** Nombre d'amis en ligne montrés dans le tiroir « Amis » (les autres : dans la partie vocale). */
const FRIENDS_SHOWN = 4

/** Onglets des Paramètres qui ont déjà leur case ailleurs dans le bandeau (Son, Plein écran). */
const SETTINGS_ELSEWHERE = new Set(['sound', 'fullscreen'])

/**
 * Les cases du bandeau. `open` : le bandeau est allumé (on y lit alors le son de Windows : volume et sorties, relus à
 * chaque ouverture, car on a pu brancher un casque entre-temps).
 */
export function useHubBand(
  open: boolean,
  sections: Section[],
  friends: Friend[],
  invited: boolean,
  downloads: BandEntry | null,
  actions: MutableRefObject<BandActions>
): BandEntry[] {
  const [outputs, setOutputs] = useState<AudioDevice[] | null>(null)
  const [volume, setVolume] = useState<AudioVolume | null>(null)
  // (relu à chaque ouverture, et après avoir choisi une sortie : la coche passe sur la nouvelle)
  const [reads, setReads] = useState(0)
  const carnet = useCarnet()

  useEffect(() => {
    if (!open) return
    let alive = true
    window.api
      .audioOutputs()
      .then((list) => alive && setOutputs(list))
      .catch(() => alive && setOutputs([]))
    window.api
      .audioVolume()
      .then((level) => alive && setVolume(level))
      .catch(() => alive && setVolume(null))
    return () => {
      alive = false
    }
  }, [open, reads])

  const lang = useLanguage()
  return useMemo(() => {
    const fresh = freshFriendEntries(carnet)
    const online = friends.filter((friend) => friend.status === 'ok' && friend.online)
    const friendTiles: FloorTile[] = [
      {
        id: 'party',
        label: t('Partie vocale'),
        sub: invited ? t('Une invitation t’attend') : t('Jouer avec tes amis'),
        icon: 'headset',
        badge: invited ? t('Invitation') : undefined,
        run: () => actions.current.openParty()
      },
      ...online.slice(0, FRIENDS_SHOWN).map((friend) => ({
        id: `friend-${friend.id}`,
        label: friend.name,
        sub: friend.playing ? t('Joue à {playing}', { playing: friend.playing }) : friend.party ? t('En partie vocale') : t('En ligne'),
        icon: 'users' as const,
        run: () => actions.current.openParty()
      })),
      ...(online.length > FRIENDS_SHOWN
        ? [{ id: 'more', label: tn(online.length - FRIENDS_SHOWN, '{n} autre en ligne', '{n} autres en ligne'), icon: 'users' as const, run: () => actions.current.openParty() }]
        : []),
      // Le fil du carnet de jeux : ce que nos amis ont noté (carnet/)
      {
        id: 'carnet',
        label: t('Leurs avis'),
        sub: fresh ? tn(fresh, '{n} nouveauté dans le carnet', '{n} nouveautés dans le carnet') : t('Le carnet de tes amis'),
        icon: 'book' as const,
        run: () => actions.current.openCarnet('friends')
      }
    ]

    const soundTiles: FloorTile[] = []
    if (outputs && outputs.length > 0) {
      soundTiles.push({
        id: 'volume',
        label: t('Volume'),
        sub: volume ? (volume.muted ? t('Coupé') : formatPercent(volume.level)) : undefined,
        icon: 'speaker',
        run: () => actions.current.openSound()
      })
      for (const device of outputs) {
        soundTiles.push({
          id: `out-${device.id}`,
          label: device.name,
          sub: device.isDefault ? t('Le son sort ici') : undefined,
          icon: 'headset',
          checked: device.isDefault,
          run: () => void actions.current.setAudioOutput(device).finally(() => setReads((n) => n + 1))
        })
      }
    }

    const settings = sections.find((section) => section.id === 'settings')
    const settingsTiles = (settings?.tiles ?? []).filter((tile) => !SETTINGS_ELSEWHERE.has(tile.id))

    return [
      ...(downloads ? [downloads] : []),
      { id: 'search', label: t('Rechercher'), icon: 'search', run: () => actions.current.openSearch() },
      {
        id: 'friends',
        label: t('Amis'),
        icon: 'users',
        badge: invited ? t('Invitation') : online.length > 0 ? tn(online.length, '{n} en ligne', '{n} en ligne¦plusieurs') : undefined,
        items: friendTiles
      },
      {
        id: 'sound',
        label: t('Son'),
        icon: 'speaker',
        items: soundTiles,
        emptyText: outputs ? t('Aucune sortie du son trouvée') : t('Lecture du son de Windows…')
      },
      { id: 'settings', label: t('Paramètres'), icon: 'gear', items: settingsTiles },
      { id: 'fullscreen', label: t('Plein écran'), icon: 'fullscreen', run: () => actions.current.toggleFullscreen() }
    ]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sections, friends, invited, downloads, outputs, volume, carnet, lang])
}
