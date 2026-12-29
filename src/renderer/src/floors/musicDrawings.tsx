// Les dessins de la ligne MUSIQUE (musicLine.tsx) : des pochettes, et leur disque qui sort quand on les choisit (ou quand
// on les écoute : il tourne). Allure : floorDrawings.css.
import { useState } from 'react'
import { TILE_ICON_PATHS, type TileIconName } from '../home/TileIcon'
import { SwapImage } from './Swap'

interface RecordProps {
  image: string | null
  /** Sans image : son nom, écrit sur la pochette. */
  name: string
  icon: TileIconName
  on: boolean
  /** C'est ce qu'on entend : le disque est sorti, et il tourne. */
  playing: boolean
}

export function RecordSleeve({ image: wanted, name, icon, on, playing }: RecordProps) {
  // (une radio dont le logo n'existe plus : une pochette avec son nom)
  const [broken, setBroken] = useState('')
  const image = wanted === broken ? null : wanted
  return (
    <span className={`floor-record${on || playing ? ' is-out' : ''}`}>
      <span className={`floor-disc${playing ? ' is-turning' : ''}`} aria-hidden="true">
        <span className="floor-disc-grooves">
          <i style={image ? { backgroundImage: `url("${image.replace(/"/g, '%22')}")` } : undefined} />
        </span>
        <span className="floor-disc-shine" />
      </span>
      <span className="floor-sleeve">
        {image ? (
          <SwapImage src={image} onBroken={setBroken} />
        ) : (
          <span className="floor-sleeve-plain">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={TILE_ICON_PATHS[icon]} />
            </svg>
            <b>{name}</b>
          </span>
        )}
      </span>
    </span>
  )
}

/** Trois applis de musique : une couleur et un nom (jamais un logo). */
export function Plates({ apps }: { apps: { id: string; name: string; back: string; ink: string }[] }) {
  return (
    <span className="floor-plates">
      {[2, 1, 0].map((n) => {
        const app = apps[n]
        return (
          app && (
            <span key={app.id} className={`is-${n}`} style={{ background: app.back, color: app.ink }}>
              <b>{app.name}</b>
            </span>
          )
        )
      })}
    </span>
  )
}
