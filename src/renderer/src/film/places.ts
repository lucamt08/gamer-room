// Les PLACES des animations de lancement : où se trouve chaque élément, dans chaque état (hub, avant-lancement,
// chargement, partie…).
//
// Tout est compté sur un écran de 1440 de haut (celui sur lequel les animations ont été dessinées, dans la maquette) :
// la largeur suit la forme du vrai écran, et tout est mis à la bonne taille au moment de dessiner (`scr.u`). Une animation
// a donc exactement la même allure sur un écran 1080p, 1440p ou 4K.
//
// Les places du hub sont MESURÉES sur ses vrais éléments (hub/measure.ts) : elles dépendent du carrousel choisi.

export const H = 1440
/** L'écran : sa largeur (pour 1440 de haut), et combien de vrais pixels fait une unité. */
export const scr = { W: 2560, u: 0.75 }
/** L'épaisseur du trait : la même que celui du hub (`--action-line`, theme/action-row.css), en pixels entiers. */
export let LINE = 4
/** Pixels de l'écran dans une unité. */
let dots = 0.75
export function readScreen(): void {
  const { innerHeight, innerWidth, devicePixelRatio } = window
  scr.u = innerHeight / H
  scr.W = innerWidth / scr.u
  dots = scr.u * devicePixelRatio
  LINE = Math.round(Math.min(6, Math.max(3, innerHeight * 0.0028)) * devicePixelRatio) / dots
}
/** Une place posée pile sur les pixels de l'écran : un texte ou un trait à cheval sur deux pixels est flou. */
export const snap = (v: number): number => Math.round(v * dots) / dots
/** Un texte du hub déplacé d'un nombre ENTIER de pixels : il garde exactement son dessin. */
const moved = (from: number, to: number): number => from + snap(to - from)

/** Les états posés (shared/film.ts). */
export type { FilmState as State } from '@shared/film'

export interface Spot {
  x: number
  y: number
}
export interface Line extends Spot {
  w: number
}
export interface Box extends Spot {
  h: number
  /** Tournée vers la droite (degrés). */
  ry: number
}

/** Tailles mesurées dans le hub (elles dépendent du jeu, de la langue et des polices). Elles voyagent avec la partition. */
export const size = {
  /** Le logo du jeu, ou son nom écrit (`text`). */
  logoW: 600,
  logoH: 130,
  text: false,
  /** Le mot « Jouer » (ou « Reprendre », « Installer »…) : largeur, hauteur, et place de son trait par rapport à lui. */
  play: 180,
  playH: 45,
  drop: 64,
  dx: 0,
  lineW: 180,
  /** Un téléchargement a déjà sa propre ligne sous le mot : le trait lui laisse la place. */
  gauge: false,
  /** La ligne d'infos (magasin, temps de jeu…). */
  factsH: 28,
  /** « Infos » et « Retour ». */
  info: 60,
  back: 70
}

/** Places mesurées dans le hub : le logo, « Jouer », la ligne d'infos, et la boîte du jeu choisi. */
export const hub = {
  logo: { x: 206, y: 456 } as Spot,
  play: { x: 206, y: 606 } as Spot,
  facts: { x: 206, y: 690 } as Spot,
  box: { x: 379, y: 1051, h: 518, ry: 0 } as Box,
  /** Les infos sont sous la boîte : c'est elle qui doit partir la première. */
  boxFirst: false,
  /** Le nom du jeu est posé sur le bas de la boîte (carrousel au milieu). */
  over: false,
  /** L'étagère est en haut de l'écran : ses cartes en sortent, et y reviennent, par le haut. */
  up: false
}

/** L'air entre « Jouer », « Infos » et « Retour ». */
const WORDS_GAP = 37.4

export interface Places {
  W: number
  hub: typeof hub
  stage: { box: Box; x: number; grow: number; eyebrow: number; logo: number; play: number; factsX: number; facts: number; info: number; back: number }
  /** « Le trait » : la boîte dans la fente. */
  slot: { box: Box; line: Line; status: Spot }
  /** « Lever de rideau » : l'affiche, en bas à gauche de la grande image. */
  poster: { box: Box; grow: number; logo: Spot; line: Line; status: Spot }
  /** « Le titre » : le nom du jeu, seul au milieu. */
  title: { grow: number; x: number; y: number; status: Spot }
}

