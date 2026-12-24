// Le LECTEUR du menu en jeu : OÙ va ce qui joue (la pochette, le titre, les commandes) selon ce qui est ouvert. Rien que des
// calculs, sans rien dessiner :
//  - standAt : sa place dans le lecteur, haut déplié ou replié ;
//  - fromButton, barFromButton : dans « Le volet », il sort du bouton « Musique » et y rentre. Tout part de là.
import { ease, mix } from '../motion'
import { KEYS, LINE_Y, type Bar, type Geometry, type Key, type Spot, type Stand } from './geometry'

export interface Moment {
  /** Le bord gauche du lecteur. */
  x: number
  /** De combien il est sorti de la ligne ; à 0, le menu se referme : il se replie dans le trait. */
  grow: number
  flat: number
  /** Le haut : déplié (0) ou replié (1). */
  folded: number
  /** « Ensuite » est déplié. */
  deep: number
  /** De combien on voit les mots. */
  text: number
  /** À la souris, une petite flèche « retour » pousse ce qui joue, dans la barre repliée. */
  slip: number
}

export function standAt(g: Geometry, { x, grow, flat, folded: c, deep, text, slip }: Moment): Stand {
  const { mini } = g
  const wideKeys = 1 - ease(0, 0.4, c)
  // (aléatoire et répéter ne sont là que quand les trois autres leur ont laissé la place)
  const sideKeys = 1 - ease(0, 0.2, c)
  const fewKeys = ease(0.62, 1, c)
  const middle = g.width / 2
  const y = g.top + mix(g.picture + g.keys, mini.y + mini.size / 2 + 0.1, c)
  return {
    wide: grow,
    tall: grow,
    picture: {
      x: x + mix(g.inset, mini.x + slip, c),
      y: mix(LINE_Y, g.top + mix(0, mini.y, c), flat),
      w: mix(g.width - 2 * g.inset, mini.size, c),
      h: mix(g.picture, mini.size, c) * flat,
      top: mix(g.round, 0.9, c),
      low: mix(0, 0.9, c),
      dark: 1 - c,
      a: mix(1, text, c)
    },
    title: {
      x: x + mix(g.side, mini.text + slip, c),
      base: g.top + mix(g.picture - g.title * 1.465, mini.base, c),
      room: mix(g.width - 2 * g.side - 6, g.width - 26 - slip, c),
      most: mix(g.title, 2.05, c),
      least: mix(g.title * 0.62, 1.85, c)
    },
    artist: { x: x + mix(g.side + 0.1, mini.text + 0.1 + slip, c), y: g.top + mix(g.picture - g.title * 1.302, mini.base + 0.7, c), s: mix(g.artist, 1.68, c) },
    times: { left: x + g.edge, right: x + g.width - g.edge, y: g.top + g.picture + g.times },
    text,
    rest: wideKeys * text,
    keys: {
      shuffle: { x: x + middle - 14, y, a: sideKeys * text },
      previous: { x: x + middle - 7, y, a: wideKeys * text },
      play: { x: x + mix(middle, g.width - 10.6, c), y, a: Math.max(wideKeys, fewKeys) * text, s: mix(1, 0.82, c) },
      next: { x: x + mix(middle + 7, g.width - 4.8, c), y, a: Math.max(wideKeys, fewKeys) * text, s: mix(1, 0.86, c) },
      repeat: { x: x + middle + 14, y, a: sideKeys * text },
      like: { x: x + g.width - g.side - 2, y: g.top + g.picture - g.title * 1.49, a: (1 - ease(0, 0.3, c)) * text }
    },
    volume: { x: x + g.width - g.edge - 10.4, y: g.top + g.queue.y - 3.8, a: deep * text }
  }
}

/** La barre du morceau, dans le lecteur : sous la grande pochette, ou sous la barre du haut repliée. */
export function barAt(g: Geometry, { x, flat, folded }: Moment, part: number): Bar {
  const [left, end] = [x + g.inset, x + g.width - g.inset]
  return { left, end, lit: left + part * (end - left), y: mix(LINE_Y, g.top + mix(g.picture, g.flat, folded), flat) }
}

/** Le bouton « Musique » du volet, au moment où le lecteur en sort. */
export interface Button {
  /** Son coin, et sa pochette (dans le bouton, ou dans la colonne d'icônes). */
  x: number
  y: number
  icon: { x: number; y: number; size: number; round: number }
  /** Ses icônes sont rangées au bord (0 à 1). */
  rail: number
  /** En grand (« Musique » avec ses commandes) : ses mots, ses commandes et sa barre deviennent ceux du lecteur. Plus petit,
   * il n'a que sa pochette à prêter : le reste arrive en fondu. */
  big: boolean
}

/** Où sont les choses sur la grande carte « Musique » (volet/Card.tsx, MusicCard ; volet.css). */
const CARD = { text: 17, title: 4.29, artist: 4.6, room: 39, line: 8.95, end: 56, keys: 13.1 }
const CARD_KEYS: Partial<Record<Key, { x: number; s: number }>> = { previous: { x: 29.5, s: 0.76 }, play: { x: 36.5, s: 0.68 }, next: { x: 43.5, s: 0.76 } }

/** `out` : le lecteur est sorti du bouton (0 à 1) ; `ink` : de combien on voit ce qui est écrit. */
export function fromButton(to: Stand, button: Button, out: number, ink: number): Stand {
  const k = ease(0, 0.9, out)
  const m = button.big ? ease(0, 0.94, button.rail) : 1
  const late = ease(0.62, 1, out)
  const words = button.big ? ink : ease(0.5, 1, out)
  const { icon } = button
  const { picture, title, artist } = to
  const keys: Stand['keys'] = {}
  for (const key of KEYS) {
    const spot = to.keys[key]
    if (!spot) continue
    const here = button.big ? CARD_KEYS[key] : undefined
    keys[key] = here ? { x: mix(button.x + here.x, spot.x, m), y: mix(button.y + CARD.keys, spot.y, m), a: spot.a * words, s: mix(here.s, spot.s ?? 1, m) } : { ...spot, a: spot.a * late }
  }
  const last = (spot: Spot | undefined): Spot | undefined => spot && { ...spot, a: spot.a * late }
  return {
    ...to,
    picture: {
      x: mix(icon.x, picture.x, k),
      y: mix(icon.y, picture.y, k),
      w: mix(icon.size, picture.w, k),
      h: mix(icon.size, picture.h, k),
      top: mix(icon.round, picture.top, k),
      low: mix(icon.round, picture.low, k),
      dark: picture.dark * k,
      a: picture.a
    },
    title: { x: mix(button.x + CARD.text, title.x, m), base: mix(button.y + CARD.title, title.base, m), room: mix(CARD.room, title.room, m), most: mix(2.3, title.most, m), least: mix(2.3, title.least, m) },
    artist: { x: mix(button.x + CARD.text, artist.x, m), y: mix(button.y + CARD.artist, artist.y, m), s: mix(1.92, artist.s, m) },
    text: to.text * words,
    rest: to.rest * late,
    keys,
    volume: last(to.volume)
  }
}

export function barFromButton(to: Bar, button: Button): Bar {
  const m = button.big ? ease(0, 0.94, button.rail) : 1
  const [left, end] = [button.x + CARD.text, button.x + CARD.end]
  const part = (to.lit - to.left) / Math.max(1, to.end - to.left)
  return { left: mix(left, to.left, m), lit: mix(left + part * (end - left), to.lit, m), end: mix(end, to.end, m), y: mix(button.y + CARD.line, to.y, m) }
}
