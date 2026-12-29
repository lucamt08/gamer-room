// Les états POSÉS des animations de lancement : la liste complète des nombres quand rien ne bouge. Une animation doit
// finir EXACTEMENT sur l'un d'eux (vérifié par `checkEnd`) : c'est ce qui garantit que le hub et le rideau montrent la même
// image au moment où ils se passent la main.
import type { StageStyle } from '@shared/launchAnimations'
import { P, put } from './engine'
import { H, LINE, lineUnder, places, scr, size, type Box, type State } from './places'

/** Ce qui est accroché à la grande image monte et descend avec elle (« Lever de rideau »). */
export const liftNow = (): number => P.att * P.cy * H

/** Tous les nombres d'un état posé. `focus` : le mot choisi dans l'avant-lancement. */
export function rest(state: State, style: StageStyle, focus = 0): Record<string, number> {
  const pl = places()
  const { W } = scr
  const under = lineUnder('hub')
  const values: Record<string, number> = {
    // Fond du hub : rassemblement en un trait (« Le trait » : 0 → 1 ; hauteur du trait, son milieu, sa demi-largeur)
    wg: 0, wx: W / 2, wy: H / 2, ww: W / 2,
    // La boîte : mise en scène ou pas, place, hauteur, rotation, présence, flottement, lueur, obscurité, éclat, fente
    bk: 0, bx: pl.hub.box.x, by: pl.hub.box.y, bh: pl.hub.box.h, bry: 0, ba: 1, bf: 1, bg: 1, bd: 0, bs: 1, sl: 0, foot: 0, hal: 0,
    // Les autres cartes : parties (0 → 1)
    oth: 0,
    // Barre du haut et onglets
    top: 1, topY: 0,
    // Logo (ou nom), ligne d'infos, « Jouer », ce que l'avant-lancement ajoute, et la pénombre derrière ces mots
    lx: pl.hub.logo.x, ly: pl.hub.logo.y, ls: 1, la: 1,
    fx: pl.hub.facts.x, fy: pl.hub.facts.y, fa: 1,
    px: pl.hub.play.x, py: pl.hub.play.y, pa: 1,
    inf: 0, sh: 0,
    // Ces mots en plus font la route avec le logo (« Prêt à jouer ») ou avec « Jouer » (« Infos », « Retour ») : de combien ils
    // sont encore loin de leur place
    nx: 0, ny: 0, qx: 0, qy: 0,
    // Le trait : place, largeur, hauteur, épaisseur, présence, lumière, d'un bord à l'autre, avancement (-1 : aucun), attente,
    // devant la boîte
    tx: under.x, ty: under.y, tw: under.w, th: LINE, ta: size.gauge ? 0 : 1, tg: 1, tb: 0, tp: -1, tpu: 0, tz: 1,
    // Le petit texte du chargement (présence, place, aligné à gauche) et les boutons sous lui
    sa: 0, sx: pl.slot.status.x, sy: pl.slot.status.y, sal: 0, can: 0,
    // Le jeu : visible, assombri
    ga: 0, gd: 0,
    // Les deux moitiés noires : ouvertes de…, présentes, où elles se rejoignent, bords éclairés
    ho: 0, ha: 0, hy: H / 2, he: 0,
    // La grande image du jeu : levée (-1) ou baissée (0), sa présence, son voile, ce qui est accroché à elle
    cy: -1, ca: 1, cs: 0, att: 0,
    // Le titre : le voile dessine le logo (à la place de la page), noir autour, lettres devenues des fenêtres, agrandissement
    vt: 0, vb: 0, vw: 0, vz: 0,
    // Voile noir (quand on ne peut pas faire mieux : tout s'éteint, puis se rallume)
    va: 0
  }
  const set = (more: Record<string, number>): void => void Object.assign(values, more)
  const box = (b: Box): void => set({ bk: 1, bx: b.x, by: b.y, bh: b.h, bry: b.ry })
  const away = { bk: 1, oth: 1, top: 0, la: 0, fa: 0, pa: 0, bf: 0, bs: 0 }

  if (state === 'stage' || state === 'back') {
    box(pl.stage.box)
    const l = lineUnder('stage', focus)
    set({
      oth: 1, top: 0, inf: 1, sh: 1,
      lx: pl.stage.x, ly: pl.stage.logo, ls: pl.stage.grow,
      fx: pl.stage.factsX, fy: pl.stage.facts, px: pl.stage.x, py: pl.stage.play,
      tx: l.x, ty: l.y, tw: l.w, ta: size.gauge && focus === 0 ? 0 : 1
    })
    // (« Lever de rideau » : au retour d'une partie, la grande image reste derrière)
    if (state === 'back' && style === 'drape') set({ cy: 0, cs: 1 })
  }
  if (state === 'load') {
    set({ ...away, bg: 0 })
    if (style === 'line') {
      box(pl.slot.box)
      set({ wg: 1, wy: pl.slot.line.y, ww: pl.slot.line.w / 2, sl: 1, foot: 1, hal: 1, ta: 1, tx: pl.slot.line.x, tw: pl.slot.line.w, ty: pl.slot.line.y })
    } else if (style === 'drape') {
      const { logo, line, status, grow } = pl.poster
      box(pl.poster.box)
      set({ cy: 0, att: 1, la: 1, ls: grow, lx: logo.x, ly: logo.y, bg: 1, ta: 1, tx: line.x, tw: line.w, ty: line.y, sal: 1, sx: status.x, sy: status.y })
    } else {
      const { x, y, grow, status } = pl.title
      set({ ba: 0, ta: 0, la: 1, lx: x, ly: y, ls: grow, vt: 1, vb: 1, sx: status.x, sy: status.y })
    }
  }
  if (state === 'still') {
    set(away)
    if (style === 'line') {
      // Noir, et le trait d'un bord à l'autre de l'écran
      set({ ba: 0, bg: 0, wg: 1, ta: 1, tx: 0, tw: W, ty: H / 2, tb: 1, tg: 0 })
    } else if (style === 'drape') {
      // La grande image, avec la boîte et le logo déjà à leur place de l'avant-lancement
      const l = lineUnder('stage')
      box(pl.stage.box)
      set({ cy: 0, cs: 1, la: 1, lx: pl.stage.x, ly: pl.stage.logo, ls: pl.stage.grow, ta: 1, tx: l.x, tw: 0, ty: l.y })
    } else {
      // Noir, et le nom du jeu à sa place de l'avant-lancement
      set({ ba: 0, bg: 0, ta: 0, la: 1, lx: pl.stage.x, ly: pl.stage.logo, ls: pl.stage.grow, vt: 1, vb: 1 })
    }
  }
  if (state === 'game') {
    set({ ...away, ba: 0, ta: 0, ga: 1 })
    if (style === 'line') set({ wg: 1 })
    if (style === 'title') set({ vt: 1, vb: 1, vw: 1, vz: 1 })
  }
  if (state === 'black') set({ ...away, ba: 0, ta: 0, va: 1 })
  return values
}

