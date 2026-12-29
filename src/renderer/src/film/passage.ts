// QUI PASSE D'ABORD. Entre l'étagère et l'avant-lancement, la boîte et les infos du jeu (son logo, « Jouer », la ligne d'infos)
// changent de place ensemble. Une seule règle, quelle que soit la place du carrousel : CELUI QUI A LA VOIE LIBRE PART LE
// PREMIER, et l'autre prend la place qu'il laisse. Ils ne passent jamais l'un derrière l'autre.
//
//  - Carrousel à gauche (en bas ou en haut) : la boîte et les infos vont toutes les deux vers la droite. Les infos sont devant :
//    elles partent, la boîte suit. Au retour, la boîte est devant.
//  - Carrousel au milieu, en bas ou en haut : elles échangent leurs côtés. Chacune reste d'abord sur son étage et glisse sur le
//    côté (les infos d'un côté de l'écran, la boîte de l'autre), puis elles se rejoignent, comme une porte qui tourne.
//  - Carrousel au milieu, en grand : la boîte est à la place des infos. Elle s'écarte, elles montent à côté d'elle. Au retour,
//    elles descendent d'abord, et elle revient au-dessus d'elles.
//
// Les AUTRES cartes suivent la même idée (box.ts) : elles sortent du côté où il n'y a pas les infos, et s'écartent avec la boîte.
//
// Les temps ci-dessous sont ceux qui sont beaux. Une grande jaquette, un long logo, un écran étroit ou un joueur qui change
// d'avis en route peuvent quand même les faire se toucher : on le CALCULE avant de partir (`touches`), et celui qui suit attend
// juste ce qu'il faut (`fit`). Maquette qui a servi à choisir : maquettes/places-du-carrousel.
import { SINK_MS, topIn } from './common'
import { FADE, IN, keepPlan, lin, SETTLE } from './engine'
import { LINE, hub, lineUnder, places, size } from './places'
import { infosAt, lineTo, type Score } from './score'

/** Les départs (ms) : la boîte (b) et les infos (w), sur le côté (x) et en hauteur (y). Et combien de temps chacune voyage. */
interface Way {
  bx: number
  by: number
  wx: number
  wy: number
  box: number
  words: number
  /** Sur le côté, quand c'est plus vif qu'en hauteur. */
  boxX?: number
  wordsX?: number
}
/** Les infos et la boîte vont du même côté, échangent leurs côtés, ou les infos sont sous la boîte. */
type Move = 'beside' | 'across' | 'under'

/** Où sont les infos par rapport à la boîte, dans le hub : ça décide de qui passe d'abord. */
function moveOf(): Move {
  if (places().stage.box.x > hub.box.x) return 'beside'
  return hub.play.x + size.play < hub.box.x - hub.box.h / 3 ? 'across' : 'under'
}

/**
 * Les façons d'y aller. `more` : ce qu'il faut attendre en plus pour que rien ne se touche (ms). S'il y en a deux, la première
 * est la plus belle : les infos vont droit à leur place. La seconde est pour un nom très long, ou un écran pas très large, où
 * elles dépassent sous la boîte : elles glissent d'abord sur le côté pendant que la boîte s'écarte, PUIS elles montent (au
 * retour, elles descendent, PUIS tout glisse ensemble).
 */
type Ways = Record<Move, Array<(more: number) => Way>>
const IN_WAYS: Ways = {
  beside: [(more) => ({ wx: 0, wy: more, bx: 130 + more / 2, by: 130 + more / 2, box: 860, words: 820 - more / 2 })],
  across: [(more) => ({ wx: 0, wy: 40 + more, bx: 70, by: 110 + more, box: 760 - more * 0.15, words: 720 - more * 0.15 })],
  under: [
    (more) => ({ bx: 0, by: more, wx: more, wy: more, box: 740, boxX: 680, words: 740 }),
    (more) => ({ bx: 0, by: more, wx: 0, wy: more, box: 700, boxX: 640, words: 720, wordsX: 640 })
  ]
}
const OUT_WAYS: Ways = {
  beside: [(more) => ({ bx: 0, by: 0, wx: 165 + more, wy: 165, box: 770, words: 800 - more / 2 })],
  across: [(more) => ({ by: 0, wy: 0, bx: more, wx: more, box: 720 - more * 0.12, words: 700 - more * 0.12 })],
  under: [
    (more) => ({ wx: 0, wy: 0, bx: more, by: 0, box: 740, words: 660 }),
    (more) => ({ wx: more, wy: 0, bx: more, by: 0, box: 700, words: 580, wordsX: 640 })
  ]
}
/** L'air à garder entre la boîte et les infos (à côté l'une de l'autre, elles se suivent de près : c'est ce qui est joli). */
const AIR: Record<Move, number> = { beside: 4, across: 26, under: 26 }
/** Le retard entre le logo, « Jouer » et la ligne d'infos (ms). */
const ROW_MS = { stage: 24, hub: 20 }
/** L'attente en plus : à combien près on la cherche, et la plus longue (ms). */
const STEP = 20
const MOST = 520

