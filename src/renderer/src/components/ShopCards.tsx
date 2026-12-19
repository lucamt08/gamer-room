// Les cartes du Magasin (ShopPanel.tsx) : un jeu, son image, et la ligne du prix (réduction, ancien prix, prix,
// magasin). Ce sont des boutons : la manette s'y déplace avec la croix / le stick, A ouvre la fiche du jeu.
// Elles reprennent l'allure des cartes du menu Nouveautés (classes news-card…), pour que toutes les DA les habillent
// pareil.
import type { ShopGame, ShopOffer } from '@shared/types'
import { shortDate } from './NewsCards'

/** « ≈ 14,99 € » pour un prix converti depuis une autre monnaie, sinon le prix tel quel. */
export function priceLabel(text: string, approximate?: boolean): string {
  return approximate && text !== 'Gratuit' ? `≈ ${text}` : text
}

/** La ligne sous le nom : prix (ou date de sortie, ou « Gratuit jusqu'au… »), puis où. */
export function PriceLine({ game }: { game: ShopGame }) {
  const now = Date.now()
  // Jeu offert (Epic) : gratuit maintenant ou bientôt
  if (game.discountPercent === 100 && game.price === 'Gratuit') {
    const soon = !!game.startsAt && game.startsAt > now
    return (
      <div className="news-card-line">
        <span className={`news-badge${soon ? ' news-badge-soon' : ''}`}>{soon ? 'Bientôt' : 'Gratuit'}</span>
        {game.originalPrice && <s className="news-old-price">{game.originalPrice}</s>}
        <span className="news-when">
          {soon && game.startsAt ? `dès le ${shortDate(game.startsAt)}` : game.endsAt ? `jusqu'au ${shortDate(game.endsAt)}` : ''}
        </span>
      </div>
    )
  }
  // Pas encore sorti (et pas de prix) : sa date
  if (!game.price && (game.releaseText || (game.startsAt && game.startsAt > now))) {
    return (
      <div className="news-card-line">
        <span className="news-when">{game.releaseText ?? `Sortie le ${shortDate(game.startsAt!)}`}</span>
      </div>
    )
  }
  return (
    <div className="news-card-line">
      {game.discountPercent > 0 && <span className="news-badge">-{game.discountPercent} %</span>}
      {game.originalPrice && <s className="news-old-price">{game.originalPrice}</s>}
      {game.price && <span className="news-price">{priceLabel(game.price, game.approximate)}</span>}
      {game.store && <span className="news-when shop-card-store">{game.store}</span>}
    </div>
  )
}

interface CardProps {
  game: ShopGame
  /** Déjà dans la bibliothèque du joueur : une pastille le dit. */
  owned: boolean
  onOpen: (game: ShopGame) => void
}

export function ShopCard({ game, owned, onOpen }: CardProps) {
  return (
    <button className="news-card shop-card" data-shop-id={game.id} onClick={() => onOpen(game)} title={game.name}>
      <div className="news-card-image">
        {game.image ? <img src={game.image} alt="" loading="lazy" draggable={false} /> : <span>{game.name}</span>}
        {owned && <span className="shop-owned">Dans ta bibliothèque</span>}
      </div>
      <div className="news-card-text">
        <span className="news-card-name">{game.name}</span>
        <PriceLine game={game} />
      </div>
    </button>
  )
}

/** Ce qu'on achète chez ce magasin : « Magasin Steam », « Clé Steam », « Clé à activer ». */
export function offerKind(offer: ShopOffer): string {
  if (offer.kind === 'launcher') return offer.activatesOn ? `Magasin ${offer.activatesOn}` : 'Magasin officiel'
  return offer.activatesOn ? `Clé ${offer.activatesOn}` : 'Clé à activer'
}

/** Sous le prix : le code promo à taper et « frais compris » (sites de clés suivis par DLCompare). */
function offerExtra(offer: ShopOffer): string {
  return [offer.promoCode ? `code ${offer.promoCode}` : '', offer.feesIncluded ? 'frais compris' : ''].filter(Boolean).join(' · ')
}

interface OfferProps {
  offer: ShopOffer
  best: boolean
  onBuy: (offer: ShopOffer) => void
}

/** Une ligne « où l'acheter » de la fiche : le magasin, ce qu'on y achète, le prix, et « Acheter ». */
export function ShopOfferRow({ offer, best, onBuy }: OfferProps) {
  return (
    <button className={`shop-offer${best ? ' shop-offer-best' : ''}`} data-offer-id={offer.id} onClick={() => onBuy(offer)}>
      <span className="shop-offer-store">
        <span className="shop-offer-name">
          {offer.store}
          {best && <span className="shop-offer-tag">Meilleur prix</span>}
        </span>
        <span className="shop-offer-kind">
          {offerKind(offer)}
          {offer.marketplace ? ' · place de marché' : ''}
          {offer.endsAt ? ` · promo jusqu'au ${shortDate(offer.endsAt)}` : ''}
        </span>
      </span>
      <span className="shop-offer-price">
        {offer.discountPercent > 0 && <span className="news-badge">-{offer.discountPercent} %</span>}
        {offer.originalPriceText && <s className="news-old-price">{offer.originalPriceText}</s>}
        <span className="shop-offer-total">
          <span className="shop-offer-amount">{priceLabel(offer.priceText, offer.approximate)}</span>
          {offerExtra(offer) && <span className="shop-offer-extra">{offerExtra(offer)}</span>}
        </span>
      </span>
      <span className="shop-offer-go" aria-hidden="true">
        {offer.price === null ? 'Voir' : 'Acheter'}
        <svg viewBox="0 0 24 24">
          <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </button>
  )
}
