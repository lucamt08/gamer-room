// La rangée de jeux de la DA « Pop » : de grandes tuiles carrées aux coins ronds, au milieu de l'écran.
//  - le nom du jeu choisi s'écrit AU-DESSUS de sa tuile, et un cadre aux couleurs qui tournent l'entoure ;
//  - c'est le CADRE qui se déplace de tuile en tuile : la rangée ne glisse que quand il arrive au bord, et elle
//    dépasse un peu avant de se poser (un petit rebond, réglé dans pop.css) ;
//  - au bout de la rangée, un bouton rond : « Tous les jeux » (il compte comme une case de plus) ;
//  - peu de jeux : des cases vides complètent la rangée, pour qu'elle ne paraisse pas perdue.
// Buter contre un bout de la rangée (`edge`) lui donne un petit coup dans ce sens.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Game, InstallProgress } from '@shared/types'
import type { EdgeBump } from '../home/homeProps'
import TileIcon from '../home/TileIcon'
import { coverUrl } from '../home/useShowcase'

/** En dessous de ce nombre de jeux, des cases vides complètent la rangée. */
const MIN_TILES = 5

interface Props {
  games: Game[]
  /** Case choisie (un jeu, ou `games.length` = le bouton « Tous les jeux »), ou -1 : aucun cadre. */
  focus: number
  /** Dernière case choisie : la rangée reste à sa place quand on descend dans la barre d'icônes. */
  anchor: number
  playingId: string | null
  installProgress: InstallProgress
  onPick: (index: number) => void
  onOpenLibrary: () => void
  edge: EdgeBump | null
}

export default function PopRow({ games, focus, anchor, playingId, installProgress, onPick, onOpenLibrary, edge }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  // De combien la rangée a glissé vers la gauche (px)
  const [shift, setShift] = useState(0)

  // La rangée ne glisse que si la case choisie sort de l'écran : juste assez pour la ramener, en laissant
  // dépasser un bout de la suivante (on voit qu'il y en a d'autres)
  useLayoutEffect(() => {
    const place = (): void => {
      const view = box.current
      const row = track.current
      if (!view || !row) return
      const style = getComputedStyle(view)
      const width = view.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      const max = Math.max(0, row.offsetWidth - width)
      const slot = row.querySelector<HTMLElement>(`[data-slot="${anchor}"]`)
      setShift((current) => {
        if (!slot) return Math.min(current, max)
        const peek = slot.offsetWidth * 0.3
        const left = slot.offsetLeft
        const right = left + slot.offsetWidth
        let next = current
        if (left - peek < current) next = left - peek
        else if (right + peek > current + width) next = right + peek - width
        return Math.max(0, Math.min(max, next))
      })
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [anchor, games.length])

  // Butée : un petit coup dans le sens où on poussait, puis la rangée revient
  useEffect(() => {
    if (!edge) return
    const push = edge.side === 'left' ? 1.8 : -1.8
    track.current?.animate([{ translate: '0 0' }, { translate: `${push}vh 0` }, { translate: '0 0' }], {
      duration: 260,
      easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)'
    })
  }, [edge])

  const empties = Math.max(0, MIN_TILES - games.length)
  const allIndex = games.length

  return (
    <div className="pop-row" ref={box}>
      <div ref={track} className="pop-row-track" style={{ transform: `translateX(${-shift}px)` }}>
        {games.map((game, index) => {
          const url = coverUrl(game)
          const installPercent = installProgress[game.id]
          const state =
            game.id === playingId
              ? 'En cours'
              : game.installed === false
                ? installPercent !== undefined
                  ? `${installPercent} %`
                  : '⬇'
                : null
          return (
            <button
              key={game.id}
              type="button"
              tabIndex={-1}
              className={`pop-tile${index === focus ? ' pop-focus pad-focus' : ''}${
                game.installed === false ? ' pop-tile-missing' : ''
              }`}
              onClick={() => onPick(index)}
              data-slot={index}
              data-game-id={game.id}
            >
              <span className="pop-tile-label">{game.name}</span>
              <span className="pop-tile-face">
                {url ? (
                  <img src={url} alt="" loading="lazy" draggable={false} />
                ) : (
                  <span className="pop-tile-name">{game.name}</span>
                )}
              </span>
              {state && <span className="pop-tile-state">{state}</span>}
            </button>
          )
        })}
        {Array.from({ length: empties }, (_, i) => (
          <span key={`empty-${i}`} className="pop-tile pop-tile-empty" aria-hidden="true" />
        ))}
        <button
          type="button"
          tabIndex={-1}
          className={`pop-tile pop-tile-round${focus === allIndex ? ' pop-focus pad-focus' : ''}`}
          onClick={onOpenLibrary}
          data-slot={allIndex}
        >
          <span className="pop-tile-label">Tous les jeux</span>
          <span className="pop-tile-face">
            <TileIcon name="grid" size={34} />
          </span>
        </button>
      </div>
    </div>
  )
}
