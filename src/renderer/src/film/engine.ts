// Le MOTEUR des animations de lancement (« Le trait », « Lever de rideau », « Le titre »).
//
// Toute l'image dépend d'une liste de nombres (P) : la place de la boîte, la largeur du trait, la présence du logo…
// Chaque nombre suit une partition écrite d'avance (`plan`). À une heure donnée, l'image est donc toujours exactement la
// même. C'est ce qui permet au hub et au rideau (deux fenêtres !) de montrer LA MÊME image, et de se passer la main sans
// que ça se voie : la fenêtre qui s'en va donne sa partition à l'autre (`savePlan` / `loadPlan`).
//
// Changer d'avis en plein mouvement : un nombre repart de sa valeur ET DE SA VITESSE du moment (jamais d'arrêt net, puis
// de redémarrage). C'est ce qui fait qu'une animation interrompue reste souple.
import type { FilmPlan } from '@shared/film'

/** Une courbe de mouvement (0 → 1). `id` : de quoi la refaire dans une autre fenêtre (une fonction ne voyage pas). */
export interface Ease {
  (u: number): number
  id?: string
}

const known = new Map<string, Ease>()
/** Garde une courbe sous un nom qui suffit à la refaire. */
function named(id: string, make: () => Ease): Ease {
  let ease = known.get(id)
  if (!ease) {
    ease = make()
    ease.id = id
    known.set(id, ease)
  }
  return ease
}

/** Courbe de Bézier, comme cubic-bezier() en CSS. */
export const bez = (x1: number, y1: number, x2: number, y2: number): Ease =>
  named(`bez:${x1},${y1},${x2},${y2}`, () => {
    const at = (a: number, b: number, t: number): number => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t
    return (u) => {
      if (u <= 0) return 0
      if (u >= 1) return 1
      let lo = 0
      let hi = 1
      let t = u
      for (let i = 0; i < 24; i++) {
        const x = at(x1, x2, t)
        if (Math.abs(x - u) < 1e-5) break
        if (x < u) lo = t
        else hi = t
        t = (lo + hi) / 2
      }
      return at(y1, y2, t)
    }
  })
export const lin: Ease = named('lin', () => (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u))
/** Ressort sans rebond (celui de l'étagère) : part de l'arrêt, prend vite de l'élan, se pose doucement. */
export const settle = (k: number): Ease =>
  named(`settle:${k}`, () => {
    const end = 1 - (1 + k) * Math.exp(-k)
    return (u) => (u >= 1 ? 1 : u <= 0 ? 0 : (1 - (1 + k * u) * Math.exp(-k * u)) / end)
  })

/** Refait une courbe à partir de son nom. */
function easeOf(id: string): Ease {
  const [kind, list = ''] = id.split(':')
  const v = list.split(',').map(Number)
  if (kind === 'bez') return bez(v[0], v[1], v[2], v[3])
  if (kind === 'settle') return settle(v[0])
  return lin
}

export const SETTLE = settle(7)
/** Fondu : doux au début et à la fin. */
export const FADE = bez(0.4, 0, 0.6, 1)
/** Arrivée : vif, puis se pose. */
export const OUT = bez(0.22, 0.8, 0.3, 1)
/** Départ : de l'arrêt, puis accélère. */
export const IN = bez(0.5, 0, 0.9, 0.5)
/** Aller d'une place visible à une autre. */
export const MOVE = bez(0.55, 0, 0.12, 1)
/** L'ouverture d'un rideau : un départ qui se voit tout de suite, puis une longue fin très douce. */
export const OPEN = bez(0.56, 0.03, 0.16, 1)

export interface Segment {
  start: number
  ms: number
  from: number
  to: number
  ease: Ease
  /** Vitesse au départ (par ms), pour reprendre un mouvement en cours sans à-coup. */
  v0: number
}
/** Temps mis pour oublier l'élan d'avant (ms). */
const MEMORY = 95

/** La valeur de chaque nombre, à l'heure du moment. */
export const P: Record<string, number> = {}
const parts: Record<string, Segment[]> = {}

