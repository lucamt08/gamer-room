// La fiche d'un jeu du Magasin (dans ShopPanel.tsx) : ses infos et OÙ L'ACHETER.
//
//  - en haut : sa grande image, son nom, ses genres, les avis des joueurs ;
//  - à gauche : « Où l'acheter », le moins cher d'abord, en deux familles :
//      · le magasin d'un launcher (Steam, GOG, Epic Games, Ubisoft Store…) : le jeu s'y achète directement ;
//      · les sites de clés (Instant Gaming, G2A, Kinguin…, la plupart d'après DLCompare) : on achète un CODE à entrer
//        dans le launcher ; sous le prix, le code promo du site et « frais compris » ;
//  - à droite : la description, les captures d'écran et les infos (développeur, sortie…).
// A sur une offre l'ouvre dans le panneau des fenêtres (Steam, ou le navigateur du joueur) : c'est là qu'on paie,
// avec son compte. Gamer Room ne voit aucun paiement. B revient à la liste (ShopPanel.tsx).
//
// En attendant les prix, la fiche montre déjà ce que la carte savait (nom, image) : rien ne saute à l'arrivée.
import { forwardRef } from 'react'
import type { GameSheet, ShopGame, ShopGamePage, ShopOffer } from '@shared/types'
import { language, locale, t } from '@shared/i18n'
import ControlHints from './ControlHints'
import { ShopOfferRow, offerKind, priceLabel } from './ShopCards'

interface Props {
  /** La carte qui a ouvert la fiche (affichée tout de suite). */
  card: ShopGame
  /** La fiche complète, ou null pendant qu'elle arrive. */
  page: ShopGamePage | null
  /** La fiche n'a pas pu être téléchargée (pas d'Internet…). */
  failed: boolean
  owned: boolean
  onBuy: (offer: ShopOffer) => void
  onBack: () => void
}

/** Les infos du jeu, toujours dans le même ordre ; une info absente n'est pas affichée. */
function facts(sheet: GameSheet | null): [string, string][] {
  if (!sheet) return []
  const list: [string, string][] = []
  if (sheet.developers.length) list.push([t('Développeur'), sheet.developers.join(', ')])
  if (sheet.publishers.length) list.push([t('Éditeur'), sheet.publishers.join(', ')])
  if (sheet.releaseDate) list.push([t('Sortie'), sheet.releaseDate])
  if (sheet.modes.length) list.push([t('Modes de jeu'), sheet.modes.join(', ')])
  if (sheet.controllerSupport) list.push([t('Manette'), sheet.controllerSupport === 'full' ? t('Compatible') : t('Compatibilité partielle')])
  if (sheet.metacritic) list.push(['Metacritic', `${sheet.metacritic} / 100`])
  return list
}

/**
 * « Clé Steam » → « clé Steam » : seule la première lettre passe en minuscule (le nom du launcher garde la sienne).
 * Seulement là où la langue commence par « clé » ou « magasin », pas par un nom propre (« Steam Key ») ni en allemand
 * (tous les noms y ont une majuscule).
 */
function lowerFirst(text: string): string {
  return ['fr', 'es', 'it', 'pt', 'pl', 'ru'].includes(language()) ? text.charAt(0).toLowerCase() + text.slice(1) : text
}

/**
 * « 121 135 » : un grand nombre, ses milliers séparés par une espace. (L'espace fine que met `toLocaleString` n'est
 * pas dessinée par la police de l'appli : on lisait « 121135 ». On la remplace par une espace ordinaire, insécable.)
 */
function thousands(count: number): string {
  return count.toLocaleString(locale()).replace(/\u202f/g, '\u00a0')
}

/** Une famille d'offres (launchers, sites de clés), avec sa phrase d'explication. */
function OfferGroup(props: { title: string; hint?: string; offers: ShopOffer[]; bestId: string | null; onBuy: (o: ShopOffer) => void }) {
  if (props.offers.length === 0) return null
  return (
    <div className="shop-offer-group">
      <h4 className="shop-offer-group-title">{props.title}</h4>
      {props.hint && <p className="hint shop-offer-group-hint">{props.hint}</p>}
      {props.offers.map((offer) => (
        <ShopOfferRow key={offer.id} offer={offer} best={offer.id === props.bestId} onBuy={props.onBuy} />
      ))}
    </div>
  )
}