type Area = [left: number, top: number, right: number, bottom: number]
function boxAt(s: Score, at: number): Area {
  const [x, y, half] = [s.at('bx', at), s.at('by', at), s.at('bh', at) / 2]
  return [x - (half * 2) / 3, y - half, x + (half * 2) / 3, y + half]
}
/** Le logo, « Jouer » (et son trait), la ligne d'infos : leur place quand leur coin est là. */
const rowsFrom = (logo: [number, number], play: [number, number], facts: [number, number], grow: number): Area[] => [
  [logo[0], logo[1], logo[0] + size.logoW * grow, logo[1] + size.logoH * grow],
  [play[0], play[1], play[0] + size.play, play[1] + size.drop + LINE],
  [facts[0], facts[1], facts[0] + size.factsW, facts[1] + size.factsH]
]
const rowsAt = (s: Score, at: number): Area[] =>
  rowsFrom([s.at('lx', at), s.at('ly', at)], [s.at('px', at), s.at('py', at)], [s.at('fx', at), s.at('fy', at)], s.at('ls', at))
/** De combien ces deux-là se mordent, en hauteur. Négatif : l'air entre eux. */
const bite = (a: Area, b: Area): number => Math.min(a[3] - b[1], b[3] - a[1])

/**
 * De combien la boîte et les infos se touchent, au pire, pendant le trajet qui vient d'être écrit (0 : jamais). `air` : ce qu'on
 * veut entre elles. (Petit écran, carrousel au milieu : le nom du jeu est POSÉ sur le bas de la boîte, dans le hub. Là, c'est
 * voulu. Et s'il est juste au-dessous d'elle, il ne peut pas en être plus loin en route que ça.)
 */
function touches(s: Score, end: number, air: number): number {
  const { box: b, logo, play, facts } = hub
  const home: Area = [b.x - b.h / 3, b.y - b.h / 2, b.x + b.h / 3, b.y + b.h / 2]
  const allowed = rowsFrom([logo.x, logo.y], [play.x, play.y], [facts.x, facts.y], 1).map((row) => {
    const rest = bite(home, row)
    return rest > 0 ? rest + 2 : Math.max(-air, rest / 2)
  })
  let worst = 0
  for (let at = 0; at <= end; at += 10) {
    const box = boxAt(s, at)
    rowsAt(s, at).forEach((row, i) => {
      const wide = Math.min(box[2] - row[0], row[2] - box[0]) + air
      const high = bite(box, row) - allowed[i]
      if (wide > 0 && high > 0) worst = Math.max(worst, Math.min(wide, high))
    })
  }
  return worst
}

/** Écrit le voyage de la boîte et des infos. Rend le moment où chacun est arrivé. */
function travel(s: Score, where: 'hub' | 'stage', move: Move, way: Way): { box: number; words: number } {
  const to = infosAt(where)
  const box = where === 'hub' ? hub.box : places().stage.box
  const { boxX = way.box, wordsX = way.words } = way
  s.go('bx', box.x, way.bx, boxX, SETTLE).all({ by: box.y, bh: box.h }, way.by, way.box, SETTLE)
  if (where === 'stage') s.go('bry', box.ry, way.bx + 120, way.box - 40, SETTLE)
  else s.go('bry', 0, way.bx, 560, SETTLE)
  const logo: Record<string, number> = { lx: to.lx, ly: to.ly, ls: to.ls }
  const play: Record<string, number> = { px: to.px, py: to.py, ...lineTo(lineUnder(where)) }
  const facts: Record<string, number> = { fx: to.fx, fy: to.fy }
  // Les mots en plus de l'avant-lancement font la route avec eux, le temps de s'effacer ou d'arriver : personne ne leur passe
  // dessus. (Carrousel à gauche, ils sont seuls à ce moment-là : ils ne bougent pas)
  if (move !== 'beside') {
    const mine = infosAt('stage')
    Object.assign(logo, { nx: to.lx - mine.lx, ny: to.ly - mine.ly })
    Object.assign(play, { qx: to.px - mine.px, qy: to.py - mine.py })
  }
  const rows = [logo, play, facts]
  // (celui de devant part le premier. Vers le haut : le logo ; vers le bas : les infos. Ils ne se rattrapent jamais)
  if (to.py > s.at('py', 0)) rows.reverse()
  const gap = ROW_MS[where]
  rows.forEach((row, i) => {
    for (const name in row) {
      // (le nom grandit PENDANT qu'il monte : sous la boîte, il se collerait à « Jouer »)
      const high = name.endsWith('y') || name === 'ls'
      s.go(name, row[name], (high ? way.wy : way.wx) + i * gap, high ? way.words : wordsX, SETTLE)
    }
  })
  return {
    box: Math.max(way.bx + boxX, way.by + way.box, where === 'stage' ? way.bx + 80 + way.box : 0),
    words: Math.max(way.wx + wordsX, way.wy + way.words) + 2 * gap
  }
}

