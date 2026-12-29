// De quoi est faite la ligne « CE JEU » du menu sous le hub (GameRow.tsx) :
//  - des ÉLÉMENTS côte à côte. Chacun a SON dessin, fait avec ce qu'il contient vraiment (l'anneau des succès, la pile des
//    sauvegardes…) ;
//  - sous un élément, parfois un TIROIR : ses CARTES (les succès, les copies de la partie…), où « Valider » fait entrer.
// Et ce que savent faire le menu et le bandeau du haut.
import type { ReactNode } from 'react'
import type { Game } from '@shared/types'
import type { SectionActions } from '../home/sections'
import type { TileIconName } from '../home/TileIcon'

/**
 * Ce que savent faire le menu et le bandeau du haut (HubBand.tsx) : ce que font déjà les tuiles de l'accueil
 * (home/sections.ts), et le reste. Fourni par App.tsx.
 */
export interface FloorActions extends SectionActions {
  /** Le jeu choisi : sa fiche (elle s'ouvre par-dessus le menu), ses réglages, sa jaquette, « Mon avis » (sa fiche du carnet). */
  openGamePage: () => void
  editGame: () => void
  changeCover: () => void
  reviewGame: () => void
  /** Change un réglage d'un jeu (« Plein écran »…). */
  updateGame: (gameId: string, patch: Partial<Game>) => void
  /** Un petit message en bas de l'écran. */
  say: (text: string, isError?: boolean) => void
}

/** À quoi sert l'élément, donc sa couleur (theme/roles.css) : se repérer, jouer / lancer, notes, amis. */
export type FloorRole = 'nav' | 'act' | 'note' | 'social'

/** Une carte d'un tiroir. */
export interface FloorCardItem {
  id: string
  /** Son nom : écrit sous la rangée quand on est dessus. */
  label: string
  /** Largeur ÷ hauteur. */
  ratio: number
  /**
   * Son allure : une image ; un petit texte et un grand, sur une image sombre ; un avis (texte et étoiles) ; un succès
   * (son icône et son nom). Un « avis » sans `rating` : un article.
   */
  look: 'image' | 'text' | 'review' | 'badge'
  image?: string | null
  small?: string
  big?: string
  /** Note sur 10 (demi-étoiles). */
  rating?: number | null
  /** Étiquette dans le coin (« 0:30 »). */
  tag?: string
  /** En gris : pas encore débloqué, pas là. */
  dim?: boolean
  /** C'est ce qui compte en ce moment : l'ami qui y joue, le réglage allumé. */
  live?: boolean
  /** Quelques mots à côté du nom, quand on est dessus. */
  facts: string[]
  /** Ce que fait « Valider » (« Ouvrir », « Copier »…). */
  verb: string
  role: FloorRole
  run: () => void
}

/** Un élément de la ligne. */
export interface FloorPiece {
  id: string
  /** Sa largeur, en % de la hauteur de l'écran (tout est dessiné dans la même hauteur, puis mis à l'échelle). */
  width: number
  role: FloorRole
  icon: TileIconName
  label: string
  /** Une phrase courte, sous le nom. */
  line?: string
  /** Ce que fait « Valider », écrit une fois l'élément choisi. Rien à écrire quand il ouvre le tiroir qu'on voit déjà dessous. */
  verb?: string
  dim?: boolean
  /** `on` : c'est l'élément choisi. */
  draw: (on: boolean) => ReactNode
  /** « Valider » : ça se fait tout de suite… */
  run?: () => void
  /** … ou il fait entrer dans ce qui est montré dessous. */
  drawer?: FloorCardItem[]
}
