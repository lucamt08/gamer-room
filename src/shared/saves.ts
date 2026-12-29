// Sauvegardes (façon Ludusavi) : ce que le main (main/saves/) et l'interface se disent.
//
// Gamer Room COPIE les sauvegardes de chaque jeu dans Documents\Gamer Room\Sauvegardes\<jeu>\compte-1\<copie>, au
// cas où (à la fin de chaque partie, seulement si elles ont changé). Il ne fait que LIRE les fichiers du jeu : il n'y
// écrit jamais rien (le retour en arrière et les joueurs, trop risqués pour les parties, ont été retirés pour l'instant).
// Dans le code, une copie s'appelle un « point » (savePoints.ts). Voir docs/fonctionnalites/sauvegardes.md.

/** Comment une copie a été faite. */
export type SavePointKind =
  | 'auto' // toute seule, à la fin d'une partie (seulement si quelque chose a changé)
  | 'manual' // « Copier tous les jeux maintenant » (Paramètres › Sauvegardes)

export interface SavePoint {
  /** Nom de son dossier, ex. "2026-12-20_18-02-11" (unique pour un jeu). */
  id: string
  /** Quand elle a été faite (format ISO). */
  createdAt: string
  kind: SavePointKind
  /** Nom ('' = aucun ; plus rien ne le remplit, il vient des copies d'avant). */
  name: string
  /** Épinglée : jamais effacée toute seule (plus rien ne le règle, ça vient des copies d'avant). */
  pinned: boolean
  /** Gardée au moins jusqu'à cette date (copies d'avant), ou null. */
  keptUntil: string | null
  /** Temps de jeu à ce moment-là, en secondes (null = inconnu). */
  playtimeSeconds: number | null
  fileCount: number
  sizeBytes: number
}

/** Les copies d'un jeu (menu sous le carrousel). */
export interface GameSaves {
  /** Les plus récentes d'abord. */
  points: SavePoint[]
  /** Gamer Room a trouvé ses sauvegardes sur ce PC : il peut en faire une copie. */
  canCopy: boolean
}

/** « Copier tous les jeux maintenant » (Paramètres › Sauvegardes). */
export interface SavesAllResult {
  /** Jeux dont une copie vient d'être faite. */
  made: number
  /** Jeux dont les sauvegardes n'avaient pas changé depuis leur dernière copie. */
  unchanged: number
  /** Jeux dont la copie a raté. */
  failed: number
}

/** Ce qu'a donné la copie d'un seul jeu (menu en jeu) : faite, rien de changé depuis la dernière, rien à copier, ratée. */
export type SaveOneResult = 'made' | 'unchanged' | 'nothing' | 'failed'

/** Un jeu qui a des copies (Paramètres › Sauvegardes › « Où sont rangées les copies »). */
export interface SavesCopiedGame {
  /** Nom du jeu, tel qu'il était à sa dernière copie (même s'il n'est plus dans la bibliothèque). */
  name: string
  copies: number
  /** Date de la copie la plus récente (ISO). */
  lastAt: string
  /** Place prise par toutes ses copies (octets). */
  sizeBytes: number
}

/** Ce que montre Paramètres › Sauvegardes. */
export interface SavesInfo {
  /** Le dossier des copies (Documents\Gamer Room\Sauvegardes). */
  folder: string
  /** Jeux de la bibliothèque trouvés dans la liste de Ludusavi (null = liste pas encore lue). */
  knownGames: number | null
  totalGames: number
  /** Dernière fois que la liste de Ludusavi a été regardée sur Internet (ISO), ou null. */
  manifestCheckedAt: string | null
  /** Les jeux qui ont des copies, du plus récemment copié au plus ancien. */
  copied: SavesCopiedGame[]
}

/** Au-delà, pas de copie (une erreur dans la liste de Ludusavi qui viserait un très gros dossier). */
export const SAVE_MAX_BYTES = 2 * 1024 * 1024 * 1024
/**
 * Copies gardées par jeu, au départ (les épinglées des copies d'avant en plus). Réglable dans Paramètres › Sauvegardes
 * (`savesKept`, un des SAVE_KEPT_CHOICES).
 */
export const SAVE_POINTS_KEPT = 10
export const SAVE_KEPT_CHOICES = [5, 10, 20, 50] as const
