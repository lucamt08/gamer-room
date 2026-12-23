// Magasin, partie Instant Gaming : un grand site de CLÉS (un code à activer dans Steam, Ubisoft Connect…), avec des
// prix en euros souvent plus bas que ceux du magasin du launcher.
//
// Instant Gaming n'a pas d'interface publique : on lit sa page de recherche, comme un navigateur (sans compte, sans
// cookie). Ses résultats y sont écrits en JSON (« window.searchResults = {…} ») : nom, plateforme, prix en euros,
// réduction, stock, pays où la clé marche. Une seule demande par fiche ouverte (gardée 1 h par shop.ts).
// ⚠️ Ce n'est pas une adresse officielle : si le site change, la liste est simplement vide (rien ne plante).
// Seules les clés pour PC, en stock, qui marchent dans le pays du joueur, et du jeu au nom IDENTIQUE (pas les
// éditions Deluxe, ni les DLC) sont gardées.

import type { ShopGame, ShopOffer } from '@shared/types'
import { gameKey } from '@shared/duplicates'
import { getText } from '../httpJson'
import type { LanguageId } from '@shared/i18n'
import { appLanguage, playerCountry } from '../appLanguage'
import { convertPrice, formatPrice, playerCurrency } from './shopMoney'
import { isUnwantedName } from './gameFilter'
import type { ShopListPage } from './steamLists'

/** On cherche toujours sur la partie française du site (mêmes clés, mêmes prix en euros partout). */
const SITE = 'https://www.instant-gaming.com'
/** La partie du site qui parle la langue du joueur, pour la page ouverte par « Acheter ici » (sinon l'anglaise). */
const SITE_LANGUAGES: Partial<Record<LanguageId, string>> = { fr: 'fr', es: 'es', de: 'de', it: 'it', pt: 'br', nl: 'nl', pl: 'pl' }
const STORE = 'Instant Gaming'
/** Combien de clés dans la rangée « Clés en promo » */
const LIST_SIZE = 24
/** Réduction minimale pour la rangée « Clés en promo » (%) */
const MIN_DISCOUNT = 30

/** Un résultat de la recherche d'Instant Gaming (seulement ce qu'on lit). Les prix sont du texte, en euros. */
interface Hit {
  prod_id?: number
  name?: string
  fullname?: string
  seo_name?: string
  platform?: string // « Steam », « Ubisoft Connect », « PlayStation Store »…
  platform_names?: string[] // « PC », « Mac », « XBOX Series X|S »…
  price?: string // « 32.99 »
  retail?: string // prix d'origine
  discount?: number
  has_stock?: number
  is_dlc?: number
  is_prepaid?: number
  preorder?: number
  country_whitelist?: string[]
}

/** Le nom du launcher d'une clé, à la manière de Gamer Room (« EA App » → « EA app »). */
const PLATFORMS: Record<string, string> = {
  steam: 'Steam',
  'epic games': 'Epic Games',
  'ubisoft connect': 'Ubisoft Connect',
  'ea app': 'EA app',
  origin: 'EA app',
  'battle.net': 'Battle.net',
  gog: 'GOG',
  rockstar: 'Rockstar Games',
  'microsoft store': 'Microsoft Store',
  'xbox live': 'Microsoft Store'
}

/** Lit le JSON « window.searchResults = {…} » de la page (en suivant les accolades, chaînes comprises). */
function readResults(html: string): Hit[] {
  const marker = 'window.searchResults = '
  const start = html.indexOf(marker)
  if (start < 0) return []
  const from = start + marker.length
  let depth = 0
  let inString = false
  let escaped = false
  for (let i = from; i < html.length; i++) {
    const c = html[i]
    if (inString) {
      if (escaped) escaped = false
      else if (c === '\\') escaped = true
      else if (c === '"') inString = false
    } else if (c === '"') inString = true
    else if (c === '{') depth++
    else if (c === '}' && --depth === 0) {
      try {
        const data = JSON.parse(html.slice(from, i + 1)) as { hits?: Hit[] }
        return Array.isArray(data.hits) ? data.hits : []
      } catch {
        return []
      }
    }
  }
  return []
}

/** Une recherche sur le site (`params` : « q=elden ring », un tri…). */
async function search(params: string): Promise<Hit[]> {
  const html = await getText(`${SITE}/fr/rechercher/?${params}`)
  return html ? readResults(html) : []
}

