// Magasin, partie Steam : les listes (meilleures ventes, promos, sorties, à venir), la recherche d'un jeu, et le
// prix d'un jeu sur Steam pour sa fiche.
//
// Les mêmes adresses publiques que le menu Nouveautés (news/steamNews.ts), sans clé ni compte :
//  - la recherche du magasin (store.steampowered.com/api/storesearch) pour trouver un jeu par son nom ;
//  - IStoreBrowseService/GetItems pour les détails : prix en centimes DANS LA MONNAIE DU PAYS du joueur, réduction,
//    fin de la promo, images, avis des joueurs.
// Les DLC, et les jeux sexuels, trolls ou politiques, sont écartés (toNewsGame, règles : gameFilter.ts).

import type { NewsGame, ShopGame, ShopGamePage, ShopOffer } from '@shared/types'
import { locale, t } from '@shared/i18n'
import { getJson } from '../httpJson'
import { playerCountry, steamLanguage } from '../appLanguage'
import { steamList, storeItems, toNewsGame, type StoreItem } from '../news/steamNews'
import { formatPrice } from './shopMoney'

/** Combien de résultats de recherche Steam au plus (Steam en donne une dizaine). */
const SEARCH_SIZE = 12

/** Le prix plein d'un jeu sur Steam, dans la monnaie du joueur (avant la promo), ou null. */
export function steamFullPrice(item: StoreItem): number | null {
  const option = item.best_purchase_option
  const cents = Number((option?.discount_pct ?? 0) > 0 ? option?.original_price_in_cents : option?.final_price_in_cents)
  return Number.isFinite(cents) && cents > 0 ? cents / 100 : null
}

/** Une carte Nouveautés (Steam) → une carte du magasin. */
export function steamCard(game: NewsGame): ShopGame {
  return { ...game, store: game.price ? 'Steam' : null }
}

/** Les meilleures ventes de Steam (promo ou pas). */
export async function steamTopSellers(): Promise<ShopGame[]> {
  return (await steamList('filter=topsellers', () => true)).map(steamCard)
}

/** Cherche des jeux sur Steam par leur nom (les jeux seulement : ni DLC, ni bandes-son). */
export async function steamSearch(query: string): Promise<ShopGame[]> {
  const result = (await getJson(
    `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(query)}&l=${steamLanguage()}&cc=${playerCountry()}`
  )) as { items?: { id?: unknown; type?: unknown }[] } | null
  const ids = (result?.items ?? [])
    .filter((item) => item.type === 'app' && Number(item.id) > 0)
    .map((item) => Number(item.id))
    .slice(0, SEARCH_SIZE)
  const items = await storeItems(ids)
  const byId = new Map(items.map((item) => [item.appid, item]))
  const games: ShopGame[] = []
  for (const id of ids) {
    const item = byId.get(id)
    const game = item ? toNewsGame(item) : null
    if (game) games.push(steamCard(game))
  }
  return games
}

/** Ce que la fiche du magasin prend de Steam : le nom, l'image, les avis, et l'offre de Steam. */
export interface SteamPageInfo {
  name: string
  image: string | null
  reviews: ShopGamePage['reviews']
  /** L'offre de Steam (sans `id` : donné par shopPage.ts), ou null si le jeu ne s'achète pas sur Steam. */
  offer: Omit<ShopOffer, 'id'> | null
  /** Adresse de la page Steam du jeu */
  url: string
  /** Prix plein du jeu sur Steam (avant la promo), dans la monnaie du joueur : sert à estimer les autres prix. */
  fullPrice: number | null
}

/** L'offre de Steam pour un jeu : prix exact dans la monnaie du joueur, « Gratuit », ou « Bientôt ». */
function steamOffer(item: StoreItem, card: NewsGame | null): Omit<ShopOffer, 'id'> | null {
  const base = { store: 'Steam', kind: 'launcher' as const, activatesOn: 'Steam', approximate: false }
  const option = item.best_purchase_option
  const cents = Number(option?.final_price_in_cents)
  if (option && Number.isFinite(cents)) {
    const discount = option.discount_pct ?? 0
    const original = Number(option.original_price_in_cents)
    const end = option.active_discounts?.[0]?.discount_end_date
    return {
      ...base,
      price: cents / 100,
      priceText: cents === 0 ? t('Gratuit') : (option.formatted_final_price ?? formatPrice(cents / 100)),
      originalPriceText: discount > 0 ? (option.formatted_original_price ?? (original ? formatPrice(original / 100) : null)) : null,
      discountPercent: discount,
      endsAt: discount > 0 && end ? end * 1000 : null
    }
  }
  if (item.is_free) return { ...base, price: 0, priceText: t('Gratuit'), originalPriceText: null, discountPercent: 0, endsAt: null }
  if (item.release?.is_coming_soon) {
    const when = card?.releaseText ?? (card?.startsAt ? new Date(card.startsAt).toLocaleDateString(locale()) : null)
    return { ...base, price: null, priceText: when ? t('Sortie : {when}', { when }) : t('Bientôt'), originalPriceText: null, discountPercent: 0, endsAt: null }
  }
  return null // plus en vente sur Steam
}

/** Le nom anglais d'un jeu sur Steam : celui que les autres magasins connaissent (null : pas de réponse). */
export async function steamEnglishName(appId: number): Promise<string | null> {
  return (await storeItems([appId], 'english'))[0]?.name ?? null
}

/** Nom, image, avis et prix Steam d'un jeu (null : pas de réponse de Steam, ou jeu à ne pas montrer). */
export async function steamPageInfo(appId: number): Promise<SteamPageInfo | null> {
  const [item] = await storeItems([appId])
  if (!item?.appid || !item.name) return null
  const card = toNewsGame(item)
  const summary = item.reviews?.summary_filtered
  const label = summary?.review_score_label
  return {
    name: item.name,
    image: card?.image ?? null,
    reviews:
      label && summary?.percent_positive !== undefined && summary.review_count
        ? { label: label.charAt(0).toUpperCase() + label.slice(1), percent: summary.percent_positive, count: summary.review_count }
        : null,
    offer: card ? steamOffer(item, card) : null,
    url: card?.url ?? `https://store.steampowered.com/app/${appId}`,
    fullPrice: steamFullPrice(item)
  }
}
