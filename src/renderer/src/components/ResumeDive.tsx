// « Reprendre le jeu » (hub ouvert pendant la partie) : la carte du jeu recule un peu, puis FONCE vers l'écran
// jusqu'à le remplir, comme si on plongeait dedans (déroulé : RESUME_TIMELINE de shared/launchTimeline.ts).
//
// Même technique que l'envol du lancement (LaunchFlyAway.tsx) : la carte 3D de l'étagère serait coupée par les bords
// de son dessin (canvas), on pose donc son IMAGE pile par-dessus, on cache la carte 3D, et c'est l'image qui grossit.
// Le voile noir (LaunchBlack.tsx) la recouvre ensuite : le rideau prend la suite sur ce noir.
import { useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { RESUME_TIMELINE } from '@shared/launchTimeline'
import type { FlyingCard } from './LaunchFlyAway'

export default function ResumeDive({ card }: { card: FlyingCard }) {
  const img = useRef<HTMLImageElement>(null)
  useLayoutEffect(() => {
    if (!img.current) return
    const { left, top, width, height } = card.rect
    // Le centre de la carte va au centre de l'écran…
    const dx = window.innerWidth / 2 - (left + width / 2)
    const dy = window.innerHeight / 2 - (top + height / 2)
    // …et elle grossit jusqu'à dépasser l'écran de tous les côtés
    const scale = Math.max(window.innerWidth / width, window.innerHeight / height) * 1.25
    const dive = img.current.animate(
      [
        { transform: 'translate(0, 0) scale(1)', easing: 'ease-out' },
        // Petit recul (elle « prend son élan »)…
        { transform: 'translate(0, 0) scale(0.93)', offset: 0.18, easing: 'cubic-bezier(0.55, 0, 0.85, 0.35)' },
        // …puis elle fonce, de plus en plus vite
        { transform: `translate(${dx}px, ${dy}px) scale(${scale})` }
      ],
      { duration: RESUME_TIMELINE.DIVE_MS, fill: 'forwards' }
    )
    return () => dive.cancel()
  }, [card])

  return createPortal(
    <img
      ref={img}
      className="launch-fly"
      src={card.image}
      alt=""
      style={{ left: card.rect.left, top: card.rect.top, width: card.rect.width, height: card.rect.height }}
    />,
    document.body
  )
}
