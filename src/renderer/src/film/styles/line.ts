// « LE TRAIT ». La jaquette est une cartouche, le trait de couleur (celui de « Jouer ») est la fente : elle s'y enfonce,
// le fond s'y rassemble, puis l'écran s'ouvre le long de lui. Tout le reste est ce geste à l'envers.
import { infosIn, infosOut, SINK_MS, topIn, waitIn } from '../common'
import { bez, FADE, lin, MOVE, OPEN, OUT, SETTLE } from '../engine'
import { H, hub, LINE, lineUnder, places } from '../places'
import { lineTo, type Score } from '../score'
import type { StyleScenes } from './types'

/** La cartouche s'enfonce : un petit élan, puis elle se cale. */
const PUSH = bez(0.5, 0, 0.18, 1)
/** Elle descend tout entière dans la fente. */
const SINK = bez(0.5, 0, 0.35, 1)
/** Les deux moitiés se referment : elles arrivent vite et se touchent franchement (pas de fente qui traîne). */
const CLOSE = bez(0.3, 0.12, 0.42, 0.97)
/** Le fond se rassemble dans le trait, ou s'en déplie. */
const GATHER = bez(0.45, 0, 0.45, 1)
const UNFOLD = bez(0.3, 0.1, 0.35, 1)

/** Les moitiés noires s'ouvrent sur le jeu, qui tourne déjà. */
function split(s: Score, at: number, ms: number): number {
  // (le trait devient le bord des deux moitiés : même place, même lumière, rien ne change à l'image)
  s.all({ ga: 1, gd: 0.42, ta: 0, tb: 0, tg: 1, ba: 0, bk: 1, sl: 0, foot: 0, ha: 1, ho: 0, hy: H / 2, he: 1 }, at)
  s.go('ho', 1, at, ms, OPEN).go('he', 0, at + ms * 0.32, ms * 0.5, FADE).go('gd', 0, at, ms * 0.8, FADE)
  s.all({ ha: 0, ho: 0 }, at + ms)
  return at + ms + 2
}
/** Les moitiés noires se referment : au contact, il ne reste que le trait, sur toute la largeur. */
function shut(s: Score, at: number, end: number, lit: number): void {
  const { W } = places()
  const ms = end - at
  // (l'écran était encore en train de s'ouvrir : les moitiés repartent d'où elles sont)
  const midway = s.at('ha', at) > 0.5
  s.all({ ha: 1, hy: H / 2 }, at)
  if (!midway) s.all({ ho: 1, he: 0 }, at)
  s.go('ho', 0, at, ms, CLOSE).go('gd', 0.6, at, ms, lin).go('he', 1, lit, Math.min(180, end - lit), FADE)
  s.all({ ga: 0, gd: 0, ha: 0, he: 0, ta: 1, tb: 1, tx: 0, tw: W, ty: H / 2, th: LINE, tp: -1, tpu: 0, tz: 1, tg: 0 }, end)
  // (dans le hub, le fond est rassemblé dans ce même trait)
  s.all({ wg: 1, wx: W / 2, wy: H / 2, ww: W / 2 }, end)
}
/** Il quitte les bords de l'écran : sa lumière redevient celle d'un petit trait, avec un éclat. */
function calmDown(s: Score, at: number): void {
  s.go('tb', 0, at, 420, FADE).go('tg', 1.35, at, 300, OUT).go('tg', 1, at + 300, 420, FADE)
}
/** Le trait traverse l'écran d'un bord à l'autre, et prend toute sa lumière. */
function across(s: Score, at: number, ms: number): void {
  s.all({ tx: 0, tw: places().W }, at, ms, MOVE).go('tg', 0, at + ms * 0.4, ms * 0.6, FADE).go('tb', 1, at + ms * 0.4, ms * 0.6, FADE)
}
/** La boîte est cachée sous la fente. */
const under = (x: number, y: number, h: number): Record<string, number> => ({
  bk: 1, bx: x, by: y + h / 2 + 26, bh: h, bry: 0, ba: 1, sl: 1, foot: 1, bf: 0, bs: 0, bg: 0, bd: 0
})
/** La fente posée sous la boîte de l'avant-lancement. */
function stageSlot(): { x: number; w: number; y: number } {
  const b = places().stage.box
  const w = (b.h * 2) / 3 + 210
  return { x: b.x - w / 2, w, y: b.y + b.h / 2 + 48 }
}
/** Le fond : où est le trait dans lequel il se rassemble. (D'un coup s'il n'a pas commencé, sinon il glisse.) */
function gatherAt(s: Score, x: number, y: number, half: number): void {
  const now = s.at('wg', 0) < 0.002
  s.all({ wx: x, wy: y, ww: half }, 0, now ? 0 : 420, SETTLE)
}

