// La FICHE d'un jeu dans la page Magasin (ShopPage.tsx), par-dessus les lignes : ses infos et OÙ L'ACHETER. L'image de la
// carte s'envole et devient la grande image de la fiche (shopFlight.ts) ; le reste arrive ensuite.
//
//  - à gauche : le nom, le meilleur prix, et UN mot à presser (« Acheter chez Steam ») : c'est l'offre la moins chère.
//    Dessous, « Ailleurs » : les autres magasins, du moins cher au plus cher, une ligne chacun ;
//  - à droite : la description, trois images, et ce qu'il faut savoir avant de payer.
// A ouvre l'offre choisie dans le panneau des fenêtres (Steam, ou le navigateur du joueur) : c'est là qu'on paie.
// Gamer Room ne voit aucun paiement. La manette et les flèches : components/shopSheetNav.ts (`data-offer-id`).
//
// La fenêtre des DA de test montre la même chose, à sa façon : components/ShopGameView.tsx.
import { forwardRef, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type RefObject } from 'react'
import type { GameSheet, ShopOffer } from '@shared/types'
import { formatPercent, t } from '@shared/i18n'
import { shortDate } from '../components/NewsCards'
import { lowerFirst, offerKind, oldPriceLabel, priceLabel } from '../components/ShopCards'
import type { ShopOpen } from '../components/useShop'
import ShopHero, { type HeroPicture } from './ShopHero'
import { cutLabel, priceText } from './ShopPrice'
import ShopVeil, { type Bar } from './ShopVeil'
import { flyIn, flyOut, type FlightSource } from './shopFlight'
import { unveil, waitLight } from './shopLight'

/** D'où vient la fiche : la carte et son image, et l'adresse de cette image (elle est montrée tout de suite). */
export interface SheetSource extends FlightSource {
  picture: HeroPicture | null
}

/** Le prix et ce qui suit n'arrivent pas avant ce moment-là (ms ; shopSheet.css) */
const TEXT_FROM_MS = 450
/** Tant que les prix chargent : la place du mot à presser et de sa note, puis des autres magasins */
const OFFER_BARS: Bar[] = [
  ['40%', '1.8vh', '3.6vh'],
  ['46%', '1.1vh', '3.35vh'],
  ['9%', '1.1vh', '4.55vh'],
  ['100%', '1.1vh', '2.35vh'],
  ['100%', '1.1vh', '3.15vh'],
  ['100%', '1.1vh', '3.15vh'],
  ['100%', '1.1vh', '3.15vh']
]
/** …du genre, de l'année et des avis */
const FACT_BARS: Bar[] = [['46%', '1.1vh', '0.7vh']]
/** …et de la description (puis trois images) */
const ABOUT_BARS: Bar[] = [
  ['96%', '1.2vh', '0.8vh'],
  ['100%', '1.2vh', '1.65vh'],
  ['58%', '1.2vh', '1.65vh']
]

interface Props {
  open: ShopOpen
  /** On s'en va : l'image retourne à sa place, puis `onLeft`. */
  leaving: boolean
  source: SheetSource | null
  owned: boolean
  onBuy: (offer: ShopOffer) => void
  onBack: () => void
  onLeft: () => void
  /** La zone qui défile. */
  scrollRef: RefObject<HTMLDivElement | null>
}

const upperFirst = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/** Ce qu'on achète là, en peu de mots : « clé Steam, place de marché, code GG10 ». */
function offerDetails(offer: ShopOffer): string {
  return [
    lowerFirst(offerKind(offer)),
    offer.marketplace && t('place de marché'),
    offer.promoCode && t('code {promo}', { promo: offer.promoCode }),
    offer.endsAt && offer.endsAt > Date.now() && t("jusqu'au {shortDate}", { shortDate: shortDate(offer.endsAt) })
  ]
    .filter(Boolean)
    .join(', ')
}

/** Le mot à presser pour l'offre la moins chère. */
function buyLabel(offer: ShopOffer): string {
  if (offer.price === null) return t('Voir sur {store}', { store: offer.store })
  return offer.price === 0 ? t('Le prendre sur {store}', { store: offer.store }) : t('Acheter chez {store}', { store: offer.store })
}

/** Le jeu en une ligne : son genre, son studio, son année, ce qu'en disent les joueurs. (« Déjà à toi » d'abord : on le
 *  sait tout de suite, le reste arrive derrière sans le pousser.) */
