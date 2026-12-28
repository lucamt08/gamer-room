// LA BOÎTE et les autres cartes pendant une animation de lancement. C'est toujours la vraie étagère qui les dessine
// (shelf3d/ShelfScene.ts) : ici, on lui dit seulement où poser chaque carte. Il n'y a donc jamais deux jaquettes à l'écran.
import type { Group, Mesh } from 'three'
import { SINK, SINK_MS } from './common'
import { P } from './engine'
import { hub, scr } from './places'
import { liftNow } from './rest'
import { film } from './run'

/** Une carte de l'étagère, au repos : le milieu de sa face et sa hauteur (pixels du canvas), et sa rotation (radians). */
export interface CardSpot {
  x: number
  y: number
  h: number
  ry: number
}
/** Ce que l'étagère dit d'elle-même. */
export interface ShelfView {
  width: number
  height: number
  /** Hauteur du point de fuite (pixels, depuis le haut), et sol de l'étagère (repère 3D). */
  vy: number
  floorY: number
  /** Taille de base d'une carte. */
  boxW: number
  boxH: number
  boxD: number
  /** La distance de l'œil à l'écran. */
  perspective: number
  /** Où est, au repos, la carte à cet écart du jeu choisi. */
  spot(offset: number): CardSpot
}
/** Les morceaux d'une carte (ShelfScene.ts, « Item »). */
interface CardParts {
  game: { id: string }
  root: Group
  wrap: Group
  float: Group
  snap: Group
  box: Group
  mesh: Mesh
  aura: { shadow: Mesh; glow: Mesh; line: Mesh }
  /** Le jeu s'installe : la plaque « en couleurs » posée devant sa jaquette (shelf3d/downloadFill.ts). */
  fill: { mesh: Mesh } | null
}
/** Ce qui change dans l'allure de la carte : sa présence, la force de sa lueur, et l'obscurité sur elle (0 à 1). */
interface CardLook {
  alpha: number
  glow: number
  veil: number
}

/** Une photo de la boîte, et sa place dans la fenêtre (pixels). */
export interface CardPhoto {
  canvas: HTMLCanvasElement
  x: number
  y: number
  w: number
  h: number
}

/** L'étagère du hub, tant qu'elle est là : pour savoir où sont ses cartes. */
interface FilmShelf {
  view(): ShelfView
  /** L'animation prend les cartes en main (true), ou les rend. */
  setFilmed(on: boolean): void
  /** Le jeu choisi est-il là, jaquette dessinée ? */
  ready(): boolean
  /** La boîte seule, comme les nombres du moment la posent, `finer` fois plus fine. À suivre, dans la même tâche, de `repaint`. */
  photo(finer: number): CardPhoto | null
  repaint(): void
}
let shelf: FilmShelf | null = null
export function registerFilmShelf(it: FilmShelf): () => void {
  shelf = it
  return () => {
    if (shelf === it) shelf = null
  }
}
export const filmShelf = (): FilmShelf | null => shelf

/**
 * Par où la rangée sort de l'écran (et y revient) : du côté où il n'y a pas les infos du jeu. Elles sont dessous : par le haut ;
 * dessus : par le bas. Les cartes ne les traversent donc jamais.
 */
export const rowUp = (s: ShelfView): boolean => hub.play.y > s.spot(1).y / scr.u

const DEG = Math.PI / 180
const clamp = (v: number): number => Math.max(0, Math.min(1, v))
/** Départ des autres cartes : chacune part de l'arrêt et accélère, hors de l'écran avant d'être à pleine vitesse. */
const LEAVE = (u: number): number => clamp(u) ** 2.2

