// La rangée de tuiles de la section choisie (accueil, sous les onglets). Comme la rangée de jaquettes, elle glisse
// vers la gauche quand on avance, pour que la tuile choisie reste visible. Changer de section rejoue une petite
// apparition (clé = la section).
// Deux sortes de tuiles (voir sections.ts) : avec une icône (carrée), ou avec une image (carte des Nouveautés,
// plus large : image en haut, site et titre en dessous).

import { useLayoutEffect, useRef, useState } from 'react'
import type { Section } from './sections'
import TileIcon from './TileIcon'

/** Place où reste la tuile choisie une fois que la rangée glisse. */
const KEEP_AT = 2

interface Props {
  section: Section
  /** Tuile choisie, ou -1 (on est dans la rangée de jaquettes : aucun cadre). */
  focus: number
  onPick: (index: number) => void
}

export default function TileRow({ section, focus, onPick }: Props) {
  const track = useRef<HTMLDivElement>(null)
  const [shift, setShift] = useState(0)

  // Décalage : la tuile choisie reste à la 3e place (les tuiles n'ont pas toutes la même largeur : on mesure)
  useLayoutEffect(() => {
    const children = track.current?.children
    const keep = children?.[Math.max(0, focus - KEEP_AT)] as HTMLElement | undefined
    setShift(focus > KEEP_AT && keep ? keep.offsetLeft : 0)
  }, [focus, section])

  if (section.tiles.length === 0) {
    return <p className="tile-row-empty">{section.emptyText ?? ''}</p>
  }

  return (
    <div className="tile-row" key={section.id}>
      <div ref={track} className="tile-row-track" style={{ transform: `translateX(${-shift}px)` }}>
        {section.tiles.map((tile, index) => (
          <button
            key={tile.id}
            type="button"
            tabIndex={-1}
            className={`home-tile${tile.image !== undefined ? ' home-tile-card' : ''}${tile.muted ? ' home-tile-muted' : ''}${
              index === focus ? ' home-tile-focus pad-focus' : ''
            }`}
            onClick={() => onPick(index)}
            title={tile.label}
          >
            {tile.image !== undefined ? (
              <>
                <span className="home-tile-picture">
                  {tile.image && <img src={tile.image} alt="" loading="lazy" draggable={false} />}
                </span>
                <span className="home-tile-text">
                  {tile.sub && <span className="home-tile-sub">{tile.sub}</span>}
                  <span className="home-tile-title">{tile.label}</span>
                </span>
              </>
            ) : (
              <>
                {tile.icon && <TileIcon name={tile.icon} size={54} />}
                <span className="home-tile-label">{tile.label}</span>
                {tile.sub && <span className="home-tile-count">{tile.sub}</span>}
              </>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