function shortFacts(sheet: GameSheet | null, percent: number | undefined, owned: boolean): string[] {
  return [
    owned && t('Déjà dans ta bibliothèque'),
    sheet?.genres.slice(0, 2).join(', '),
    sheet?.developers[0],
    sheet?.releaseDate.match(/\d{4}/)?.[0],
    percent !== undefined && t('{pourcent} d’avis positifs', { pourcent: formatPercent(percent) })
  ].filter((text): text is string => !!text)
}

/** Ce qu'il faut savoir avant de payer : seulement ce qui concerne les offres affichées. */
function goodToKnow(offers: ShopOffer[]): string {
  const keys = offers.filter((offer) => offer.kind === 'keys')
  return [
    keys.length > 0 && t('Une clé est un code à entrer dans le launcher (Steam le plus souvent) : le jeu s’ajoute à ton compte.'),
    keys.some((offer) => offer.feesIncluded) && t('Le prix d’une clé compte les frais de paiement et le code promo indiqué.'),
    keys.some((offer) => offer.marketplace) && t('Sur une place de marché, des particuliers revendent leurs clés : regarde les avis du vendeur.'),
    offers.some((offer) => offer.approximate) && t('≈ : prix américain converti, le prix exact s’affiche sur le site.'),
    t('On paie sur le site du magasin, avec son compte : Gamer Room ne voit rien.')
  ]
    .filter(Boolean)
    .join(' ')
}

/** Une image du jeu : son cadre d'abord, puis la lumière la fait apparaître. */
function Shot({ src }: { src: string }) {
  const frame = useRef<HTMLSpanElement>(null)
  /** Sa place dans l'écran, de gauche (0) à droite (1) : la lumière y passe à son heure */
  const where = (): number => frame.current!.getBoundingClientRect().left / window.innerWidth
  useLayoutEffect(() => waitLight(frame.current!, where()), [])
  return (
    <span className="shps-shot" ref={frame}>
      <img
        src={src}
        alt=""
        draggable={false}
        onLoad={(event) => {
          event.currentTarget.classList.add('is-loaded')
          unveil(frame.current!, where())
        }}
      />
    </span>
  )
}