export function places(): Places {
  const { W } = scr
  const left = 0.06 * W

  // --- Avant-lancement : la boîte à gauche, les infos à droite, dans le même ordre que dans le hub
  const stageBox: Box = { x: 0.33 * W, y: 0.48 * H, h: 797.5, ry: 11 }
  const x = moved(hub.play.x, stageBox.x + stageBox.h / 3 + Math.max(36, 0.035 * W))
  // (un nom écrit est plus petit qu'un logo dans le hub : il grandit davantage)
  const grow = Math.min(size.text ? 1.6 : 1.12, (0.3 * W) / size.logoW)
  const eyebrowH = 28
  const total = eyebrowH + 24 + size.logoH * grow + 40 + size.drop + LINE + 30 + size.factsH
  const top = stageBox.y - total / 2
  // (le logo aussi est toujours POSÉ sur des pixels entiers : sinon les deux fenêtres ne l'adoucissent pas pareil)
  const logoY = snap(top + eyebrowH + 24)
  const playY = moved(hub.play.y, logoY + size.logoH * grow + 40)
  const stage = {
    box: stageBox,
    x,
    grow,
    eyebrow: snap(top),
    logo: logoY,
    play: playY,
    factsX: moved(hub.facts.x, x),
    facts: moved(hub.facts.y, playY + size.drop + LINE + 30),
    info: snap(x + size.play + WORDS_GAP),
    back: snap(x + size.play + WORDS_GAP * 2 + size.info)
  }

  // --- Chargement « Le trait » : la boîte enfoncée de 14 % dans le trait, au milieu
  const slotY = snap(0.58 * H)
  const bh = 0.42 * H
  const slot = {
    box: { x: W / 2, y: slotY - bh / 2 + 0.14 * bh, h: bh, ry: 0 },
    line: { x: snap(W / 2 - bh / 3 - 190), w: snap((bh * 2) / 3 + 380), y: slotY },
    status: { x: W / 2, y: slotY + 58 }
  }

  // --- Chargement « Lever de rideau » : tout petit, en bas à gauche de la grande image
  const sh = 0.235 * H
  const sLeft = left + (sh * 2) / 3 + 44
  const small = Math.min(1, 470 / size.logoW, 150 / size.logoH)
  const poster = {
    box: { x: left + sh / 3, y: 0.9 * H - sh / 2, h: sh, ry: 0 },
    grow: small,
    logo: { x: snap(sLeft), y: snap(0.9 * H - 106 - size.logoH * small) },
    line: { x: snap(sLeft), w: snap(470), y: snap(0.9 * H - 62) },
    status: { x: snap(sLeft), y: snap(0.9 * H - 30) }
  }

  // --- Chargement « Le titre » : le nom du jeu (les logos hauts et les logos longs ont la même présence)
  const big = Math.min((0.5 * W) / size.logoW, 560 / size.logoH, Math.sqrt(470000 / (size.logoW * size.logoH)))
  const title = {
    grow: big,
    x: snap(W / 2 - (big * size.logoW) / 2),
    y: snap(0.475 * H - (big * size.logoH) / 2),
    status: { x: W / 2, y: 0.475 * H + (big * size.logoH) / 2 + 96 }
  }
  return { W, hub, stage, slot, poster, title }
}

/** Le trait sous un mot : « Jouer » dans le hub, ou l'un des trois mots de l'avant-lancement (0 Jouer, 1 Infos, 2 Retour). */
export function lineUnder(where: 'hub' | 'stage', focus = 0): Line {
  const pl = places()
  if (where === 'hub') return { x: snap(hub.play.x + size.dx), w: size.lineW, y: snap(hub.play.y + size.drop) }
  const y = snap(pl.stage.play + size.drop)
  if (focus === 1) return { x: pl.stage.info, w: snap(size.info), y }
  if (focus === 2) return { x: pl.stage.back, w: snap(size.back), y }
  return { x: snap(pl.stage.x + size.dx), w: size.lineW, y }
}
