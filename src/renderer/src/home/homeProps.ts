// Ce que reçoit un ACCUEIL, quelle que soit sa DA : la « Nouvelle DA » (Home.tsx), « Cinéma »
// (cinema/HomeCinema.tsx) et « Pop » (pop/HomePop.tsx). Les trois montrent la même chose (les jeux récents, puis
// un menu en dessous) avec la même navigation, faite par AppConsole.tsx : seul l'affichage change.

import type { Downloads } from '@shared/downloads'
import type { Game } from '@shared/types'
import type { Section } from './sections'
import type { Showcase } from './useShowcase'

/** Les DA qui partagent AppConsole.tsx (réglage `homeStyle`, sauf 'classic' qui est App.tsx). */
export type HubVariant = 'console' | 'cinema' | 'pop'

/**
 * Où est le cadre sur l'accueil, de haut en bas : les boutons du haut de l'écran ('top'), la rangée de jeux ('row'),
 * les boutons du jeu choisi ('actions' : Jouer et « ⋯ », DA Cinéma seulement), le menu du dessous ('sections').
 */
export type HomeZone = 'top' | 'row' | 'actions' | 'sections'

/** On a buté contre un bout de la rangée (`id` change à chaque fois : l'accueil rejoue son petit rebond). */
export interface EdgeBump {
  side: 'left' | 'right'
  id: number
}

export interface HomeProps {
  games: Game[]
  /** Jeu choisi dans la rangée. */
  rowIndex: number
  /** Où est le cadre (voir HomeZone). */
  zone: HomeZone
  /** Bouton choisi en haut de l'écran (zone 'top'), compté de gauche à droite. */
  topIndex: number
  /** Bouton choisi sous le jeu (zone 'actions') : 0 = Jouer, 1 = « ⋯ » (la fiche). */
  actionIndex: number
  showcase: Showcase
  /** Le jeu choisi (son nom s'affiche tant que son logo n'est pas connu). */
  game: Game | undefined
  sections: Section[]
  sectionIndex: number
  tileIndex: number
  padUi: boolean
  playingId: string | null
  downloads: Downloads
  onPickGame: (index: number) => void
  onPickSection: (index: number) => void
  onPickTile: (index: number) => void
  /** Molette, clic sur ⌄ : descendre au menu (true) ou remonter à la rangée (false). */
  onScrollTo: (down: boolean) => void
  onSearch: () => void
  onSound: () => void
  onFullscreen: () => void
  /** Texte du bouton du jeu choisi : « Jouer », « Installer », « Reprendre »… */
  playLabel: string
  /** Lance le jeu choisi (bouton Jouer de la DA Cinéma). */
  onPlay: () => void
  /** Ouvre la fiche du jeu choisi. */
  onDetails: () => void
  /** Ouvre la page « Tous les jeux ». */
  onOpenLibrary: () => void
  onSettings: () => void
  /** Dernière butée contre un bout de la rangée, ou null. */
  edge: EdgeBump | null
}
