// Les mouvements du menu en jeu : des RESSORTS, et une seule boucle d'images qui les fait avancer.
//
// Pourquoi des ressorts plutôt que des transitions CSS ? Dans ce menu, on change d'avis en plein mouvement (on ferme
// le volet pendant qu'il s'ouvre, on passe vite d'une ligne à l'autre). Un ressort repart toujours de là où il est, avec
// sa vitesse : jamais d'à-coup. Une transition CSS, elle, repart à l'arrêt.
//
// Règle : React dessine QUOI montrer (textes, icônes, ce qui est choisi) ; OÙ ça se trouve est écrit ici, à chaque
// image, directement dans le style des éléments (setStyle), sans redessiner React 60 fois par seconde.
import { useEffect, useRef } from 'react'

export const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v))
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t
/** Passage doux de 0 à 1 quand x va de a à b. */
export const ease = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** Un ressort qui se pose sans jamais dépasser. `speed` : plus grand = plus vif. */
export class Spring {
  velocity = 0
  target: number
  constructor(
    public value: number,
    public speed = 13
  ) {
    this.target = value
  }
  /** Où aller, à partir de maintenant. */
  to(target: number): this {
    this.target = target
    return this
  }
  /** Y être tout de suite, sans mouvement. */
  jump(value: number): this {
    this.value = this.target = value
    this.velocity = 0
    return this
  }
  step(dt: number): number {
    if (this.value === this.target && this.velocity === 0) return this.value
    const w = this.speed
    const c = this.velocity + w * (this.value - this.target)
    const decay = Math.exp(-w * dt)
    this.value = this.target + (this.value - this.target + c * dt) * decay
    this.velocity = (this.velocity - w * c * dt) * decay
    // (arrivé, à un cheveu près : il s'arrête pour de bon)
    if (Math.abs(this.value - this.target) < 0.0005 && Math.abs(this.velocity) < 0.01) this.jump(this.target)
    return this.value
  }
}

/** Le temps de la sortie du menu (s) : en jeu, puis par-dessus le hub. Un peu moins que ce que le main attend
 * (MENU_EXIT_MS et MENU_HUB_EXIT_MS, main/gameOverlay.ts) : son message met une image ou deux à arriver. */
export const EXIT_SECONDS = 0.23
export const HUB_EXIT_SECONDS = 0.38

/**
 * L'entrée et la sortie d'un panneau (0 : dehors, 1 : là). Il entre comme un ressort. Il SORT en un temps compté : il part
 * doucement, accélère, et il n'en reste rien à l'heure dite. (Un ressort traîne à la fin : une bande restait au bord de
 * l'écran quand le jeu reprenait.)
 */
export class Door {
  value = 0
  private spring: Spring
  private from = 0
  /** Depuis quand il sort (s) ; null : il entre, ou il est là. */
  private leaving: number | null = null
  /** `speed` : la vitesse d'entrée ; `out` : le temps de la sortie (s). */
  constructor(
    speed: number,
    private out: number
  ) {
    this.spring = new Spring(0, speed)
  }
  step(open: boolean, dt: number): number {
    if (open) {
      if (this.leaving !== null) this.spring.jump(this.value)
      this.leaving = null
      return (this.value = this.spring.to(1).step(dt))
    }
    if (this.leaving === null) {
      this.leaving = 0
      this.from = this.value
    }
    this.leaving += dt
    const t = clamp(this.leaving / this.out)
    return (this.value = this.from * (1 - t * t * (1.7 - 0.7 * t)))
  }
}

/** La même courbe, pour les animations de la page (element.animate) : départ vif, arrivée très douce. */
export const GLIDE = `linear(${Array.from({ length: 33 }, (_, i) => {
  const t = (i / 32) * 8.6
  return i === 32 ? '1' : (1 - (1 + t) * Math.exp(-t)).toFixed(4)
}).join(',')})`

/** Ce qui a déjà été écrit dans chaque élément. */
const written = new WeakMap<Element, Record<string, string>>()
/** N'écrit un style que s'il a changé : le navigateur n'a rien à refaire pour ce qui ne bouge pas. */
export function setStyle(node: HTMLElement | SVGElement | null, name: string, value: string): void {
  if (!node) return
  let seen = written.get(node)
  if (!seen) written.set(node, (seen = {}))
  if (seen[name] === value) return
  seen[name] = value
  node.style.setProperty(name, value)
}

type Tick = (dt: number, now: number) => void
const ticks = new Set<Tick>()
let frame = 0
let last = 0

function loop(now: number): void {
  // (une image en retard ne fait pas sauter les choses : au plus 1/20 de seconde d'un coup)
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
  last = now
  for (const tick of [...ticks]) tick(dt, now)
  frame = ticks.size > 0 ? requestAnimationFrame(loop) : 0
}

/** Appelle `tick` à chaque image tant que le composant est affiché (une seule boucle pour tout le menu). */
export function useFrame(tick: Tick): void {
  const latest = useRef(tick)
  latest.current = tick
  useEffect(() => {
    const run: Tick = (dt, now) => latest.current(dt, now)
    ticks.add(run)
    if (!frame) {
      last = performance.now()
      frame = requestAnimationFrame(loop)
    }
    return () => {
      ticks.delete(run)
    }
  }, [])
}