/** De la boîte dans la fente à sa place sur l'étagère (le jeu est fermé). */
function toShelf(s: Score, at: number, hop: boolean): number {
  const { slot } = places()
  const b = hub.box
  s.go('hal', 0, at, 340, FADE)
  let go = at
  if (hop) {
    // Elle sort de la fente d'un petit saut, puis s'en va
    s.go('by', slot.line.y - slot.box.h / 2 - 34, at, 250, OUT).go('foot', 0, at, 200, FADE)
    go = at + 205
  }
  s.all({ sl: 0, tz: 0, foot: 0 }, go)
  s.all({ bx: b.x, by: b.y, bh: b.h }, go, 860, SETTLE)
  s.all({ bf: 1, bs: 1, bg: 1 }, go + 240, 520, FADE)
  s.go('oth', 0, go + 60, SINK_MS, lin)
  // (le fond se déplie depuis la fente)
  s.all({ wx: slot.box.x, wy: slot.line.y, ww: slot.line.w / 2 }, at)
  s.go('wg', 0, at + 40, 980, UNFOLD)
  s.all(lineTo(lineUnder('hub')), go + 40, 800, SETTLE).go('tz', 1, go + 560)
  const end = Math.max(go + 980, infosIn(s, 'hub', go + 330) + 5)
  topIn(s, go + 420)
  s.go('bk', 0, end)
  return end + 10
}