/** La clé est-elle utilisable ici : PC, en stock, pas un DLC ni une carte prépayée, et elle marche dans ce pays ? */
function usable(hit: Hit): boolean {
  if (!hit.prod_id || !hit.name || hit.has_stock !== 1 || hit.is_dlc === 1 || hit.is_prepaid === 1) return false
  if (!hit.platform_names?.includes('PC')) return false
  if (!PLATFORMS[(hit.platform ?? '').toLowerCase()]) return false
  const countries = (hit.country_whitelist ?? []).map((c) => c.toUpperCase())
  return countries.length === 0 || countries.includes('WORLDWIDE') || countries.includes(playerCountry().toUpperCase())
}

/** La page d'une clé. (Le site remet lui-même « acheter » dans la langue demandée.) */
function pageUrl(hit: Hit): string {
  return `${SITE}/${SITE_LANGUAGES[appLanguage()] ?? 'en'}/${hit.prod_id}-acheter-${hit.seo_name ?? ''}/`
}

/** Le prix d'une clé dans la monnaie du joueur (le site est en euros). */
async function priceOf(hit: Hit): Promise<{ price: number; original: number | null } | null> {
  const price = await convertPrice(Number(hit.price), 'EUR')
  if (price === null || !Number.isFinite(price)) return null
  const retail = Number(hit.retail)
  return { price, original: retail > Number(hit.price) ? await convertPrice(retail, 'EUR') : null }
}

/** Les clés d'un jeu (une par launcher, la moins chère), avec leur lien (gardé par le main). */
export async function instantGamingOffers(name: string): Promise<{ offer: Omit<ShopOffer, 'id'>; url: string }[]> {
  const key = gameKey(name)
  if (!key) return []
  const best = new Map<string, Hit>() // launcher → la clé la moins chère
  for (const hit of await search(`q=${encodeURIComponent(name)}`)) {
    if (!usable(hit) || gameKey(hit.name ?? '') !== key) continue
    const platform = PLATFORMS[(hit.platform ?? '').toLowerCase()]
    const current = best.get(platform)
    if (!current || Number(hit.price) < Number(current.price)) best.set(platform, hit)
  }
  const exact = playerCurrency() === 'EUR'
  const offers: { offer: Omit<ShopOffer, 'id'>; url: string }[] = []
  for (const [platform, hit] of best) {
    const prices = await priceOf(hit)
    if (!prices) continue
    offers.push({
      offer: {
        store: STORE,
        kind: 'keys',
        activatesOn: platform,
        price: prices.price,
        priceText: formatPrice(prices.price),
        originalPriceText: prices.original ? formatPrice(prices.original) : null,
        discountPercent: Math.max(0, hit.discount ?? 0),
        approximate: !exact,
        endsAt: null
      },
      url: pageUrl(hit)
    })
  }
  return offers
}

/** Les clés Steam les plus vendues du moment avec une belle réduction (rangée « Clés en promo »). */
export async function instantGamingDeals(): Promise<ShopGame[]> {
  return (await instantGamingDealsPage(0)).games.slice(0, LIST_SIZE)
}

/** Une page de ces clés (shopMore.ts : la suite de la liste). */
export async function instantGamingDealsPage(page: number): Promise<ShopListPage> {
  const hits = await search(`type%5B%5D=steam&sort_by=bestsellers_desc${page ? `&page=${page + 1}` : ''}`)
  const cards: ShopGame[] = []
  const seen = new Set<string>()
  for (const hit of hits) {
    if (!usable(hit) || (hit.discount ?? 0) < MIN_DISCOUNT || hit.preorder === 1) continue
    if (isUnwantedName(hit.name ?? '')) continue // (le site ne donne aucune étiquette : seul le nom peut servir)
    const key = gameKey(hit.name ?? '')
    if (seen.has(key)) continue
    const prices = await priceOf(hit)
    if (!prices) continue
    seen.add(key)
    cards.push({
      id: `ig-${hit.prod_id}`,
      name: hit.name ?? '',
      image: `https://gaming-cdn.com/images/products/${hit.prod_id}/380x218/${hit.prod_id}-cover.jpg`,
      url: pageUrl(hit),
      discountPercent: hit.discount ?? 0,
      price: formatPrice(prices.price),
      originalPrice: prices.original ? formatPrice(prices.original) : null,
      endsAt: null,
      startsAt: null,
      releaseText: null,
      store: STORE,
      approximate: playerCurrency() !== 'EUR'
    })
  }
  return { games: cards, last: hits.length === 0 }
}
