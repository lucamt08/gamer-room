// Le LECTEUR du menu en jeu, à la SOURIS : attraper une liste et la lancer (comme au doigt), et la molette qui accélère
// quand on la tourne vite (une longue playlist se parcourt en quelques tours).
import type { PointerEvent as ReactPointerEvent, WheelEvent as ReactWheelEvent } from 'react'
import { stage } from './geometry'

/** La souris a-t-elle vraiment bougé ? (une liste qui défile sous une souris immobile ne choisit rien) */
export const hasMoved = (event: { movementX: number; movementY: number }): boolean => event.movementX !== 0 || event.movementY !== 0

interface Grab {
  start: () => void
  /** De combien on a tiré depuis le début (cqh). */
  move: (distance: number) => void
  /** Lâché : à quelle vitesse (cqh par seconde ; 0 : on s'était arrêté). */
  drop: (speed: number) => void
}

/** En dessous, c'est un clic qui a un peu bougé. */
const THRESHOLD = 6
/** Une rangée (de côté) dans une page (de haut en bas) : la première qui part garde la main. */
let taken = false

/** À appeler à l'appui de la souris (onPointerDown). `axis` : dans quel sens la liste se tire. */
export function grab(event: ReactPointerEvent, axis: 'x' | 'y', on: Grab): void {
  if (event.button !== 0) return
  const at = (one: PointerEvent): number => (axis === 'x' ? one.clientX : one.clientY)
  const from = at(event.nativeEvent)
  let last: Array<{ at: number; time: number }> = []
  let mine = false
  const move = (one: PointerEvent): void => {
    const distance = at(one) - from
    if (!mine) {
      const other = axis === 'x' ? one.clientY - event.clientY : one.clientX - event.clientX
      if (taken || Math.abs(distance) < THRESHOLD || Math.abs(distance) < Math.abs(other)) return
      mine = taken = true
      on.start()
    }
    last = [...last, { at: at(one), time: one.timeStamp }].slice(-6)
    on.move(distance / stage.unit)
  }
  const end = (one: PointerEvent): void => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', end)
    if (!mine) return
    taken = false
    const [first, now] = [last[0], last[last.length - 1]]
    const time = now.time - first.time
    // (on s'était arrêté avant de lâcher : la liste reste là)
    on.drop(time < 8 || one.timeStamp - now.time > 90 ? 0 : ((now.at - first.at) / stage.unit / time) * 1000)
    // (tirer n'est pas cliquer : la pochette sous la souris ne s'ouvre pas)
    const swallow = (click: MouseEvent): void => {
      click.stopPropagation()
      click.preventDefault()
    }
    window.addEventListener('click', swallow, { capture: true, once: true })
    setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 60)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
}

/** Combien de crans la molette vient de tourner, de plus en plus quand on tourne vite. */
export function wheelNotches(): (event: ReactWheelEvent) => number {
  let run = 0
  let last = 0
  return (event) => {
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
    const many = Math.max(1, Math.abs(delta) / 120)
    // (un pavé tactile envoie plein de petits pas : ils se suivent déjà tout seuls)
    if (Math.abs(delta) < 40) return delta / 40
    run = event.timeStamp - last < 75 * many ? Math.min(run + many, 10) : 0
    last = event.timeStamp
    return Math.sign(delta) * many * (1 + Math.max(0, run - 2) * 0.35)
  }
}
