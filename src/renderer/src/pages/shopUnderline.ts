// LE trait de couleur sous la carte choisie, dans la page Magasin (shopStage.ts). Dans une même rangée il glisse d'une
// carte à l'autre ; ailleurs, il se retire de l'ancienne et se trace sous la nouvelle (il ne traverse jamais une image).
// Il suit sa carte quand elle bouge : sa place est recalculée à chaque image, d'après la sienne.
import { Glide, isCalm } from './shopMotion'

/** Ce qu'il faut savoir d'une carte pour la souligner : sa place à l'écran, et à quel point son texte se voit. */
interface Underlined {
  x: number
  y: number
  w: number
  h: number
  shown: number
  textShown: number
}

/** S'approche de `target` à la vitesse `speed`, et s'y pose. */
function approach(value: number, target: number, speed: number, dt: number): number {
  return isCalm() || Math.abs(target - value) < 0.004 ? target : value + (target - value) * (1 - Math.exp(-dt * speed))
}

export class Underline {
  /** Le trait, et celui de la carte d'avant qui finit de s'effacer. */
  private under: Underlined | null = null
  private old: Underlined | null = null
  private opacity = 0
  private oldOpacity = 0
  /** Il se trace de gauche à droite (0 → 1) */
  private drawn = 1
  /** Ce qui lui reste à parcourir pour rejoindre sa carte (elle peut bouger en même temps) */
  private readonly offset = new Glide(14, 0.3)
  private readonly stretch = new Glide(14, 0.3)

  constructor(
    private readonly line: HTMLElement,
    private readonly oldLine: HTMLElement
  ) {}

  /** Passe sous `next`. `jump` : il y est déjà, sans mouvement. */
  moveTo(next: Underlined | null, jump = false): void {
    const from = this.under
    const sameLine =
      !!from && !!next && this.opacity > 0.2 && next.shown > 0 && next.textShown > 0.5 && from.textShown > 0.5 && Math.abs(from.y + from.h - next.y - next.h) < 5
    if (from && next && sameLine && !jump) {
      const push = (glide: Glide, by: number): void => {
        const { velocity } = glide
        const value = glide.value + by
        glide.set(0)
        glide.value = value
        glide.velocity = velocity
      }
      push(this.offset, from.x - next.x)
      push(this.stretch, from.w - next.w)
      this.under = next
      return
    }
    if (from && this.opacity > 0.02) {
      this.old = from
      this.oldOpacity = this.opacity
    }
    this.under = next
    this.opacity = this.drawn = jump ? 1 : 0
    this.offset.set(0)
    this.stretch.set(0)
  }

  /** Il est sous une carte. */
  get isPlaced(): boolean {
    return this.under !== null
  }
  /** Il n'est plus nulle part. */
  clear(): void {
    this.under = this.old = null
    this.opacity = this.oldOpacity = 0
  }

  /** Avance de `dt` secondes ; vrai tant que ça bouge. */
  step(dt: number): boolean {
    const moving = [this.offset.step(dt), this.stretch.step(dt)].includes(true)
    const target = this.under ? 1 : 0
    this.opacity = approach(this.opacity, target, 26, dt)
    this.drawn = approach(this.drawn, 1, 13, dt)
    this.oldOpacity = approach(this.oldOpacity, 0, 30, dt)
    return moving || this.opacity !== target || this.drawn !== 1 || this.oldOpacity !== 0
  }

  draw(): void {
    const height = this.line.offsetHeight
    const put = (line: HTMLElement, card: Underlined | null, opacity: number, dx: number, dw: number, drawn: number): void => {
      const shown = card ? opacity * card.textShown : 0
      if (!card || shown < 0.004) {
        line.style.visibility = 'hidden'
        return
      }
      line.style.visibility = 'visible'
      line.style.opacity = shown.toFixed(3)
      line.style.width = `${Math.max(8, card.w + dw)}px`
      line.style.transform = `translate(${card.x + dx}px,${card.y + card.h - height}px) scaleX(${drawn})`
    }
    put(this.line, this.under, this.opacity, this.offset.value, this.stretch.value, this.drawn)
    put(this.oldLine, this.old, this.oldOpacity, 0, 0, 1)
  }
}
