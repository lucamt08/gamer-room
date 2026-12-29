// Le LECTEUR en plein écran : ses mesures (en cqh : 1 % de la hauteur de sa place), et où va ce qui joue. Rien que des calculs.
//
// Trois coins. EN HAUT À GAUCHE, ce qui joue : sa pochette, son titre, sa barre, un gros « Pause » ; il n'en bouge jamais (une
// playlist ouverte, la recherche), sauf si on veut le voir en grand. DESSOUS, la playlist qu'on regarde : son nom, sa pochette en
// grand, et les autres qui attendent à sa droite. À DROITE, ses morceaux.
import { ease, mix } from '../../motion'
import { stage, type Bar, type Key, type Spot, type Stand } from '../geometry'

/** La pochette choisie, en grand ; les autres ; l'écart entre deux, et l'air en plus d'une famille à l'autre ; leur bas. */
export const BIG = 30
export const SMALL = 19.4
export const GAP = 2.3
export const BREAK = 5
export const FLOOR = 88.8
/** Tout en haut : les petits mots du coin. */
export const HIGH = 4.2
/** L'air entre le nom de la playlist et sa pochette. */
export const UNDER = 3.8

export interface Layout {
  width: number
  /** La marge, à gauche comme à droite : la même que toutes les pages du hub. */
  margin: number
  /** Ce qui joue : la pochette (`x`, `y`, son côté), puis ce qui est écrit à sa droite, du haut vers le bas. */
  song: { x: number; y: number; side: number; text: number; end: number; label: number; title: number; artist: number; bar: number; keys: number }
  /** Le nom de la playlist, posé sur sa pochette. */
  head: { width: number; height: number }
  /** Les familles, juste au-dessus des pochettes qui attendent. */
  families: { x: number; y: number; room: number }
  /** Les morceaux, à droite. Tant que la playlist n'est pas ouverte, on n'en voit que le début : `cut` est ce qui manque en bas. */
  list: { x: number; y: number; w: number; h: number; header: number }
  cut: number
  /** « En grand » : la même chose, sur toute la page. */
  now: { x: number; y: number; side: number; text: number; end: number; title: number; bar: number; keys: number; next: number }
  search: { x: number; y: number; width: number; height: number }
}

/** La page, sur cet écran (de 5:4 à très large). */
export function pageLayout(): Layout {
  const { width, unit } = stage
  // (dans le hub, il commence sous la barre du haut : la marge se compte sur tout l'écran, comme celle des autres pages)
  const margin = Math.max(7, width * 0.06, (width - (1.72 * window.innerHeight) / unit) / 2)
  const inside = width - 2 * margin
  const w = Math.min(96, inside - 62)
  const x = width - margin - w
  const column = Math.min(62, x - margin - 4)
  const [y, side] = [4.6, 20.4]
  const large = Math.min(60, width * 0.34)
  const wide = margin + large + 7
  const families = { x: margin + BIG + GAP, y: FLOOR - SMALL - 6.2, room: inside - BIG - GAP }
  const list = { x, y: 11.6, w, h: 81, header: 0 }
  return {
    width,
    margin,
    song: { x: margin, y, side, text: margin + side + 2.9, end: margin + column, label: y - 0.35, title: y + 7, artist: y + 8, bar: y + 12.7, keys: y + side - 3.05 },
    head: { width: column, height: FLOOR - BIG - UNDER - (y + side + 3.4) },
    families,
    list,
    cut: list.y + list.h - (families.y - 2.4),
    now: { x: margin, y: 48.5 - large / 2, side: large, text: wide, end: Math.min(width - margin, wide + 104), title: 38.4, bar: 50.4, keys: 61, next: 71.6 },
    search: { x: margin, y: y + side + 5.4, width: Math.min(96, inside), height: 94 - (y + side + 5.4) }
  }
}

/** Chaque commande en grand : la place qu'elle prend, sa taille (1 : celle du petit lecteur), la largeur de son dessin. */
const KEY: Record<Key, { room: number; s: number; drawn: number }> = {
  shuffle: { room: 6.6, s: 1, drawn: 2.5 },
  previous: { room: 7, s: 1.09, drawn: 2.6 },
  play: { room: 11, s: 1.04, drawn: 4 },
  next: { room: 7, s: 1.09, drawn: 2.6 },
  repeat: { room: 6.6, s: 1, drawn: 2.5 },
  like: { room: 6.6, s: 1, drawn: 2.5 }
}
/** Celles qu'on garde en haut à gauche : leur place depuis le début du titre, leur taille. */
const NEAR: Partial<Record<Key, { x: number; s: number }>> = { previous: { x: 1.15, s: 0.92 }, play: { x: 8.1, s: 0.62 }, next: { x: 15.05, s: 0.92 } }
export const isNear = (key: Key): boolean => NEAR[key] !== undefined
/** La place des temps, de chaque côté de la barre. */
const TIMES = 5