const ShopGameView = forwardRef<HTMLDivElement, Props>(function ShopGameView({ card, page, failed, owned, onBuy, onBack }, ref) {
  const sheet = page?.sheet ?? null
  const name = page?.name ?? card.name
  const image = page?.image ?? card.image
  const offers = page?.offers ?? []
  const best = offers.find((offer) => offer.price !== null) ?? null
  const launchers = offers.filter((offer) => offer.kind === 'launcher')
  const keys = offers.filter((offer) => offer.kind === 'keys')
  const approximate = offers.some((offer) => offer.approximate)
  const genres = sheet?.genres ?? []

  return (
    <div className="shop-page" ref={ref}>
      <div className="shop-hero">
        {sheet?.background && <div className="shop-hero-bg" style={{ backgroundImage: `url("${sheet.background}")` }} aria-hidden="true" />}
        <button type="button" className="btn btn-ghost shop-back" onClick={onBack}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {t('Retour au magasin')}
        </button>
        <div className="shop-hero-main">
          <div className="shop-hero-image">{image ? <img src={image} alt="" draggable={false} /> : <span>{name}</span>}</div>
          <div className="shop-hero-text">
            <h3 className="shop-title">{name}</h3>
            {genres.length > 0 && (
              <div className="shop-genres">
                {genres.slice(0, 5).map((genre) => (
                  <span key={genre} className="shop-genre">
                    {genre}
                  </span>
                ))}
              </div>
            )}
            <div className="shop-hero-line">
              {owned && <span className="shop-owned shop-owned-inline">{t('Déjà dans ta bibliothèque')}</span>}
              {page?.reviews && (
                <span className="shop-reviews">
                  {t('Avis Steam : {label} · {percent} % ({thousands})', { label: page.reviews.label, percent: page.reviews.percent, thousands: thousands(page.reviews.count) })}
                </span>
              )}
            </div>
            {/* (chaque morceau a sa classe : la page du hub en fait la grande information de l'en-tête, shopPage.css ;
                dans la fenêtre, sans style à eux, ils se lisent comme une seule phrase) */}
            {best && (
              <p className="shop-best">
                <span className="shop-best-label">
                  {t('Meilleur prix')}<span className="shop-best-colon"> : </span>
                </span>
                <strong>{priceLabel(best.priceText, best.approximate)}</strong>
                <span className="shop-best-where"> {t('chez {store}', { store: best.store })}</span>
                <span className="shop-best-kind"> ({lowerFirst(offerKind(best))})</span>
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="shop-page-cols">
        <section className="shop-buy" aria-label={t("Où l'acheter")}>
          <h3 className="form-section">{t('Où l’acheter')}</h3>
          {!page && !failed && <p className="hint shop-wait">{t('Recherche des meilleurs prix dans les magasins…')}</p>}
          {failed && <p className="hint shop-wait">{t('Impossible de lire les prix pour le moment (pas d’Internet, ou les magasins ne répondent pas).')}</p>}
          {page && offers.length === 0 && <p className="hint shop-wait">{t('Aucun magasin ne vend ce jeu en ce moment.')}</p>}
          <OfferGroup
            title={t('Dans le magasin d’un launcher')}
            hint={launchers.length && keys.length ? t('Le jeu s’achète directement dans le launcher où il s’installe.') : undefined}
            offers={launchers}
            bestId={best?.id ?? null}
            onBuy={onBuy}
          />
          <OfferGroup
            title={t('Sites de clés')}
            hint={t('Une clé est un code à entrer dans le launcher (Steam le plus souvent) : le jeu s’ajoute à ton compte, comme s’il y avait été acheté.')}
            offers={keys}
            bestId={best?.id ?? null}
            onBuy={onBuy}
          />
          {approximate && (
            <p className="hint shop-note">{t('≈ : prix américain converti dans ta monnaie. Le prix exact s’affiche sur le site.')}</p>
          )}
          {keys.some((offer) => offer.promoCode || offer.feesIncluded) && (
            <p className="hint shop-note">
              {t('Prix des sites de clés : avec le code promo indiqué (à taper au moment de payer) et les frais de paiement du site, d’après le comparateur DLCompare.')}
            </p>
          )}
          {keys.some((offer) => offer.marketplace) && (
            <p className="hint shop-note">
              {t('Place de marché (G2A, Kinguin, Eneba…) : des vendeurs particuliers y revendent leurs clés. Souvent moins cher, mais sans la garantie de l’éditeur : regarde les avis du vendeur.')}
            </p>
          )}
          <p className="hint shop-note">{t('Le paiement se fait sur le site du magasin, avec ton compte : Gamer Room ne voit rien.')}</p>
        </section>

        {/* (focusable : à la manette, on peut y aller pour faire défiler la description) */}
        <section className="shop-about" tabIndex={0} aria-label={t('À propos du jeu')}>
          {sheet?.shortDescription && <p className="shop-desc">{sheet.shortDescription}</p>}
          {sheet && sheet.screenshots.length > 0 && (
            <div className="shop-shots">
              {/* (par 3 : une rangée pleine, pas une image seule en dessous) */}
              {sheet.screenshots.slice(0, sheet.screenshots.length >= 6 ? 6 : 3).map((shot) => (
                <img key={shot} src={shot} alt="" loading="lazy" draggable={false} />
              ))}
            </div>
          )}
          {facts(sheet).length > 0 && (
            <dl className="shop-facts">
              {facts(sheet).map(([label, value], index) => (
                <div key={index} className="shop-fact">
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {sheet && (
            <p className="gd-source">{sheet.source === 'gog' ? t('Source : page GOG du jeu') : t('Source : page Steam du jeu')}</p>
          )}
          {page && !sheet && <p className="hint">{t('Pas d’autres infos sur ce jeu.')}</p>}
        </section>
      </div>

      <ControlHints
        placement="inline"
        className="shop-help"
        hints={[
          { pad: 'face-down', keys: [t('Entrée'), 'clic'], label: t('Acheter ici') },
          { pad: 'stick-right', keys: ['molette'], label: t('Faire défiler') },
          { pad: 'face-right', keys: [t('Échap')], label: t('Retour au magasin') }
        ]}
      />
    </div>
  )
})

export default ShopGameView
