// Fin de l'animation de lancement dans le hub (déroulé : shared/launchTimeline.ts).
//  - useLaunchSteps : dit, au fil du temps depuis le clic sur « Jouer », si la jaquette s'envole, si la lave se
//    disperse, et s'il est l'heure du noir ;
//  - LaunchBlack : le voile NOIR ABSOLU qui recouvre tout le hub à la fin. Le rideau commence sur le même noir
//    (LaunchSlit.tsx) : deux écrans identiques, le passage d'une fenêtre à l'autre ne peut pas se voir.
//    Mis directement dans <body> (« portail ») : par-dessus tout, rien ne peut l'estomper (voir html.launching).
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { LAUNCH_TIMELINE } from '@shared/launchTimeline'

export interface LaunchSteps {
  /** La jaquette frémit puis s'envole vers le haut. */
  fly: boolean
  /** La lave se disperse vers les bords. */
  disperse: boolean
  /** Le voile noir recouvre tout. */
  black: boolean
}

const NONE: LaunchSteps = { fly: false, disperse: false, black: false }

/** Les étapes de la fin du lancement, tant que `active` (un jeu se lance depuis le hub). Tout revient dès qu'il ne l'est plus. */
export function useLaunchSteps(active: boolean): LaunchSteps {
  const [steps, setSteps] = useState<LaunchSteps>(NONE)
  useEffect(() => {
    setSteps(NONE)
    if (!active) return
    const at = (ms: number, step: keyof LaunchSteps): number =>
      window.setTimeout(() => setSteps((s) => ({ ...s, [step]: true })), ms)
    const timers = [
      at(LAUNCH_TIMELINE.SHAKE_AT_MS, 'fly'), // (frémissement puis envol, voir LaunchFlyAway.tsx)
      at(LAUNCH_TIMELINE.DISPERSE_AT_MS, 'disperse'),
      at(LAUNCH_TIMELINE.BLACK_AT_MS, 'black')
    ]
    return () => timers.forEach((timer) => clearTimeout(timer))
  }, [active])
  return steps
}

export default function LaunchBlack() {
  return createPortal(
    <div className="launch-black" style={{ animationDuration: `${LAUNCH_TIMELINE.BLACK_MS}ms` }} aria-hidden="true" />,
    document.body
  )
}
