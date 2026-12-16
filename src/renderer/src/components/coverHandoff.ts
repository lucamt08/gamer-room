// La boîte de l'étagère DEVIENT la jaquette de la fiche du jeu (GameDetails.tsx), et inversement.
//
// Règle : il n'y a JAMAIS deux jaquettes à l'écran. Avant (16/12/2026), la fiche faisait monter sa jaquette à sa
// place pendant que la boîte 3D restait (ou glissait) sur l'étagère, visible à travers le verre flou de la fiche :
// deux jaquettes en même temps, pendant presque une seconde.
//
// Comment (comme les transitions d'Apple, où ce qu'on a choisi devient l'écran suivant) :
//  - Ouverture : dans la MÊME image, la boîte de l'étagère est cachée (ShelfScene.setHandoffHidden) et sa PHOTO
//    exacte prend sa place (lueur, ombre et lumière de la lave comprises : une photo du canvas, pas la jaquette
//    toute nue). Juste dessous, une copie de la jaquette de la fiche, déformée pour avoir EXACTEMENT la perspective
//    de la boîte (quadWarp.ts) : les deux images sont l'une sur l'autre au trait près. La photo s'efface en
//    s'envolant (il ne reste que la copie), et la copie s'aplatit en arrivant à la place de la jaquette de la fiche ;
//    à l'arrivée, la vraie jaquette de la fiche apparaît, à l'identique, et la copie s'en va. La boîte reste cachée
//    tant que la fiche est ouverte : c'est elle, la jaquette de la fiche. (Avant ce calage, la boîte un peu tournée
//    et la jaquette à plat se croisaient décalées : deux logos pendant le fondu.)
//  - Fermeture : le même chemin à l'envers, depuis la jaquette de la copie de la fiche (morph.ts) jusqu'à la boîte.
//    La photo est reprise à CHAQUE image (ShelfScene.setLiveSnapshot) : la boîte flotte et sa lumière bouge avec la
//    lave, la photo suit tout ça. À l'arrivée, la boîte réapparaît dans la même image que la photo s'en va.
//  - Le mouvement : un ressort sans rebond, qui part de l'arrêt et se pose doucement. Changement d'avis en plein
//    vol (B juste après l'ouverture) : le ressort repart de là où il en est, AVEC sa vitesse (pas d'à-coup).
// Pas de passage (la fiche apparaît comme avant, en cascade) : autre jeu que celui du centre, mur de jaquettes,
// animations réduites (réglage de Windows), étagère invisible.

import type { PlainRect } from '../shelf3d/ShelfScene'
import { carry, cornersOf, mixQuads, warpTo, type Quad } from './quadWarp'
import './coverHandoff.css'

/** Ce que l'étagère (Shelf.tsx) prête au passage. Places en pixels de l'écran. */
export interface HandoffShelf {
  /** La carte du centre est celle de ce jeu, à l'écran, dans le carrousel. */
  canHandOff(gameId: string): boolean
  /** Photo de la carte du centre telle qu'elle est dessinée (`sheen` : avec son éclat du moment). */
  shoot(sheen: boolean): ScreenShot | null
  /**
   * Photo à chaque image (null = arrêt). `returning` : la photo revient sur la boîte (sans éclat, et la lueur de la
   * lave se rallume derrière la boîte pendant qu'elle approche).
   */
  live(sink: ((shot: ScreenShot) => void) | null, returning: boolean): void
  setHidden(hidden: boolean): void
}

/** Photo de la carte, placée sur l'écran. */
export interface ScreenShot {
  image: HTMLCanvasElement
  /** Ce que couvre la photo, et les 4 coins de la face de la boîte dedans (en perspective). */
  imageRect: PlainRect
  quad: Quad
  /** Opacité et filtre CSS de l'étagère à ce moment (hub en retrait, étages…) : la photo les reprend. */
  opacity: number
  filter: string
}

let shelf: HandoffShelf | null = null

