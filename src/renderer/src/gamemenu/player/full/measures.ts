// Le LECTEUR en plein écran : ses mesures (en cqh : 1 % de la hauteur de l'écran), et où va ce qui joue. Rien que des calculs.
import { ease, mix } from '../../motion'
import { stage, type Bar, type Key, type Spot, type Stand } from '../geometry'

/** La pochette choisie, en grand ; les autres ; l'écart entre deux, et l'air en plus d'une famille à l'autre ; leur bas. */
export const BIG = 31
export const SMALL = 19.4
export const GAP = 2.3
export const BREAK = 5
export const FLOOR = 87.6
/** Tout en haut : les familles, et les petits mots du coin. */
export const HIGH = 4.2
/** Tout en bas : ce qui joue, et la barre du morceau, au ras de l'écran. */
export const MINI = { y: 92.2, size: 5.2 }
const EDGE = 99.65

export interface Layout {
  width: number
  /** La marge, à gauche comme à droite. */
  margin: number
  /** La largeur du nom de la playlist. */
  head: number
  /** Les morceaux, à droite. Tant que la playlist n'est pas ouverte, on n'en voit que le début : `cut` est ce qui manque en bas. */
  list: { x: number; y: number; w: number; h: number; header: number }
  cut: number
  /** « En écoute » : la pochette (`x`, `y`, son côté), puis ce qui est écrit à sa droite, du haut vers le bas. */
  now: { x: number; y: number; side: number; text: number; end: number; title: number; bar: number; keys: number; next: number }
  search: { x: number; y: number; width: number; height: number }
}

/** La page, sur cet écran (de 4:3 à très large). */
export function pageLayout(): Layout {
  const { width } = stage
  const margin = Math.max(9, width * 0.06)
  const w = Math.min(96, width - 2 * margin - 62)
  const x = width - margin - w
  const side = Math.min(60, width * 0.34)
  const text = margin + side + 7
  return {
    width,
    margin,
    head: Math.min(62, x - margin - 4),
    list: { x, y: 12.4, w, h: 78.6, header: 0 },
    cut: 37,
    now: { x: margin, y: 48.5 - side / 2, side, text, end: Math.min(width - margin, text + 104), title: 38.4, bar: 50.4, keys: 60, next: 70.6 },
    search: { x: margin, y: 10, width: Math.min(96, width - 2 * margin), height: 82 }
  }
}

/** La largeur de chaque commande dans « En écoute », sa taille (1 : celle du petit lecteur), et l'écart entre deux. */
const KEY: Record<Key, { wide: number; s: number }> = {
  shuffle: { wide: 2.7, s: 1 },
  previous: { wide: 3.6, s: 1.09 },
  play: { wide: 5.2, s: 1.04 },
  next: { wide: 3.6, s: 1.09 },
  repeat: { wide: 2.7, s: 1 },
  like: { wide: 2.7, s: 1 }
}
const KEY_GAP = 3.3
/** Celles qui sont aussi en bas à droite, à la souris (à la manette, ce sont les légendes) : leur distance au bord. */
const CORNER: Partial<Record<Key, number>> = { previous: 14, play: 7.6, next: 1.4 }

/** Les commandes, les temps, « Ensuite » : une fois la barre à sa place (elle monte du bas de l'écran, et les barrerait). */
export const lateIn = (q: number): number => ease(0.84, 1, q)

/** Ce qui joue : en petit tout en bas (`q` = 0), en grand dans « En écoute » (`q` = 1). Toujours les mêmes objets. */
export function pageStand(at: Layout, keys: Key[], { q, text, mouse }: { q: number; text: number; mouse: number }): Stand {
  const { width, margin, now } = at
  const k = ease(0.04, 1, q)
  const late = lateIn(q)
  const words = margin + MINI.size + 1.8
  const spots: Stand['keys'] = {}
  let x = now.text
  for (const key of keys) {
    const { wide, s } = KEY[key]
    const corner = CORNER[key]
    // (elles s'éteignent dans leur coin avant de s'allumer sous la barre)
    if (q < 0.5) spots[key] = { x: width - margin - (corner ?? 0), y: MINI.y + MINI.size / 2, a: corner === undefined ? 0 : (1 - ease(0, 0.24, q)) * mouse * text, s: 0.84 }
    else spots[key] = { x: x + wide / 2, y: now.keys, a: late * text, s }
    x += wide + KEY_GAP
  }
  const round = mix(0.7, 1.8, k)
  return {
    wide: 1,
    tall: 1,
    picture: { x: margin, y: mix(MINI.y, now.y, k), w: mix(MINI.size, now.side, k), h: mix(MINI.size, now.side, k), top: round, low: round, dark: 0, a: text },
    title: { x: mix(words, now.text, k), base: mix(MINI.y + 2.5, now.title, k), room: mix(46, now.end - now.text, k), most: mix(1.95, 8.4, k), least: mix(1.95, 4.2, k) },
    artist: { x: mix(words, now.text + 0.3, k), y: mix(MINI.y + 2.72, now.title + 2.1, k), s: mix(1.6, 3.1, k) },
    times: { left: now.text, right: now.end, y: now.bar + 1.9 },
    text,
    rest: late * text,
    keys: spots,
    volume: { x: now.end - 10.4, y: now.keys, a: late * text }
  }
}

/** La barre du morceau : au ras du bas de l'écran, sur toute sa largeur ; ou sous le titre, dans « En écoute ». */
export function pageBar({ width, now }: Layout, part: number, q: number): Bar {
  const k = ease(0, 1, q)
  // (son début se range d'abord : elle ne passe jamais sur la pochette qui grandit)
  const [left, end] = [mix(0, now.text, ease(0, 0.5, q)), mix(width, now.end, k)]
  return { left, end, lit: left + part * (end - left), y: mix(EDGE, now.bar, k) }
}

/** Du petit lecteur (0) à la page (1), dans « En écoute ». La pochette va de l'un à l'autre ; les mots et les commandes s'effacent,
 * puis reviennent à leur nouvelle place : en route, ils passeraient par-dessus elle. `dx` : où commence le petit, sur l'écran. */
export function mixStand(small: Stand, page: Stand, big: number, dx: number): Stand {
  const k = ease(0, 1, big)
  const [a, b] = [small.picture, page.picture]
  const leaving = big < 0.5
  const words = leaving ? small : page
  const shift = leaving ? dx : 0
  const seen = leaving ? 1 - ease(0, 0.24, big) : ease(0.7, 1, big)
  const moved = (spot: Spot): Spot => ({ ...spot, x: spot.x + shift, a: spot.a * seen })
  return {
    wide: 1,
    tall: 1,
    picture: {
      x: mix(a.x + dx, b.x, k),
      y: mix(a.y, b.y, k),
      w: mix(a.w, b.w, k),
      h: mix(a.h, b.h, k),
      top: mix(a.top, b.top, k),
      low: mix(a.low, b.low, k),
      dark: mix(a.dark, b.dark, k),
      a: mix(a.a, b.a, k)
    },
    title: { ...words.title, x: words.title.x + shift },
    artist: { ...words.artist, x: words.artist.x + shift },
    times: { left: words.times.left + shift, right: words.times.right + shift, y: words.times.y },
    text: words.text * seen,
    rest: words.rest * seen,
    keys: Object.fromEntries(Object.entries(words.keys).map(([key, spot]) => [key, moved(spot)])),
    volume: words.volume && moved(words.volume)
  }
}
