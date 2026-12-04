// Fin de l'animation de lancement ou de reprise dans le hub (déroulés : shared/launchTimeline.ts).
//  - useLaunchSteps : dit, au fil du temps depuis le clic sur « Jouer » (ou « Reprendre le jeu »), si la jaquette
//    quitte l'écran (envol au lancement, plongée à la reprise), si la lave se disperse, et s'il est l'heure du noir ;
//  - LaunchBlack : le voile NOIR ABSOLU qui recouvre tout le hub à la fin. Le rideau commence sur le même noir
//    (LaunchSlit.tsx au lancement, noir simple à la reprise) : deux écrans identiques, le passage d'une fenêtre à
//    l'autre ne peut pas se voir.
//    Mis directement dans <body> (« portail ») : par-dessus tout, rien ne peut l'estomper (voir html.launching).
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { LAUNCH_TIMELINE, RESUME_TIMELINE } from '@shared/launchTimeline'

/** Quelle animation se joue : un lancement, une reprise (« Reprendre le jeu »), ou rien. */
export type LaunchKind = 'launch' | 'resume' | null

export interface LaunchSteps {
  /** La jaquette quitte l'écran : 'fly' = elle frémit puis s'envole (lancement), 'dive' = elle plonge (reprise). */
  cardExit: 'fly' | 'dive' | null
  /** La lave se disperse vers les bords. */
  disperse: boolean
  /** Le voile noir recouvre tout. */
  black: boolean
}

const NONE: LaunchSteps = { cardExit: null, disperse: false, black: false }

/** Les étapes de la fin du lancement ou de la reprise, tant que `kind` n'est pas null. Tout revient dès qu'il l'est. */
export function useLaunchSteps(kind: LaunchKind): LaunchSteps {
  const [steps, setSteps] = useState<LaunchSteps>(NONE)
  useEffect(() => {
    setSteps(NONE)
    if (!kind) return
    const at = (ms: number, change: Partial<LaunchSteps>): number =>
      window.setTimeout(() => setSteps((s) => ({ ...s, ...change })), ms)
    const timers =
      kind === 'launch'
        ? [
            at(LAUNCH_TIMELINE.SHAKE_AT_MS, { cardExit: 'fly' }), // (frémissement puis envol, voir LaunchFlyAway.tsx)
            at(LAUNCH_TIMELINE.DISPERSE_AT_MS, { disperse: true }),
            at(LAUNCH_TIMELINE.BLACK_AT_MS, { black: true })
          ]
        : [
            at(0, { cardExit: 'dive' }), // (tout de suite : la jaquette plonge, voir ResumeDive.tsx)
            at(RESUME_TIMELINE.DISPERSE_AT_MS, { disperse: true }),
            at(RESUME_TIMELINE.BLACK_AT_MS, { black: true })
          ]
    return () => timers.forEach((timer) => clearTimeout(timer))
  }, [kind])
  return steps
}

/** Le voile noir. `durationMs` : durée de son fondu d'apparition. */
export default function LaunchBlack({ durationMs = LAUNCH_TIMELINE.BLACK_MS }: { durationMs?: number }) {
  return createPortal(
    <div className="launch-black" style={{ animationDuration: `${durationMs}ms` }} aria-hidden="true" />,
    document.body
  )
}
