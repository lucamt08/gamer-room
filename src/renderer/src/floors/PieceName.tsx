// Le nom d'un élément, sous son dessin : une petite icône au trait, le mot, UN trait de couleur sous celui qui est choisi,
// une phrase courte. Et, une fois choisi, ce que fait A quand ça se fait tout de suite (« Pause », « Inviter »).
import { TILE_ICON_PATHS, type TileIconName } from '../home/TileIcon'

interface Props {
  icon: TileIconName
  label: string
  line?: string
  verb?: string
}

export default function PieceName({ icon, label, line, verb }: Props) {
  return (
    <span className="floor-name">
      <b className="floor-name-word">
        <svg className="floor-name-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d={TILE_ICON_PATHS[icon]} />
        </svg>
        <span className="floor-underline">
          <span className="floor-word">{label}</span>
        </span>
      </b>
      {line && <small className="floor-name-line">{line}</small>}
      {verb && <span className="floor-name-verb">{verb}</span>}
    </span>
  )
}
