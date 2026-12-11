// La barre d'icônes de la DA « Pop » : une « pilule » de boutons ronds et colorés, au milieu de l'écran sous la
// rangée de jeux. Le bouton choisi est entouré d'un anneau, et son nom s'écrit dessous (au survol aussi).
// Quoi afficher : dockItems.ts. Les couleurs des ronds viennent de la palette (pop.css).

import type { Section } from '../home/sections'
import TileIcon from '../home/TileIcon'

interface Props {
  /** La ligne de boutons (une « section » à une seule ligne, voir dockItems.ts). */
  section: Section
  /** Bouton choisi, ou -1 (on est sur la rangée de jeux : aucun anneau). */
  focus: number
  onPick: (index: number) => void
}

export default function PopDock({ section, focus, onPick }: Props) {
  return (
    <nav className="pop-dock">
      {section.tiles.map((tile, index) => (
        <button
          key={tile.id}
          type="button"
          tabIndex={-1}
          className={`pop-dock-btn${index === focus ? ' pop-focus pad-focus' : ''}`}
          onClick={() => onPick(index)}
          aria-label={tile.label}
        >
          {tile.icon && <TileIcon name={tile.icon} size={30} />}
          <span className="pop-dock-label">{tile.label}</span>
        </button>
      ))}
    </nav>
  )
}
