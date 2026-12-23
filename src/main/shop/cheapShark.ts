// Magasin, partie CheapShark : les MEILLEURS PRIX DU MOMENT tous magasins confondus, et les prix d'un jeu dans
// les magasins que Gamer Room ne lit pas lui-même : Epic Games, Ubisoft Store, Battle.net, et les sites qui vendent
// des CLÉS officielles (Green Man Gaming, Fanatical, GamersGate, IndieGala, Gamesplanet…).
//
// CheapShark (https://apidocs.cheapshark.com) est un comparateur de prix gratuit, sans clé ni compte. Deux règles :
//  - il refuse les programmes qui ne se présentent pas : notre en-tête User-Agent donne l'adresse du projet
//    (httpJson.ts) ;
//  - il demande de passer par ses liens « redirect » pour aller sur le magasin (c'est comme ça qu'il vit).
// ⚠️ Ses prix sont ceux des États-Unis, en DOLLARS. Convertir au taux de change ne marche pas : un jeu à 59,99 $
// coûte 59,99 € en France, pas 56 € (les éditeurs ne suivent pas le taux). On garde donc la RÉDUCTION du magasin
// (son prix ÷ son prix normal) et on l'applique au prix plein du jeu chez le joueur (celui de Steam, ou de GOG).
// Sans prix plein connu seulement, on convertit au taux du jour (shopMoney.ts). Dans les deux cas c'est une
// approche : l'interface l'écrit avec « ≈ », et le vrai prix s'affiche sur le site du magasin.

import type { NewsGame, ShopGame, ShopOffer } from '@shared/types'
import { t } from '@shared/i18n'
import { getJson, readCache, writeCache } from '../httpJson'
import { storeItems, toListedGame } from '../news/steamNews'
import { steamFullPrice } from './steamShop'
import { convertPrice, formatPrice } from './shopMoney'
import type { ShopListPage } from './steamLists'

const API = 'https://www.cheapshark.com/api/1.0'
const STORES_KEEP_FOR = 7 * 24 * 60 * 60_000 // 7 jours
/** Combien de jeux dans « Meilleurs prix du moment » */
const LIST_SIZE = 24

/**
 * Les magasins de CheapShark qui sont ceux d'un LAUNCHER (le jeu s'y achète et s'y installe), avec le nom du
 * launcher. Tous les autres sont des sites de clés. (Numéros de CheapShark : voir son adresse /stores.)
 */
const LAUNCHER_STORES: Record<string, { name: string; activatesOn: string }> = {
  '1': { name: 'Steam', activatesOn: 'Steam' },
  '7': { name: 'GOG', activatesOn: 'GOG' },
  '8': { name: 'EA app', activatesOn: 'EA app' },
  '13': { name: 'Ubisoft Store', activatesOn: 'Ubisoft Connect' },
  '25': { name: 'Epic Games', activatesOn: 'Epic Games' },
  '31': { name: 'Battle.net', activatesOn: 'Battle.net' }
}

/** Noms de magasins de CheapShark écrits autrement chez lui. */
const STORE_NAMES: Record<string, string> = { GreenManGaming: 'Green Man Gaming' }

/** Une promo de CheapShark (seulement ce qu'on lit). Les prix sont du texte, en dollars (« 6.24 »). */
interface Deal {
  title?: string
  dealID?: string
  storeID?: string
  gameID?: string
  salePrice?: string
  normalPrice?: string
  savings?: string // « 75.03 » (%)
  steamAppID?: string | null
  isOnSale?: string
}

/** Les magasins connus de CheapShark (numéro → nom), relus chaque semaine. */
async function storeNames(): Promise<Map<string, { name: string; active: boolean }>> {
  type Stored = { fetchedAt: number; stores: { storeID: string; storeName: string; isActive: number }[] }
  let cached = readCache<Stored>('shop-cheapshark-magasins')
  if (!cached || Date.now() - cached.fetchedAt > STORES_KEEP_FOR) {
    const fresh = (await getJson(`${API}/stores`)) as Stored['stores'] | null
    if (Array.isArray(fresh) && fresh.length) {
      cached = { fetchedAt: Date.now(), stores: fresh }
      writeCache('shop-cheapshark-magasins', cached)
    }
  }
  return new Map(
    (cached?.stores ?? []).map((s) => [String(s.storeID), { name: STORE_NAMES[s.storeName] ?? s.storeName, active: s.isActive === 1 }])
  )
}

/** Le lien vers le magasin, par CheapShark (le numéro de la promo est déjà écrit comme dans une adresse). */
function redirectUrl(dealID: string): string {
  return `https://www.cheapshark.com/redirect?dealID=${dealID}`
}

/**
 * Le prix d'une promo dans la monnaie du joueur : sa réduction appliquée au prix plein du jeu chez lui
 * (`reference`), ou, s'il n'est pas connu, le prix en dollars converti au taux du jour. null : impossible.
 */
async function localPrices(
  sale: number,
  normal: number,
  reference: number | null
): Promise<{ price: number; original: number } | null> {
  if (!Number.isFinite(sale) || !Number.isFinite(normal)) return null
  if (reference !== null && reference > 0 && normal > 0) {
    return { price: Math.round(((reference * sale) / normal) * 100) / 100, original: reference }
  }
  const [price, original] = await Promise.all([convertPrice(sale, 'USD'), convertPrice(normal, 'USD')])
  return price === null || original === null ? null : { price, original }
}


/**
 * Les meilleurs prix du moment, tous magasins confondus : le classement « Deal Rating » de CheapShark (grosse
 * réduction ET jeu bien noté), un jeu une seule fois. Seulement des jeux qui sont aussi sur Steam : on y prend leur
 * image, et on écarte les DLC et les jeux gênants comme partout (toListedGame). Une promo de Steam lui-même
 * reprend le prix exact de Steam.
 */
