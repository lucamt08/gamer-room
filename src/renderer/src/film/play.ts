// JOUER une scène à partir de ce qui est à l'écran, même en plein mouvement.
import type { StageStyle } from '@shared/launchAnimations'
import { SINK_MS } from './common'
import { aim, cutAt, evaluate, FADE, lin, P, plan, segments, SETTLE } from './engine'
import { matters, rest } from './rest'
import { size } from './places'
import { Score } from './score'
import { AFTER, write, type SceneName } from './styles'
import type { State } from './places'

/** Ces nombres-là valent une chose ou une autre, jamais entre les deux : ils changent quand plus rien ne bouge. */
const SWITCHES = new Set(['vz', 'bk', 'tz', 'iz', 'sal', 'sx', 'sy', 'ha', 'ho', 'hy', 'att', 'ga', 'sl', 'tp', 'th', 'wx', 'wy', 'ww'])
/** Ceux-ci sont des présences (0 → 1) : ce qui part s'en va d'abord, ce qui revient attend que sa place soit libre. */
const FADES = new Set(['vb', 'vt', 'vw', 'la', 'fa', 'pa', 'ta', 'ba', 'top', 'bf', 'bg', 'bs', 'ca', 'inf', 'sh', 'sa', 'can', 'foot', 'hal', 'va', 'gd', 'he', 'tb', 'cs', 'tg', 'tpu', 'bd'])

/**
 * LE FILET. Une scène est écrite en partant d'une image posée. Quand le joueur change d'avis en plein mouvement, ce dont
 * la nouvelle scène ne parle pas (un logo pas encore revenu, une lueur pas encore éteinte…) rentre à sa place tout seul.
 */
function comeHome(state: State, style: StageStyle, t: number, length: number, before: Map<string, unknown>): void {
  const home = rest(state, style)
  for (const name of matters(home)) {
    const list = segments(name)
    const last = list[list.length - 1]
    if (last !== before.get(name) || Math.abs(last.to - home[name]) < 1e-3) continue
    if (SWITCHES.has(name)) plan(name, home[name], t + length, 0)
    else if (name === 'oth') plan(name, home[name], t, SINK_MS, lin)
    else if (!FADES.has(name)) plan(name, home[name], t, Math.min(length, 640), SETTLE)
    else if (home[name] > P[name]) plan(name, home[name], t + Math.min(240, length * 0.4), Math.min(length * 0.6, 340), FADE)
    else plan(name, home[name], t, Math.min(length, 190), FADE)
  }
}

/**
 * Joue une scène à partir de l'heure `t`. Rend sa durée (ms). `playing` : une partie est en cours.
 */
export function play(scene: SceneName, style: StageStyle, t: number, playing: boolean): number {
  evaluate(t)
  cutAt(t)
  const before = new Map(Object.keys(P).map((name) => [name, segments(name)[segments(name).length - 1]]))
  const length = write(scene, style, new Score(t, playing))
  comeHome(AFTER[scene], style, t, length, before)
  // (un téléchargement en cours a sa propre ligne sous le mot : à l'arrivée, le trait lui laisse la place)
  if (size.gauge && rest(AFTER[scene], style).ta === 0 && segments('ta')[segments('ta').length - 1].to > 0) plan('ta', 0, t + length - 160, 160, FADE)
  return length
}

/**
 * Les places ont changé en route (un autre jeu est choisi, un téléchargement avance, la fenêtre change de taille…) : la scène
 * garde ses temps, et finit aux nouvelles places. Rend l'heure où tout est fini.
 */
export function aimAt(state: State, style: StageStyle, focus: number, t: number, end: number): number {
  const home = rest(state, style, focus)
  const left = Math.max(end - t, 260)
  for (const name of matters(home)) {
    const list = segments(name)
    if (Math.abs(list[list.length - 1].to - home[name]) < 1e-3) continue
    // (de toutes les présences, une seule dépend du jeu : le trait, qui laisse sa place à la ligne d'un téléchargement)
    if (name === 'ta') plan(name, home.ta, t + left - 160, 160, FADE)
    else if (name !== 'oth' && !SWITCHES.has(name) && !FADES.has(name)) aim(name, home[name], t, left)
  }
  return t + left
}
