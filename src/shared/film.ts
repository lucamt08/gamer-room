// Ce que se disent le processus principal (main/film/) et les deux fenêtres qui jouent les animations de lancement : le hub
// et le rideau (renderer/src/film/).
//
// Une animation passe d'une fenêtre à l'autre à une image FIXE, la même dans les deux. Celle qui a fini donne sa
// « partition » (les nombres de l'image, et comment ils bougent) ; l'autre dessine exactement la même image, le dit, et
// seulement alors on échange les fenêtres. C'est le processus principal qui donne les ordres, un par un.
import type { StageStyle } from './launchAnimations'

/**
 * Les images où l'on peut s'arrêter. `back` = l'avant-lancement au retour d'une partie (« Reprendre »). `still` = l'image
 * fixe où le hub et le rideau se passent la main pendant une partie.
 */
export type FilmState = 'hub' | 'stage' | 'back' | 'load' | 'still' | 'game' | 'black'
/** Les scènes (qui les joue, et où elles mènent : renderer/src/film/styles/types.ts). */
export type FilmScene = 'pre' | 'preOut' | 'launch' | 'open' | 'cancel' | 'cover' | 'arrive' | 'leave' | 'reopen' | 'close' | 'home' | 'wake'

/** Une partition : pour chaque nombre, ses mouvements [début, durée, de, à, courbe, élan]. (null : depuis toujours.) */
export type FilmPlan = Record<string, Array<[number | null, number, number, number, string, number]>>

/** Ce que raconte le petit texte du rideau quand ce n'est pas un lancement : on ferme le jeu, il s'est fermé tout seul. */
export type FilmText = 'closing' | 'closed'

/** Un ordre du processus principal. (hub) : pour le hub. (rideau) : pour le rideau. */
export type FilmOrder =
  /** (hub) Le joueur vient de choisir « Jouer » (`load`) ou « Reprendre » (`still`) : arrivé à cette image, donne ta partition. */
  | { do: 'handover'; state: 'load' | 'still' }
  /** Montre cette image, avec la partition de l'autre fenêtre s'il y en a une ; réponds une fois dessinée.
   *  `pack` (hub, caché) : et envoie la valise. `lit` (rideau, tout noir) : elle s'allume dans le noir. `photo` (rideau) : l'adresse
   *  de la photo du jeu, toujours figé ; glissée sous l'image, c'est sur elle qu'il s'ouvrira. */
  | { do: 'pose'; state: FilmState; gameId: string; plan?: FilmPlan; pack?: boolean; lit?: boolean; photo?: string }
  /** Joue cette scène. (Le hub répond tout de suite ; le rideau à la fin, ou dès que le jeu ne se voit plus si on le ferme.
   *  `gameId` : le rideau vérifie qu'il a bien les affaires de ce jeu.) */
  | { do: 'play'; scene: FilmScene; gameId?: string; text?: FilmText }
  /** (rideau) Range ton petit texte, puis donne ta partition. */
  | { do: 'give' }
  /** (rideau) Une page vide (transparente), prête à se refermer sur ce jeu ; ou toute noire. Réponds une fois dessinée.
   *  `photo` : la photo du jeu à la place du vide (il va devoir rendre l'écran, main/gameScreen.ts). */
  | { do: 'empty'; gameId: string; photo?: string }
  /** (`slowly` : l'image qu'il montre s'éteint en fondu, au lieu de passer au noir d'un coup) */
  | { do: 'black'; slowly?: boolean }
  /** (rideau) On va te demander cette photo du jeu : lis-la d'avance. */
  | { do: 'photo'; src: string }
  /** (rideau) Le jeu est revenu, sous sa photo : elle s'efface sur lui. Réponds quand il n'en reste rien. */
  | { do: 'reveal' }
  /** Tu es caché : rends tout à la page. */
  | { do: 'clear' }
export type FilmCue = FilmOrder & { id: number }

export interface FilmAnswer {
  /** Faux : impossible (rien n'est prêt, mauvais jeu…). Un simple fondu fera le passage. */
  ok: boolean
  /** Le rideau n'a pas la taille du hub : il montre la même image en plus grand, pas au même endroit. */
  bigger?: boolean
  /** La photo du jeu demandée est bien posée. */
  photo?: boolean
  plan?: FilmPlan
  state?: FilmState
}
export type FilmReply = FilmAnswer & { id: number }

/** Une photo de la boîte du jeu, seule, dans une de ses poses (pixels de la fenêtre). */
export interface FilmShot {
  /** Sa pose : dans la fente, sur l'affiche, ou à sa place de l'avant-lancement. */
  pose: 'slot' | 'poster' | 'stage'
  /** Où était la boîte (son milieu et sa hauteur, pour un écran de 1440 de haut). */
  at: { x: number; y: number; h: number }
  png: ArrayBuffer
  x: number
  y: number
  w: number
  h: number
}

/** Le nom d'un jeu sans logo, écrit comme dans le hub (tailles pour un écran de 1440 de haut). */
export interface TitleLook {
  lines: string[]
  family: string
  weight: string
  size: number
  line: number
  spacing: number
  color: string
  align: 'left' | 'center'
}

/** Tout ce qu'il faut au rideau pour dessiner la même image que le hub (renderer/src/film/hub/kit.ts). */
export interface FilmKit {
  style: StageStyle
  gameId: string
  /** La fenêtre où il a été préparé : largeur, hauteur, pixels par point. À une autre taille (hub pas en plein écran), le
   *  rideau dessine la même image, mais en grand : on passe alors de l'un à l'autre par un fondu. */
  screen: [number, number, number]
  /** Les mesures du hub (film/places.ts). */
  size: Record<string, number | boolean>
  hub: unknown
  colors: { halo: string; tint: [number, number, number] }
  /** Le logo du jeu, avec le style qu'il a dans le hub ; ou son nom écrit. */
  logo: { url: string | null; css: Record<string, string>; look: TitleLook | null; text: string }
  /** La grande image du jeu ; ou, sans elle, sa jaquette floutée. */
  art: { hero: string | null; coverFile: string | null }
  shots: FilmShot[]
}
