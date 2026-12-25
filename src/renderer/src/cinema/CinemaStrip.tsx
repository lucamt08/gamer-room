// Le bandeau de la DA « Cinéma » : une ligne de petites vignettes carrées, en haut à gauche de l'accueil.
// La vignette du jeu choisi est plus grande, entourée d'un fin cadre clair, et le nom du jeu s'écrit juste à côté.
// Le jeu choisi reste TOUJOURS à la même place (tout à gauche) : c'est le bandeau qui glisse sous lui, d'un coup
// sec ; les jeux déjà passés s'effacent à gauche.

import { useLayoutEffect, useRef, useState } from 'react'
import type { Downloads } from '@shared/downloads'
import type { Game } from '@shared/types'
import { t } from '@shared/i18n'
import { downloadBadge } from '../downloads/downloadTexts'
import { coverUrl } from '../home/useShowcase'

interface Props {
  games: Game[]
  /** Jeu choisi, ou -1 (on est plus bas, dans les sections : pas de cadre). */
  focus: number
  /** Dernier jeu choisi : il garde sa grande vignette quand on descend dans les sections. */
  anchor: number
  playingId: string | null
  downloads: Downloads
  onPick: (index: number) => void
}

export default function CinemaStrip({ games, focus, anchor, playingId, downloads, onPick }: Props) {
  const track = useRef<HTMLDivElement>(null)
  // Une « règle » invisible, large comme une petite vignette (les vraies changent de taille en s'animant)
  const ruler = useRef<HTMLSpanElement>(null)
  // Largeur d'une petite vignette + l'espace entre deux (px), mesurée : elle dépend de la taille de l'écran
  const [step, setStep] = useState(0)

  useLayoutEffect(() => {
    const measure = (): void => {
      if (!track.current || !ruler.current) return
      setStep(ruler.current.offsetWidth + (parseFloat(getComputedStyle(track.current).columnGap) || 0))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [games.length])

  const chosen = games[anchor]

  return (
    <div className="cinema-strip">
      <span ref={ruler} className="cinema-strip-ruler" aria-hidden="true" />
      <div ref={track} className="cinema-strip-track" style={{ transform: `translateX(${-anchor * step}px)` }}>
        {games.map((game, index) => {
          const url = coverUrl(game)
          const download = downloads[game.id]
          const state =
            game.id === playingId
              ? t('En cours')
              : game.installed === false
                ? download
                  ? downloadBadge(download)
                  : '⬇'
                : null
          return (
            <button
              key={game.id}
              type="button"
              tabIndex={-1}
              className={`cinema-thumb${index === anchor ? ' cinema-thumb-big' : ''}${
                index === focus ? ' cinema-thumb-focus pad-focus' : ''
              }${index < anchor ? ' cinema-thumb-past' : ''}${game.installed === false ? ' cinema-thumb-missing' : ''}`}
              onClick={() => onPick(index)}
              title={game.name}
              data-game-id={game.id}
            >
              {url ? (
                <img src={url} alt="" loading="lazy" draggable={false} />
              ) : (
                <span className="cinema-thumb-name">{game.name}</span>
              )}
              {state && <span className="cinema-thumb-state">{state}</span>}
            </button>
          )
        })}
      </div>
      {/* Le nom du jeu choisi, à droite de sa grande vignette (la clé le fait réapparaître en fondu) */}
      {chosen && (
        <p className="cinema-strip-title" key={chosen.id}>
          {chosen.name}
        </p>
      )}
    </div>
  )
}
