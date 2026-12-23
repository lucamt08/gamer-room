// Magasin, partie DLCompare : un COMPARATEUR de prix français (dlcompare.fr) qui suit plus de 40 sites de clés,
// officiels (Green Man Gaming, Gamesplanet, Fanatical…) et places de marché (G2A, Kinguin, Eneba, K4G, Difmark,
// Gameseal…). Ce sont souvent les clés les moins chères.
//
// DLCompare n'a pas d'interface publique : on lit ce que sa page d'un jeu télécharge elle-même, comme un navigateur
// (sans compte ni cookie) :
//  - la recherche rapide (`/search/autocomplete?term=…`) pour trouver le jeu à son nom IDENTIQUE ;
//  - la liste des prix du jeu (`/price/data/game/<numéro>/eur`), en JSON : le site, la plateforme (clé Steam, Epic…),
//    la région où la clé marche, le prix APRÈS le code promo du site, et ce prix AVEC les frais de paiement.
// Une seule demande par fiche ouverte (gardée 1 h par shop.ts). ⚠️ Si le site change, la liste est simplement vide.
//
// On ne garde que ce qu'un joueur peut vraiment utiliser : une CLÉ pour PC (pas un « cadeau Steam », ni une « vente
// de compte » : un compte de quelqu'un d'autre, interdit par Steam), de l'édition normale du jeu, qui marche dans son
// pays (« Global », « Europe » pour l'Europe… jamais « Rest of World »). Le prix montré COMPTE les frais de paiement
// (le moins cher des moyens de paiement) : c'est ce que le joueur paie vraiment. Un site = une ligne (la moins chère).
// Le lien passe par la page de redirection de DLCompare, qui mène au site (DLCompare y gagne sa commission).
//
// Aussi la rangée « Clés en promo » (dlCompareKeyDeals) : les jeux populaires sur PC de sa page d'accueil, et leur clé
// la moins chère face au prix de Steam (gardée 3 h).

import type { ShopGame, ShopOffer } from '@shared/types'
import { gameKey } from '@shared/duplicates'
import { getJson, getText } from '../httpJson'
import { appLanguage, playerCountry } from '../appLanguage'
import { findSteamAppIdByName } from '../steamStore'
import { storeItems, toListedGame } from '../news/steamNews'
import { convertPrice, formatPrice, playerCurrency } from './shopMoney'
import { steamFullPrice } from './steamShop'

const SITE = 'https://www.dlcompare.fr'

/** Un résultat de la recherche rapide (seulement ce qu'on lit). */
interface Suggestion {
  label?: string
  type?: string // « game », « game_card », « hardware », « news »…
  url?: string // « https://www.dlcompare.fr/jeux/100007044/acheter-elden-ring »
}

/** Une offre de la liste des prix (seulement ce qu'on lit). Les prix sont du texte, en euros. */
interface Price {
  id?: number
  shopId?: number
  platformId?: number
  finalPrice?: string // après le code promo
  feePrices?: Record<string, string> // le même prix, avec les frais de chaque moyen de paiement
  isAccountSelling?: boolean
  specialIds?: number[] // éditions et cas particuliers : 1 = édition standard, 220 = vente de compte…
  displayRegion?: string // « Global », « Europe », « EMEA », « Rest of World », « France »…
  discountCode?: string | null
  unavailableLabel?: string | null
  condition?: number
  /** « game » = le jeu lui-même ; « extraproduct » = un DLC ou un bonus (un bouclier à 2,65 €…). */
  objectType?: string
  /** Numéro du DLC (« dlc_… », « ext_… ») ; vide pour le jeu lui-même. */
  extraId?: string | null
}

interface PriceData {
  priceListData?: {
    platforms?: Record<string, { support?: string; family?: string }>
    shops?: Record<string, { name?: string; type?: string }>
    prices?: Price[]
  }
}

/** Édition standard du jeu (les autres numéros : Deluxe, Collector, vente de compte…). */
const STANDARD_EDITION = 1

