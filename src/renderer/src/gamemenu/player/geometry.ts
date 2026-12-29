// Le LECTEUR du menu en jeu : ses mesures, et de quoi poser les choses à l'écran.
//
// Il sert deux fois, dans les deux menus en jeu, avec les mêmes pièces :
//  - « Un seul trait » : il sort de la ligne « Musique », dans un panneau de verre à lui (GLASS) ;
//  - « Le volet » : il prend la place d'une page, à droite de la colonne d'icônes (LEFT). Pas de verre à lui.
// Tout est compté en cqh : 1 cqh = 1 % de la HAUTEUR de l'écran. Le lecteur est donc le même en 1080p et en 4K.
import { mix, setStyle } from '../motion'
import { stageSize } from './stageSize'

/** La hauteur du trait, dans « Un seul trait » (la même que LINE_Y, trait/Trait.tsx). */
export const LINE_Y = 54
/** La pochette posée dessus : son côté, et son bas. */
export const COVER = 31
export const FLOOR = LINE_Y - 0.5

export interface Geometry {
  /** Largeur, hauteur, écart avec le haut de l'écran ; largeur de ce qu'on voit (dans « Le volet », ce qui défile va plus loin). */
  width: number
  height: number
  top: number
  box: number
  /** Hauteur de la grande pochette, du haut déplié (avec les commandes), et du haut replié. */
  picture: number
  tall: number
  flat: number
  /** La marge ; l'air au-dessus des familles ; une pochette, l'écart entre deux ; une famille (son nom, ses pochettes, leurs
   * noms) ; le haut d'une playlist. */
  edge: number
  air: number
  card: number
  gap: number
  block: number
  header: number
  /** « Ensuite » : où commencent ses lignes, leur hauteur, combien on en voit. */
  queue: { y: number; row: number; count: number }
  /** La grande pochette : son retrait des bords, l'arrondi du haut. */
  inset: number
  round: number
  /** Ce qui est écrit dessus : la marge, la plus grande taille du titre, la taille de l'artiste. */
  side: number
  title: number
  artist: number
  /** Sous la barre du morceau : les commandes, le temps. */
  keys: number
  times: number
  /** Le haut replié : la petite pochette, le début et le bas du titre. */
  mini: { x: number; y: number; size: number; text: number; base: number }
  /** La pochette d'une playlist ouverte. */
  cover: { x: number; y: number; size: number }
}

/** Dans son verre à lui : la grande pochette est posée sur le trait. */
export const GLASS: Geometry = {
  width: 56,
  height: 96,
  top: 2,
  box: 56,
  picture: LINE_Y - 2,
  tall: LINE_Y + 9.5,
  flat: 11,
  edge: 3,
  air: 1.3,
  card: 14.6,
  gap: 1.8,
  block: 24.6,
  header: 25.6,
  queue: { y: LINE_Y + 16.1, row: 5.9, count: 4 },
  inset: 0,
  round: 2.4,
  side: 3,
  title: 4.3,
  artist: 2.25,
  keys: 5.9,
  times: 4.7,
  mini: { x: 2.3, y: 2.1, size: 6.8, text: 11, base: 4.9 },
  cover: { x: 3, y: 6.3, size: 16.5 }
}

/** Dans « Le volet » : la place d'une de ses pages (à droite des icônes, entre le jeu et « Quitter »). */
export const LEFT: Geometry = {
  width: 51.4,
  height: 67,
  top: 21.6,
  box: 53,
  picture: 25,
  tall: 35.4,
  flat: 10.4,
  edge: 1.4,
  air: 2.2,
  card: 12,
  gap: 1.6,
  block: 21.4,
  header: 21.7,
  queue: { y: 41.2, row: 5.9, count: 4 },
  inset: 1.4,
  round: 1.4,
  side: 3.2,
  title: 3.6,
  artist: 1.95,
  keys: 5.4,
  times: 4.3,
  mini: { x: 1.4, y: 1.4, size: 7, text: 10.2, base: 4.5 },
  cover: { x: 1.4, y: 5.9, size: 13 }
}
/** Où commence sa place, dans « Le volet ». */
export const LEFT_X = 11