/** Appelée par Shelf.tsx à la création de la scène 3D ; renvoie de quoi se désinscrire. */
export function registerHandoffShelf(source: HandoffShelf): () => void {
  shelf = source
  return () => {
    if (shelf !== source) return
    release()
    shelf = null
  }
}

/**
 * Le ressort : de 0 (sur l'étagère) à 1 (dans la fiche). Amorti juste ce qu'il faut (aucun rebond) ; OMEGA règle
 * sa vivacité : posé (à 0,2 % près) en ~0,75 s.
 */
const OMEGA = 11.5
/** Distance (part du trajet) et vitesse sous lesquelles le vol est fini. */
const LAND_DISTANCE = 0.002
const LAND_SPEED = 0.03

interface Flight {
  el: HTMLDivElement
  /** La copie de la jaquette de la fiche (elle apparaît pendant la fin du vol vers la fiche). */
  coverLayer: HTMLElement
  /** La photo de la boîte (redessinée à chaque nouvelle photo). */
  shotLayer: HTMLCanvasElement
  shot: ScreenShot
  /** Place de la jaquette de la fiche (fixe : la fiche ne bouge pas pendant le vol). */
  coverRect: PlainRect
  /** Où en est le vol (0 = boîte, 1 = fiche), sa vitesse (par seconde), et où il va. */
  x: number
  v: number
  target: 0 | 1
  last: number
  frame: number
}

/** La boîte est passée dans la fiche (cachée sur l'étagère), et la jaquette de la fiche qui la remplace. */
let held: { gameId: string; cover: HTMLElement } | null = null
let flight: Flight | null = null

const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
const rectOf = (el: Element): PlainRect => {
  const r = el.getBoundingClientRect()
  return { x: r.left, y: r.top, width: r.width, height: r.height }
}

/** La jaquette de la fiche : cachée pendant le vol (`is-handoff`), sans son animation d'arrivée (`is-handed`). */
function hideCover(cover: HTMLElement): void {
  // (`is-handed` reste : si l'animation revenait en retirant `is-handoff`, la jaquette se rejouerait son arrivée)
  cover.classList.add('is-handed', 'is-handoff')
}

/**
 * Ouverture de la fiche (appelée par GameDetails.tsx avant son premier dessin). `cover` = la vraie jaquette de la
 * fiche, déjà à sa place. Renvoie false s'il n'y a pas de passage (la fiche fait alors sa cascade habituelle).
 */
export function handOffToDetails(cover: HTMLElement, gameId: string): boolean {
  if (!shelf || reducedMotion()) return false
  const coverRect = rectOf(cover)
  if (coverRect.width < 4) return false
  // (fiche rouverte pendant que sa jaquette revenait sur la boîte : le vol repart vers la fiche, avec son élan)
  if (held && held.gameId === gameId && flight) {
    held.cover = cover
    hideCover(cover)
    flight.coverRect = coverRect
    replaceCoverLayer(flight, cover)
    turn(flight, 1)
    return true
  }
  // (deux ouvertures de suite : React, en mode développement, ouvre chaque fenêtre deux fois pour la tester)
  if (held && held.cover === cover) return true
  release()
  if (!shelf.canHandOff(gameId)) return false
  const shot = shelf.shoot(true)
  if (!shot) return false
  held = { gameId, cover }
  hideCover(cover)
  // (la même image : la boîte disparaît, sa photo apparaît exactement à sa place)
  shelf.setHidden(true)
  flight = createFlight(shot, coverRect, cover)
  turn(flight, 1)
  return true
}

/**
 * Fermeture de la fiche (appelée sur la COPIE de la fiche qui joue la fermeture, morph.ts). `cover` = la jaquette
 * de cette copie. `launching` : un jeu se lance (sa boîte part déjà vers l'écran de chargement) : pas de vol, la
 * boîte revient tout de suite. Renvoie true si la jaquette retourne sur la boîte en volant (la copie de la fiche ne
 * doit alors plus montrer la sienne).
 */
