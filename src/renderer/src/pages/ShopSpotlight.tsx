// Le jeu choisi, en GRAND, en haut à gauche de la page Magasin (ShopPage.tsx) : d'où il vient (catégorie, rangée),
// son nom, sa réduction et son prix, où il est à ce prix, et le bouton qui ouvre sa fiche (« Voir les prix »).
// Il change avec la carte choisie dans les rangées ; sa grande image est à côté (ShopHero.tsx).
//
// La ligne du prix se lit dans le même ordre que sous les cartes (ShopRows.tsx) : réduction, prix, ancien prix
// barré, puis où et jusqu'à quand. La pastille de la réduction a le même dessin aux deux endroits (shopPage.css).
import type { ShopGame } from '@shared/types'
import { formatPercent, t } from '@shared/i18n'
import { ControlKey } from '../components/ControlHints'
import { shortDate } from '../components/NewsCards'
import { oldPriceLabel, priceLabel } from '../components/ShopCards'

interface Props {
  game: ShopGame
  /** « Clés en promo · Les clés les moins chères… » : la catégorie et la rangée d'où vient le jeu. */
  eyebrow: string
  /** Déjà dans la bibliothèque du joueur. */
  owned: boolean
  onOpen: () => void
}

/** Les morceaux d'une phrase (« chez Steam », « jusqu'au 4 janv. »), séparés par un point médian. */
function joined(parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' · ')
}

/** Le prix en grand : gratuit (jeu offert), pas encore sorti (sa date), ou réduction, prix et ancien prix. */
function Price({ game }: { game: ShopGame }) {
  const now = Date.now()
  const oldText = oldPriceLabel(game.originalPrice)
  const oldPrice = oldText && <s className="shp-price-old">{oldText}</s>
  // Jeu offert (Epic) : gratuit maintenant, ou bientôt
  if (game.discountPercent === 100) {
    const soon = !!game.startsAt && game.startsAt > now
    const when = soon && game.startsAt ? t('dès le {shortDate}', { shortDate: shortDate(game.startsAt) }) : game.endsAt ? t("jusqu'au {shortDate}", { shortDate: shortDate(game.endsAt) }) : ''
    const where = joined([game.store && t('chez {store}', { store: game.store }), when])
    return (
      <div className="shp-price">
        <span className="shp-price-now">{soon ? t('Bientôt gratuit') : t('Gratuit')}</span>
        {oldPrice}
        {where && <span className="shp-price-where">{where}</span>}
      </div>
    )
  }
  // Pas encore sorti (et pas de prix) : sa date
  if (!game.price) {
    const when = game.releaseText ?? (game.startsAt && game.startsAt > now ? t('Sortie le {shortDate}', { shortDate: shortDate(game.startsAt) }) : null)
    return when ? (
      <div className="shp-price">
        <span className="shp-price-where shp-price-date">{when}</span>
      </div>
    ) : null
  }
  const until = !!game.endsAt && game.endsAt > now && t("jusqu'au {shortDate}", { shortDate: shortDate(game.endsAt) })
  const where = joined([game.store && t('chez {store}', { store: game.store }), until])
  return (
    <div className="shp-price">
      {game.discountPercent > 0 && <span className="shp-cut shp-price-cut">{formatPercent(-game.discountPercent)}</span>}
      <span className="shp-price-now">{priceLabel(game.price, game.approximate)}</span>
      {oldPrice}
      {where && <span className="shp-price-where">{where}</span>}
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
          <ControlKey pad="face-down" keyName={t('Entrée')} size={18} />
          {t('Voir les prix')}
        </button>
        {owned && <span className="shp-owned">{t('Déjà dans ta bibliothèque')}</span>}
      </div>
    </div>
  )
}
