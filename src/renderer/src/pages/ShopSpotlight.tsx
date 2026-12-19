// Le jeu choisi, en GRAND, en haut à gauche de la page Magasin (ShopPage.tsx) : d'où il vient (catégorie, rangée),
// son nom, sa réduction et son prix, où il est à ce prix, et le bouton qui ouvre sa fiche (« Voir les prix »).
// Il change avec la carte choisie dans les rangées ; sa grande image est à côté (ShopHero.tsx).
import type { ShopGame } from '@shared/types'
import { ControlKey } from '../components/ControlHints'
import { shortDate } from '../components/NewsCards'
import { priceLabel } from '../components/ShopCards'

interface Props {
  game: ShopGame
  /** « Meilleurs prix · Les plus grosses réductions » : la catégorie et la rangée d'où vient le jeu. */
  eyebrow: string
  /** Déjà dans la bibliothèque du joueur. */
  owned: boolean
  onOpen: () => void
}

/** Le prix en grand : gratuit (jeu offert), pas encore sorti (sa date), ou réduction, ancien prix et prix. */
function Price({ game }: { game: ShopGame }) {
  const now = Date.now()
  // Jeu offert (Epic) : gratuit maintenant, ou bientôt
  if (game.discountPercent === 100 && game.price === 'Gratuit') {
    const soon = !!game.startsAt && game.startsAt > now
    return (
      <div className="shp-price">
        <span className="shp-price-now">{soon ? 'Bientôt gratuit' : 'Gratuit'}</span>
        {game.originalPrice && <s className="shp-price-old">{game.originalPrice}</s>}
        <span className="shp-price-where">
          {soon && game.startsAt ? `dès le ${shortDate(game.startsAt)}` : game.endsAt ? `jusqu'au ${shortDate(game.endsAt)}` : ''}
          {game.store ? ` · ${game.store}` : ''}
        </span>
      </div>
    )
  }
  // Pas encore sorti (et pas de prix) : sa date
  if (!game.price) {
    const when = game.releaseText ?? (game.startsAt && game.startsAt > now ? `Sortie le ${shortDate(game.startsAt)}` : null)
    return when ? (
      <div className="shp-price">
        <span className="shp-price-where shp-price-date">{when}</span>
      </div>
    ) : null
  }
  return (
    <div className="shp-price">
      {game.discountPercent > 0 && <span className="shp-price-cut">-{game.discountPercent} %</span>}
      <span className="shp-price-now">{priceLabel(game.price, game.approximate)}</span>
      {game.originalPrice && <s className="shp-price-old">{game.originalPrice}</s>}
      <span className="shp-price-where">
        {game.store ? `chez ${game.store}` : ''}
        {game.endsAt && game.endsAt > now ? ` · jusqu'au ${shortDate(game.endsAt)}` : ''}
      </span>
    </div>
  )
}

export default function ShopSpotlight({ game, eyebrow, owned, onOpen }: Props) {
  return (
    // (la clé : le bloc rejoue sa petite arrivée à chaque jeu, shopPage.css)
    <div className="shp-spot" key={game.id}>
      <p className="shp-eyebrow">{eyebrow}</p>
      <h2 className="shp-title">{game.name}</h2>
      <Price game={game} />
      <div className="shp-spot-actions">
        <button type="button" tabIndex={-1} className="shp-open" onClick={onOpen}>
          <ControlKey pad="face-down" keyName="Entrée" size={18} />
          Voir les prix
        </button>
        {owned && <span className="shop-owned shop-owned-inline">Déjà dans ta bibliothèque</span>}
      </div>
    </div>
  )
}
