// L'HEURE des animations de lancement : la même dans toutes les fenêtres de Gamer Room.
//
// `performance.now()` compte depuis l'ouverture de CHAQUE fenêtre : deux fenêtres n'ont jamais la même valeur. L'heure de
// Windows (Date.now()) est la même pour toutes : on mesure donc l'écart entre les deux, et on le remesure au début de
// chaque animation (l'heure de Windows est parfois recalée de quelques millisecondes).

let offset = Date.now() - performance.now()
/** Heure imposée par un test (image par image). null : la vraie heure. */
let forced: number | null = null

/** Remesure l'écart (Date.now() est arrondi à la milliseconde : on garde la mesure la plus précise de plusieurs). */
export function syncClock(): void {
  let best = -Infinity
  for (let i = 0; i < 40; i++) best = Math.max(best, Date.now() - performance.now())
  offset = best
}
/** L'heure du moment (ms). */
export const filmNow = (): number => forced ?? performance.now() + offset
/** L'heure d'une image de l'écran (celle que donne requestAnimationFrame). */
export const frameTime = (timestamp: number): number => forced ?? timestamp + offset

/** Pour les tests : arrête l'heure à `t` (null : elle repart). */
export function forceClock(t: number | null): void {
  forced = t
}
