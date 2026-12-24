// Le nom d'un élément, sous son dessin : une petite icône au trait, le mot, UN trait de couleur sous celui qui est choisi,
// une phrase courte. Et, une fois choisi, ce que fait A quand ça se fait tout de suite (« Pause », « Inviter »).
import type { CSSProperties } from 'react'
import { TILE_ICON_PATHS, type TileIconName } from '../home/TileIcon'

interface Props {
  icon?: TileIconName
  label: string
  line?: string
  verb?: string
  play?: boolean
  /** Quand ce mot change, les textes aussi : ils arrivent en fondu. */
  fresh?: string
  style?: CSSProperties
}

export default function PieceName({ icon, label, line, verb, play, fresh = '', style }: Props) {
  return (
    <span key={fresh} className={`floor-name${fresh ? ' is-fresh' : ''}`} style={style}>
      <b className="floor-name-word">
        {icon && (
          <svg className="floor-name-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d={TILE_ICON_PATHS[icon]} />
          </svg>
        )}
        <span className="floor-underline">
          <span className="floor-word">{label}</span>
        </span>
      </b>
      {line && <small className="floor-name-line">{line}</small>}
      {verb && (
        <span className="floor-name-verb">
          {play && <PlayMark />}
          {verb}
        </span>
      )}
    </span>
  )
}

/** Le petit triangle devant « Écouter », « Regarder »… */
export function PlayMark() {
  return (
    <svg className="floor-play" viewBox="0 0 10 12" aria-hidden="true">
      <path d="M1 1.2v9.6L9.4 6z" />
    </svg>
  )
}
