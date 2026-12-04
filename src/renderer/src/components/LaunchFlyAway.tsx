// Fin de l'animation de lancement (hub) : la carte du jeu, posée à gauche, FRÉMIT un instant, puis s'ENVOLE vers le
// haut et sort de l'écran.
//
// La carte 3D de l'étagère ne peut pas le faire elle-même : le dessin de l'étagère (son canvas) ne couvre pas tout
// l'écran, la carte y serait coupée net en sortant par le haut. On pose donc son IMAGE (la même que celle que reçoit
// le rideau, voir ShelfScene.selectedCard) exactement par-dessus, on cache la carte 3D, et c'est l'image qui s'envole.
// Elle est mise directement dans <body> (« portail ») : rien autour ne peut la couper ni la décaler.
import { useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { LAUNCH_TIMELINE } from '@shared/launchTimeline'

export interface FlyingCard {
  /** Place de la carte à l'écran au moment de l'envol (comme getBoundingClientRect). */
  rect: { left: number; top: number; width: number; height: number; bottom: number }
  /** Image de la carte telle que l'étagère la dessine. */
  image: string
}

/**
 * Les étapes du frémissement : la carte bouge un peu dans tous les sens (déplacement et légère rotation), de plus en
 * plus fort, puis revient pile au centre juste avant l'envol. Toujours les mêmes secousses (pas de hasard) : chaque
 * lancement se ressemble.
 */
function shakeKeyframes(): Keyframe[] {
  const STEPS = 16
  const frames: Keyframe[] = []
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS
    // Force : presque rien au début, jusqu'à ~4 px et ~2° à la fin (et 0 pile à la dernière étape)
    const force = i === STEPS ? 0 : 0.15 + 0.85 * t * t
    const side = i % 2 === 0 ? 1 : -1
    const x = side * 4 * force * (0.6 + 0.4 * Math.sin(i * 2.3))
    const y = -2.5 * force * Math.abs(Math.sin(i * 1.7)) // (un peu vers le haut : elle « tire » pour partir)
    const angle = -side * 2 * force * (0.5 + 0.5 * Math.cos(i * 1.9))
    frames.push({ transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${angle.toFixed(2)}deg)` })
  }
  return frames
}

export default function LaunchFlyAway({ card }: { card: FlyingCard }) {
  const img = useRef<HTMLImageElement>(null)
  useLayoutEffect(() => {
    if (!img.current) return
    // 1. Elle FRÉMIT : de petites secousses de plus en plus fortes, comme si elle allait décoller
    const shake = img.current.animate(shakeKeyframes(), { duration: LAUNCH_TIMELINE.SHAKE_MS, easing: 'linear' })
    // 2. Elle s'envole, jusqu'à être entièrement sortie par le haut (un peu plus, pour son ombre).
    //    (`forwards` et pas `both` : pendant le frémissement, c'est la secousse qui bouge l'image)
    const distance = card.rect.bottom + 80
    const flight = img.current.animate(
      [
        { transform: 'translateY(0) scale(1)' },
        { transform: `translateY(${-distance}px) scale(1.06)` }
      ],
      // Départ lent puis de plus en plus vite : elle « décolle »
      {
        duration: LAUNCH_TIMELINE.FLY_MS,
        delay: LAUNCH_TIMELINE.SHAKE_MS,
        easing: 'cubic-bezier(0.55, 0, 0.8, 0.3)',
        fill: 'forwards'
      }
    )
    return () => {
      shake.cancel()
      flight.cancel()
    }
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
