// « LE TITRE ». Comme au cinéma : tout s'éteint, le nom du jeu s'avance seul dans le noir. Quand le jeu est prêt, ses
// lettres deviennent des fenêtres sur le jeu, et on y entre à travers l'une d'elles.
import { boxOut, infosIn, infosOut, nameWaits, SINK_MS, swapping, topIn, waitIn } from '../common'
import { bez, FADE, IN, lin, OUT, SETTLE } from '../engine'
import { pre } from '../passage'
import { hub, LINE, lineUnder, places, type Line } from '../places'
import { infosAt, lineTo, type Score } from '../score'
import type { StyleScenes } from './types'

/** On entre dans la lettre : un départ lent, puis de plus en plus vite. */
const ENTER = bez(0.52, 0, 0.82, 0.56)
/** On en ressort : le noir arrive de loin, très vite, et se pose doucement autour des lettres. */
const LEAVE = bez(0.12, 0.6, 0.2, 1)
/** La boîte sort de l'écran par la gauche. */
const OFF = -320

const titleAt = (): Record<string, number> => {
  const { title } = places()
  return { lx: title.x, ly: title.y, ls: title.grow }
}
const stageAt = (): Record<string, number> => {
  const { lx, ly, ls } = infosAt('stage')
  return { lx, ly, ls }
}
/** La boîte s'en va (`gone` : tout est noir, elle aussi ; la pénombre des mots s'en va dessous), ou revient. */
function boxLeaves(s: Score, dark: number, gone: number): void {
  // (la lumière s'éteint aussi sur elle : elle ne devient jamais transparente)
  s.all({ bf: 0, bs: 0, bg: 0 }, 0, Math.min(260, dark), FADE)
  s.go('bx', OFF, 0, 560, IN).go('bd', 1, 40, dark, FADE).all({ ba: 0, bd: 0, sh: 0 }, gone)
}
function boxComes(s: Score, at: number): void {
  const { stage } = places()
  const b = stage.box
  if (s.at('ba', at) < 0.02) s.all({ bk: 1, bx: OFF, by: b.y, bh: b.h, bry: b.ry, ba: 1, bf: 0, bs: 0, bg: 0, sl: 0, bd: 0.9 }, at)
  s.all({ bx: b.x, by: b.y, bh: b.h, bry: b.ry }, at, 780, SETTLE)
  s.go('bd', 0, at + 60, 460, FADE).all({ bf: 1, bs: 1, bg: 1 }, at + 260, 460, FADE)
}
function lineFrom(s: Score, at: number, l: Line): void {
  s.all({ ...lineTo({ x: l.x + l.w / 2, w: 0, y: l.y }), th: LINE, tp: -1, tz: 1, tg: 1, tb: 0, ta: 1 }, at)
  s.all({ tx: l.x, tw: l.w }, at, 480, OUT)
}
function lineGone(s: Score, ms = 230): void {
  s.all({ tx: s.at('tx', 0) + s.at('tw', 0) / 2, tw: 0 }, 0, ms, SETTLE).go('ta', 0, ms + 5)
}

/** La pénombre des mots est là avant que la lumière revienne : le fond réapparaît tel qu'il restera. */
const shadeBack = (s: Score): void => void s.go('sh', 1, 0, s.at('vb', 0) > 0.98 ? 0 : 260, FADE)

/** Les lettres deviennent des fenêtres, et on passe à travers l'une d'elles. */
function enter(s: Score, at: number, light: number, ms: number): number {
  s.all({ ga: 1, gd: 0 }, at)
  s.go('vw', 1, at, light, FADE)
  s.go('vz', 1, at + light * 0.3, ms, ENTER)
  const end = at + light * 0.3 + ms
  s.all({ la: 0 }, end)
  return end + 2
}
/** Le noir se referme autour des lettres, puis elles reprennent leurs couleurs. */
function shut(s: Score, at: number, ms: number, light: number, where: Record<string, number>): number {
  if (s.at('vz', at) > 0.995) s.all({ ...where, la: 1, vt: 1, vb: 1, vw: 1, vz: 1 }, at)
  else s.all({ la: 1 }, at).all(where, at, ms, SETTLE)
  s.go('vz', 0, at, ms, LEAVE)
  const from = at + ms * 0.6
  s.go('vw', 0, from, light, FADE)
  s.all({ ga: 0, gd: 0 }, from + light)
  return Math.max(at + ms, from + light) + 2
}

