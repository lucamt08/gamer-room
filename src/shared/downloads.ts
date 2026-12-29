// Les téléchargements de jeux en cours, tous magasins confondus : ce que Gamer Room en sait à un instant donné.
// Suivis par main/downloads/ (un fichier par magasin), montrés par renderer/src/downloads/.
// Gamer Room ne télécharge rien lui-même : il regarde où en est le magasin.

import type { Game } from './types'

export type DownloadState =
  | 'preparing' // demandé, le magasin s'y prépare : rien n'est encore arrivé
  | 'queued' // le magasin finit autre chose d'abord
  | 'downloading'
  | 'finishing' // tout est arrivé, il range les fichiers
  | 'paused'

export interface Download {
  state: DownloadState
  /** De 0 à 99. null : ce magasin ne le dit pas */
  percent: number | null
  /** Octets déjà arrivés, et en tout (null : on ne sait pas) */
  doneBytes: number | null
  totalBytes: number | null
  /** Temps qui reste, en secondes, déjà arrondi pour ne pas sautiller (null : pas encore assez de recul) */
  secondsLeft: number | null
  /** Une mise à jour d'un jeu déjà installé (sinon : son installation) */
  update: boolean
  /**
   * Une mise à jour qui attend dans son magasin, et que le joueur n'a pas demandée : écrite sous son jeu (« Mise à jour à faire »),
   * jamais dans les listes de téléchargements (Steam en garde souvent une dizaine pour plus tard).
   */
  quiet: boolean
  /** On peut jouer tout de suite, sans attendre qu'elle soit faite */
  playable: boolean
}

/** Ce que le joueur demande pour un téléchargement : le mettre (ou remettre) en route, ou en pause. */
export type DownloadOrder = 'go' | 'pause'

/** Un jeu est prêt : il finit de s'installer, ou de se mettre à jour. */
export interface ReadyNotice {
  game: Game
  update: boolean
}

/** Numéro du jeu dans Gamer Room → son téléchargement */
export type Downloads = Record<string, Download>

/**
 * Le téléchargement à montrer quand il n'y a la place que pour un : celui qui avance d'abord (jamais « En pause » écrit en haut pendant
 * qu'un autre jeu se met à jour) ; puis une installation avant une mise à jour ; puis le plus avancé.
 */
export function mainDownload(downloads: Downloads): { gameId: string; download: Download } | null {
  const weight = (d: Download): number =>
    (d.state === 'paused' || d.state === 'queued' ? 0 : 1000) + (d.update ? 0 : 500) + (d.percent ?? 0)
  const [first] = Object.entries(downloads).sort(([, a], [, b]) => weight(b) - weight(a))
  return first ? { gameId: first[0], download: first[1] } : null
}
