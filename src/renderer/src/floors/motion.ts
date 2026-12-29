// Le MOTEUR DES MOUVEMENTS du menu sous le hub (HubFloors.tsx, MenuLine.tsx, Rail.tsx).
//
// Tout y bouge avec des RESSORTS : un ressort repart toujours de là où il est, avec sa vitesse. On peut donc changer
// d'avis en plein mouvement (bas, bas, haut…) sans aucun à-coup. (C'est la même formule que components/wordTabs/
// spring.ts et pages/shopMotion.ts ; ici, il faut en plus UNE seule boucle partagée par tout le menu, et un deuxième
// ressort qui dépasse un tout petit peu sa cible.)
//
// La boucle s'arrête dès que plus rien ne bouge. Pendant un mouvement, c'est la carte graphique qui déplace des dessins
// déjà faits (will-change) ; à l'arrêt, chaque élément est redessiné une fois, bien net à sa place.
import { useEffect, useLayoutEffect, useReducer, useRef } from 'react'

export const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v))
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t
/** Passage doux de 0 à 1 quand x va de a à b. */
export const ease = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** Réglage de Windows « animations réduites » : tout va alors directement à sa place. */
const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
export const isCalm = (): boolean => calm.matches

/** Un ressort qui se pose sans dépasser. `speed` : plus grand = plus vif. */
export class Spring {
  velocity = 0
  target: number
  constructor(
    public value: number,
    public speed = 11,
    protected rest = 0.0004
  ) {
    this.target = value
  }
  to(target: number): void {
    this.target = target
  }
  jump(value: number): void {
    this.value = this.target = value
    this.velocity = 0
  }
  get moving(): boolean {
    return this.value !== this.target || this.velocity !== 0
  }
  /** Un pas de temps ; dit s'il bouge encore. */
  step(dt: number): boolean {
    if (!this.moving) return false
    if (isCalm()) {
      this.jump(this.target)
      return true
    }
    this.move(dt)
    if (Math.abs(this.value - this.target) < this.rest && Math.abs(this.velocity) < this.rest * 20) this.jump(this.target)
    return true
  }
  protected move(dt: number): void {
    const gap = this.value - this.target
    const c = this.velocity + this.speed * gap
    const decay = Math.exp(-this.speed * dt)
    this.value = this.target + (gap + c * dt) * decay
    this.velocity = (this.velocity - this.speed * c * dt) * decay
  }
}

/** Un ressort qui dépasse un tout petit peu sa cible (4,5 %) avant de s'y poser : les lignes sur le tambour. */
export class BouncySpring extends Spring {
  constructor(
    value: number,
    speed = 11.5,
    private damp = 0.7
  ) {
    super(value, speed)
  }
  protected override move(dt: number): void {
    const w = this.speed
    const z = this.damp
    const wave = w * Math.sqrt(1 - z * z)
    const x = this.value - this.target
    const v = this.velocity
    const fade = Math.exp(-z * w * dt)
    const c = Math.cos(wave * dt)
    const s = Math.sin(wave * dt)
    this.value = this.target + fade * (x * c + ((v + z * w * x) / wave) * s)
    this.velocity = fade * (v * c - ((w * w * x + z * w * v) / wave) * s)
  }
}

// ---------- La taille de l'écran ----------
/**
 * Toutes les places du menu sont comptées en % de la HAUTEUR de l'écran (l'unité `vh` du CSS) : le menu est donc le même
 * sur tous les écrans. `u` : cette unité en pixels ; `W` : la largeur de l'écran dans cette unité (178 en 16/9, 239 en 21/9).
 */
export const stage = { u: innerHeight / 100, W: (innerWidth / innerHeight) * 100 }
/** À gauche, tout est aligné sur le carrousel, les bibliothèques et les infos du jeu (6 % de la largeur). */
export const lineLeft = (): number => stage.W * 0.06
/** À droite, les lignes s'effacent avant les repères (FloorMarks.tsx). */
export const LINE_RIGHT = 13.5
/** La largeur qu'a une ligne. */
export const lineRoom = (): number => stage.W - lineLeft() - LINE_RIGHT
/** Un écran étroit : la même ligne, plus serrée (hubMenu.css). */
export const lineSize = (): string => (lineRoom() < 90 ? ' is-small' : lineRoom() < 140 ? ' is-medium' : '')
function measureStage(): void {
  stage.u = Math.max(1, innerHeight / 100)
  stage.W = innerWidth / stage.u
}
/** Dans un composant : redessiné quand la fenêtre change de taille (les places dépendent de la largeur). */
export function useStage(): void {
  const [, redraw] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    const onResize = (): void => {
      measureStage()
      redraw()
      wake()
    }
    onResize()
    addEventListener('resize', onResize)
    return () => removeEventListener('resize', onResize)
  }, [])
}