/** Le launcher où s'active la clé, d'après la « famille » de la plateforme chez DLCompare (les « cadeaux » : non). */
const LAUNCHERS: Record<string, string> = {
  steam: 'Steam',
  'epic games': 'Epic Games',
  'ubisoft connect': 'Ubisoft Connect',
  uplay: 'Ubisoft Connect',
  'ea app': 'EA app',
  origin: 'EA app',
  gog: 'GOG',
  'battle.net': 'Battle.net',
  rockstar: 'Rockstar Games',
  'microsoft store': 'Microsoft Store'
}

/**
 * Les magasins des launchers eux-mêmes : Gamer Room a déjà leur prix (Steam, GOG : exacts, lus chez eux ; Epic,
 * Ubisoft, EA, Battle.net : CheapShark), rangés à part dans la fiche (« Dans le magasin d'un launcher »).
 * (Noms écrits comme `shopKey`.)
 */
const SKIPPED_SHOPS = new Set([
  'steam', 'gog', 'gogcom', 'epicgames', 'epicgamesstore', 'ubisoft', 'ubisoftstore', 'ea', 'eaapp', 'origin',
  'battlenet', 'blizzard', 'microsoftstore', 'xbox', 'playstationstore'
])

/**
 * Les PLACES DE MARCHÉ connues : des particuliers et des revendeurs y vendent leurs clés (le site n'est qu'un
 * intermédiaire). Souvent les moins chères, mais sans la garantie de l'éditeur : l'interface le dit.
 * (Noms écrits comme `shopKey`.)
 */
const MARKETPLACES = new Set(['g2a', 'kinguin', 'eneba', 'k4g', 'gamivo', 'hrkgame', 'difmark', 'gameseal', 'gameboost', 'lootbar'])

/** Noms de sites écrits autrement chez DLCompare (le reste est gardé tel quel). (Clés écrites comme `shopKey`.) */
const DISPLAY_NAMES: Record<string, string> = {
  greenmangaming: 'Green Man Gaming', gameseal: 'Gameseal', hrkgame: 'HRK Game', gamebillet: 'GameBillet', loaded: 'Loaded'
}

/** Nom d'un site sans espaces ni ponctuation, en minuscules (« Green Man Gaming » et « GreenmanGaming » → pareil). */
export const shopKey = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Pays d'Europe : les clés « Europe » / « EMEA » y marchent. */
const EUROPE = new Set([
  'AT', 'BE', 'BG', 'CH', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GB', 'GR', 'HR', 'HU', 'IE', 'IS', 'IT',
  'LI', 'LT', 'LU', 'LV', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK', 'AD', 'MC', 'SM', 'VA'
])

/** La clé marche-t-elle dans le pays du joueur ? (« Rest of World » exclut souvent l'Europe et l'Amérique : non.) */
function worksHere(region: string): boolean {
  const name = region.trim().toLowerCase()
  if (name === 'global' || name === 'worldwide' || name === 'monde') return true
  const country = playerCountry().toUpperCase()
  if (['europe', 'eu', 'emea'].includes(name)) return EUROPE.has(country)
  try {
    return name === (new Intl.DisplayNames(['fr'], { type: 'region' }).of(country) ?? '').toLowerCase()
  } catch {
    return false
  }
}

