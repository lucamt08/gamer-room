// DÉPLACE LE HUB d'après les nombres du moment : ses vrais éléments, pas des copies. Le logo, « Jouer » et la ligne d'infos
// voyagent ; la barre du haut s'efface ; le fond et l'étagère suivent.
import { OUT, P } from '../engine'
import { moveBack, releaseBack } from '../back'
import { clamp, css, px, release, see } from '../paint'
import { H, places, scr } from '../places'
import { liftNow } from '../rest'
import { film } from '../run'
import type { HubParts, Resting } from './measure'

/** Pose un élément du hub à cette place (unités des animations), agrandi depuis son coin en haut à gauche. */
function put(it: Resting, alpha: number, x: number, y: number, grow = 1): void {
  if (!see(it.node, alpha, !film.scene)) return
  const u = scr.u
  css(it.node, 'transform-origin', '0 0')
  const dx = x * u - it.x + it.inset * (1 - grow)
  const dy = y * u - it.y
  css(it.node, 'transform', `translate3d(${px(dx)}px,${px(dy)}px,0)${grow === 1 ? '' : ` scale(${grow.toFixed(4)})`}`)
}

const one = (selector: string): HTMLElement | null => document.querySelector<HTMLElement>(selector)
const TOP = ['.app > .topbar', '.app > .library-tabs']
/** Ce que l'animation pose elle-même. */
const POSED = '.film, .film-words, .film-scrim, .film-shield, .film-aside, .lava-background, .hub-backdrop, .shelf-scroll, .topbar, .library-tabs, .details'
/**
 * Tout le RESTE de l'interface (légendes, badges, étages…) s'efface et revient d'un bloc : hub.css le retrouve à cette
 * étiquette. (Une règle « tout sauf… » s'en passerait, mais Chromium recalcule alors la page entière : une image sautait.)
 */
function tagOthers(): void {
  for (const node of one('.app')?.children ?? []) node.toggleAttribute('data-film-other', !node.matches(POSED))
}

/** `gathers` : le fond animé sait se rassembler tout seul en un trait (« Ondes »). Sinon, son image se referme sur lui. */
export function moveHub(parts: HubParts | null, gathers: boolean): void {
  const u = scr.u
  const lift = liftNow()
  tagOthers()
  if (parts) {
    // (devant tout le reste ; derrière la boîte quand elle les croise)
    css(parts.block, 'z-index', P.iz > 0.5 ? '7' : '-1')
    // (« Le titre » : le voile dessine le logo à la place de la page. Petit écran, sans nom dans le hub : il arrive une fois les
    // autres cartes parties, et s'efface avant leur retour)
    put(parts.logo, P.la * clamp((1 - P.vt) * 2) * (parts.bare ? clamp(P.oth * 2 - 1) : 1), P.lx, P.ly + lift, P.ls)
    put(parts.play, P.pa, P.px, P.py + lift)
    put(parts.facts, P.fa, P.fx, P.fy + lift)
  }
  for (const selector of TOP) {
    const node = one(selector)
    if (node && see(node, P.top)) css(node, 'transform', `translate3d(0,${px(P.topY * u)}px,0)`)
  }

  moveBack(gathers)

  // L'étagère : au-dessous de la fente, on ne voit rien (et cachée, elle ne coûte rien)
  const canvas = one('.app .cf-canvas')
  if (canvas) {
    css(canvas, 'clip-path', P.sl > 0.5 ? `inset(0 0 ${px((H - P.ty - P.th / 2) * u)}px 0)` : 'none')
    css(canvas, 'visibility', P.ba > 0.002 || P.oth < 1 ? 'visible' : 'hidden')
    // (carrousel au milieu : ses cartes s'effacent aux bords de l'écran. Une fois parties, la boîte peut aller partout)
    const edge = (parts?.edge ?? 0) * (1 - P.oth)
    css(canvas, 'mask-image', edge > 0.01 ? `linear-gradient(90deg, transparent, #000 ${px(edge)}%, #000 ${px(100 - edge)}%, transparent)` : 'none')
  }
}

/** Ce que l'avant-lancement ajoute : il arrive en cascade, et s'en va d'un bloc. */
const step = (i: number): number => OUT(clamp((P.inf * 430 - i * 60) / 310))
export interface StageNodes {
  eyebrow: HTMLElement
  info: HTMLElement
  back: HTMLElement
}
export function moveWords(nodes: StageNodes): void {
  const u = scr.u
  const lift = liftNow()
  const { stage } = places()
  const spots: Array<[HTMLElement, number, number]> = [
    [nodes.eyebrow, stage.x, stage.eyebrow],
    [nodes.info, stage.info, stage.play],
    [nodes.back, stage.back, stage.play]
  ]
  spots.forEach(([node, x, y], i) => {
    const p = step(i)
    if (see(node, p)) css(node, 'transform', `translate3d(${px((x - (1 - p) * 26) * u)}px,${px((y + lift) * u)}px,0)`)
  })
}

/** Rend le hub à la page : rien ne garde la trace de l'animation. */
export function releaseHub(parts: HubParts | null, words: StageNodes | null): void {
  if (parts) for (const node of [parts.block, parts.logo.node, parts.play.node, parts.facts.node]) release(node)
  releaseBack()
  for (const selector of [...TOP, '.app .cf-canvas']) {
    const node = one(selector)
    if (node) release(node)
  }
  if (words) for (const node of [words.eyebrow, words.info, words.back]) release(node)
  for (const node of document.querySelectorAll('[data-film-other]')) node.removeAttribute('data-film-other')
}