// ---------- La boucle ----------
/** Une image : `dt` en secondes. Rend true s'il faut continuer. */
type Frame = (dt: number) => boolean
const frames = new Set<Frame>()
let raf = 0
let last = 0
/** Pendant une image de la boucle (et pas quand un élément est posé pour la première fois). */
let inLoop = false
function loop(now: number): void {
  const dt = clamp((now - last) / 1000, 0.001, 0.05)
  last = now
  raf = 0
  inLoop = true
  let go = false
  for (const frame of [...frames]) if (frame(dt)) go = true
  inLoop = false
  if (go) raf = requestAnimationFrame(loop)
  else rest()
}
/** Relance la boucle (elle s'arrête toute seule quand plus rien ne bouge). */
export function wake(): void {
  if (raf) return
  last = performance.now() - 6
  raf = requestAnimationFrame(loop)
}
/** Dans un composant : appelée à chaque image tant que quelque chose bouge (et une fois après chaque rendu). */
export function useFrame(frame: Frame): void {
  const latest = useRef(frame)
  latest.current = frame
  useLayoutEffect(() => {
    const run: Frame = (dt) => latest.current(dt)
    frames.add(run)
    return () => void frames.delete(run)
  }, [])
  // (posé tout de suite, avant que l'écran se dessine : jamais un élément une image à la mauvaise place)
  useLayoutEffect(() => {
    latest.current(0)
    wake()
  })
}

// ---------- Écrire un style ----------
/** N'écrit un style que s'il a changé. */
const written = new WeakMap<Element, Record<string, string>>()
export function css(node: HTMLElement | SVGElement, name: string, value: string): void {
  let seen = written.get(node)
  if (!seen) written.set(node, (seen = {}))
  if (seen[name] === value) return
  seen[name] = value
  node.style.setProperty(name, value)
  if (name === 'transform' && inLoop && !moving.has(node)) {
    moving.add(node)
    node.style.willChange = 'transform'
  }
}
const moving = new Set<HTMLElement | SVGElement>()
/** Plus rien ne bouge : chaque élément est redessiné une fois, bien net à sa place. */
function rest(): void {
  for (const node of moving) node.style.willChange = ''
  moving.clear()
}
/** Présence d'un élément : 0 = pas dessiné du tout (et pas cliquable). */
export function see(node: HTMLElement | SVGElement, alpha: number): boolean {
  const on = alpha > 0.004
  css(node, 'visibility', on ? 'inherit' : 'hidden')
  if (on) css(node, 'opacity', alpha >= 0.997 ? '1' : alpha.toFixed(3))
  css(node, 'pointer-events', alpha > 0.5 ? 'auto' : 'none')
  return on
}
const r3 = (v: number): string => (Math.round(v * 1000) / 1000).toString()
/** Place un élément (en % de la hauteur de l'écran). */
export function put(node: HTMLElement | SVGElement, x: number, y: number, scale = 1): void {
  css(node, 'transform', `translate3d(${r3(x)}vh,${r3(y)}vh,0)${scale === 1 ? '' : ` scale(${scale.toFixed(4)})`}`)
}

// ---------- La souris ----------
/** La souris a-t-elle VRAIMENT bougé ? (une souris immobile ne doit pas voler le choix de la manette) */
export const moved = (e: { movementX: number; movementY: number }): boolean => e.movementX !== 0 || e.movementY !== 0

let taken: HTMLElement | null = null
/**
 * Attraper et lancer une rangée : `move` reçoit le déplacement depuis la prise, `drop` la vitesse par seconde (en % de la
 * hauteur de l'écran). Un simple clic reste un clic. Rend de quoi tout débrancher.
 */
export function grab(
  node: HTMLElement,
  on: { start: () => void; move: (d: number) => void; drop: (speed: number) => void }
): () => void {
  let from: { x: number; id: number } | null = null
  let dragging = false
  let trail: Array<{ at: number; v: number }> = []
  const down = (e: PointerEvent): void => {
    if (e.button !== 0) return
    from = { x: e.clientX, id: e.pointerId }
    dragging = false
    trail = []
  }
  const move = (e: PointerEvent): void => {
    if (!from || e.pointerId !== from.id) return
    const px = e.clientX - from.x
    if (!dragging) {
      if (taken || Math.abs(px) < 6) return
      dragging = true
      taken = node
      document.body.classList.add('is-grabbing')
      on.start()
    }
    const d = px / stage.u
    trail.push({ at: performance.now(), v: d })
    if (trail.length > 6) trail.shift()
    on.move(d)
  }
  const end = (e: PointerEvent): void => {
    if (!from || e.pointerId !== from.id) return
    from = null
    if (!dragging) return
    dragging = false
    taken = null
    document.body.classList.remove('is-grabbing')
    const a = trail[0]
    const b = trail[trail.length - 1]
    const still = b && performance.now() - b.at > 90
    on.drop(!a || !b || b.at - a.at < 8 || still ? 0 : ((b.v - a.v) / (b.at - a.at)) * 1000)
    // (le clic qui suit un lancer ne compte pas)
    const swallow = (c: Event): void => {
      c.stopPropagation()
      c.preventDefault()
    }
    addEventListener('click', swallow, { capture: true, once: true })
    setTimeout(() => removeEventListener('click', swallow, { capture: true }), 60)
  }
  node.addEventListener('pointerdown', down)
  addEventListener('pointermove', move)
  addEventListener('pointerup', end)
  addEventListener('pointercancel', end)
  return () => {
    if (taken === node) {
      taken = null
      document.body.classList.remove('is-grabbing')
    }
    node.removeEventListener('pointerdown', down)
    removeEventListener('pointermove', move)
    removeEventListener('pointerup', end)
    removeEventListener('pointercancel', end)
  }
}
