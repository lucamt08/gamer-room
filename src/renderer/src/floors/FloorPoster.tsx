// Une GRANDE CARTE dans une ligne du menu sous le carrousel (les Nouveautés, le jeu en cours) : une image, une petite icône
// au trait, son nom et une phrase. Allure : floorCards.css.
import { TILE_ICON_PATHS, type TileIconName } from '../home/TileIcon'
import { SwapImage } from './Swap'

export default function FloorPoster({ image, icon, label, line }: { image: string | null; icon: TileIconName; label: string; line: string }) {
  return (
    <span className="floor-poster">
      <span className="floor-poster-image">{image && <SwapImage src={image} />}</span>
      <svg className="floor-poster-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d={TILE_ICON_PATHS[icon]} />
      </svg>
      <span className="floor-poster-words">
        <b>
          <span className="floor-underline">{label}</span>
        </b>
        <small>{line}</small>
      </span>
    </span>
  )
}
