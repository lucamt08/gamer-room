// De quoi est fait le menu sous le carrousel (HubFloors.tsx) :
//  - des LIGNES (« Ce jeu », « Nouveautés », « Amis »…), une par étage ;
//  - dans une ligne, des ÉLÉMENTS côte à côte. Chacun a SON dessin, fait avec ce qu'il contient vraiment (l'anneau des
//    succès, la pile des sauvegardes…) : aucune ligne ne ressemble à une autre ;
//  - sous un élément, parfois un TIROIR : ses CARTES (les succès, les copies de la partie…), où A fait entrer.
// Chaque ligne est préparée dans son fichier (gameLine.tsx, newsLine.tsx…), avec seulement ce que Gamer Room sait : un
// élément qui n'a rien à montrer n'est pas là.
import type { ReactNode } from 'react'
import type { AudioDevice, Game } from '@shared/types'
import type { SectionActions, Tile } from '../home/sections'
import type { TileIconName } from '../home/TileIcon'

/**
 * Ce que savent faire le menu et le bandeau du haut (bandList.ts) : ce que font déjà les tuiles de l'accueil
 * (home/sections.ts), et le reste. Fourni par App.tsx.
 */
export interface FloorActions extends SectionActions {
  /** Le jeu choisi : sa fiche (elle s'ouvre par-dessus le menu), Modifier, Jaquette, « Mon avis » (sa fiche du carnet). */
  openGamePage: () => void
  editGame: () => void
  changeCover: () => void
  reviewGame: () => void
  /** Va sur ce jeu dans le carrousel (et remonte). */
  goToGame: (gameId: string) => void
  /** Change un réglage d'un jeu (« Sans bordure »…). */
  updateGame: (gameId: string, patch: Partial<Game>) => void
  /** La page des téléchargements du magasin de ce jeu. */
  openDownloads: (gameId: string) => void
  /** Fait sortir le son par cet appareil (casque, enceintes…). */
  setAudioOutput: (device: AudioDevice) => Promise<void>
  /** Un petit message en bas de l'écran. */
  say: (text: string, isError?: boolean) => void
}

/** Une ligne d'un tiroir du bandeau (bandList.ts). */
export interface FloorTile extends Tile {
  /** Petite pastille (« Invitation »). */
  badge?: string
  /** Choix en cours (la sortie par laquelle le son sort…) : une coche. */
  checked?: boolean
  /** Un jeu qui se télécharge (0 à 100) : sa jauge, sous son nom (downloads/downloadsBand.ts). */
  progress?: number
}

/** À quoi sert l'élément, donc sa couleur (theme/roles.css) : se repérer, jouer / lancer, notes, prix, amis. */
export type FloorRole = 'nav' | 'act' | 'note' | 'price' | 'social'

/** Une carte d'un tiroir. */
export interface FloorCardItem {
  id: string
  /** Son nom : écrit sous la rangée quand on est dessus. */
  label: string
  /** Largeur ÷ hauteur. */
  ratio: number
  /**
   * Son allure : une image ; un petit texte et un grand, sur une image sombre ; un avis (texte et étoiles) ; un succès
   * (son icône et son nom) ; une plaque de couleur avec un nom (une appli). Un « avis » sans `rating` : un article.
   */
  look: 'image' | 'text' | 'review' | 'badge' | 'plate'
  image?: string | null
  small?: string
  big?: string
  /** Note sur 10 (demi-étoiles). */
  rating?: number | null
  /** Étiquette dans le coin (« −60 % », « 0:30 »). */
  tag?: string
  /** Une ligne qui se remplit (0 à 1). */
  bar?: number
  /** En gris : pas encore débloqué, pas installé, pas là. */
  dim?: boolean
  /** C'est celle qui compte en ce moment : la playlist qu'on entend (`notes` : trois petites barres), l'ami qui joue. */
  live?: boolean
  notes?: boolean
  /** Couleurs d'une plaque. */
  plate?: { back: string; ink: string }
  /** Quelques mots à côté du nom, quand on est dessus. */
  facts: string[]
  /** Ce que fait A (« Ouvrir », « Copier »…) ; `play` : avec un petit ▶ devant. */
  verb: string
  play?: boolean
  role: FloorRole
  run: () => void
}

/** Une partie d'un dessin qui en a plusieurs (les jeux posés sur le disque) : gauche / droite passent de l'une à l'autre. */
export interface FloorPart {
  id: string
  label: string
  line: string
  verb: string
  /** Où écrire son nom (depuis le bord gauche du dessin). */
  x: number
  run: () => void
}

/** Ce que reçoit un dessin. */
export interface PieceHold {
  /** C'est l'élément choisi. */
  on: boolean
  /** La partie choisie (si le dessin en a plusieurs), et de quoi en changer à la souris. */
  part: number
  pickPart: (n: number) => void
  runPart: () => void
}

/** Un élément d'une ligne. */
export interface FloorPiece {
  id: string
  /** Les éléments qui vont ensemble (les playlists, les radios…) : LB / RB sautent d'un groupe à l'autre. */
  group: string
  /** Sa largeur, en % de la hauteur de l'écran (tout est dessiné dans la même hauteur, puis mis à l'échelle). */
  width: number
  /** Un objet (un dessin, son nom dessous) ou une grande carte (une image, son nom dessus). */
  form: 'object' | 'card'
  role: FloorRole
  icon?: TileIconName
  label: string
  /** Une phrase courte, sous le nom. */
  line?: string
  /** Ce que fait A, écrit une fois l'élément choisi. Rien à écrire quand A ouvre le tiroir qu'on voit déjà dessous. */
  verb?: string
  play?: boolean
  /** Quand ce mot change, les textes aussi : ils arrivent en fondu (un autre morceau, un autre jeu). */
  fresh?: string
  /** En gris (pas de manette branchée). */
  dim?: boolean
  /** Le nom est écrit par le dessin lui-même (les éventails des bibliothèques). */
  ownName?: boolean
  draw: (hold: PieceHold) => ReactNode
  /** A : tout se voit déjà, ça se fait tout de suite… */
  run?: () => void
  /** … ou A entre dans ce qui est montré dessous. */
  drawer?: FloorCardItem[]
  parts?: FloorPart[]
}

/** Une ligne du menu : un étage. */
export interface FloorLineData {
  id: string
  label: string
  pieces: FloorPiece[]
  /** Elle parle du jeu choisi : son logo est écrit en haut, à côté de la pile de jaquettes (et seulement là). */
  aboutGame?: boolean
}

/** Où l'on est dans une ligne, gardé d'une fois à l'autre : l'élément, sa partie, et la carte de son tiroir. */
export interface FloorChoice {
  id: string
  n: number
}
