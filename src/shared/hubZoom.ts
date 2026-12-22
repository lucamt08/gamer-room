// Passage du hub de la fenêtre au plein écran (et retour), en douceur : ce que le main (main/hubZoom.ts) envoie à la
// petite page qui dessine le mouvement (renderer/src/hubZoom/zoom.ts).
// Toutes les places sont en VRAIS pixels de l'écran, depuis le coin en haut à gauche de l'écran du hub.

export interface ZoomBox {
  x: number
  y: number
  width: number
  height: number
}

/** Une photo : 4 octets par pixel (bleu, vert, rouge, rien), lignes de haut en bas, comme Windows les donne. */
export interface ZoomPhoto {
  width: number
  height: number
  pixels: Uint8Array
}

/** La fenêtre normale du hub : ses bords (barre de titre comprise) et l'intérieur, où l'interface est dessinée. */
export interface ZoomWindow {
  frame: ZoomBox
  client: ZoomBox
}

/**
 * Les « repères » du hub à une taille donnée : où sont la carte du jeu choisi et ses infos (nom, Jouer…), en fraction de
 * l'interface (0 à 1). `x` = le point qui ne doit pas se dédoubler (milieu de la carte, bord gauche des infos).
 * Le voile fait glisser chaque repère de sa place en fenêtre à sa place en plein écran : on suit UNE carte, pas deux.
 */
export interface HubMark {
  name: 'card' | 'details'
  x: number
  top: number
  bottom: number
  /** Largeur de référence, en fraction de la HAUTEUR : l'écart entre les cartes (il change un peu d'une taille à l'autre). */
  reach: number
}

export type ZoomMessage =
  /** Pose cette photo de l'écran, telle quelle : rien ne change pour l'œil. `id` : à renvoyer une fois dessinée. */
  | { step: 'cover'; id: number; toFullscreen: boolean; photo: ZoomPhoto; window: ZoomWindow | null }
  /** Le mouvement commence (le hub change de taille dessous). `id` : à renvoyer une fois tout fini. `marks` : avant. */
  | { step: 'go'; id: number; window: ZoomWindow; marks: HubMark[] }
  /** Le hub s'est redessiné : sa nouvelle image. `at` : la place de la photo sur l'écran. `marks` : après. */
  | { step: 'arrival'; photo: ZoomPhoto; at: ZoomBox; marks: HubMark[] }

/** Demande faite au hub : « préviens-moi quand tu es redessiné à cette taille » (pixels de la page). */
export interface HubSizeRequest {
  id: number
  width: number
  height: number
}