const ShopSheet = forwardRef<HTMLDivElement, Props>(function ShopSheet({ open, leaving, source, owned, onBuy, onBack, onLeft, scrollRef }, ref) {
  const { card, page, failed } = open
  const pictureRef = useRef<HTMLDivElement>(null)
  // (l'endroit d'où elle est partie ne change pas tant qu'elle est ouverte)
  const from = useRef(source)
  const sheet = page?.sheet ?? null
  const offers = page?.offers ?? []
  const best = offers.find((offer) => offer.price !== null) ?? offers[0] ?? null
  const others = offers.filter((offer) => offer !== best)

  // Le vol, à l'aller. (La carte de départ est cachée : son image est ici.)
  useLayoutEffect(() => {
    const picture = pictureRef.current!
    const start = from.current
    flyIn(picture, start, picture.closest<HTMLElement>('.hub-page')!)
    start?.card.classList.add('is-away')
    return () => start?.card.classList.remove('is-away')
  }, [])
  // …et au retour
  const left = useRef(onLeft)
  left.current = onLeft
  useEffect(() => {
    if (!leaving) return
    const picture = pictureRef.current!
    const flight = flyOut(picture, from.current, picture.closest<HTMLElement>('.hub-page')!, () => left.current())
    return () => {
      if (flight) flight.onfinish = null
    }
  }, [leaving])

  // En descendant dans la fiche, l'image s'efface : le texte passe à sa place
  const onScroll = (): void => {
    const top = scrollRef.current?.scrollTop ?? 0
    pictureRef.current?.style.setProperty('--shp-scrolled', String(Math.min(1, top / (window.innerHeight * 0.32))))
  }
  // La souris choisit une offre quand elle passe dessus (seulement si elle bouge) : il n'y a qu'UN choix, donc un trait
  const pick = (event: MouseEvent<HTMLElement>): void => {
    if (event.movementX === 0 && event.movementY === 0) return
    if (document.activeElement !== event.currentTarget) event.currentTarget.focus({ preventScroll: true })
  }

  // (la grande image : celle de Steam ; pour un jeu qui n'y est pas, le fond de sa page GOG)
  const steamAppId = card.steamAppId ?? page?.steamAppId ?? undefined
  const pictured = { ...card, steamAppId, hero: card.hero ?? (steamAppId ? null : (sheet?.background ?? null)) }
  // Le prix de la carte tout de suite, puis celui de la meilleure offre (c'est presque toujours le même : il ne bouge pas)
  const known = priceText(card)
  const price = best
    ? {
        main: best.price === null && known.isDate && known.main ? known.main : priceLabel(best.priceText, best.approximate),
        cut: cutLabel(best.discountPercent),
        old: oldPriceLabel(best.originalPriceText)
      }
    : page
      ? null
      : known
  // Ce qui vient d'Internet arrive tout de suite ; mais jamais avant que l'image soit presque posée
  const openedAt = useRef(performance.now())
  const late = useMemo(() => ({ '--shps-wait': `${Math.max(0, Math.round(TEXT_FROM_MS - (performance.now() - openedAt.current)))}ms` }) as CSSProperties, [page])
  const facts = shortFacts(sheet, page?.reviews?.percent, owned)
  const extras = sheet ? [sheet.modes.join(', '), sheet.controllerSupport === 'full' && t('manette compatible'), sheet.controllerSupport === 'partial' && t('manette compatible en partie')].filter(Boolean).join(', ') : ''
  const [first] = useState(() => source?.picture ?? (card.image ? { url: card.image, small: true } : null))

  return (
    <div className={`shp-sheet${leaving ? ' is-leaving' : ''}`}>
      <div className="shps-picture shp-fading" ref={pictureRef}>
        <ShopHero game={pictured} first={first} returning={leaving} />
      </div>
      <div className="shps-scroll" ref={scrollRef} onScroll={onScroll}>
        <div className="shps" ref={ref}>
          <div className="shps-left">
            <button type="button" className="shps-back shop-back" onClick={onBack}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {t('Magasin')}
            </button>
            <h2 className="shp-title">{page?.name ?? card.name}</h2>
            <ShopVeil className="shps-facts" ready={!!page || failed || facts.length > 0} bars={FACT_BARS} from={TEXT_FROM_MS}>
              {facts.map((fact) => (
                <span key={fact} style={fact === t('Déjà dans ta bibliothèque') ? undefined : late}>
                  {fact}
                </span>
              ))}
            </ShopVeil>

            <div className="shps-buy">
              {price?.main && (
                <div className="shp-price" key={price.main}>
                  <b className="shp-price-now">{price.main}</b>
                  {price.cut && <span className="shp-cut">{price.cut}</span>}
                  {price.old && <s>{price.old}</s>}
                </div>
              )}
              <ShopVeil className="shps-offers" ready={!!page || failed} bars={OFFER_BARS} from={TEXT_FROM_MS} style={late}>
                {best ? (
                  <>
                    <button type="button" className="shp-open shps-best" data-offer-id={best.id} onClick={() => onBuy(best)} onMouseMove={pick}>
                      {buyLabel(best)}
                    </button>
                    <p className="shps-note">{upperFirst(offerDetails(best))}</p>
                    {others.length > 0 && <h3 className="shps-elsewhere">{t('Ailleurs¦les autres magasins')}</h3>}
                    {others.map((offer) => (
                      <button key={offer.id} type="button" className="shps-offer" data-offer-id={offer.id} onClick={() => onBuy(offer)} onMouseMove={pick}>
                        <span className="shps-store">{offer.store}</span>
                        <span className="shps-kind">{offerDetails(offer)}</span>
                        <b>{priceLabel(offer.priceText, offer.approximate)}</b>
                      </button>
                    ))}
                  </>
                ) : (
                  <p className="shps-note">
                    {page ? t('Aucun magasin ne vend ce jeu en ce moment.') : t('Impossible de lire les prix pour le moment (pas d’Internet, ou les magasins ne répondent pas).')}
                  </p>
                )}
              </ShopVeil>
            </div>
          </div>

          <ShopVeil className="shps-right" ready={!!page || failed} bars={ABOUT_BARS} frames={3} from={TEXT_FROM_MS} after={200} style={late}>
            {sheet && (
              <div className="shps-about">
                {sheet.shortDescription && <p className="shps-text">{sheet.shortDescription}</p>}
                {sheet.screenshots.length > 0 && (
                  <div className="shps-shots">
                    {sheet.screenshots.slice(0, 3).map((shot) => (
                      <Shot key={shot} src={shot} />
                    ))}
                  </div>
                )}
                {extras && <p className="shps-small">{upperFirst(extras)}.</p>}
              </div>
            )}
            {offers.length > 0 && <p className="shps-small">{goodToKnow(offers)}</p>}
          </ShopVeil>
        </div>
      </div>
    </div>
  )
})

export default ShopSheet
