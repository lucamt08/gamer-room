// La vitesse d'un téléchargement et le temps qui reste, calculés en le regardant avancer.
//
// Un temps qui change à chaque seconde (« 12 min », « 14 min », « 11 min ») est illisible et inquiète pour rien. Donc :
//  - la vitesse est une moyenne sur les 30 dernières secondes ;
//  - l'HEURE DE FIN est lissée : à vitesse à peu près égale elle ne bouge pas, et le temps qui reste ne fait que descendre ;
//  - le temps affiché est arrondi, et ne change que quand le calcul s'en est vraiment éloigné.

/** Moyenne de la vitesse sur … (ms) */
const WINDOW_MS = 30_000
/** Pas de temps affiché avant d'avoir regardé avancer pendant … (ms) */
const WARMUP_MS = 8_000
/** L'heure de fin est la moyenne des … derniers calculs (un par seconde) */
const SMOOTH = 20
/** Plus rien n'arrive depuis ce temps : on ne sait plus dire combien de temps il reste (ms) */
const STALLED_MS = 12_000

/** Le pas de l'arrondi (secondes) : plus c'est loin, moins c'est précis. */
function stepOf(seconds: number): number {
  if (seconds < 90) return 30
  if (seconds < 20 * 60) return 60
  if (seconds < 60 * 60) return 5 * 60
  return 10 * 60
}

export class DownloadMeter {
  private samples: { at: number; done: number }[] = []
  private movedAt = 0
  /** L'heure de fin lissée (ms), et le nombre de calculs dont elle vient */
  private endAt = 0
  private estimates = 0
  private shown: number | null = null

  /** Note où il en est. (Il repart d'en dessous : autre téléchargement, ou estimation corrigée. On oublie ce qu'on avait vu.) */
  note(done: number, now: number): void {
    const last = this.samples.at(-1)
    if (last && done < last.done) this.samples = []
    if (!last || done !== last.done) this.movedAt = now
    this.samples.push({ at: now, done })
    while (this.samples.length > 2 && now - this.samples[0].at > WINDOW_MS) this.samples.shift()
  }

  /** En pause, en attente : ce qu'on avait mesuré ne vaut plus rien. */
  reset(): void {
    this.samples = []
    this.forget()
  }

  private forget(): null {
    this.estimates = 0
    return (this.shown = null)
  }

  /** Octets par seconde, ou null (pas assez de recul, ou plus rien n'arrive). */
  speed(now: number): number | null {
    const first = this.samples[0]
    const last = this.samples.at(-1)
    if (!first || !last || last.at - first.at < WARMUP_MS || now - this.movedAt > STALLED_MS) return null
    const speed = ((last.done - first.done) * 1000) / (last.at - first.at)
    return speed > 0 ? speed : null
  }

  /** Le temps qui reste, arrondi, en secondes (null : on ne sait pas encore). */
  secondsLeft(total: number | null, now: number): number | null {
    const speed = this.speed(now)
    const done = this.samples.at(-1)?.done ?? 0
    if (speed === null || total === null || total <= done) return this.forget()
    this.estimates = Math.min(this.estimates + 1, SMOOTH)
    if (this.estimates === 1) this.endAt = 0
    const endAt = now + ((total - done) / speed) * 1000
    this.endAt += (endAt - this.endAt) / this.estimates
    const left = Math.max(0, this.endAt - now) / 1000
    const step = stepOf(left)
    // (on garde ce qui est affiché tant que le calcul reste autour : il faut s'en éloigner d'un peu plus d'un demi-pas)
    if (this.shown === null || Math.abs(this.shown - left) > step * 0.8) this.shown = Math.max(step, Math.round(left / step) * step)
    return this.shown
  }
}
