// Ce que les trois animations de lancement ont en commun : l'arrivée et le départ des infos du jeu, des autres cartes, du haut du
// hub. (L'avant-lancement, le même pour les trois, est dans passage.ts.)
import { FADE, lin, OUT, SETTLE } from './engine'
import { H, hub, size } from './places'
import { infosAt, type Score } from './score'

/** Les autres cartes sortent de l'écran, l'une après l'autre : durée d'une carte, décalage, nombre de décalages. */
export const SINK = { card: 430, step: 22, max: 10 }
export const SINK_MS = SINK.card + SINK.step * SINK.max

/**
 * Ce qui est écrit sur le jeu (logo, infos, « Jouer », Infos…) s'en va, vite, avant que quoi que ce soit d'autre bouge.
 * `keepShade` : la pénombre derrière les mots reste (quand tout s'éteint : sans elle, le fond s'éclairerait un instant).
 */
export function infosOut(s: Score, at: number, keepLogo = false, keepShade = false): void {
  s.go('inf', 0, at, 150, lin).go('fa', 0, at, 150, FADE).go('pa', 0, at + 20, 160, FADE)
  if (!keepShade) s.go('sh', 0, at, 150, lin)
  if (!keepLogo) s.go('la', 0, at + 10, 180, FADE)
}
/** L'avant-lancement vient seulement de commencer : la boîte et les infos sont encore en train de changer de place (passage.ts). */
export const swapping = (s: Score): boolean => s.at('oth', 0) < 0.99
/**
 * « Jouer » choisi directement dans le hub, ou très vite : le nom du jeu laisse d'abord la boîte s'éloigner, sinon ils se
 * croiseraient. Rend cette attente (ms).
 */
export const nameWaits = (s: Score): number => (swapping(s) ? 140 : 0)
/** Ce que met un élément à venir à sa place (ms). */
export const SLIDE_MS = 560
/** Le début d'un fondu ne se voit pas encore (ms). */
const UNSEEN = 50
/** Une place : son milieu, et la moitié de ses côtés. */
type Area = [x: number, y: number, w: number, h: number]
const meet = (a: Area, b: Area): boolean => Math.abs(a[0] - b[0]) < a[2] + b[2] && Math.abs(a[1] - b[1]) < a[3] + b[3]
/** À ce moment, la boîte (ou le nom du jeu, `name`) est-elle encore sur cette place ? La suite de leur trajet est déjà écrite. */
function taken(s: Score, at: number, area: Area, name: boolean): boolean {
  const half = s.at('bh', at) / 2
  if (s.at('ba', at) > 0.05 && meet(area, [s.at('bx', at), s.at('by', at), (half * 2) / 3, half])) return true
  const [w, h] = [(size.logoW * s.at('ls', at)) / 2, (size.logoH * s.at('ls', at)) / 2]
  return name && s.at('la', at) > 0.05 && meet(area, [s.at('lx', at) + w, s.at('ly', at) + h, w, h])
}
/** Le moment où cette place se libère pour de bon (0 : elle est déjà libre). */
function lastTaken(s: Score, from: number, area: Area, name: boolean): number {
  for (let at = from + 700; at >= from; at -= 10) if (taken(s, at, area, name)) return at + 10
  return 0
}
/**
 * …et revient, en cascade, quand sa place est libre : si la boîte ou le nom du jeu passe encore par là, il attend. Encore
 * visible (on a changé d'avis) : il repart d'où il est. `clear` : le trait passe d'abord par la place de la ligne d'infos,
 * elle attend ce moment-là. Rend le moment où tout est posé.
 */
export function infosIn(s: Score, where: 'hub' | 'stage', at: number, keepLogo = false, clear = 0): number {
  const to = infosAt(where)
  const slide = 30
  // (carrousel au milieu : le logo, lui, est posé SUR la boîte)
  const group: Array<[string, string, string, number, number]> = [
    ['la', 'lx', 'ly', hub.over ? 0 : size.logoW * to.ls, size.logoH * to.ls],
    ['pa', 'px', 'py', size.play, size.playH],
    ['fa', 'fx', 'fy', size.play, size.factsH]
  ]
  let next = at
  let end = at
  for (const [alpha, x, y, w, h] of group) {
    if (alpha === 'la' && keepLogo) continue
    let start = Math.max(next, alpha === 'fa' ? clear : 0)
    if (s.at(alpha, start) < 0.03) {
      const area: Area = [to[x] + w / 2, to[y] + h / 2, w / 2, h / 2]
      const last = w > 0 ? lastTaken(s, start + UNSEEN, area, alpha !== 'la') : 0
      start = Math.max(start, last - UNSEEN)
      s.go(x, to[x] - slide, start).go(y, to[y], start)
      if (alpha === 'la') s.go('ls', to.ls, start)
      s.go(x, to[x], start, SLIDE_MS, OUT)
    } else {
      s.all({ [x]: to[x], [y]: to[y] }, start, 700, SETTLE)
      if (alpha === 'la') s.go('ls', to.ls, start, 700, SETTLE)
    }
    s.go(alpha, 1, start, 300, FADE)
    next = start + 55
    end = Math.max(end, start + SLIDE_MS)
  }
  if (where === 'stage') s.all({ inf: 1, sh: 1 }, at + 60, 430, lin)
  return end
}
/** Le haut du hub revient. */
export function topIn(s: Score, at: number): void {
  s.go('top', 1, at, 380, FADE).go('topY', 0, at, 460, OUT)
}
/** L'attente commence : la lumière du trait (ou des lettres) se met à respirer. Le texte est posé par le rideau. */
export function waitIn(s: Score, at: number): void {
  s.go('tpu', 1, at, 340, FADE)
}
/** Le petit texte et l'attente s'en vont. Rend le moment où ils sont partis. */
export function statusOut(s: Score, at: number): number {
  // (une mise à jour était en route : le trait finit de se remplir, il est alors comme avant)
  if (s.at('tp', at) >= 0) s.go('tp', 1, at, 165, SETTLE)
  s.go('sa', 0, at, 130, FADE).go('can', 0, at, 120, FADE).go('tpu', 0, at, 170, FADE).go('tp', -1, at + 170)
  return at + 172
}

/**
 * La boîte revient-elle par le haut ? Du même côté que sa rangée ; et carrousel au milieu, toujours par le haut : le nom du jeu
 * finit posé sur le bas de la boîte, il y descend devant elle (par le bas, elle passerait à travers lui et « Jouer »).
 */
export const fromTop = (): boolean => hub.up || hub.over
/** La boîte attend hors de l'écran, entièrement (son halo aussi), à l'aplomb de sa place. */
export function boxOut(): Record<string, number> {
  const far = hub.box.h / 2 + 90
  const by = fromTop() ? Math.min(hub.box.y - 720, -far) : Math.max(hub.box.y + 720, H + far)
  return { bk: 1, bx: hub.box.x, by, bh: hub.box.h, bry: 0, ba: 1, bg: 1, bf: 0, bs: 0, sl: 0, bd: 0 }
}
