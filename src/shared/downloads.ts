// Les téléchargements de jeux en cours, tous magasins confondus : ce que Gamer Room en sait à un instant donné.
// Suivis par main/downloads/ (un fichier par magasin), montrés par renderer/src/downloads/.
// Gamer Room ne télécharge rien lui-même : il regarde où en est le magasin.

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
}

/** Numéro du jeu dans Gamer Room → son téléchargement */
export type Downloads = Record<string, Download>

/**
 * Le téléchargement à montrer quand il n'y a la place que pour un : celui qui avance, sinon le plus avancé. Une installation
 * passe avant une mise à jour (c'est le joueur qui l'a demandée).
 */
export function mainDownload(downloads: Downloads): { gameId: string; download: Download } | null {
  const weight = (d: Download): number =>
    (d.update ? 0 : 1000) + (d.state === 'downloading' || d.state === 'finishing' ? 500 : 0) + (d.percent ?? 0)
  const [first] = Object.entries(downloads).sort(([, a], [, b]) => weight(b) - weight(a))
  return first ? { gameId: first[0], download: first[1] } : null
}