/** Les commandes de lecture, de gauche à droite. */
export const KEYS = ['shuffle', 'previous', 'play', 'next', 'repeat', 'like'] as const
export type Key = (typeof KEYS)[number]

/** Une place : le milieu de la chose (cqh), de combien on la voit (0 à 1), et sa taille (1 : comme sur la ligne). */
export interface Spot {
  x: number
  y: number
  a: number
  s?: number
}

/**
 * La place que le lecteur prête à ce qui joue (Song.tsx) : la grande pochette, le titre, les commandes. Ce sont toujours
 * les mêmes objets qui bougent, de la ligne du menu au lecteur : jamais deux pochettes, jamais deux titres.
 */
export interface Stand {
  /** De combien elle compte, en largeur et en hauteur (0 : tout est encore à sa place dans le menu). */
  wide: number
  tall: number
  /** `top` et `low` : ses coins du haut et du bas ; `dark` : l'ombre sous ce qui est écrit dessus. */
  picture: { x: number; y: number; w: number; h: number; top: number; low: number; dark: number; a: number }
  /** `base` : le bas du titre (il ne bouge pas quand le morceau suivant s'écrit plus petit) ; `room` : la largeur qu'il a ;
   * il s'écrit entre `least` et `most` (plus long encore : il finit par « … », toujours lisible). */
  title: { x: number; base: number; room: number; most: number; least: number }
  artist: { x: number; y: number; s: number }
  times: { left: number; right: number; y: number }
  /** De combien on voit les mots, puis le temps. */
  text: number
  rest: number
  keys: Partial<Record<Key, Spot>>
  volume?: Spot
}

/** La barre du morceau : son début, là où elle est allumée, sa fin, sa hauteur. */
export interface Bar {
  left: number
  lit: number
  end: number
  y: number
}

// ---------- Poser les choses ----------

/** L'écran du menu : 1 cqh en pixels, et sa largeur en cqh. (Le menu couvre toute sa fenêtre.) */
export const stage = { unit: 10, width: 178 }
export function measureStage(): void {
  const [width, height] = stageSize()
  stage.unit = Math.max(1, height) / 100
  stage.width = width / stage.unit
}
/** La largeur d'un élément, en cqh. */
export const widthOf = (node: HTMLElement | null): number => (node ? node.offsetWidth / stage.unit : 0)

const cqh = (value: number): string => `${Math.round(value * 1000) / 1000}cqh`

/** Où est le coin d'un élément. */
export function put(node: HTMLElement | SVGElement | null, x: number, y: number, more = ''): void {
  setStyle(node, 'transform', `translate3d(${cqh(x)}, ${cqh(y)}, 0)${more}`)
}
export function size(node: HTMLElement | null, width: number, height?: number): void {
  setStyle(node, 'width', cqh(width))
  if (height !== undefined) setStyle(node, 'height', cqh(height))
}
/** De combien on voit un élément. À 0, il n'est plus dessiné. `live` : on peut le cliquer. */
export function see(node: HTMLElement | SVGElement | null, alpha: number, live = alpha > 0.5): boolean {
  const on = alpha > 0.004
  setStyle(node, 'visibility', on ? 'inherit' : 'hidden')
  if (on) setStyle(node, 'opacity', alpha >= 0.997 ? '1' : alpha.toFixed(3))
  setStyle(node, 'pointer-events', live ? 'auto' : 'none')
  return on
}

/** La barre du morceau, entre deux places. */
export const mixBar = (a: Bar, b: Bar, k: number): Bar => ({
  left: mix(a.left, b.left, k),
  lit: mix(a.lit, b.lit, k),
  end: mix(a.end, b.end, k),
  y: mix(a.y, b.y, k)
})

/** « Top 100 : France » : le signe reste collé au mot d'avant, jamais tout seul au début d'une ligne. */
export const glued = (text = ''): string => text.replace(/ (?=[:;!?»])/g, '\u00a0')

/** La même pochette, à une autre taille (l'adresse d'Apple dit la taille voulue). */
export const artwork = (url: string | null | undefined, pixels: number): string | null => url?.replace(/\/\d+x\d+/, `/${pixels}x${pixels}`) ?? null
