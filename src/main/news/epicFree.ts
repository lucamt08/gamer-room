// Menu Nouveautés, partie Epic : les jeux offerts cette semaine, et ceux de la semaine prochaine.
//
// Adresse publique du magasin Epic (aucune clé, aucun compte) : freeGamesPromotions. Elle renvoie une douzaine
// de jeux mis en avant ; un jeu est GRATUIT quand une de ses offres a une « réduction » qui laisse 0 % du prix
// (discountPercentage = 0). Offre en cours (promotionalOffers) = gratuit maintenant ; offre à venir
// (upcomingPromotionalOffers) = gratuit bientôt.
// ⚠️ L'ancienne adresse sans « .ak » (store-site-backend-static.epicgames.com) n'existe plus.

import type { NewsGame } from '@shared/types'
import { t } from '@shared/i18n'
import { epicLanguage, playerCountry } from '../appLanguage'
import { getJson } from '../httpJson'
import { isUnwantedName } from '../shop/gameFilter'

interface EpicOffer {
  startDate?: string
  endDate?: string
  discountSetting?: { discountPercentage?: number }
}

interface EpicElement {
  title?: string
  id?: string
  productSlug?: string | null
  offerMappings?: { pageSlug?: string }[]
  catalogNs?: { mappings?: { pageSlug?: string }[] }
  keyImages?: { type?: string; url?: string }[]
  price?: { totalPrice?: { fmtPrice?: { originalPrice?: string } } }
  promotions?: {
    promotionalOffers?: { promotionalOffers?: EpicOffer[] }[]
    upcomingPromotionalOffers?: { promotionalOffers?: EpicOffer[] }[]
  } | null
}

/** La première offre gratuite d'une liste d'offres, ou null. */
function freeOffer(groups: { promotionalOffers?: EpicOffer[] }[] | undefined): EpicOffer | null {
  for (const group of groups ?? []) {
    for (const offer of group.promotionalOffers ?? []) {
      if (offer.discountSetting?.discountPercentage === 0) return offer
    }
  }
  return null
}

/** Nom de la page du jeu sur le magasin (ex. « ghostrunner-2 »), ou null pour un jeu « mystère ». */
function pageSlug(element: EpicElement): string | null {
  const slug =
    element.offerMappings?.[0]?.pageSlug ?? element.catalogNs?.mappings?.[0]?.pageSlug ?? element.productSlug ?? null
  // (Jeu « mystère » : Epic met parfois « [] » à la place du nom de page)
  return slug && /^[a-z0-9]/i.test(slug) ? slug.replace(/\/home$/, '') : null
}

/** Les jeux gratuits : ceux d'aujourd'hui d'abord, puis ceux à venir. */
export async function epicFreeGames(): Promise<NewsGame[]> {
  const country = playerCountry()
  const store = `https://store.epicgames.com/${epicLanguage()}`
  const url = `https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=${epicLanguage()}&country=${country}&allowCountries=${country}`
  const data = (await getJson(url)) as { data?: { Catalog?: { searchStore?: { elements?: EpicElement[] } } } } | null
  const games: NewsGame[] = []
  for (const element of data?.data?.Catalog?.searchStore?.elements ?? []) {
    const now = freeOffer(element.promotions?.promotionalOffers)
    const offer = now ?? freeOffer(element.promotions?.upcomingPromotionalOffers)
    if (!offer || !element.title || isUnwantedName(element.title)) continue
    const slug = pageSlug(element)
    const image =
      element.keyImages?.find((k) => k.type === 'OfferImageWide')?.url ??
      element.keyImages?.find((k) => k.type === 'DieselStoreFrontWide')?.url ??
      element.keyImages?.find((k) => k.type === 'Thumbnail')?.url ??
      null
    games.push({
      id: `epic-${slug ?? element.id ?? element.title}`,
      // Jeu « mystère » (soldes de Noël) : Epic ne dit pas encore lequel
      name: slug ? element.title : t('Jeu mystère'),
      image,
      url: slug ? `${store}/p/${slug}` : `${store}/free-games`,
      discountPercent: 100,
      price: t('Gratuit'),
      originalPrice: slug ? element.price?.totalPrice?.fmtPrice?.originalPrice || null : null,
      endsAt: offer.endDate ? Date.parse(offer.endDate) : null,
      startsAt: now ? null : offer.startDate ? Date.parse(offer.startDate) : null,
      releaseText: null
    })
  }
  // Gratuits maintenant (startsAt null) avant ceux à venir, puis par date
  return games.sort((a, b) => (a.startsAt ?? 0) - (b.startsAt ?? 0))
}
