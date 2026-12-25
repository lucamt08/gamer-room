// Un mot qui en remplace un autre, en douceur (« Installer » → « Ouverture de Steam… », PlayButton.tsx) : l'ancien s'efface,
// puis le nouveau apparaît pendant que sa place prend la bonne largeur. Les boutons d'à côté glissent, ils ne sautent pas.
// Seulement quand `sense` change : « Installation 41 % » → « 42 % » se remplace sur place.
import { useLayoutEffect, useRef, useState } from 'react'

const OUT_MS = 110
const IN_MS = 340

export default function SwapText({ text, sense, className }: { text: string; sense: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [shown, setShown] = useState({ text, sense })
  /** Largeur du mot d'avant, le temps du changement (0 : pas de changement en cours) */
  const from = useRef(0)

  // L'ancien mot s'efface
  useLayoutEffect(() => {
    if (shown.sense === sense) return
    const el = ref.current!
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setShown({ text, sense })
    from.current = el.offsetWidth
    const out = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: OUT_MS, easing: 'ease-in-out', fill: 'forwards' })
    out.onfinish = () => setShown({ text, sense })
    return () => out.cancel()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sense, shown.sense])

  // … et le nouveau arrive : sa place d'abord (les voisins s'écartent), puis lui
  useLayoutEffect(() => {
    const width = from.current
    from.current = 0
    if (!width) return
    const el = ref.current!
    el.animate([{ width: `${width}px` }, { width: `${el.offsetWidth}px` }], { duration: IN_MS, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' })
    el.animate([{ opacity: 0 }, { opacity: 0, offset: 0.25 }, { opacity: 1 }], { duration: IN_MS, easing: 'ease-in-out' })
  }, [shown.sense])

  return (
    <span ref={ref} className={className} style={{ display: 'inline-block', whiteSpace: 'nowrap' }}>
      {shown.sense === sense ? text : shown.text}
    </span>
  )
}
