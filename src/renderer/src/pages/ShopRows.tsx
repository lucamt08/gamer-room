// Les CARTES de la page Magasin (ShopPage.tsx) : une ligne par famille de jeux (« Meilleurs prix du moment », « Promos
// Steam »…), ou les résultats d'une recherche. Ici, on les pose dans la page UNE fois, sans place ni taille : c'est
// shopStage.ts qui les place et les déplace (il retrouve les cartes dans l'ordre où elles sont écrites ici).
//
// Rien n'est choisi par le focus du navigateur : la carte choisie porte la classe `is-chosen`, mise par la scène.
// L'image d'une carte n'est demandée (`data-src` → `src`) que quand elle va se voir : il y a des centaines de jeux.
// Une carte sans jeu (NO_GAME, shopGhosts.ts) est une place vide : la suite de la ligne n'est pas encore arrivée.
import { forwardRef, memo } from 'react'
import type { ShopGame } from '@shared/types'
import { t } from '@shared/i18n'
import PadGlyph from '../components/PadGlyph'
import ShopHero from './ShopHero'
import { CardText } from './ShopPrice'
import { NO_GAME } from './shopGhosts'
import type { FeatureLook } from './shopStage'

/** Une ligne : une famille de jeux d'un onglet du magasin (ou les résultats d'une recherche). */
export interface ShopRow {
  id: string
  /** L'onglet du magasin d'où elle vient (« best », « keys »…). */
  tab: string
  tabLabel: string
  label: string
  /** Une phrase sur ces prix (d'où ils viennent…) : se lit en laissant la souris sur le nom. */
  hint?: string
  games: ShopGame[]
  /** Elle a une suite : le nom de sa liste, pour la demander (useShopMore.ts) */
  list?: string
  /** Combien de jeux elle avait au départ (ceux d'après sont sa suite) */
  first?: number
  /** Combien de places vides au bout, en attendant la suite */
  ghosts?: number
}

type Owned = (game: ShopGame) => boolean

/** La grande case : dans les lignes, son image remplit le haut de l'écran, derrière tout le reste. */
export const ShopBig = forwardRef<HTMLDivElement, { game: ShopGame | null; look: FeatureLook; owned: Owned }>(function ShopBig({ game, look, owned }, ref) {
  return (
    <div className="shp-back" ref={ref}>
      <button type="button" tabIndex={-1} className="shp-card shp-big">
        <span className="shp-card-image">
          <ShopHero game={game} look={look} />
        </span>
        <CardText game={game === NO_GAME ? null : game} owned={!!game && owned(game)} />
      </button>
    </div>
  )
})

/** Une carte. (Gardée telle quelle quand la suite de sa ligne arrive : il peut y en avoir mille.) */
const ShopRowCard = memo(function ShopRowCard({ game, owned }: { game: ShopGame; owned: Owned }) {
  const empty = game === NO_GAME
  return (
    <button type="button" tabIndex={-1} className="shp-card" aria-hidden={empty || undefined}>
      <span className="shp-card-image">
        {/* (elle ne se montre qu'une fois arrivée, jamais à moitié : shopStage.ts, shopLoading.css) */}
        {game.image && <img data-src={game.image} alt="" draggable={false} />}
      </span>
      <CardText game={empty ? null : game} owned={!empty && owned(game)} />
    </button>
  )
})

/** Toutes les cartes, et les deux traits de la carte choisie (shopUnderline.ts). */
export const ShopCardsLayer = memo(
  forwardRef<HTMLDivElement, { rows: ShopRow[]; owned: Owned }>(function ShopCardsLayer({ rows, owned }, ref) {
    return (
      <div className="shp-cards" ref={ref}>
        {rows.map((row) => {
          const { games, first = games.length, ghosts = 0 } = row
          return Array.from({ length: games.length + ghosts }, (_, i) => {
            const game = games[i] ?? NO_GAME
            // (la suite est reconnue à sa place : la place vide n° 40 DEVIENT le 40e jeu)
            return <ShopRowCard key={i < first && game.id ? `${row.id}/${game.id}` : `${row.id}/+${i}`} game={game} owned={owned} />
          })
        })}
        <i className="shp-line" aria-hidden="true" />
        <i className="shp-line" aria-hidden="true" />
      </div>
    )
  })
)

/** Le nom de chaque ligne et, juste à côté, « Tout voir » (puis « Replier ») : un clic sur l'un ou l'autre. */
export const ShopNamesLayer = memo(
  forwardRef<HTMLDivElement, { rows: ShopRow[]; onToggle: (row: number) => void }>(function ShopNamesLayer({ rows, onToggle }, ref) {
    return (
      <div className="shp-names" ref={ref}>
        {rows.map((row, index) => (
          <button key={row.id} type="button" tabIndex={-1} className="shp-name" onClick={() => onToggle(index)}>
            <span className="shp-name-text" title={row.hint}>
              {row.label}
            </span>
            <span className="shp-all">
              <span className="shp-all-words">
                <span>{t('Tout voir')}</span>
                <span>{t('Replier')}</span>
              </span>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 9.5l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="shp-key">
                <PadGlyph name="face-up" />
              </span>
            </span>
          </button>
        ))}
      </div>
    )
  })
)