export function handOffToShelf(cover: HTMLElement | null, gameId: string, launching: boolean): boolean {
  if (!held) return false
  // (la fiche montre toujours le jeu du centre : s'il a changé pendant qu'elle était ouverte, c'est sa boîte qui
  // est cachée, la jaquette y retourne)
  if (!shelf || launching || !cover || reducedMotion() || !shelf.canHandOff(gameId)) {
    release()
    return false
  }
  held = { gameId, cover }
  hideCover(cover)
  const coverRect = rectOf(cover)
  if (!flight) {
    const shot = shelf.shoot(false)
    if (!shot) {
      release()
      return false
    }
    flight = createFlight(shot, coverRect, cover)
    flight.x = 1
    layout(flight)
  } else {
    flight.coverRect = coverRect
    replaceCoverLayer(flight, cover)
  }
  turn(flight, 0)
  return true
}

/** Tout revient à la normale tout de suite (boîte remontrée, vol arrêté) : fiche partie autrement, étagère retirée… */
export function release(): void {
  if (flight) finish(flight, 0)
  else if (held) {
    held.cover.classList.remove('is-handoff')
    held = null
    shelf?.setHidden(false)
  }
}

function createFlight(shot: ScreenShot, coverRect: PlainRect, cover: HTMLElement): Flight {
  const el = document.createElement('div')
  el.className = 'cover-handoff'
  el.setAttribute('aria-hidden', 'true')
  const shotLayer = document.createElement('canvas')
  shotLayer.className = 'cover-handoff-shot'
  const f: Flight = {
    el,
    coverLayer: document.createElement('div'),
    shotLayer,
    shot,
    coverRect,
    x: 0,
    v: 0,
    target: 1,
    last: performance.now(),
    frame: 0
  }
  el.append(f.coverLayer, shotLayer)
  replaceCoverLayer(f, cover)
  setShot(f, shot)
  layout(f)
  document.body.appendChild(el)
  return f
}

/** Le vol part (ou repart) vers la fiche (1) ou vers la boîte (0), depuis là où il en est. */
function turn(f: Flight, target: 0 | 1): void {
  f.target = target
  shelf?.live((shot) => flight === f && setShot(f, shot), target === 0)
  cancelAnimationFrame(f.frame)
  f.last = performance.now()
  f.frame = requestAnimationFrame((now) => step(f, now))
}

/** La copie de la jaquette de la fiche (sans son animation d'arrivée), qui remplit la place du vol. */
function replaceCoverLayer(f: Flight, cover: HTMLElement): void {
  const copy = cover.cloneNode(true) as HTMLElement
  copy.classList.remove('is-handoff')
  copy.classList.add('cover-handoff-cover')
  copy.style.opacity = f.coverLayer.style.opacity
  f.coverLayer.replaceWith(copy)
  f.coverLayer = copy
}