function valueOf(seg: Segment, t: number): number {
  const since = t - seg.start
  if (since < 0) return seg.from
  const u = seg.ms > 0 ? Math.min(1, since / seg.ms) : 1
  // (l'élan d'avant s'éteint, et il n'en reste rien à l'arrivée)
  const drift = seg.v0 ? seg.v0 * since * Math.exp(-since / MEMORY) * (1 - u) * (1 - u) : 0
  return seg.from + (seg.to - seg.from) * seg.ease(u) + drift
}
function segAt(name: string, t: number): Segment {
  const list = parts[name]
  let found = list[0]
  for (const seg of list) if (seg.start <= t) found = seg
  return found
}
export const valueAt = (name: string, t: number): number => valueOf(segAt(name, t), t)

/** Pose un nombre directement, sans mouvement (et oublie tout ce qui était prévu pour lui). */
export function put(name: string, value: number): void {
  parts[name] = [{ start: -Infinity, ms: 0, from: value, to: value, ease: lin, v0: 0 }]
  P[name] = value
}
/** Une nouvelle partition commence à `t` : ce qui était prévu après est oublié, ce qui bouge continue. */
export function cutAt(t: number): void {
  for (const name in parts) parts[name] = [segAt(name, t)]
}
/** À `start`, le nombre part vers `value` en `ms`. */
export function plan(name: string, value: number, start: number, ms: number, ease: Ease = SETTLE): void {
  if (!parts[name]) throw new Error(`Nombre inconnu : ${name}`)
  const from = valueAt(name, start)
  // (la vitesse du mouvement en cours, pas celle d'une valeur posée d'un coup)
  const going = segAt(name, start)
  let v0 = ms > 0 && going.ms > 0 && start - going.start > 2 ? (from - valueOf(going, start - 2)) / 2 : 0
  // (la courbe a peut-être déjà son propre élan au départ : on n'ajoute que ce qui manque)
  if (Math.abs(v0) > 1e-5) v0 -= ((value - from) * ease(Math.min(1, 2 / ms))) / 2
  if (Math.abs(v0) < 1e-5 || !Number.isFinite(v0)) v0 = 0
  const list = parts[name].filter((seg) => seg.start < start)
  if (list.length === 0) list.push({ start: -Infinity, ms: 0, from, to: from, ease: lin, v0: 0 })
  list.push({ start, ms, from, to: value, ease, v0 })
  parts[name] = list
}
/**
 * À l'heure `t`, un nombre doit maintenant finir ailleurs. Il garde ses temps : pas encore parti, il ira droit à la nouvelle
 * valeur ; en route ou déjà arrivé, il repart d'où il est, en `ms`.
 */
export function aim(name: string, value: number, t: number, ms: number): void {
  const list = parts[name]
  const last = list[list.length - 1]
  if (last.start <= t) return plan(name, value, t, ms)
  const next = list.findIndex((seg) => seg.start > t)
  // (il sera d'abord posé quelque part d'un coup, puis bougera : tout est décalé. Sinon, seule son arrivée change)
  const off = list[next].ms === 0 ? value - last.to : 0
  parts[name] = list.map((seg, i) => (i < next ? seg : { ...seg, from: seg.from + off, to: seg === last ? value : seg.to + off }))
}
/** Garde la partition telle qu'elle est. Rend de quoi y revenir, si ce qu'on écrit ensuite ne va pas. */
export function keepPlan(): () => void {
  const kept = { ...parts }
  return () => void Object.assign(parts, kept)
}
/** Calcule tous les nombres à l'heure `t`. */
export function evaluate(t: number): void {
  for (const name in parts) P[name] = valueAt(name, t)
}
/** La partition d'un nombre. */
export const segments = (name: string): readonly Segment[] => parts[name]

/** Une partition qui voyage d'une fenêtre à l'autre. */
type SavedPlan = FilmPlan

/** La partition en cours (à partir de l'heure `t`), pour l'autre fenêtre. */
export function savePlan(t: number): SavedPlan {
  const saved: SavedPlan = {}
  for (const name in parts) {
    const current = segAt(name, t)
    saved[name] = parts[name]
      .filter((seg) => seg === current || seg.start > t)
      .map((seg) => [seg.start === -Infinity ? null : seg.start, seg.ms, seg.from, seg.to, seg.ease.id ?? 'lin', seg.v0])
  }
  return saved
}
/** Reprend la partition d'une autre fenêtre. */
export function loadPlan(saved: SavedPlan): void {
  for (const name in saved) {
    if (saved[name].length === 0) continue
    parts[name] = saved[name].map(([start, ms, from, to, ease, v0]) => ({ start: start ?? -Infinity, ms, from, to, ease: easeOf(ease), v0 }))
  }
}
