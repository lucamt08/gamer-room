// L'icône d'une case du bandeau, ou d'un élément de son tiroir (HubBand.tsx) : le dessin au trait de TileIcon.tsx (dessiné
// pour Gamer Room, aucun logo de marque), en deux couches :
//  - le trait normal, couleur du texte ;
//  - par-dessus, le même trait aux couleurs de la palette (dégradé accent → accent 2), avec une lueur. Il est
//    invisible au repos, et SE DESSINE quand la case est choisie (band.css, animation `floor-icon-draw` de floors.css :
//    `pathLength="1"` permet d'animer le trait de 0 à 100 % sans connaître sa vraie longueur).

import { useId } from 'react'
import { TILE_ICON_PATHS, type TileIconName } from '../home/TileIcon'

export default function FloorIcon({ name, size = 48 }: { name: TileIconName; size?: number }) {
  // (un identifiant par icône : plusieurs dégradés du même nom dans la page se mélangeraient)
  const gradient = `floor-icon-${useId().replace(/:/g, '')}`
  const d = TILE_ICON_PATHS[name]
  return (
    <svg
      className="floor-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--accent)' }} />
          <stop offset="1" style={{ stopColor: 'var(--accent-2)' }} />
        </linearGradient>
      </defs>
      <path className="floor-icon-base" d={d} stroke="currentColor" strokeWidth={1.4} />
      <path className="floor-icon-line" d={d} stroke={`url(#${gradient})`} strokeWidth={1.7} pathLength={1} />
    </svg>
  )
}