/** Écrit le trajet le plus court où rien ne se touche : la première façon qui y arrive, avec la plus petite attente. */
function fit(s: Score, where: 'hub' | 'stage'): { box: number; words: number } {
  const move = moveOf()
  const ways = (where === 'stage' ? IN_WAYS : OUT_WAYS)[move]
  const leave = (way: number, more: number): { box: number; words: number } => travel(s, where, move, ways[way](more))
  /** Ce que donnerait ce trajet. (On l'écrit pour de faux : la partition redevient comme avant.) */
  const worst = (way: number, more: number): number => {
    const undo = keepPlan()
    const { box, words } = leave(way, more)
    const found = touches(s, Math.max(box, words), AIR[move])
    undo()
    return found
  }
  for (let way = 0; way < ways.length; way++) {
    if (worst(way, 0) === 0) return leave(way, 0)
    // (attendre ne suffit pas : l'autre façon)
    if (worst(way, MOST) > 0) continue
    // (on coupe en deux, encore et encore : cinq essais au lieu de vingt-cinq)
    let [no, yes] = [0, MOST]
    while (yes - no > STEP) {
      const half = Math.round((no + yes) / 2 / STEP) * STEP
      if (worst(way, half) === 0) yes = half
      else no = half
    }
    return leave(way, yes)
  }
  // (interrompues en route, elles se touchent parfois déjà : le trajet où elles se séparent le mieux)
  let best = { way: 0, more: 0, touch: Infinity }
  for (let more = 0; more <= MOST; more += STEP * 2) {
    for (let way = 0; way < ways.length; way++) {
      const touch = worst(way, more)
      if (touch < best.touch) best = { way, more, touch }
    }
  }
  return leave(best.way, best.more)
}

/**
 * AVANT-LANCEMENT. Rien n'est remplacé par une copie : la boîte, le logo, les infos et « Jouer » du hub VOYAGENT jusqu'à
 * leur nouvelle place.
 */
export function pre(s: Score): number {
  s.go('bk', 1, 0)
  // 1. Ce qui n'a plus rien à faire là s'en va d'abord
  s.go('top', 0, 0, 220, FADE).go('topY', -16, 0, 300, IN)
  s.go('oth', 1, 0, SINK_MS, lin)
  // (les mots en plus, encore invisibles, attendent à côté du logo et de « Jouer »)
  if (moveOf() !== 'beside' && s.at('inf', 0) < 0.01) {
    const to = infosAt('stage')
    s.all({ nx: s.at('lx', 0) - to.lx, ny: s.at('ly', 0) - to.ly, qx: s.at('px', 0) - to.px, qy: s.at('py', 0) - to.py }, 0)
  }
  // 2. La boîte et les infos échangent leurs places
  const { box, words } = fit(s, 'stage')
  // 3. Ce qui s'ajoute n'arrive que quand sa place est libre
  s.all({ inf: 1, sh: 1 }, words - 328, 430, lin)
  return Math.max(box, words + 102) + 10
}

/** Retour au carrousel : le même trajet, à l'envers. */
export function preOut(s: Score): number {
  s.all({ inf: 0, sh: 0 }, 0, 150, lin)
  const { box, words } = fit(s, 'hub')
  // (effacés : ils rentrent chez eux, pour la prochaine fois)
  s.all({ nx: 0, ny: 0, qx: 0, qy: 0 }, 160)
  s.go('oth', 0, 170, SINK_MS, lin)
  topIn(s, 560)
  // (la grande image de « Lever de rideau », si elle était restée derrière)
  s.go('att', 0, 0).go('ca', 0, 0, 420, FADE).all({ cy: -1, cs: 0 }, 440).go('ca', 1, 450)
  const end = Math.max(1010, box + 5, words)
  s.go('bk', 0, end)
  return end + 10
}
