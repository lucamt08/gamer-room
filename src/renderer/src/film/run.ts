// L'ANIMATION EN COURS dans cette fenêtre (le hub, ou le rideau) : quelle scène se joue, et qui redessine à chaque image.
//
// Trois dessins avancent ensemble : la page (le trait, le logo…), l'étagère 3D (la boîte) et le fond animé. Chacun a sa
// propre boucle. Le premier qui passe dans une image calcule les nombres pour les trois (`tick`) : sans ça, la boîte et le
// trait seraient parfois décalés d'une image, et ça se verrait.
import type { FilmPlan } from '@shared/film'
import type { StageStyle } from '@shared/launchAnimations'
import { filmNow, frameTime, syncClock } from './clock'
import { evaluate, loadPlan, savePlan } from './engine'
import { aimAt, play } from './play'
import type { State } from './places'
import { pose } from './rest'
import { AFTER, type SceneName } from './styles'

export const film = {
  /** L'animation tient l'image : le hub ne place plus rien lui-même. */
  on: false,
  style: 'line' as StageStyle,
  /** L'état posé, ou celui où mène la scène en cours. */
  state: 'hub' as State,
  scene: null as SceneName | null,
  /** L'heure où la scène en cours finit. */
  end: 0,
  /** Le jeu dont la boîte est mise en scène (son numéro). */
  gameId: ''
}

type Painter = (t: number) => void
const painters = new Set<Painter>()
/** Appelle `paint` à chaque image, tant qu'une animation tient l'image. Rend de quoi arrêter. */
export function onFilmFrame(paint: Painter): () => void {
  painters.add(paint)
  return () => painters.delete(paint)
}

const starters = new Set<() => void>()
/** Appelle `wake` quand une animation commence (le fond animé, même fixe, doit se redessiner). */
export function onFilmStart(wake: () => void): () => void {
  starters.add(wake)
  return () => starters.delete(wake)
}

let frame = 0
let stamp = -1
/** Calcule les nombres de cette image, une seule fois, pour tous ceux qui dessinent. */
export function tick(timestamp: number): void {
  if (!film.on || timestamp === stamp) return
  stamp = timestamp
  evaluate(frameTime(timestamp))
}
/** Redessine tout de suite (ex. : une image posée d'un coup, avant que la fenêtre se montre). */
export function paintNow(t = filmNow()): void {
  evaluate(t)
  for (const paint of painters) paint(t)
}

let finished: ((complete: boolean) => void) | null = null
function loop(timestamp: number): void {
  frame = 0
  if (!film.on) return
  tick(timestamp)
  const t = frameTime(timestamp)
  for (const paint of painters) paint(t)
  if (film.scene && t >= film.end) {
    // (l'image d'arrivée vient d'être dessinée)
    film.scene = null
    const tell = finished
    finished = null
    tell?.(true)
  }
  if (film.on && !frame) frame = requestAnimationFrame(loop)
}
function start(): void {
  if (!film.on) {
    film.on = true
    for (const wake of starters) wake()
  }
  if (!frame) frame = requestAnimationFrame(loop)
}

/**
 * Joue une scène à partir de ce qui est à l'écran. Rend vrai à la fin, ou faux si une autre l'a remplacée en route.
 * `playing` : une partie est en cours (« Reprendre »).
 */
export function playScene(scene: SceneName, playing = false): Promise<boolean> {
  finished?.(false)
  finished = null
  if (!film.on) syncClock()
  const t = filmNow()
  film.scene = scene
  film.state = AFTER[scene]
  film.end = t + play(scene, film.style, t, playing)
  start()
  return new Promise((resolve) => (finished = resolve))
}
/** Les places viennent de changer : la scène en cours continue, vers les nouvelles. */
export function aimScene(focus = 0): void {
  if (film.scene) film.end = aimAt(film.state, film.style, focus, filmNow(), film.end)
}
/** Pose un état d'un coup. */
export function poseState(state: State, focus = 0): void {
  finished?.(false)
  finished = null
  if (!film.on) syncClock()
  film.scene = null
  film.state = state
  pose(state, film.style, focus)
  start()
}
/** Ce que l'autre fenêtre doit savoir pour montrer exactement la même image. */
export const givePlan = (): FilmPlan => savePlan(filmNow())
/** Montre l'image de l'autre fenêtre (`state` : l'état où elle en est). */
export function takePlan(state: State, plan: FilmPlan): void {
  finished?.(false)
  finished = null
  syncClock()
  film.scene = null
  film.state = state
  loadPlan(plan)
  start()
}
/** L'animation rend l'image (au hub, ou à personne). */
export function stopFilm(): void {
  finished?.(false)
  finished = null
  film.on = false
  film.scene = null
  film.state = 'hub'
  cancelAnimationFrame(frame)
  frame = 0
}
