// Confirme au processus principal qu'un nouvel état est VRAIMENT à l'écran (voir main/paintAck.ts).
// Deux images plus tard : la 1re image demandée après le changement est alors affichée.
import { useEffect, useRef } from 'react'

/** `onShown` : appelé quand le processus principal a reçu la confirmation (la fenêtre devient visible). */
export function usePaintAck(paintId: number | undefined, onShown?: () => void): void {
  const shown = useRef(onShown)
  shown.current = onShown
  useEffect(() => {
    if (paintId === undefined) return
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => void window.api.painted(paintId).then(() => shown.current?.()))
    })
    return () => cancelAnimationFrame(frame)
  }, [paintId])
}
