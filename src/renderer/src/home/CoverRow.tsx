// La rangée de jaquettes de l'accueil (« Jeux récents ») : une ligne de jaquettes plates qui glisse vers la gauche
// quand on avance. Les premières jaquettes restent en place tant que le jeu choisi est parmi les 4 premières ;
// ensuite la rangée glisse pour qu'il reste à la 4e place (on voit toujours ce qui vient après).

import { useLayoutEffect, useRef, useState } from 'react'
import type { Downloads } from '@shared/downloads'
import type { Game } from '@shared/types'
import CoverCard from './CoverCard'

/** Place (en partant de 0) où reste le jeu choisi une fois que la rangée glisse. */
const KEEP_AT = 3

interface Props {
  games: Game[]
  /** Jeu choisi, ou -1 (on est plus bas, dans les sections : aucun cadre). */
  focus: number
  /** Le jeu en cours de partie, ou null. */
  playingId: string | null
  downloads: Downloads
  /** Clic sur une jaquette. */
  onPick: (index: number) => void
  /** Dernier jeu choisi (la rangée reste à sa place quand on descend dans les sections). */
  anchor: number
}

export default function CoverRow({ games, focus, playingId, downloads, onPick, anchor }: Props) {
  const track = useRef<HTMLDivElement>(null)
  // Largeur d'une jaquette + l'espace entre deux (px), mesurée : elle dépend de la taille de l'écran
  const [step, setStep] = useState(0)

  useLayoutEffect(() => {
    const measure = (): void => {
      const el = track.current
      const first = el?.firstElementChild as HTMLElement | null
      if (!el || !first) return
      const gap = parseFloat(getComputedStyle(el).columnGap) || 0
      setStep(first.offsetWidth + gap)
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [games.length])

  const shift = Math.max(0, anchor - KEEP_AT) * step

  return (
    <div className="cover-row">
      <div ref={track} className="cover-row-track" style={{ transform: `translateX(${-shift}px)` }}>
        {games.map((game, index) => (
          <CoverCard
            key={game.id}
            game={game}
            focused={index === focus}
            playing={game.id === playingId}
            download={downloads[game.id]}
            onClick={() => onPick(index)}
          />
        ))}
      </div>
    </div>
  )
}
