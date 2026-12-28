// Confirme au processus principal qu'un nouvel état est VRAIMENT à l'écran (voir main/paintAck.ts).
// Deux images plus tard : la 1re image demandée après le changement est alors affichée.
import { useEffect, useRef } from 'react'

/**
 * `onShown` : appelé quand le processus principal a reçu la confirmation (la fenêtre devient visible). `complete` : faux s'il manque
 * quelque chose à l'écran (la photo du jeu n'a pas pu être lue).
 */
export function usePaintAck(paintId: number | undefined, onShown?: () => void, complete = true): void {
  const shown = useRef(onShown)
  shown.current = onShown
  const whole = useRef(complete)
  whole.current = complete
  useEffect(() => {
    if (paintId === undefined) return
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => void window.api.painted(paintId, whole.current).then(() => shown.current?.()))
    })
    return () => cancelAnimationFrame(frame)
  }, [paintId])
}
