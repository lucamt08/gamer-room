// LA LUMIÈRE DU CHARGEMENT, dans la page Magasin. Demandée par Isaac le 22/12/2026, d'après une vidéo (« le chargement qui
// passe le relais ») : la place de ce qui charge est déjà dessinée, une lumière passe dessus, et c'est ELLE qui fait
// apparaître le contenu à son passage suivant. Rien ne clignote, rien ne saute : on ne voit jamais la place vide
// disparaître, PUIS le contenu arriver.
//
// Il n'y a qu'UNE lumière pour toute la page : elle traverse l'écran de gauche à droite, une image après l'autre (chacune
// la reçoit à son heure, d'après sa place, `x`).
// Deux classes, dessinées dans shopLoading.css : `is-waiting` (la place vide, la lumière en boucle) et `is-unveiling` (son
// dernier passage, qui dévoile). Sans classe : le contenu est là.
import { isCalm } from './shopMotion'

/** Un passage sur un élément (ms), et d'un passage au suivant (les mêmes durées que shopLoading.css) */
export const PASS_MS = 560
export const PERIOD_MS = 1600
/** Le temps qu'elle met pour aller du bord gauche au bord droit de l'écran */
const CROSSING_MS = 340
/** Pendant son passage sur un élément, elle ne se voit qu'entre ces deux moments (elle vient de plus loin, et va plus loin) */
const SEEN_FROM_MS = 120
const SEEN_UNTIL_MS = 390
/** Elle a commencé son passage depuis `since` ms : combien attendre pour repartir sans la couper. */
export const lightLeaves = (since: number): number => (since > SEEN_FROM_MS && since < SEEN_UNTIL_MS ? SEEN_UNTIL_MS - since : 0)

const timers = new WeakMap<HTMLElement, number>()

function later(el: HTMLElement, ms: number, action: () => void): void {
  clearTimeout(timers.get(el))
  timers.set(el, window.setTimeout(action, ms))
}

/** Cette place est vide : la lumière passe dessus, en boucle. `x` : où elle est, de 0 (à gauche de l'écran) à 1. */
export function waitLight(el: HTMLElement, x: number): void {
  clearTimeout(timers.get(el))
  // (elle y passe déjà : elle continue, au même rythme)
  if (el.classList.contains('is-waiting')) return
  el.classList.remove('is-unveiling')
  el.style.setProperty('--shp-light-at', `${Math.round(x * CROSSING_MS - (performance.now() % PERIOD_MS))}ms`)
  el.classList.add('is-waiting')
}

/** On ne voit plus cet élément : son contenu est là, sans attendre. */
export function forgetLight(el: HTMLElement): void {
  clearTimeout(timers.get(el))
  el.classList.remove('is-waiting', 'is-unveiling')
}

/**
 * Le contenu est là : la lumière le fait apparaître. Elle finit d'abord le passage en cours (elle ne saute jamais).
 * `together` : tout un groupe d'un coup, elle repart du bord gauche de l'écran. `after` : un peu plus tard (ms).
 * Donne le temps qui reste avant que ce soit entièrement là (ms).
 */
export function unveil(el: HTMLElement, x: number, together = false, after = 0): number {
  if (!el.classList.contains('is-waiting')) return 0
  if (isCalm()) {
    forgetLight(el)
    return 0
  }
  const now = performance.now() % PERIOD_MS
  const here = (now - x * CROSSING_MS + PERIOD_MS) % PERIOD_MS
  const free = together ? lightLeaves(now) + x * CROSSING_MS : lightLeaves(here)
  // (une image de la fiche est DANS un morceau qui se dévoile à son heure : la sienne ne compte que pour elle)
  el.style.setProperty('--shp-veil-after', '0s')
  later(el, free + after, () => {
    el.classList.replace('is-waiting', 'is-unveiling')
    later(el, PASS_MS, () => el.classList.remove('is-unveiling'))
  })
  return free + after + PASS_MS
}
