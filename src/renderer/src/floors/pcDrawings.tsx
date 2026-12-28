// Les dessins de la ligne « Ce PC » (pcLine.tsx). Allure : floorDrawings.css.
import type { CSSProperties } from 'react'
import { t, formatPercent } from '@shared/i18n'
import ControllerArt from '../controllers/ControllerArt'
import type { ControllerFamily } from '../controllers/controllerFamily'
import type { PieceHold } from './floorTypes'
import Picture from './Picture'

/** Un téléchargement : l'image du jeu prend ses couleurs à mesure qu'il arrive. */
export function Download({ image, percent }: { image: string | null; percent: number }) {
  const picture = <Picture src={image} />
  return (
    <span className="floor-download" style={{ '--part': `${percent}%` } as CSSProperties}>
      <span className="floor-download-frame">
        <span className="floor-download-grey">{picture}</span>
        <span className="floor-download-colour">{picture}</span>
        <i className="floor-download-edge" />
      </span>
      <b>{formatPercent(Math.floor(percent))}</b>
    </span>
  )
}

export interface DiskSpot {
  id: string
  image: string | null
  x: number
  width: number
}

/** Le disque dur vu de face : chaque jeu y prend sa vraie place (`x`, `width` : pcLine.tsx). */
export function Disk({ spots, rest, free, hold }: { spots: DiskSpot[]; rest: { x: number; width: number }; free: { x: number; width: number; text: string }; hold: PieceHold }) {
  return (
    <span className="floor-disk">
      {spots.map((spot, n) => (
        <button
          key={spot.id}
          type="button"
          tabIndex={-1}
          className={`floor-disk-game${n === hold.part ? ' is-on' : ''}`}
          style={{ left: `${spot.x}vh`, width: `${spot.width}vh` }}
          onMouseMove={(e) => {
            if ((e.movementX || e.movementY) && !(n === hold.part && hold.on)) hold.pickPart(n)
          }}
          onClick={(e) => {
            e.stopPropagation()
            if (n === hold.part && hold.on) hold.runPart()
            else hold.pickPart(n)
          }}
        >
          <Picture src={spot.image} />
        </button>
      ))}
      {rest.width > 0.4 && <span className="floor-disk-rest" style={{ left: `${rest.x}vh`, width: `${rest.width}vh` }} />}
      <span className="floor-disk-free" style={{ left: `${free.x}vh`, width: `${free.width}vh` }}>
        <b>{free.text}</b>
        <i>{t('Go libres')}</i>
      </span>
    </span>
  )
}

const NONE: ReadonlySet<number> = new Set()
/** Une manette branchée. */
export function Pad({ family }: { family: ControllerFamily }) {
  return (
    <span className="floor-pad">
      <ControllerArt family={family} pressed={NONE} axes={[0, 0, 0, 0]} />
    </span>
  )
}

/** Le son : les dix barres du volume, allumées là où il sort. */
export function Volume({ level, live }: { level: number; live: boolean }) {
  return (
    <span className={`floor-volume${live ? ' is-live' : ''}`}>
      {Array.from({ length: 10 }, (_, n) => (
        <i key={n} className={live && level / 10 > n + 0.3 ? 'is-lit' : undefined} style={{ height: `${14 + n * 9.4}%` }} />
      ))}
    </span>
  )
}