/** Chiffres romains d'un nom (« Baldur's Gate III » chez DLCompare, « Baldur's Gate 3 » chez Steam). */
const ROMAN: Record<string, string> = { ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8', ix: '9', x: '10' }

/** Nom simplifié pour comparer (comme gameKey, et les chiffres romains en chiffres). */
const nameKey = (name: string): string => gameKey(name).split(' ').map((word) => ROMAN[word] ?? word).join(' ')

/** Le numéro du jeu chez DLCompare (nom identique seulement), ou null. */
async function findGameId(name: string): Promise<number | null> {
  const key = nameKey(name)
  if (!key) return null
  const found = await getJson(`${SITE}/search/autocomplete?term=${encodeURIComponent(name.slice(0, 80))}`)
  if (!Array.isArray(found)) return null
  for (const hit of found as Suggestion[]) {
    if (hit.type !== 'game' || nameKey(hit.label ?? '') !== key) continue
    const id = /\/jeux\/(\d+)\//.exec(hit.url ?? '')?.[1]
    if (id) return Number(id)
  }
  return null
}

/** Le prix vraiment payé : avec les frais du moyen de paiement le moins cher (sinon le prix seul). */
function paidPrice(price: Price): { amount: number; withFees: boolean } | null {
  const base = Number(price.finalPrice)
  if (!Number.isFinite(base) || base <= 0) return null
  const fees = Object.values(price.feePrices ?? {})
    .map(Number)
    .filter((n) => Number.isFinite(n) && n >= base)
  if (!fees.length) return { amount: base, withFees: false }
  const amount = Math.min(...fees)
  return { amount, withFees: amount > base }
}

/** Les clés d'un jeu chez tous les sites suivis par DLCompare (une par site et par launcher, la moins chère). */
export async function dlCompareOffers(name: string): Promise<{ offer: Omit<ShopOffer, 'id'>; url: string }[]> {
  const gameId = await findGameId(name)
  return gameId ? offersForGame(gameId) : []
}

/** Les clés d'un jeu de DLCompare, d'après son numéro chez lui. */
async function offersForGame(gameId: number): Promise<{ offer: Omit<ShopOffer, 'id'>; url: string }[]> {
  const data = ((await getJson(`${SITE}/price/data/game/${gameId}/eur`)) as PriceData | null)?.priceListData
  if (!data?.prices) return []
  const platforms = data.platforms ?? {}
  const shops = data.shops ?? {}

  // Le moins cher de chaque site, pour chaque launcher
  const best = new Map<string, { price: Price; shop: { name?: string; type?: string }; launcher: string; paid: number; withFees: boolean }>()
  for (const price of data.prices) {
    const platform = platforms[String(price.platformId)]
    const launcher = LAUNCHERS[(platform?.family ?? '').toLowerCase()]
    const shop = shops[String(price.shopId)]
    if (!price.id || !shop?.name || platform?.support !== 'PC' || !launcher) continue
    if (SKIPPED_SHOPS.has(shopKey(shop.name))) continue
    if (price.objectType !== 'game' || price.extraId) continue // (un DLC ou un bonus : pas le jeu)
    if (price.isAccountSelling || price.unavailableLabel || (price.condition ?? 1) !== 1) continue
    if ((price.specialIds ?? []).some((id) => id !== STANDARD_EDITION)) continue
    if (!worksHere(price.displayRegion ?? '')) continue
    const paid = paidPrice(price)
    if (!paid) continue
    const key = `${shop.name}|${launcher}`
    const current = best.get(key)
    if (!current || paid.amount < current.paid) best.set(key, { price, shop, launcher, paid: paid.amount, withFees: paid.withFees })
  }

  const exact = playerCurrency() === 'EUR'
  const offers: { offer: Omit<ShopOffer, 'id'>; url: string }[] = []
  for (const { price, shop, launcher, paid, withFees } of best.values()) {
    const amount = await convertPrice(paid, 'EUR')
    if (amount === null) continue
    offers.push({
      offer: {
        store: DISPLAY_NAMES[shopKey(shop.name!)] ?? shop.name!,
        kind: 'keys',
        activatesOn: launcher,
        price: amount,
        priceText: formatPrice(amount),
        originalPriceText: null,
        discountPercent: 0,
        approximate: !exact,
        endsAt: null,
        promoCode: price.discountCode?.trim() || null,
        feesIncluded: withFees,
        marketplace: MARKETPLACES.has(shopKey(shop.name!))
      },
      url: `${SITE}/price/${price.id}/serve`
    })
  }
  return offers
}

// --- La rangée « Clés en promo » : les jeux populaires sur PC, et leur clé la moins chère face au prix de Steam ---

/** Combien de jeux populaires regarder (une demande à DLCompare chacun), et combien en montrer au plus. */
const POPULAR_SIZE = 20
const DEALS_SIZE = 18
/** Réduction minimale face au prix de Steam (%) */
const MIN_SAVING = 10
/** Demandes à DLCompare en même temps (pas plus : on reste un visiteur poli) */
const PARALLEL = 4
const DEALS_KEEP_FOR = 3 * 60 * 60_000 // 3 h
let deals: { at: number; language: string; games: ShopGame[] } | null = null

/** Les entités HTML courantes d'un nom (« Baldur&#039;s Gate 3 » → « Baldur's Gate 3 »). */
function decodeHtml(text: string): string {
  return text
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/&amp;/g, '&')
    .trim()
}

