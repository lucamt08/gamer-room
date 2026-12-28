// Une PARTITION : la suite des mouvements d'une animation, écrite d'avance, à partir de ce qui est à l'écran.
import { lin, plan, valueAt, type Ease } from './engine'
import { places, type Line } from './places'

export class Score {
  /** `t0` : l'heure du début. `playing` : une partie est en cours (« Reprendre » au lieu de « Jouer »). */
  constructor(
    readonly t0: number,
    readonly playing: boolean
  ) {}
  /** À `at` (ms depuis le début), le nombre part vers `value` en `ms`. */
  go(name: string, value: number, at: number, ms = 0, ease?: Ease): this {
    plan(name, value, this.t0 + at, ms, ms > 0 ? ease : lin)
    return this
  }
  /** Plusieurs nombres ensemble : même départ, même durée, même courbe. */
  all(values: Record<string, number>, at: number, ms = 0, ease?: Ease): this {
    for (const name in values) this.go(name, values[name], at, ms, ease)
    return this
  }
  /** La valeur qu'aura un nombre à ce moment (d'après ce qui est déjà écrit). */
  at(name: string, at: number): number {
    return valueAt(name, this.t0 + at)
  }
}

/** Le trait à cette place. */
export const lineTo = (l: Line): Record<string, number> => ({ tx: l.x, tw: l.w, ty: l.y })

/** Les infos du jeu à leur place du hub ou de l'avant-lancement. */
export function infosAt(where: 'hub' | 'stage'): Record<string, number> {
  const pl = places()
  if (where === 'stage') {
    return { lx: pl.stage.x, ly: pl.stage.logo, ls: pl.stage.grow, fx: pl.stage.factsX, fy: pl.stage.facts, px: pl.stage.x, py: pl.stage.play }
  }
  const { logo, facts, play } = pl.hub
  return { lx: logo.x, ly: logo.y, ls: 1, fx: facts.x, fy: facts.y, px: play.x, py: play.y }
}
