// Où va chaque carte du carrousel, selon les réglages « Carrousel » et « Place du carrousel » (Paramètres →
// Apparence, shared/carousel.ts). Repris de la maquette qui a servi à choisir (maquettes/carrousel-fond, maquette.js).
//
// - « Au milieu, en grand » en 3D : le carrousel du début. Il n'est pas ici : ShelfScene.render le dessine comme
//   toujours, dans son canvas d'origine (la zone des cartes au milieu de l'écran).
// - « Au milieu, en grand » à plat : même canvas, les cartes en ligne, sans les tourner (centerFlatPose).
// - Les autres places : le canvas couvre TOUT l'écran (Shelf.tsx), et les cartes sont plus petites, en bas ou en
//   haut, à gauche ou au milieu (freePose). À gauche, le jeu choisi est le premier : ceux d'avant s'effacent sur sa
//   gauche, les suivants sont à sa droite.
//
// Tout est continu en `d` (écart entre la carte et la position du carrousel, avec virgule pendant un défilement) :
// les cartes glissent d'une place à l'autre sans saut. Repère : celui de l'étagère (ShelfScene), 1 unité = 1 pixel
// d'écran pour une carte à z = 0 ; x = 0 au milieu du canvas, y vers le haut, y = 0 au « sol » de l'étagère.
import { isLeftPlace, isTopPlace, type CarouselPlace, type CarouselStyle } from '@shared/carousel'

export interface Placement {
  style: CarouselStyle
  place: CarouselPlace
}

/** Le carrousel du début : en 3D, au milieu, en grand. */
export const TODAY_PLACEMENT: Placement = { style: '3d', place: 'center' }

/** Cette place dessine-t-elle dans un canvas qui couvre tout l'écran ? (toutes, sauf « au milieu, en grand ») */
export const isFreePlace = (placement: Placement): boolean => placement.place !== 'center'

/** Place d'une carte, au repos (avant le repli des étages, l'avant-lancement, le lancement…). */
export interface CardPose {
  /** Centre de la carte (repère de l'étagère). */
  x: number
  y: number
  /** Profondeur (vers le fond : négatif). */
  z: number
  /** Rotation autour de l'axe vertical (radians). */
  rotY: number
  /** Agrandissement de la carte (1 = taille de base `boxH`). */
  scale: number
  /** 1 = visible, 0 = effacée (bout du carrousel, carte d'avant quand le carrousel est à gauche). */
  fade: number
}

/** Ce que les places libres ont besoin de savoir sur le canvas plein écran. */
export interface FreeFrame {
  width: number
  height: number
  /** Haut de la place libre, sous la barre du haut et les onglets (px, depuis le haut du canvas). */
  top: number
  /** Point de fuite de la caméra (px, depuis le coin en haut à gauche du canvas) et sol de l'étagère (repère 3D). */
  vx: number
  vy: number
  floorY: number
  /** Hauteur de base d'une carte (scale = 1). */
  boxH: number
}

const DEG = Math.PI / 180
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
const clamp01 = (t: number): number => Math.max(0, Math.min(1, t))

/** Marge à gauche du carrousel quand il est à gauche (part de la largeur de l'écran), comme les infos du jeu. */
export const LEFT_MARGIN = 0.06
/** Bas du carrousel quand il est en bas (part de la hauteur de l'écran, depuis le bas). */
const BOTTOM_MARGIN = 0.09
/** Haut du carrousel quand il est en haut (part de la hauteur de l'écran), s'il n'est pas sous la barre du haut. */
const TOP_MARGIN = 0.15

/**
 * Hauteur de la carte du jeu choisi (px) dans une place libre, selon le style et la place (part de la hauteur de
 * l'écran : les mêmes que dans carouselPlaces.css, qui pose les infos du jeu juste à côté).
 * Le jeu choisi est bien plus grand que les autres : c'est d'abord sa taille qui le fait ressortir (surtout à plat ; en
 * 3D, les autres sont déjà tournés et empilés derrière lui).
 */
export function freeCardHeight(placement: Placement, screenHeight: number): number {
  const top = isTopPlace(placement.place)
  if (placement.style === 'flat') return (top ? 0.278 : 0.36) * screenHeight
  return (top ? 0.31 : 0.39) * screenHeight
}

/** Haut du carrousel dans une place du haut (px) : sous la barre du haut et les onglets, jamais collé à eux. */
export function freeTop(frame: Pick<FreeFrame, 'height' | 'top'>): number {
  return Math.max(TOP_MARGIN * frame.height, frame.top + 0.045 * frame.height)
}

