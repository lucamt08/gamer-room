// Les RANGÉES de la page Magasin (ShopPage.tsx) : une rangée de cartes par famille de jeux (« Meilleurs prix du
// moment », « Promos Steam »…), empilées. La rangée choisie est en haut, entière ; celle du dessous se devine, plus
// pâle (un clic dessus y descend) ; les autres sont rangées. Haut / bas changent de rangée, gauche / droite de carte.
//
// Rien n'est choisi par le focus du navigateur ici : la carte choisie est un simple numéro (rangée, carte) tenu par
// ShopPage.tsx. La rangée glisse juste assez pour que la carte choisie reste à l'écran (`shift` : numéro de la 1re
// carte visible). La souris ne choisit une carte que si elle BOUGE (`movementX`) : sinon une souris immobile volait
// le choix de la manette dès que la rangée glissait sous elle.
import type { CSSProperties } from 'react'
import type { ShopGame } from '@shared/types'
import { t, tn } from '@shared/i18n'
import { PriceLine } from '../components/ShopCards'

/** Nombre de cartes entières visibles dans une rangée (la suivante dépasse un peu : shopPage.css, --shp-card-w). */
export const VISIBLE_CARDS = 5

/** Une rangée : une famille de jeux d'un onglet du magasin (ou les résultats d'une recherche). */
export interface ShopRow {
  id: string
  /** L'onglet du magasin d'où elle vient (« best », « keys »…), et son nom : la catégorie affichée au-dessus. */
  tab: string
  tabLabel: string
  label: string
  /** Une phrase sur ces prix (d'où ils viennent…). */
  hint?: string
  games: ShopGame[]
}

/** Où l'on est dans une rangée : la carte choisie, et la première carte visible. */
export interface RowPlace {
  col: number
  shift: number
}

interface Props {
  rows: ShopRow[]
  /** La rangée choisie. */
  row: number
  places: Record<string, RowPlace>
  owned: (game: ShopGame) => boolean
  /** La souris passe sur une carte (en bougeant) : elle est choisie. */
  onPick: (row: number, col: number) => void
  /** Clic sur une carte. */
  onOpen: (row: number, col: number) => void
  /** Molette : rangée suivante (1) ou précédente (-1). */
  onStep: (step: 1 | -1) => void
}

/** La première phrase d'une explication (« Grosses réductions sur des jeux bien notés, tous magasins confondus. »). */
function firstSentence(text: string): string {
  const end = text.indexOf('. ')
  return end < 0 ? text : text.slice(0, end + 1)
}

export default function ShopRows({ rows, row, places, owned, onPick, onOpen, onStep }: Props) {
  return (
    <div className="shp-rows" onWheel={(event) => event.deltaY !== 0 && onStep(event.deltaY > 0 ? 1 : -1)}>
      {rows.map((item, index) => {
        const offset = index - row
        // (seulement les rangées proches : celle du dessus qui s'en va, la choisie, les deux du dessous)
        if (offset < -1 || offset > 2) return null
        const place = places[item.id] ?? { col: 0, shift: 0 }
        const state = offset === 0 ? 'is-current' : offset === 1 ? 'is-next' : offset < 0 ? 'is-above' : 'is-far'
        return (
          <section key={item.id} className={`shp-row ${state}`} style={{ '--offset': offset } as CSSProperties} aria-label={item.label}>
            <h3 className="shp-row-title">
              <span className="shp-row-name">{item.label}</span>
              <span className="shp-row-count">
                {tn(item.games.length, '{n} jeu', '{n} jeux')}
              </span>
              {/* (sa première phrase seulement : la suite, plus longue, se lit en laissant la souris dessus) */}
              {item.hint && (
                <span className="shp-row-hint" title={item.hint}>
                  {firstSentence(item.hint)}
                </span>
              )}
            </h3>
            <div className="shp-track" style={{ '--shift': place.shift } as CSSProperties}>
              {item.games.map((game, col) => (
                <button
                  key={game.id}
                  type="button"
                  tabIndex={-1}
                  className={`shp-card${offset === 0 && col === place.col ? ' is-chosen' : ''}`}
                  title={game.name}
                  onMouseMove={(event) => {
                    if (event.movementX !== 0 || event.movementY !== 0) onPick(index, col)
                  }}
                  onClick={() => onOpen(index, col)}
                >
                  <span className="shp-card-image">
                    {game.image ? <img src={game.image} alt="" loading="lazy" draggable={false} /> : <span>{game.name}</span>}
                    {owned(game) && <span className="shop-owned">{t('Dans ta bibliothèque')}</span>}
                  </span>
                  <span className="shp-card-text">
                    <span className="shp-card-name">{game.name}</span>
                    <PriceLine game={game} />
                  </span>
                </button>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
