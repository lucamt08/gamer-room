// Où se pose la carte du jeu pendant l'avant-lancement (A sur le carrousel), à l'écran.
// L'étagère (Shelf.tsx) donne de quoi le lire (ShelfScene.stageTargetRect) ; l'avant-lancement (LaunchStage.tsx) s'en
// sert pour poser les infos du jeu juste à droite de la carte, quelle que soit la taille de l'écran.

export interface StageRect {
  left: number
  top: number
  width: number
  height: number
}

let provider: (() => StageRect | null) | null = null

/** L'étagère indique comment lire la place de la carte. Renvoie de quoi se désinscrire. */
export function registerStageRect(read: () => StageRect | null): () => void {
  provider = read
  return () => {
    if (provider === read) provider = null
  }
}

/** Place de la carte du jeu pendant l'avant-lancement (null : pas d'étagère, ou pas encore mesurée). */
export function stageRect(): StageRect | null {
  return provider?.() ?? null
}
