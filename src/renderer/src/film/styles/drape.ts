// « LEVER DE RIDEAU ». La grande image du jeu est un rideau de théâtre : elle tombe quand on lance, et se lève sur le jeu,
// avec tout ce qui est accroché à elle (la boîte, le logo, le trait).
import { fromTop, infosIn, infosOut, nameWaits, SINK_MS, swapping, topIn, waitIn } from '../common'
import { bez, FADE, lin, OUT, SETTLE } from '../engine'
import { pre } from '../passage'
import { hub, LINE, lineUnder, places } from '../places'
import { infosAt, lineTo, type Score } from '../score'
import type { StyleScenes } from './types'

/** Le rideau tombe : il prend de la vitesse, puis se pose sans rebond. */
const FALL = bez(0.4, 0.02, 0.16, 1)
/** Il se lève : lourd au départ (c'est un grand rideau), puis file. */
const RISE = bez(0.62, 0, 0.2, 1)

/** La petite affiche en bas à gauche : la boîte, puis (`late` ms après) le logo et le trait. Ils arrivent ensemble. */
function toPoster(s: Score, at: number, ms: number, late: number): void {
  const { poster } = places()
  s.all({ bx: poster.box.x, by: poster.box.y, bh: poster.box.h, bry: 0 }, at, ms, SETTLE)
  s.all({ lx: poster.logo.x, ly: poster.logo.y, ls: poster.grow, ...lineTo(poster.line) }, at + late, ms - late, SETTLE)
}
/** Tout ce qui est accroché au rideau est parti avec lui. */
const gone = { ba: 0, la: 0, ta: 0, att: 0, cs: 0, sa: 0, fa: 0, pa: 0, inf: 0, bf: 0, bs: 0, bg: 1, bk: 1 }

/** La grande image tombe dans le hub, d'où qu'elle soit (elle était peut-être encore en train de se lever). */
function fallAgain(s: Score, at: number, ms: number, veil: number): void {
  if (s.at('cy', 0) < -0.999) s.all({ ca: 1, cs: veil, cy: -0.9999 }, 0)
  else s.go('ca', 1, 0, 200, FADE).go('cs', veil, at, ms, FADE)
  s.go('cy', 0, at, ms, FALL)
}
function rise(s: Score, at: number, ms: number): number {
  s.all({ ga: 1, gd: 0.4, att: 1 }, at)
  s.go('cy', -1, at, ms, RISE).go('gd', 0, at, ms * 0.9, FADE)
  s.all(gone, at + ms)
  return at + ms + 2
}
/** Il redescend devant le jeu, avec ce décor accroché. */
function fall(s: Score, at: number, ms: number, decor: () => void): number {
  // (il se levait encore, avec un décor accroché : il redescend d'où il est, sans en changer)
  if (s.at('cy', at) < -0.999) {
    s.all({ ca: 1, cy: -1 }, at)
    decor()
  }
  s.go('att', 1, at).go('cy', 0, at, ms, FALL).go('gd', 0.5, at, ms * 0.7, FADE)
  s.all({ ga: 0, gd: 0 }, at + ms)
  return at + ms
}