/** Nouvelle photo de la boîte : recopiée dans la couche de la photo. */
function setShot(f: Flight, shot: ScreenShot): void {
  f.shot = shot
  const canvas = f.shotLayer
  if (canvas.width !== shot.image.width || canvas.height !== shot.image.height) {
    canvas.width = shot.image.width
    canvas.height = shot.image.height
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(shot.image, 0, 0)
}

/**
 * Le filtre CSS de l'étagère (ex. `brightness(0.75) saturate(0.9)` quand le hub recule) atténué de `p` (0 = tel
 * quel, 1 = aucun effet) : la photo quitte peu à peu l'étagère assombrie pour la fiche, sans saut.
 */
function fadeFilter(filter: string, p: number): string {
  if (!filter || filter === 'none' || p >= 1) return 'none'
  return filter.replace(/([a-z-]+)\(([-\d.]+)([a-z%]*)\)/g, (all, name: string, value: string, unit: string) => {
    const neutral = ['brightness', 'saturate', 'contrast', 'opacity'].includes(name) ? 1 : 0
    return `${name}(${lerp(Number(value), neutral, p)}${unit})`
  })
}

/**
 * Place du vol et mélange des deux couches, pour `f.x` (0 = sur la boîte, 1 = dans la fiche). Les 4 coins de la
 * jaquette vont en ligne droite de ceux de la face de la boîte (en perspective) à ceux de la jaquette de la fiche (à
 * plat) ; la copie de la jaquette et la photo de la boîte sont déformées pareil (elles restent l'une sur l'autre).
 */
function layout(f: Flight): void {
  const { imageRect, quad: box } = f.shot
  // (la jaquette de la fiche peut bouger pendant le vol : la fiche se recentre quand ses infos arrivent)
  if (held?.cover.isConnected) f.coverRect = rectOf(held.cover)
  const c = f.coverRect
  const p = f.x
  const now = mixQuads(box, cornersOf(c.x, c.y, c.width, c.height), p)
  // La copie de la jaquette, à sa vraie taille (même image, même recadrage que celle de la fiche), posée sur `now`.
  // Son ombre n'arrive qu'en route : la boîte n'a pas la même (sinon une ombre apparaîtrait d'un coup au départ).
  const shade = smoothstep(0.25, 0.9, p)
  Object.assign(f.coverLayer.style, {
    width: `${c.width}px`,
    height: `${c.height}px`,
    transform: warpTo(c.width, c.height, now),
    boxShadow: `0 30px 80px rgba(0, 0, 0, ${0.7 * shade}), 0 0 0 1px rgba(255, 255, 255, ${0.08 * shade})`,
    // (tout au départ, seule la photo : la copie n'apparaît sous elle qu'une fois le vol commencé)
    opacity: String(smoothstep(0, 0.06, p))
  })
  // La photo de la boîte (sa lueur dépasse de la boîte) suit la même déformation, et s'efface en route
  const [tl, tr, br, bl] = carry(cornersOf(imageRect.x, imageRect.y, imageRect.width, imageRect.height), box, now)
  Object.assign(f.shotLayer.style, {
    width: `${imageRect.width}px`,
    height: `${imageRect.height}px`,
    transform: warpTo(imageRect.width, imageRect.height, [tl, tr, br, bl]),
    opacity: String(1 - smoothstep(0.06, 0.5, p))
  })
  // L'étagère est peut-être assombrie ou pâlie (hub en retrait, étages) : le vol l'est autant au départ, puis plus
  // du tout (appliqué au vol entier : la photo et la copie, l'une sur l'autre, gardent la bonne transparence)
  const away = smoothstep(0, 0.5, p)
  f.el.style.opacity = String(lerp(f.shot.opacity, 1, away))
  f.el.style.filter = fadeFilter(f.shot.filter, away)
}

function step(f: Flight, now: number): void {
  if (flight !== f) return
  // Ressort amorti juste ce qu'il faut, calculé exactement (pas pas à pas) : x(t) = cible + (a + b·t)·e^(−ω·t)
  const dt = Math.min(0.05, Math.max(0, (now - f.last) / 1000))
  f.last = now
  const a = f.x - f.target
  const b = f.v + OMEGA * a
  const decay = Math.exp(-OMEGA * dt)
  f.x = f.target + (a + b * dt) * decay
  f.v = (b - OMEGA * (a + b * dt)) * decay
  if (Math.abs(f.x - f.target) < LAND_DISTANCE && Math.abs(f.v) < LAND_SPEED) {
    finish(f, f.target)
    return
  }
  layout(f)
  f.frame = requestAnimationFrame((t) => step(f, t))
}

/**
 * Fin du vol, dans la MÊME tâche : la vraie jaquette (de la fiche, ou la boîte de l'étagère) apparaît et la photo
 * s'en va. `at` : où le vol s'arrête (1 = dans la fiche, la boîte reste cachée ; 0 = la boîte revient).
 */
function finish(f: Flight, at: 0 | 1): void {
  cancelAnimationFrame(f.frame)
  flight = null
  shelf?.live(null, false)
  if (held) held.cover.classList.remove('is-handoff')
  if (at === 0) {
    held = null
    shelf?.setHidden(false)
  }
  f.el.remove()
}
