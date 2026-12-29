// Les LIGNES du menu sous le hub (HubFloors.tsx) : leur nom, leur icône, ce qu'elles montrent, et celles que le joueur a
// gardées (« Personnaliser », ArrangeLines.tsx ; rangées dans les réglages : shared/hubMenu.ts).
import { useSyncExternalStore } from 'react'
import { DEFAULT_HUB_MENU, type HubLineId } from '@shared/hubMenu'
import { language, t } from '@shared/i18n'
import type { TileIconName } from '../home/TileIcon'
import { changeSettings, useSetting } from '../settingsStore'

/** 'playing' : la partie en pause derrière le hub. Elle passe devant les autres, tant qu'elle dure. */
export type LineId = HubLineId | 'playing'

export const LINE_ICONS: Record<HubLineId, TileIconName> = {
  game: 'pad',
  music: 'note',
  friends: 'users',
  news: 'news',
  libraries: 'shelves',
  pc: 'pc'
}

export function lineName(id: LineId): string {
  switch (id) {
    case 'playing':
      return t('Ta partie')
    case 'game':
      return t('Ce jeu')
    case 'music':
      return t('Musique')
    case 'friends':
      return t('Amis')
    case 'news':
      return t('Nouveautés')
    case 'libraries':
      return t('Bibliothèques')
    case 'pc':
      return t('Ce PC')
  }
}

/** Ce qu'elle montre, en une phrase (« Personnaliser »). */
export function lineAbout(id: HubLineId): string {
  switch (id) {
    case 'game':
      return t('Le jeu choisi : ton temps, tes succès, ton avis, ses réglages.')
    case 'music':
      return t('Ce qui joue, tes playlists et la radio.')
    case 'friends':
      return t('Qui est là, à quoi ça joue, et de quoi ajouter quelqu’un.')
    case 'news':
      return t('Jeux gratuits, promos, actus, sorties. Elles sont aussi dans le Magasin.')
    case 'libraries':
      return t('Tous tes jeux, les installés, ceux de Steam… Elles sont aussi en haut du hub.')
    case 'pc':
      return t('La place sur le disque, le son, les manettes.')
  }
}

/** Les lignes que le joueur a choisies. */
export const useKeptLines = (): HubLineId[] => useSetting('hubMenu') ?? DEFAULT_HUB_MENU

/** (jamais un menu vide : la dernière ligne ne s'enlève pas) */
export function keepLines(lines: HubLineId[]): void {
  if (lines.length > 0) changeSettings({ hubMenu: lines })
}

/**
 * Celles qu'on voit en ce moment, dans l'ordre. `playing` : une partie attend derrière le hub, sa ligne est devant ;
 * `game` : un jeu est choisi dans le carrousel (bibliothèque vide : pas de ligne « Ce jeu »).
 */
export function useMenuLines(playing: boolean, game: boolean): LineId[] {
  const kept = useKeptLines().filter((id) => id !== 'game' || game)
  if (playing) return ['playing', ...kept]
  return kept.length > 0 ? kept : ['music']
}

/** Ce qu'il y a sous les jeux, en quelques mots (« Ce jeu, musique, amis ») : la poignée du bas, et la légende de la manette. */
export function underTheHub(lines: readonly LineId[]): string {
  // (en allemand, un nom garde sa majuscule partout)
  const follows = (name: string): string => (language() === 'de' ? name : name.charAt(0).toLocaleLowerCase() + name.slice(1))
  const said = lines
    .slice(0, 3)
    .map(lineName)
    .map((name, i) => (i ? follows(name) : name))
    .join(', ')
  return lines.length > 3 ? `${said}…` : said
}

// ---------- « Personnaliser » est-il ouvert ? (le menu, sa légende et les Paramètres s'en servent) ----------
let arranging = false
const listeners = new Set<() => void>()
function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const useArranging = (): boolean => useSyncExternalStore(subscribe, () => arranging)
export function arrange(yes: boolean): void {
  if (arranging === yes) return
  arranging = yes
  for (const listener of [...listeners]) listener()
}
