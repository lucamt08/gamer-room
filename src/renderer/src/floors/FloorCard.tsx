// Une CARTE d'un tiroir du menu sous le carrousel (floorTypes.ts : `look`). Tout y est compté en part de la hauteur de la
// carte (l'unité `cqh` du CSS) : la même carte est juste à toutes les tailles. Allure : floorCards.css.
import { TILE_ICON_PATHS } from '../home/TileIcon'
import type { FloorCardItem } from './floorTypes'
import Picture from './Picture'
import { Stars } from './Stars'

interface Props {
  card: FloorCardItem
  on: boolean
  /** On est dans le tiroir : le nom des cartes qui ne sont pas choisies est écrit dessus (celui de la carte choisie est
      écrit en grand, dessous). */
  named: boolean
}

export default function FloorCard({ card, on, named }: Props) {
  const { look } = card
  const title = look === 'image' && card.ratio > 0.9
  return (
    <span className={`floor-card is-${look} floor-role-${card.role}${on ? ' is-on' : ''}${card.dim ? ' is-dim' : ''}${card.live ? ' is-live' : ''}`}>
      <Face card={card} />
      {title && (
        <span className={`floor-card-title${named ? ' is-shown' : ''}`}>
          <b>{card.label}</b>
        </span>
      )}
      {card.tag && <span className="floor-card-tag">{card.tag}</span>}
      {card.notes && (
        <span className="floor-card-notes" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      )}
      {card.bar !== undefined && (
        <span className="floor-card-bar">
          <i style={{ width: `${Math.round(Math.min(1, Math.max(0, card.bar)) * 1000) / 10}%` }} />
        </span>
      )}
    </span>
  )
}


function Face({ card }: { card: FloorCardItem }) {
  const big = card.big ?? ''
  switch (card.look) {
    case 'text':
      return (
        <>
          <Picture src={card.image} lazy />
          <span className="floor-card-words">
            <i>{card.small}</i>
            <b className={big.length > 9 ? 'is-long' : big.length > 5 ? 'is-mid' : undefined}>{big}</b>
          </span>
        </>
      )
    case 'review':
      return (
        <>
          <Picture src={card.image} lazy />
          <span className="floor-card-words">
            <i>{card.small}</i>
            {big && <q>{big}</q>}
            {card.rating !== undefined && <Stars rating={card.rating ?? 0} />}
          </span>
        </>
      )
    case 'badge':
      return (
        <span className="floor-card-badge">
          <Picture src={card.image} className="floor-badge-icon" lazy instead={<TrophyIcon />} />
          <i>{card.small}</i>
          <b>{card.label}</b>
        </span>
      )
    case 'plate':
      return (
        <span className="floor-card-plate" style={card.plate && { background: card.plate.back, color: card.plate.ink }}>
          <b>{big || card.label}</b>
        </span>
      )
    default:
      return <Picture src={card.image} lazy />
  }
}

/** Un succès dont l'icône n'existe pas. */
const TrophyIcon = () => (
  <svg className="floor-badge-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d={TILE_ICON_PATHS.trophy} />
  </svg>
)
