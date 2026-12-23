// Les cartes du Magasin (ShopPanel.tsx) : un jeu, son image, et la ligne du prix (réduction, ancien prix, prix,
// magasin). Ce sont des boutons : la manette s'y déplace avec la croix / le stick, A ouvre la fiche du jeu.
// Elles reprennent l'allure des cartes du menu Nouveautés (classes news-card…), pour que toutes les DA les habillent
// pareil.
import type { ShopGame, ShopOffer } from '@shared/types'
import { formatPercent, language, t } from '@shared/i18n'
import { shortDate } from './NewsCards'

/**
 * Le même dessin pour tous les prix : « 20,23€ » (Steam) et « 20,23 € » (les autres magasins) s'écrivent pareil,
 * avec une espace qui ne se coupe pas avant le signe de la monnaie (sinon deux prix voisins ne s'alignent pas).
 */
export function tidyPrice(text: string): string {
  return text.replace(/(\d)\s*€/g, '$1\u00a0€')
}

/**
 * L'ancien prix à barrer, bien écrit ; null s'il n'y en a pas ou s'il vaut zéro (certains jeux offerts arrivent avec
 * un ancien prix « 0 » : un zéro barré ne dit rien).
 */
export function oldPriceLabel(text: string | null | undefined): string | null {
  return text && /[1-9]/.test(text) ? tidyPrice(text) : null
}

/** « ≈ 14,99 € » pour un prix converti depuis une autre monnaie, sinon le prix tel quel. */
export function priceLabel(text: string, approximate?: boolean): string {
  const price = tidyPrice(text)
  return approximate && price !== t('Gratuit') ? `≈ ${price}` : price
}

/** La ligne sous le nom : prix (ou date de sortie, ou « Gratuit jusqu'au… »), puis où. */
export function PriceLine({ game }: { game: ShopGame }) {
  const now = Date.now()
  const oldPrice = oldPriceLabel(game.originalPrice)
  // Jeu offert (Epic) : gratuit maintenant ou bientôt
  if (game.discountPercent === 100) {
    const soon = !!game.startsAt && game.startsAt > now
    return (
      <div className="news-card-line">
        <span className={`news-badge${soon ? ' news-badge-soon' : ''}`}>{soon ? t('Bientôt') : t('Gratuit')}</span>
        {oldPrice && <s className="news-old-price">{oldPrice}</s>}
        <span className="news-when">
          {soon && game.startsAt ? t('dès le {shortDate}', { shortDate: shortDate(game.startsAt) }) : game.endsAt ? t("jusqu'au {shortDate}", { shortDate: shortDate(game.endsAt) }) : ''}
        </span>
      </div>
    )
  }
  // Pas encore sorti (et pas de prix) : sa date
  if (!game.price && (game.releaseText || (game.startsAt && game.startsAt > now))) {
    return (
      <div className="news-card-line">
        <span className="news-when">{game.releaseText ?? t('Sortie le {shortDate}', { shortDate: shortDate(game.startsAt!) })}</span>
      </div>
    )
  }
  return (
    <div className="news-card-line">
      {game.discountPercent > 0 && <span className="news-badge">{formatPercent(-game.discountPercent)}</span>}
      {oldPrice && <s className="news-old-price">{oldPrice}</s>}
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
        {owned && <span className="shop-owned">{t('Dans ta bibliothèque')}</span>}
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
  if (offer.kind === 'launcher') return offer.activatesOn ? t('Magasin {activatesOn}', { activatesOn: offer.activatesOn }) : t('Magasin officiel')
  return offer.activatesOn ? t('Clé {activatesOn}', { activatesOn: offer.activatesOn }) : t('Clé à activer')
}

/**
 * « Clé Steam » → « clé Steam » : seule la première lettre passe en minuscule (le nom du launcher garde la sienne).
 * Seulement là où la langue commence par « clé » ou « magasin », pas par un nom propre (« Steam Key ») ni en allemand
 * (tous les noms y ont une majuscule).
 */
export function lowerFirst(text: string): string {
  return ['fr', 'es', 'it', 'pt', 'pl', 'ru'].includes(language()) ? text.charAt(0).toLowerCase() + text.slice(1) : text
}

/** Sous le prix : le code promo à taper et « frais compris » (sites de clés suivis par DLCompare). */
function offerExtra(offer: ShopOffer): string {
  return [offer.promoCode ? t('code {promo}', { promo: offer.promoCode }) : '', offer.feesIncluded ? t('frais compris') : ''].filter(Boolean).join(' · ')
}

interface OfferProps {
  offer: ShopOffer
  best: boolean
  onBuy: (offer: ShopOffer) => void
}

/** Une ligne « où l'acheter » de la fiche : le magasin, ce qu'on y achète, le prix, et « Acheter ». */
export function ShopOfferRow({ offer, best, onBuy }: OfferProps) {
  const oldPrice = oldPriceLabel(offer.originalPriceText)
  return (
    <button className={`shop-offer${best ? ' shop-offer-best' : ''}`} data-offer-id={offer.id} onClick={() => onBuy(offer)}>
      <span className="shop-offer-store">
        <span className="shop-offer-name">
          {offer.store}
          {best && <span className="shop-offer-tag">{t('Meilleur prix')}</span>}
        </span>
        <span className="shop-offer-kind">
          {offerKind(offer)}
          {offer.marketplace ? ` · ${t('place de marché')}` : ''}
          {offer.endsAt ? ` · ${t("promo jusqu'au {date}", { date: shortDate(offer.endsAt) })}` : ''}
        </span>
      </span>
      <span className="shop-offer-price">
        {offer.discountPercent > 0 && <span className="news-badge">{formatPercent(-offer.discountPercent)}</span>}
        {oldPrice && <s className="news-old-price">{oldPrice}</s>}
        <span className="shop-offer-total">
          <span className="shop-offer-amount">{priceLabel(offer.priceText, offer.approximate)}</span>
          {offerExtra(offer) && <span className="shop-offer-extra">{offerExtra(offer)}</span>}
        </span>
      </span>
      <span className="shop-offer-go" aria-hidden="true">
        {offer.price === null ? t('Voir') : t('Acheter')}
        <svg viewBox="0 0 24 24">
          <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </button>
  )
}