export const title: StyleScenes = {
  launch(s) {
    s.go('bk', 1, 0)
    // Tout s'éteint, sauf le nom du jeu : il s'avance jusqu'au milieu
    s.go('vt', 1, 0, 110, lin).go('la', 1, 0, 200, FADE)
    infosOut(s, 0, true, true)
    lineGone(s)
    boxLeaves(s, 520, 565)
    s.go('vb', 1, 40, 520, FADE)
    const late = nameWaits(s)
    s.all(titleAt(), 70 + late, 960 - late, SETTLE)
    return 1035
  },
  open(s) {
    return enter(s, 60, 520, 900)
  },
  cancel(s) {
    // (annulé à peine parti : la boîte et le nom du jeu finissent de changer de place, dans le bon ordre)
    if (swapping(s)) return pre(s)
    s.all(stageAt(), 0, 820, SETTLE)
    shadeBack(s)
    s.go('vb', 0, 60, 520, FADE)
    boxComes(s, 40)
    lineFrom(s, 400, lineUnder('stage'))
    const end = infosIn(s, 'stage', 340, true)
    s.go('vt', 0, 600, 200, lin)
    return Math.max(950, end)
  },
  cover(s) {
    // Le noir se referme autour du nom du jeu, déjà à sa place de l'avant-lancement
    return shut(s, 0, 560, 300, stageAt())
  },
  arrive(s) {
    shadeBack(s)
    s.go('vb', 0, 0, 460, FADE)
    boxComes(s, 0)
    lineFrom(s, 200, lineUnder('stage'))
    const end = infosIn(s, 'stage', 140, true)
    s.go('vt', 0, 480, 200, lin)
    return Math.max(790, end)
  },
  leave(s) {
    // (demandé du carrousel : les autres cartes finissent de sortir avant que tout s'éteigne)
    const late = s.at('oth', 0) < 0.99 ? 180 : 0
    s.go('vt', 1, 0, 90, lin)
    infosOut(s, 0, true, true)
    s.go('ta', 0, 0, 130, FADE)
    s.go('vb', 1, late, 240, FADE)
    boxLeaves(s, 220 + late, 266 + late)
    return 270 + late
  },
  reopen(s) {
    return enter(s, 0, 340, 640)
  },
  close(s) {
    // (la barre du menu s'efface ; elle redevient le trait, prêt pour la suite)
    s.go('ta', 0, 0, 130, FADE).all({ th: LINE, tp: -1, tb: 0, tg: 1, tz: 1 }, 135)
    if (s.at('ga', 0) < 0.5) {
      // Noir (le jeu a déjà disparu) : son nom s'allume, seul
      s.all({ ...titleAt(), vt: 1, vb: 1, vw: 0, vz: 0, tpu: 0, la: 0, va: 0 }, 0).go('la', 1, 60, 360, FADE)
      waitIn(s, 420)
      return 440
    }
    // Le noir se referme autour du titre : le jeu ne se voit plus que dans ses lettres, puis plus du tout
    const end = shut(s, 120, 640, 420, titleAt())
    waitIn(s, end + 20)
    return end
  },
  home(s) {
    // Le nom va se ranger à côté de l'étagère, qui revient avec la boîte
    nameHome(s, 0)
    s.go('vb', 0, 60, 560, FADE)
    ownName(s, 40, 520)
    s.all(boxOut(), 0)
    s.go('by', hub.box.y, 0, 820, SETTLE).all({ bf: 1, bs: 1 }, 460, 440, FADE)
    s.go('oth', 0, 90, SINK_MS, lin)
    lineFrom(s, 480, lineUnder('hub'))
    const end = Math.max(1050, infosIn(s, 'hub', 430, true) + 5)
    topIn(s, 480)
    s.go('bk', 0, end)
    return end + 10
  },
  wake(s) {
    // Noir (le jeu a disparu) : son nom s'allume, puis va se ranger pendant que l'étagère revient
    s.all({ ga: 0, gd: 0, ta: 0, va: 0, vt: 1, vb: 1, vw: 0, vz: 0, tpu: 0, tp: -1, ...titleAt(), la: 0 }, 0)
    s.go('la', 1, 30, 240, FADE)
    nameHome(s, 200)
    s.go('vb', 0, 240, 520, FADE)
    ownName(s, 240, 720)
    s.all(boxOut(), 0)
    s.go('by', hub.box.y, 180, 820, SETTLE).all({ bf: 1, bs: 1 }, 620, 440, FADE)
    s.go('oth', 0, 260, SINK_MS, lin)
    lineFrom(s, 640, lineUnder('hub'))
    const end = Math.max(1220, infosIn(s, 'hub', 600, true) + 5)
    topIn(s, 640)
    s.go('bk', 0, end)
    return end + 10
  }
}
/**
 * Le voile rend le nom à la page, une fois arrivé (`late`). Carrousel au milieu : dès le départ (`soon`), car ce nom se pose sur
 * la boîte, et le voile est derrière elle.
 */
const ownName = (s: Score, soon: number, late: number): void => void (hub.over ? s.go('vt', 0, soon, 140, lin) : s.go('vt', 0, late, 200, lin))
/** Le nom du jeu rejoint sa place du hub : il descend d'abord, et ne se glisse près de la boîte qu'une fois qu'elle est passée. */
function nameHome(s: Score, at: number): void {
  const { lx, ly, ls } = infosAt('hub')
  s.all({ ly, ls }, at, 860, SETTLE).go('lx', lx, at + 160, 860, SETTLE)
}
