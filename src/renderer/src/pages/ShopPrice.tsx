// Ce qu'on écrit pour un PRIX dans la page Magasin, toujours dans le même ordre : le prix, la réduction, l'ancien prix,
// puis où et jusqu'à quand. Sous les cartes et dans la grande case (`CardText`) ; en grand, pour le jeu regardé et dans
// sa fiche (`BigPrice`). Le prix est de la couleur du texte ; seule la réduction est colorée (`.shp-cut`).
import type { ShopGame } from '@shared/types'
import { formatPercent, t } from '@shared/i18n'
import { shortDate } from '../components/NewsCards'
import { oldPriceLabel, priceLabel } from '../components/ShopCards'

interface PriceText {
  /** Le prix, ou « Offert », « Gratuit », ou la date d'un jeu pas encore sorti ; null : on ne sait pas. */
  main: string | null
  /** C'est une date, pas un prix. */
  isDate: boolean
  /** « −75 % », ou null. */
  cut: string | null
  old: string | null
  /** « Steam, jusqu’au 4 janv. » */
  where: string
}

export const cutLabel = (percent: number): string | null => (percent > 0 ? formatPercent(-percent) : null)

/** Pas encore en vente : on n'a que sa date. */
export const isUpcoming = (game: ShopGame): boolean => !game.price && !!(game.releaseText || (game.startsAt && game.startsAt > Date.now()))

export function priceText(game: ShopGame): PriceText {
  const now = Date.now()
  const until = game.endsAt && game.endsAt > now ? t("jusqu'au {shortDate}", { shortDate: shortDate(game.endsAt) }) : null
  const where = [game.store, until].filter(Boolean).join(', ')
  // Jeu offert (Epic) : maintenant, ou bientôt
  if (game.discountPercent === 100 && game.price === t('Gratuit')) {
    if (game.startsAt && game.startsAt > now) {
      return { main: t('Offert dès le {date}', { date: shortDate(game.startsAt) }), isDate: true, cut: null, old: null, where: game.store ?? '' }
    }
    return { main: t('Offert'), isDate: false, cut: null, old: oldPriceLabel(game.originalPrice), where }
  }
  if (!game.price) {
    const date = game.releaseText ?? (game.startsAt && game.startsAt > now ? t('Sortie le {shortDate}', { shortDate: shortDate(game.startsAt) }) : null)
    return { main: date, isDate: true, cut: null, old: null, where: '' }
  }
  return {
    main: priceLabel(game.price, game.approximate),
    isDate: false,
    cut: cutLabel(game.discountPercent),
    old: oldPriceLabel(game.originalPrice),
    where
  }
}

/** Sous une carte : le nom du jeu, puis son prix. (Où et jusqu'à quand : seulement sous la carte choisie, shopPage.css.)
 *  Sans jeu (la grande case, à l'ouverture), l'élément est là quand même : shopStage.ts le garde. */
export function CardText({ game, owned }: { game: ShopGame | null; owned: boolean }) {
  if (!game) return <span className="shp-card-text" />
  const price = priceText(game)
  return (
    <span className="shp-card-text">
      <span className="shp-card-name">{game.name}</span>
      <span className="shp-card-price">
        {owned ? (
          <span className="shp-card-quiet">{t('Déjà à toi')}</span>
        ) : (
          <>
            {price.main && (price.isDate ? <span className="shp-card-quiet">{price.main}</span> : <b>{price.main}</b>)}
            {price.cut && <span className="shp-cut">{price.cut}</span>}
            {price.where && <span className="shp-card-where">{price.where}</span>}
          </>
        )}
      </span>
    </span>
  )
}

/** En grand : le jeu regardé, en haut de la page (`owned` : il est déjà dans la bibliothèque). */
export function BigPrice({ game, owned }: { game: ShopGame; owned: boolean }) {
  const price = priceText(game)
  if (owned) return <div className="shp-price shp-owned">{t('Déjà dans ta bibliothèque')}</div>
  if (!price.main) return null
  return (
    <div className="shp-price">
      <b className="shp-price-now">{price.main}</b>
      {price.cut && <span className="shp-cut">{price.cut}</span>}
      {price.old && <s>{price.old}</s>}
      {price.where && <span>{price.where}</span>}
    </div>
  )
}