/**
 * Place d'une carte dans une place libre (canvas plein écran), à l'écart `d` du jeu choisi.
 * Calculée en pixels de l'écran (comme la maquette), puis passée dans le repère de l'étagère.
 */
export function freePose(placement: Placement, d: number, frame: FreeFrame): CardPose {
  const W = frame.width
  const H = frame.height
  const a = Math.abs(d)
  const s = Math.sign(d)
  const t = clamp01(a)
  const top = isTopPlace(placement.place)
  const left = isLeftPlace(placement.place)
  const hb = freeCardHeight(placement, H)
  const wb = (hb * 2) / 3
  const L = LEFT_MARGIN * W
  const topY = freeTop(frame)
  let cx: number
  let cy: number
  let sc: number
  let rot = 0
  let z = 0
  let fade: number

  if (placement.style === 'flat') {
    // À plat, en ligne ; le jeu choisi un peu plus grand. En haut : les cartes alignées par le haut, en bas : par le bas
    const side = 0.69
    const gap = 0.02 * H
    sc = lerp(1, side, t)
    const h = hb * sc
    cy = top ? topY + h / 2 : H - BOTTOM_MARGIN * H - h / 2
    if (left) {
      let x0: number
      if (d >= 1) x0 = L + wb + gap + (d - 1) * (wb * side + gap)
      else if (d >= 0) x0 = L + d * (wb + gap)
      else x0 = L + d * (wb * side + gap)
      cx = x0 + (wb * sc) / 2
      fade = d < 0 ? clamp01(1 + d * 1.25) : clamp01((W - x0) / (0.1 * W))
    } else {
      const first = wb / 2 + gap + (wb * side) / 2
      const x = a <= 1 ? first * a : first + (a - 1) * (wb * side + gap)
      cx = W / 2 + s * x
      fade = clamp01((W / 2 + wb * sc * 0.4 - x) / (0.08 * W))
    }
  } else if (left) {
    // 3D, à gauche : une pile de cartes à droite du jeu choisi, à peine tournées, qui s'enfoncent l'une derrière l'autre
    const side = 0.64
    const step = 0.18 * hb // (l'écart suit la taille des cartes)
    const cx0 = L + wb / 2
    const cy0 = top ? topY + hb / 2 : H - BOTTOM_MARGIN * H - hb / 2
    const first = wb / 2 + 0.032 * H + (wb * side) / 2
    const x = a <= 1 ? first * t : first + (a - 1) * step
    sc = lerp(1, side, t)
    cx = cx0 + s * x
    cy = cy0 + (1 - sc) * 0.12 * hb * (top ? -1 : 1)
    rot = -s * 9 * t * DEG
    z = -a * 30
    fade = d < 0 ? clamp01(1 + d * 1.25) : clamp01((7 - a) / 1.5)
  } else {
    // 3D, au milieu (en bas ou en haut) : un éventail des deux côtés, les cartes de côté bien tournées
    const cx0 = W / 2
    const cy0 = top ? topY + hb / 2 : H - BOTTOM_MARGIN * H - hb / 2
    const first = wb * 0.78
    const step = wb * 0.3
    const x = a <= 1 ? first * t : first + (a - 1) * step
    sc = lerp(1, 0.815, t)
    cx = cx0 + s * x
    cy = cy0
    rot = -s * 52 * t * DEG
    z = -t * 140 - Math.max(0, a - 1) * 20
    fade = clamp01((6.5 - a) / 1.5)
  }

  // Pixels de l'écran → repère de l'étagère (une carte à z = 0 garde exactement sa place à l'écran)
  return {
    x: cx - frame.vx,
    y: frame.vy - cy - frame.floorY,
    z,
    rotY: rot,
    scale: (hb * sc) / frame.boxH,
    fade
  }
}

/**
 * « Au milieu, en grand », à plat : les cartes en ligne dans le canvas du début, le jeu choisi aussi grand qu'en 3D
 * (`focusScale`), les autres un peu plus petites, toutes centrées sur la même ligne.
 */
export function centerFlatPose(d: number, boxW: number, boxH: number, focusScale: number): CardPose {
  const a = Math.abs(d)
  const s = Math.sign(d)
  const t = clamp01(a)
  const side = 0.64
  const gap = boxW * 0.07
  const wSel = boxW * focusScale
  const wSide = wSel * side
  const first = wSel / 2 + gap + wSide / 2
  const x = a <= 1 ? first * a : first + (a - 1) * (wSide + gap)
  return {
    x: s * x,
    y: (boxH * focusScale) / 2,
    z: -a * 4,
    rotY: 0,
    scale: focusScale * lerp(1, side, t),
    fade: 1
  }
}
