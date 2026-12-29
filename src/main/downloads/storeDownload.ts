// Ce que chaque magasin répond quand on lui demande « où en sont tes téléchargements ? » (un fichier par magasin dans ce
// dossier : steamDownloads.ts, epicDownloads.ts, battleNetDownloads.ts, riotDownloads.ts). downloads.ts réunit le tout.

import type { Game } from '@shared/types'
import type { DownloadState } from '@shared/downloads'

/** Le téléchargement d'un jeu, tel que son magasin le raconte. */
export interface StoreDownload {
  gameId: string
  state: DownloadState
  /** Octets déjà arrivés, et en tout (null : il ne le dit pas) */
  done: number | null
  total: number | null
  /** Le pourcentage, quand il ne donne que lui (sinon : done / total) */
  percent?: number | null
  /** Une mise à jour d'un jeu déjà installé */
  update: boolean
  /** On peut jouer tout de suite, sans attendre la fin */
  playable?: boolean
}

/** Une installation demandée depuis Gamer Room (son bouton « Installer »). */
export interface AskedInstall {
  /** Quand (ms) : sa fenêtre s'est ouverte, puis le magasin a accepté */
  at: number
  /** Quand sa fenêtre s'est ouverte (ms) : ce que le magasin a noté avant parle d'un ancien essai */
  openedAt: number
  /**
   * Le magasin l'a acceptée (la carte « Installer » de Gamer Room le sait). false : sa fenêtre a été ouverte, on ne sait pas si
   * le joueur est allé au bout.
   */
  accepted: boolean
  /** La place que prendra le jeu, lue dans la boîte du magasin (null : pas lue) */
  diskBytes: number | null
}

/** Les téléchargements d'un magasin, maintenant. `games` : tous les jeux de la bibliothèque. */
export type DownloadReader = (games: Game[], asked: ReadonlyMap<string, AskedInstall>) => StoreDownload[]