export const drape: StyleScenes = {
  launch(s) {
    s.go('bk', 1, 0)
    infosOut(s, 0, true)
    s.all({ bf: 0, bs: 0 }, 0, 400, FADE)
    // Le rideau peint tombe derrière la boîte, qui rapetisse et va se ranger en bas à gauche
    s.go('att', 0, 0)
    fallAgain(s, 60, 760, 0)
    s.go('la', 1, 0, 200, FADE).go('ta', 1, 0, 200, FADE)
    toPoster(s, 90, 860, nameWaits(s))
    s.go('att', 1, 952)
    return 956
  },
  open(s) {
    s.go('tg', 1.5, 0, 160, OUT)
    const end = rise(s, 170, 960)
    s.go('tg', 1, end)
    return end
  },
  cancel(s) {
    // (annulé à peine parti : la boîte et le nom du jeu finissent de changer de place, dans le bon ordre)
    if (swapping(s)) return pre(s)
    const { stage } = places()
    const b = stage.box
    const to = infosAt('stage')
    s.go('att', 0, 0).go('cy', -1, 40, 620, RISE).go('cs', 0, 700)
    s.all({ bx: b.x, by: b.y, bh: b.h }, 40, 820, SETTLE).go('bry', b.ry, 140, 780, SETTLE)
    s.all({ bf: 1, bs: 1 }, 260, 480, FADE)
    s.all({ lx: to.lx, ly: to.ly, ls: to.ls }, 40, 800, SETTLE)
    s.all(lineTo(lineUnder('stage')), 60, 780, SETTLE)
    return Math.max(960, infosIn(s, 'stage', 360, true))
  },
  cover(s) {
    const { stage } = places()
    const b = stage.box
    const to = infosAt('stage')
    const l = lineUnder('stage')
    // Le décor entier (la grande image, la boîte, le logo) redescend devant le jeu
    const end = fall(s, 0, 640, () => {
      s.go('cs', 1, 0)
      s.all({ bk: 1, bx: b.x, by: b.y, bh: b.h, bry: b.ry, ba: 1, bg: 1, bf: 0, bs: 0, sl: 0, bd: 0 }, 0)
      s.all({ lx: to.lx, ly: to.ly, ls: to.ls, la: 1 }, 0)
      s.all({ ...lineTo({ ...l, w: 0 }), th: LINE, tp: -1, tpu: 0, tz: 1, tg: 1, ta: 1 }, 0)
    })
    s.go('att', 0, end + 2)
    return end + 4
  },
  arrive(s) {
    const l = lineUnder('stage')
    const end = infosIn(s, 'stage', 0, true)
    s.all({ tx: l.x, ty: l.y }, 0).go('tw', l.w, 90, 480, OUT)
    s.all({ bf: 1, bs: 1 }, 120, 480, FADE)
    return Math.max(700, end)
  },
  leave(s) {
    s.all({ inf: 0, sh: 0 }, 0, 120, lin).go('fa', 0, 0, 130, FADE).go('pa', 0, 0, 130, FADE)
    s.all({ bf: 0, bs: 0 }, 0, 160, FADE)
    s.go('tw', 0, 0, 190, SETTLE)
    if (s.at('cy', 0) > -0.001) return 200
    // (l'avant-lancement rouvert depuis le carrousel : la grande image n'est pas là, elle tombe d'abord)
    s.go('att', 0, 0)
    fallAgain(s, 40, 560, 1)
    return 604
  },
  reopen(s) {
    return rise(s, 0, 780)
  },
  close(s) {
    const { poster } = places()
    s.go('ta', 0, 0, 130, FADE)
    // Le rideau tombe avec l'affiche, comme pendant le chargement
    const at = 150
    const end = fall(s, at, 680, () => {
      const { box, logo, line, grow } = poster
      s.go('cs', 0, at)
      s.all({ bk: 1, bx: box.x, by: box.y, bh: box.h, bry: 0, ba: 1, bg: 1, bf: 0, bs: 0, sl: 0, bd: 0 }, at)
      s.all({ lx: logo.x, ly: logo.y, ls: grow, la: 1 }, at)
      s.all({ ...lineTo(line), th: LINE, tp: -1, tpu: 0, tb: 0, tz: 1, tg: 1, ta: 1 }, at)
    })
    waitIn(s, end + 20)
    return end + 130
  },
  home(s) {
    const b = hub.box
    const to = infosAt('hub')
    const l = lineUnder('hub')
    // La grande image s'efface sur le fond du hub ; la boîte n'a qu'un petit pas à faire jusqu'à l'étagère
    s.go('att', 0, 0).go('ca', 0, 0, 640, FADE).all({ cy: -1, cs: 0 }, 650).go('ca', 1, 660)
    // Le logo ne se mélange jamais à elle. Il se range sous l'étagère : la boîte monte la première (elle ne grandit qu'ensuite :
    // plus large, elle le toucherait), et il prend la place qu'elle laisse. Au-dessus : c'est lui qui monte le premier. Posé sur
    // le bas de la boîte : il va droit à sa place, et elle vient se poser derrière lui
    const [boxUp, boxGrows, boxAside, nameUp, nameAside] = hub.over ? [90, 90, 170, 0, 0] : hub.up ? [0, 120, 170, 180, 180] : [90, 90, 90, 0, 130]
    s.go('by', b.y, boxUp, 820, SETTLE).go('bh', b.h, boxGrows, 820, SETTLE).go('bx', b.x, boxAside, 820, SETTLE)
    s.all({ bf: 1, bs: 1 }, 300, 500, FADE)
    s.go('oth', 0, 60, SINK_MS, lin)
    s.go('ly', to.ly, nameUp, 640, SETTLE).all({ lx: to.lx, ls: to.ls }, nameAside, 760, SETTLE)
    s.go('tz', 0, 0).go('ty', l.y, nameUp, 640, SETTLE).all({ tx: l.x, tw: l.w }, nameAside, 760, SETTLE).go('tz', 1, 700)
    const end = Math.max(1000, infosIn(s, 'hub', 330, true) + 5)
    topIn(s, 420)
    s.go('bk', 0, end)
    return end + 10
  },
  wake(s) {
    const b = hub.box
    const l = lineUnder('hub')
    // Noir (le jeu a disparu) : le hub remonte du noir, la boîte arrive avec les autres
    s.all({ ga: 0, gd: 0, va: 1, cy: -1, att: 0, ca: 1, cs: 0, wg: 0 }, 0)
    s.go('va', 0, 60, 460, FADE)
    s.all({ bk: 1, ba: 1, bx: b.x, by: b.y + (fromTop() ? -620 : 620), bh: b.h * 0.9, bry: 0, bg: 1, bf: 1, bs: 1, sl: 0, bd: 0 }, 0)
    s.all({ bx: b.x, by: b.y, bh: b.h }, 90, 840, SETTLE)
    s.go('oth', 0, 170, SINK_MS, lin)
    s.all({ ...lineTo({ ...l, w: 0 }), th: LINE, tp: -1, tpu: 0, tb: 0, tz: 1, tg: 1, ta: 1 }, 0)
    s.go('tw', l.w, 620, 520, OUT)
    const end = Math.max(1140, infosIn(s, 'hub', 470) + 5)
    topIn(s, 560)
    s.go('bk', 0, end)
    return end + 10
  }
}
