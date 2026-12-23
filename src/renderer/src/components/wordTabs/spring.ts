// Un RESSORT : une valeur (une place en pixels, une opacité) qui va vers sa cible. Elle démarre doucement, arrive
// doucement, et ne dépasse jamais. On peut changer sa cible en plein mouvement : elle repart d'où elle est, avec son
// élan, sans à-coup (une transition CSS, elle, repartirait de zéro). Sert aux onglets (WordRow.ts).

/** Temps (ms) que met un ressort parti de l'arrêt pour n'avoir plus que `left` de son chemin à faire (1 = tout, 0 = rien). */
export function timeToLeave(left: number, speed: number): number {
  if (left >= 1) return 0
  // ((1 + t) · e^-t descend de 1 à 0 : on cherche t en coupant en deux)
  let low = 0
  let high = 8
  for (let i = 0; i < 20; i++) {
    const t = (low + high) / 2
    if ((1 + t) * Math.exp(-t) > left) low = t
    else high = t
  }
  return (high / speed) * 1000
}

export class Spring {
  value: number
  target: number
  private velocity = 0
  /** Une cible qui attend son tour (`delay` de `to`). */
  private waiting: { target: number; at: number } | null = null

  /** speed : plus il est grand, plus elle arrive vite (13 ≈ 0,4 s ; 24 ≈ 0,2 s ; 42 ≈ 0,1 s). */
  constructor(
    value: number,
    public speed: number
  ) {
    this.value = this.target = value
  }

  /** Va vers `target`, tout de suite ou dans `delay` ms. */
  to(target: number, delay = 0): void {
    if (this.waiting?.target === target) return // (elle attend déjà son tour pour y aller)
    this.waiting = null
    if (delay > 0) this.waiting = { target, at: performance.now() + delay }
    else this.target = target
  }

  /** S'y pose d'un coup, sans mouvement. */
  set(value: number): void {
    this.value = this.target = value
    this.velocity = 0
    this.waiting = null
  }

  /** Saute à la fin de son mouvement (celui qui attendait compris). */
  finish(): void {
    this.set(this.waiting ? this.waiting.target : this.target)
  }

  /** Avance de `dt` secondes ; vrai tant qu'elle bouge, ou qu'elle attend son tour. */
  step(dt: number, now: number): boolean {
    if (this.waiting && now >= this.waiting.at) {
      this.target = this.waiting.target
      this.waiting = null
    }
    const gap = this.value - this.target
    if (Math.abs(gap) < 0.002 && Math.abs(this.velocity) < 0.02) {
      this.value = this.target
      this.velocity = 0
      return this.waiting !== null
    }
    // (ressort « amorti juste ce qu'il faut » : la formule exacte, la même à 60 ou à 240 images par seconde)
    const c = this.velocity + this.speed * gap
    const decay = Math.exp(-this.speed * dt)
    this.value = this.target + (gap + c * dt) * decay
    this.velocity = (this.velocity - this.speed * c * dt) * decay
    return true
  }
}
