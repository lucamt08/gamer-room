// Les outils du MOUVEMENT de la page Magasin (shopStage.ts) : des ressorts, et des avances douces.
//
// Rien n'est minuté dans cette page : quelques ressorts disent où l'on en est (la ligne regardée, le déploiement, le
// défilement…) et toutes les places sont calculées d'après eux, image par image. On peut donc tout interrompre ou faire
// demi-tour en plein mouvement, sans à-coup.

export const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value))

/** Entre `from` (part = 0) et `to` (part = 1). */
export const mix = (from: number, to: number, part: number): number => from + (to - from) * part

/** Avance de 0 à 1 pendant que `value` va de `start` à `end` ; départ et arrivée doux. */
export function ease(value: number, start = 0, end = 1): number {
  const t = clamp((value - start) / (end - start), 0, 1)
  return t * t * (3 - 2 * t)
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
/** Le joueur a demandé moins d'animations (réglage de Windows) : tout va directement à sa place. */
export const isCalm = (): boolean => reducedMotion.matches

/**
 * Un ressort sans rebond : `value` va vers `target`. Il part doucement, arrive doucement, et garde son élan si on change
 * sa cible en chemin (ou si on lui en donne : `velocity`, quand on lance une ligne à la souris).
 */
export class Glide {
  value = 0
  target = 0
  velocity = 0

  /**
   * @param speed plus il est grand, plus ça va vite (13 ≈ 0,4 s ; 7,5 ≈ 0,8 s)
   * @param rest  si près de la cible (dans l'unité de `value`), il s'y pose
   */
  constructor(
    private readonly speed: number,
    private readonly rest: number
  ) {}

  /** Le pose là, sans mouvement. */
  set(value: number): void {
    this.value = this.target = value
    this.velocity = 0
  }

  /** Avance de `dt` secondes ; vrai tant qu'il bouge. */
  step(dt: number): boolean {
    const gap = this.value - this.target
    if (gap === 0 && this.velocity === 0) return false
    // (la formule exacte d'un ressort « amorti juste ce qu'il faut » : la même à 60 ou à 240 images par seconde)
    const c = this.velocity + this.speed * gap
    const decay = Math.exp(-this.speed * dt)
    this.value = this.target + (gap + c * dt) * decay
    this.velocity = (this.velocity - this.speed * c * dt) * decay
    if (!isCalm() && (Math.abs(this.value - this.target) >= this.rest || Math.abs(this.velocity) >= this.rest * 14)) return true
    this.set(this.target)
    return false
  }
}
