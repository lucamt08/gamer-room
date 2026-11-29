// Confirme au processus principal qu'un nouvel état est VRAIMENT à l'écran (voir main/paintAck.ts).
// Deux images plus tard : la 1re image demandée après le changement est alors affichée.
import { useEffect } from 'react'

export function usePaintAck(paintId: number | undefined): void {
  useEffect(() => {
    if (paintId === undefined) return
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => void window.api.painted(paintId))
    })
    return () => cancelAnimationFrame(frame)
  }, [paintId])
}