/** Pose une carte : le milieu de sa face et sa hauteur à l'écran (pixels), et ses rotations autour de ce milieu. */
function place(card: CardParts, s: ShelfView, cx: number, cy: number, h: number, rx: number, ry: number): void {
  const PER = s.perspective
  const dz = 40
  const d = s.boxD
  const scale = (h * (PER - dz)) / (s.boxH * PER + h * d)
  const k = (PER - dz - scale * d) / PER
  card.root.position.set((cx - s.width / 2) * k, (s.vy - cy) * k - s.floorY, dz)
  card.root.rotation.set(0, 0, 0)
  card.wrap.position.y = 0
  card.wrap.rotation.x = 0
  card.wrap.scale.setScalar(1)
  card.float.position.set(0, 0, 0)
  card.snap.position.y = 0
  card.snap.scale.setScalar(scale)
  card.box.rotation.set(rx, ry, 0)
  card.box.position.set(-d * Math.sin(ry) * Math.cos(rx), d * Math.sin(rx), d - d * Math.cos(ry) * Math.cos(rx))
}

/** Rend une carte à l'étagère, comme elle l'a fabriquée. */
export function undress(card: CardParts): void {
  card.box.position.set(0, 0, 0)
  card.mesh.renderOrder = 0
  card.aura.shadow.renderOrder = 0
  card.aura.glow.renderOrder = -1
  card.aura.line.renderOrder = 0
  if (card.fill) card.fill.mesh.renderOrder = 0
}

/**
 * Met une carte en scène. L'étagère vient de calculer sa place habituelle : on la garde, on la décale, ou on la remplace.
 * `offset` : son écart avec le jeu choisi (avec virgule pendant un défilement).
 */
export function stageCard(card: CardParts, offset: number, s: ShelfView): CardLook | null {
  if (card.game.id === film.gameId && P.bk >= 0.5) {
    const u = scr.u
    // Tant que les autres cartes sont là, la boîte suit encore la rangée si elle défile (le joueur va déjà ailleurs)
    const home = 1 - clamp(P.oth)
    const near = home > 0 && offset !== 0 ? s.spot(offset) : null
    const rest = near ? s.spot(0) : null
    const slide = (key: keyof CardSpot): number => (near && rest ? (near[key] - rest[key]) * home : 0)
    // (son flottement et l'inclinaison de la souris continuent, puis s'éteignent en douceur : `bf`)
    const floating = card.wrap.scale.x * P.bf
    const cy = P.by + liftNow()
    const seen = P.ba > 0.002 && cy + P.bh > -200
    place(
      card,
      s,
      P.bx * u + slide('x') + card.float.position.x * floating,
      cy * u + slide('y') - card.float.position.y * floating,
      Math.max(1, P.bh * u + slide('h')),
      card.box.rotation.x * P.bf,
      card.box.rotation.y * P.bf + P.bry * DEG + slide('ry')
    )
    // (devant toutes les autres)
    card.mesh.renderOrder = 5
    card.aura.shadow.renderOrder = 3
    card.aura.glow.renderOrder = 4
    card.aura.line.renderOrder = 6
    if (card.fill) card.fill.mesh.renderOrder = 5.5 // (juste devant sa jaquette)
    return { alpha: seen ? P.ba : 0, glow: P.bg, veil: P.bd }
  }
  undress(card)
  if (P.oth <= 0) return null
  // La rangée sort de l'écran, une carte après l'autre en partant du jeu choisi
  const side = s.spot(1)
  const up = rowUp(s)
  const way = (up ? side.y + side.h / 2 : s.height - side.y + side.h / 2) + s.height * 0.05
  const gone = LEAVE((P.oth * SINK_MS - Math.min(Math.max(0, Math.abs(offset) - 1), SINK.max) * SINK.step) / SINK.card)
  const near = (s.perspective - card.root.position.z) / s.perspective
  card.root.position.y += (up ? 1 : -1) * gone * way * near
  // (la boîte part vers la gauche : ses voisines de ce côté s'écartent avec elle, à la même vitesse. Elle ne leur passe pas dessus)
  if (offset < 0) card.root.position.x += Math.min(0, P.bx - hub.box.x) * scr.u * near
  return { alpha: gone >= 1 ? 0 : 1, glow: 1, veil: 0 }
}