/** Pose un état d'un coup. */
export function pose(state: State, style: StageStyle, focus = 0): void {
  const values = rest(state, style, focus)
  for (const name in values) put(name, values[name])
}

/** Les nombres qui comptent dans un état posé : la place d'un élément invisible, par exemple, ne compte pas. */
export function matters(values: Record<string, number>): string[] {
  const seen: Array<[boolean, string[]]> = [
    [true, ['ba', 'la', 'fa', 'pa', 'inf', 'ta', 'sa', 'can', 'ga', 'ha', 'va', 'top', 'oth', 'cy', 'foot', 'hal', 'att', 'sl', 'vb', 'vt', 'vw', 'vz', 'nx', 'ny', 'qx', 'qy']],
    [values.ba > 0, ['bk', 'bx', 'by', 'bh', 'bry', 'bf', 'bg', 'bs', 'bd']],
    [values.la > 0, ['lx', 'ly', 'ls']],
    [values.fa > 0, ['fx', 'fy']],
    [values.pa > 0, ['px', 'py']],
    [values.ta > 0, ['tx', 'tw', 'ty', 'tg', 'tb', 'tp', 'tpu', 'tz', 'th']],
    [values.sa > 0, ['sx', 'sy', 'sal']],
    [values.top > 0, ['topY']],
    [values.ga > 0, ['gd']],
    [values.vb < 1, ['sh']],
    [values.ga === 0 && values.cy < 0, ['wg']],
    [values.cy > -1, ['cs', 'ca']]
  ]
  return seen.flatMap(([on, names]) => (on ? names : []))
}

/** Ces nombres-là (lumières du trait, petit texte…) peuvent finir de vivre après la scène, même dans l'autre fenêtre. */
const LIVING = ['foot', 'hal', 'tg', 'tb', 'tpu', 'tp', 'he', 'sa', 'can']
/** Ce qui, à l'écran, ne correspond pas à l'état posé. */
export function gaps(state: State, style: StageStyle, focus = 0): string[] {
  const values = rest(state, style, focus)
  return matters(values)
    .filter((n) => !LIVING.includes(n) && (Math.abs(values[n] - P[n]) > 0.25 || (Math.abs(values[n] - P[n]) > 0.02 && Math.abs(values[n]) <= 1)))
    .map((n) => `${n} ${P[n].toFixed(2)} ≠ ${values[n].toFixed(2)}`)
}
/** En développement : une scène retouchée qui ne finit pas sur son image le dit (ça se verrait au passage d'une fenêtre à l'autre). */
export function checkEnd(state: State, style: StageStyle, focus = 0): void {
  if (!import.meta.env.DEV) return
  const off = gaps(state, style, focus)
  if (off.length) console.warn(`[animation de lancement] ${style} : la scène ne finit pas sur l'image « ${state} » :`, off.join(', '))
}