/** Les commandes, les temps, « Ensuite » : ceux d'ici s'effacent d'abord ; ceux de là-bas arrivent une fois la place libre. */
export const leaves = (q: number): number => 1 - ease(0, 0.2, q)
export const lateIn = (q: number): number => ease(0.84, 1, q)
export const around = (q: number): number => (q < 0.5 ? leaves(q) : lateIn(q))

/** Ce qui joue : en haut à gauche (`q` = 0), ou en grand (`q` = 1). Toujours les mêmes objets : la pochette et le titre glissent. */
export function pageStand(at: Layout, keys: Key[], q: number): Stand {
  const { song, now } = at
  const k = ease(0.04, 1, q)
  const near = q < 0.5
  const seen = around(q)
  const spots: Stand['keys'] = {}
  let x = now.text - (keys[0] ? (KEY[keys[0]].room - KEY[keys[0]].drawn) / 2 : 0)
  for (const key of keys) {
    const { room, s } = KEY[key]
    const here = NEAR[key]
    if (near) spots[key] = { x: song.text + (here?.x ?? 0), y: song.keys, a: here ? seen : 0, s: here?.s ?? s }
    else spots[key] = { x: x + room / 2, y: now.keys, a: seen, s }
    x += room
  }
  const side = mix(song.side, now.side, k)
  const round = mix(1.2, 1.8, k)
  return {
    wide: 1,
    tall: 1,
    picture: { x: song.x, y: mix(song.y, now.y, k), w: side, h: side, top: round, low: round, dark: 0, a: 1 },
    title: { x: mix(song.text, now.text, k), base: mix(song.title, now.title, k), room: mix(song.end - song.text, now.end - now.text, k), most: mix(3.9, 8.4, k), least: mix(2.5, 4.2, k) },
    artist: { x: mix(song.text + 0.1, now.text + 0.3, k), y: mix(song.artist, now.title + 2.1, k), s: mix(2.05, 3.1, k) },
    times: near ? { left: song.text, right: song.end, y: song.bar - 1.25 } : { left: now.text, right: now.end, y: now.bar + 1.9 },
    text: 1,
    rest: seen,
    keys: spots,
    volume: { x: now.end - 10.4, y: now.keys, a: near ? 0 : seen }
  }
}

/** La barre du morceau : entre ses deux temps, sous l'artiste ; en grand, sous le titre. */
export function pageBar({ song, now }: Layout, part: number, q: number): Bar {
  const k = ease(0.04, 1, q)
  const [left, end] = [mix(song.text + TIMES, now.text, k), mix(song.end - TIMES, now.end, k)]
  return { left, end, lit: left + part * (end - left), y: mix(song.bar, now.bar, k) }
}

/** La pochette, en route du petit lecteur (0) à la page (1). `dx` : où commence le petit, sur l'écran. */
function onTheWay(small: Stand, page: Stand, big: number, dx: number): Stand['picture'] {
  const k = ease(0, 1, big)
  const [a, b] = [small.picture, page.picture]
  return {
    x: mix(a.x + dx, b.x, k),
    y: mix(a.y, b.y, k),
    w: mix(a.w, b.w, k),
    h: mix(a.h, b.h, k),
    top: mix(a.top, b.top, k),
    low: mix(a.low, b.low, k),
    dark: mix(a.dark, b.dark, k),
    a: mix(a.a, b.a, k)
  }
}
/** Pendant ce trajet, ce qui est écrit à droite de la pochette et dessous n'arrive qu'une fois la place libre : elle passerait dessus.
 * (Selon le menu, elle vient de plus ou moins loin : c'est elle qui décide, pas l'heure.) */
export function freed(small: Stand, page: Stand, big: number, dx: number): { beside: number; below: number } {
  const { x, y, w, h } = onTheWay(small, page, big, dx)
  const floor = page.picture.y + page.picture.h + 3.4
  return { beside: Math.min(ease(0.7, 1, big), ease(0.3, 2.5, page.title.x - x - w)), below: Math.min(ease(0.66, 0.94, big), ease(0.3, 3, floor - y - h)) }
}
/** Du petit lecteur (0) à la page (1). La pochette va de l'un à l'autre ; les mots et les commandes s'effacent, puis reviennent à
 * leur nouvelle place : en route, ils passeraient par-dessus elle. */
export function mixStand(small: Stand, page: Stand, big: number, dx: number): Stand {
  const leaving = big < 0.5
  const words = leaving ? small : page
  const shift = leaving ? dx : 0
  const seen = leaving ? 1 - ease(0, 0.24, big) : freed(small, page, big, dx).beside
  const moved = (spot: Spot): Spot => ({ ...spot, x: spot.x + shift, a: spot.a * seen })
  return {
    wide: 1,
    tall: 1,
    picture: onTheWay(small, page, big, dx),
    title: { ...words.title, x: words.title.x + shift },
    artist: { ...words.artist, x: words.artist.x + shift },
    times: { left: words.times.left + shift, right: words.times.right + shift, y: words.times.y },
    text: words.text * seen,
    rest: words.rest * seen,
    keys: Object.fromEntries(Object.entries(words.keys).map(([key, spot]) => [key, moved(spot)])),
    volume: words.volume && moved(words.volume)
  }
}