/**
 * Les jeux populaires et les nouveautés pour PC, d'après la page d'accueil de DLCompare (son onglet « pc » : les
 * listes « Jeux populaires » et « Nouveaux jeux » ; pas « Bientôt disponible », pas encore en vente).
 */
async function popularPcGames(): Promise<{ id: number; name: string }[]> {
  const html = await getText(`${SITE}/`)
  if (!html) return []
  const tab = /href="#(panel[\d-]+)" title="pc"/.exec(html)?.[1]
  const start = tab ? html.indexOf(`id="${tab}"`) : -1
  if (start < 0) return []
  const end = html.indexOf('id="panel', start + 10)
  const panel = html.slice(start, end > start ? end : undefined)
  const games = new Map<number, string>()
  for (const list of panel.split('<li class="p">').slice(1)) {
    const title = decodeHtml(list.slice(0, list.indexOf('<')))
    if (!/populaires|nouveaux/i.test(title)) continue
    for (const m of list.matchAll(/href="https:\/\/www\.dlcompare\.fr\/jeux\/(\d+)\/[^"#]*#pc"[\s\S]*?class="g-name">([^<]+)</g)) {
      if (!games.has(Number(m[1]))) games.set(Number(m[1]), decodeHtml(m[2]))
    }
  }
  return [...games].slice(0, POPULAR_SIZE).map(([id, name]) => ({ id, name }))
}

/** `task` sur chaque élément, `PARALLEL` à la fois (les erreurs donnent null). */
async function eachLimited<T, R>(items: T[], task: (item: T) => Promise<R>): Promise<(R | null)[]> {
  const results: (R | null)[] = new Array(items.length).fill(null)
  let next = 0
  const worker = async (): Promise<void> => {
    while (next < items.length) {
      const index = next++
      results[index] = await task(items[index]).catch(() => null)
    }
  }
  await Promise.all(Array.from({ length: Math.min(PARALLEL, items.length) }, worker))
  return results
}

/**
 * Rangée « Clés en promo » : les jeux populaires sur PC dont une clé (tous sites, frais compris) coûte au moins
 * 10 % de moins que le jeu sur Steam. La carte montre ce prix, le site, et le prix Steam barré. Gardée 3 h.
 */
export async function dlCompareKeyDeals(): Promise<ShopGame[]> {
  const language = appLanguage()
  if (deals && deals.language === language && Date.now() - deals.at < DEALS_KEEP_FOR) return deals.games
  const popular = await popularPcGames()
  const found = await eachLimited(popular, async (game) => {
    const [offers, appId] = await Promise.all([offersForGame(game.id), findSteamAppIdByName(game.name)])
    const best = offers.map((o) => o.offer).sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity))[0]
    return best && appId ? { game, best, appId } : null
  })
  const sure = found.filter((f): f is NonNullable<typeof f> => !!f)
  // Le prix Steam (et l'image) de tous ces jeux, en une seule demande
  const items = new Map((await storeItems(sure.map((f) => f.appId)).catch(() => [])).map((item) => [item.appid, item]))
  const games: ShopGame[] = []
  for (const { game, best, appId } of sure) {
    const item = items.get(appId)
    const card = item ? toListedGame(item) : null
    const full = item ? steamFullPrice(item) : null
    if (!card || !full || best.price === null) continue
    const saving = Math.round((1 - best.price / full) * 100)
    if (saving < MIN_SAVING) continue
    games.push({
      ...card,
      id: `dlc-${game.id}`,
      discountPercent: saving,
      price: best.priceText,
      originalPrice: formatPrice(full),
      endsAt: null,
      store: best.store,
      approximate: best.approximate
    })
  }
  games.sort((a, b) => b.discountPercent - a.discountPercent)
  const list = games.slice(0, DEALS_SIZE)
  if (list.length) deals = { at: Date.now(), language, games: list }
  return list
}