export const line: StyleScenes = {
  launch(s) {
    const { slot } = places()
    const h = slot.box.h
    s.go('bk', 1, 0)
    infosOut(s, 0)
    s.all({ bf: 0, bs: 0, bg: 0 }, 0, 420, FADE)
    // Le trait de « Jouer » part devant, passe derrière la boîte et devient la fente
    s.go('tz', 0, 0).go('ta', 1, 0, 120, FADE).all(lineTo(slot.line), 30, 800, SETTLE)
    // La boîte le suit, se remet de face et s'arrête au-dessus de lui…
    s.all({ bx: slot.box.x, by: slot.line.y - h / 2 - 28, bh: h }, 40, 820, SETTLE).go('bry', 0, 0, 720, SETTLE)
    // …pendant que le fond entier se rassemble dans le trait
    gatherAt(s, slot.box.x, slot.line.y, slot.line.w / 2)
    s.go('wg', 1, 40, 900, GATHER)
    // Clic : elle s'enfonce, la fente s'allume
    s.all({ sl: 1, tz: 1 }, 700)
    s.go('by', slot.box.y, 700, 300, PUSH)
    s.go('foot', 1, 850, 240, FADE)
    // (la lumière de la fente prend le relais du fond : elle ne s'éteint jamais entre les deux)
    s.go('hal', 1, 540, 700, FADE)
    s.go('tg', 1.6, 850, 130, OUT).go('tg', 1, 985, 520, FADE)
    return 1005
  },
  open(s) {
    const { slot } = places()
    // La boîte disparaît dans la fente, le trait monte au milieu et traverse l'écran, l'écran s'ouvre
    s.go('by', H / 2 + slot.box.h / 2 + 26, 60, 460, SINK)
    s.go('ty', H / 2, 60, 460, MOVE)
    across(s, 230, 370)
    s.go('foot', 0, 300, 170, FADE).go('hal', 0, 80, 360, FADE)
    return split(s, 600, 920)
  },
  cancel(s) {
    const { stage, slot } = places()
    s.go('hal', 0, 0, 320, FADE)
    let go = 0
    if (s.at('sl', 0) > 0.5) {
      s.go('by', slot.line.y - slot.box.h / 2 - 34, 0, 230, OUT).go('foot', 0, 0, 180, FADE)
      go = 185
    }
    s.all({ sl: 0, tz: 0, foot: 0 }, go)
    s.all({ bx: stage.box.x, by: stage.box.y, bh: stage.box.h }, go, 780, SETTLE).go('bry', stage.box.ry, go + 80, 760, SETTLE)
    s.all({ bf: 1, bs: 1, bg: 1 }, go + 200, 500, FADE)
    s.go('wg', 0, 0, 900, UNFOLD)
    s.all(lineTo(lineUnder('stage')), go + 30, 720, SETTLE).go('tz', 1, go + 660)
    return Math.max(go + 880, infosIn(s, 'stage', go + 260))
  },
  cover(s) {
    s.all({ tx: 0, tw: places().W }, 0)
    shut(s, 0, 390, 70)
    return 392
  },
  arrive(s) {
    const { box: b } = places().stage
    const slot = stageSlot()
    // Le trait se resserre et devient la fente ; le fond s'en déplie
    calmDown(s, 0)
    s.go('wg', 0, 0, 980, UNFOLD)
    s.all(lineTo(slot), 0, 480, SETTLE)
    s.all(under(b.x, slot.y, b.h), 0)
    s.go('by', b.y, 70, 640, SETTLE).go('bry', b.ry, 330, 700, SETTLE)
    s.go('foot', 0, 330, 220, FADE)
    // La boîte est sortie : le trait file sous « Reprendre »
    s.all({ sl: 0, tz: 0 }, 520)
    s.all({ bf: 1, bs: 1, bg: 1 }, 520, 480, FADE)
    s.all(lineTo(lineUnder('stage')), 520, 640, SETTLE).go('tz', 1, 1120)
    return Math.max(1280, infosIn(s, 'stage', 460))
  },
  leave(s) {
    const { stage, W } = places()
    const b = stage.box
    const slot = stageSlot()
    infosOut(s, 0)
    s.all({ bf: 0, bs: 0, bg: 0 }, 0, 260, FADE)
    s.go('tz', 0, 0).go('ta', 1, 0, 120, FADE).all(lineTo(slot), 0, 420, SETTLE)
    s.go('bry', 0, 0, 400, SETTLE)
    // (le fond se rassemble dans la fente, puis monte et s'élargit AVEC le trait : jamais deux lignes)
    gatherAt(s, slot.x + slot.w / 2, slot.y, slot.w / 2)
    s.go('wg', 1, 0, 560, GATHER)
    s.all({ wx: W / 2, wy: H / 2, ww: W / 2 }, 330, 300, MOVE)
    // La boîte redescend dans la fente, qui monte à sa rencontre et s'élargit
    s.all({ sl: 1, tz: 1 }, 290).go('foot', 1, 290, 140, FADE)
    s.go('by', slot.y + b.h / 2 + 26, 190, 380, SINK)
    s.go('ty', H / 2, 330, 300, MOVE)
    across(s, 330, 300)
    s.all({ ba: 0, sl: 0, foot: 0 }, 632)
    return 634
  },
  reopen(s) {
    return split(s, 0, 800)
  },
  close(s) {
    const { slot, W } = places()
    // La barre du menu bascule : elle devient le trait, d'un bord à l'autre (sinon, il s'ouvre depuis le milieu)
    if (s.at('ta', 0) < 0.5) s.all({ tx: W / 2, tw: 0, ty: H / 2, th: LINE, ta: 1, tg: 1, tb: 0, tz: 1 }, 0)
    s.all({ ty: H / 2, th: LINE }, 60, 280, MOVE).all({ tx: 0, tw: W }, 170, 330, MOVE)
    const touch = 540
    shut(s, 140, touch, 430)
    // La boîte remonte dans la fente : la même image qu'au chargement
    calmDown(s, touch)
    s.all(lineTo(slot.line), touch, 480, SETTLE)
    s.all({ wx: slot.box.x, wy: slot.line.y, ww: slot.line.w / 2 }, touch)
    s.all(under(slot.box.x, slot.line.y, slot.box.h), touch)
    s.go('by', slot.box.y, touch + 90, 560, SETTLE).go('hal', 1, touch + 160, 520, FADE)
    waitIn(s, touch + 420)
    return touch + 760
  },
  home(s) {
    return toShelf(s, 0, true)
  },
  wake(s) {
    const { slot, W } = places()
    // L'écran est noir (le jeu a disparu) : le trait s'allume, la boîte en sort et rentre chez elle
    s.all({ ga: 0, gd: 0, ha: 0, va: 0, wg: 1, wx: W / 2, wy: slot.line.y, ww: slot.line.w / 2 }, 0)
    s.all({ ta: 1, tx: W / 2, tw: 0, ty: slot.line.y, th: LINE, tg: 1.5, tb: 0, tz: 1, tp: -1, tpu: 0 }, 0)
    s.all({ tx: slot.line.x, tw: slot.line.w }, 60, 420, SETTLE).go('tg', 1, 300, 500, FADE)
    s.all(under(slot.box.x, slot.line.y, slot.box.h), 0)
    s.go('by', slot.line.y - slot.box.h / 2 - 34, 200, 520, SETTLE).go('foot', 0, 420, 220, FADE)
    return toShelf(s, 590, false)
  }
}