export async function bestDeals(): Promise<ShopGame[]> {
  return (await bestDealsPage(0)).games.slice(0, LIST_SIZE)
}

/** Une page de ces promos (shopMore.ts : la suite de la liste). */
export async function bestDealsPage(page: number): Promise<ShopListPage> {
  const [deals, stores] = await Promise.all([
    getJson(`${API}/deals?sortBy=Deal%20Rating&onSale=1&steamRating=70&pageSize=60&pageNumber=${page}`) as Promise<Deal[] | null>,
    storeNames()
  ])
  if (!Array.isArray(deals)) throw new Error('CheapShark ne répond pas') // pas-a-traduire (journal)
  const seen = new Set<string>()
  const picked: Deal[] = []
  for (const deal of deals) {
    const appId = Number(deal.steamAppID)
    if (!appId || !deal.gameID || seen.has(deal.gameID)) continue
    seen.add(deal.gameID)
    picked.push(deal)
  }
  const steam = new Map<number, { card: NewsGame; full: number | null }>()
  for (const item of await storeItems(picked.map((deal) => Number(deal.steamAppID)))) {
    const card = toListedGame(item)
    if (card?.steamAppId) steam.set(card.steamAppId, { card, full: steamFullPrice(item) })
  }
  const cards: ShopGame[] = []
  for (const deal of picked) {
    const found = steam.get(Number(deal.steamAppID))
    if (!found) continue // DLC, jeu écarté (gameFilter.ts), ou plus sur Steam
    const card = found.card
    const storeName = LAUNCHER_STORES[deal.storeID ?? '']?.name ?? stores.get(deal.storeID ?? '')?.name ?? t('Magasin¦un site qui vend des jeux')
    if (deal.storeID === '1' && card.discountPercent > 0) {
      cards.push({ ...card, store: 'Steam' }) // promo de Steam : ses prix exacts
    } else {
      const prices = await localPrices(Number(deal.salePrice), Number(deal.normalPrice), found.full)
      if (!prices) continue
      cards.push({
        ...card,
        id: `deal-${deal.gameID}`,
        discountPercent: Math.round(Number(deal.savings) || 0),
        price: formatPrice(prices.price),
        originalPrice: formatPrice(prices.original),
        endsAt: null,
        store: storeName,
        approximate: true
      })
    }
  }
  return { games: cards, last: deals.length === 0 }
}

/** Une promo d'un magasin pour un jeu, encore en dollars (le prix chez le joueur se calcule avec localOffers). */
export interface CheapSharkDeal {
  store: string
  kind: ShopOffer['kind']
  activatesOn: string | null
  sale: number
  normal: number
  savings: number
  /** Le lien vers le magasin (gardé par le main : l'interface ne voit que l'`id` de l'offre). */
  url: string
}

/**
 * Les promos d'un jeu dans tous les magasins de CheapShark (sauf Steam : son prix exact vient de Steam). Le jeu est
 * reconnu à son numéro Steam, sinon à son nom exact. Un site de clés sans réduction n'est pas gardé : le magasin du
 * launcher fait le même prix.
 */
export async function cheapSharkDeals(steamAppId: number | null, name: string): Promise<CheapSharkDeal[]> {
  const query = steamAppId ? `steamAppID=${steamAppId}` : `title=${encodeURIComponent(name)}&exact=1`
  const [deals, stores] = await Promise.all([getJson(`${API}/deals?${query}&pageSize=40`) as Promise<Deal[] | null>, storeNames()])
  if (!Array.isArray(deals)) return []
  const found: CheapSharkDeal[] = []
  const seenStores = new Set<string>()
  for (const deal of deals) {
    const storeId = deal.storeID ?? ''
    if (!deal.dealID || storeId === '1' || seenStores.has(storeId)) continue
    const store = stores.get(storeId)
    if (store && !store.active) continue
    const launcher = LAUNCHER_STORES[storeId]
    const savings = Math.round(Number(deal.savings) || 0)
    if (!launcher && savings < 1) continue
    seenStores.add(storeId)
    found.push({
      store: launcher?.name ?? store?.name ?? t('Magasin¦un site qui vend des jeux'),
      kind: launcher ? 'launcher' : 'keys',
      activatesOn: launcher?.activatesOn ?? null,
      sale: Number(deal.salePrice),
      normal: Number(deal.normalPrice),
      savings,
      url: redirectUrl(deal.dealID)
    })
  }
  return found
}

/**
 * Les promos d'un jeu, avec leur prix dans la monnaie du joueur. `reference` : le prix plein du jeu chez lui
 * (Steam, ou GOG), qui rend les prix bien plus justes (voir en haut du fichier).
 */
export async function localOffers(
  deals: CheapSharkDeal[],
  reference: number | null
): Promise<{ offer: Omit<ShopOffer, 'id'>; url: string }[]> {
  const offers: { offer: Omit<ShopOffer, 'id'>; url: string }[] = []
  for (const deal of deals) {
    const prices = await localPrices(deal.sale, deal.normal, reference)
    if (!prices) continue
    offers.push({
      offer: {
        store: deal.store,
        kind: deal.kind,
        activatesOn: deal.activatesOn,
        price: prices.price,
        priceText: formatPrice(prices.price),
        originalPriceText: deal.savings > 0 ? formatPrice(prices.original) : null,
        discountPercent: deal.savings,
        approximate: true,
        endsAt: null
      },
      url: deal.url
    })
  }
  return offers
}
