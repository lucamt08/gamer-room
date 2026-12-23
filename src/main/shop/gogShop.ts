// Magasin, partie GOG : les promos du moment, la recherche, le prix d'un jeu sur GOG, et la fiche d'un jeu qui
// n'est QUE sur GOG (pas sur Steam).
//
// Adresses publiques de GOG (sans clé ni compte) :
//  - catalog.gog.com/v1/catalog : le catalogue, avec les prix DANS LA MONNAIE demandée (pays et monnaie du joueur),
//    la réduction, les images, développeurs, genres ;
//  - api.gog.com/products/<numéro>?expand=description,screenshots : la description et les captures d'écran.
// Un jeu n'est reconnu sur GOG qu'à son nom IDENTIQUE (gameKey) : mieux vaut pas de prix GOG qu'un autre jeu.

import type { GameSheet, ShopGame, ShopOffer } from '@shared/types'
import { locale, t } from '@shared/i18n'
import { gameKey } from '@shared/duplicates'
import { getJson } from '../httpJson'
import { gogLanguage, playerCountry } from '../appLanguage'
import { convertPrice, formatPrice, playerCurrency } from './shopMoney'
import { isUnwantedOnGog } from './gameFilter'
import type { ShopListPage } from './steamLists'

/** Combien de jeux par liste */
const LIST_SIZE = 24

/** Les pages des jeux (sans langue dans l'adresse : GOG prend celle du navigateur du joueur). */
const GOG_PAGES = 'https://www.gog.com/game'

/** Un jeu du catalogue GOG (seulement ce qu'on lit). */
interface GogProduct {
  id?: string
  slug?: string
  title?: string
  productType?: string
  productState?: string
  coverHorizontal?: string
  galaxyBackgroundImage?: string
  screenshots?: string[]
  developers?: string[]
  publishers?: string[]
  releaseDate?: string // « 2023.08.03 »
  genres?: { name?: string }[]
  features?: { slug?: string; name?: string }[]
  tags?: { slug?: string }[] // mots-clés (« nsfw » : jeu pour adultes)
  storeLink?: string
  price?: {
    final?: string
    base?: string
    discount?: string | null // « -35% »
    finalMoney?: { amount?: string; currency?: string }
    baseMoney?: { amount?: string; currency?: string }
  } | null
}

/** Une demande au catalogue (`params` : tri, filtre, recherche…), dans le pays et la monnaie du joueur. */
async function catalog(params: string, limit = LIST_SIZE): Promise<GogProduct[]> {
  const country = playerCountry()
  const url =
    `https://catalog.gog.com/v1/catalog?limit=${limit}&${params}&productType=in:game,pack` +
    `&countryCode=${country}&locale=${gogLanguage()}&currencyCode=${playerCurrency()}`
  const data = (await getJson(url)) as { products?: GogProduct[] } | null
  return data?.products ?? []
}

/** Image en largeur d'un jeu GOG, petite (~40 Ko) : GOG la redimensionne d'après la fin de son nom. */
function tileImage(cover: string | undefined): string | null {
  return cover ? cover.replace(/\.(jpg|png|webp)$/i, '_product_tile_398.jpg') : null
}

/** « -35% » → 35 */
function discountOf(product: GogProduct): number {
  return Math.abs(parseInt(product.price?.discount ?? '', 10)) || 0
}

/** Un jeu GOG → une carte du magasin (null : pas de prix, pas encore en vente, ou jeu à ne pas montrer). */
function toCard(product: GogProduct): ShopGame | null {
  if (!product.id || !product.title || !product.price?.final || product.productState === 'dreamlist') return null
  if (isUnwantedOnGog(product.title, (product.tags ?? []).map((tag) => tag.slug ?? ''))) return null
  const discount = discountOf(product)
  return {
    id: `gog-${product.id}`,
    name: product.title,
    image: tileImage(product.coverHorizontal),
    url: product.storeLink ?? `${GOG_PAGES}/${product.slug ?? ''}`,
    gogId: product.id,
    discountPercent: discount,
    price: Number(product.price.finalMoney?.amount) === 0 ? t('Gratuit') : product.price.final,
    originalPrice: discount > 0 ? (product.price.base ?? null) : null,
    endsAt: null,
    startsAt: null,
    releaseText: null,
    store: 'GOG'
  }
}

/** Les promos de GOG, les plus populaires du moment d'abord. */
export async function gogDeals(): Promise<ShopGame[]> {
  return (await catalog('order=desc:trending&discounted=eq:true'))
    .map(toCard)
    .filter((card): card is ShopGame => !!card)
}

/** La suite des promos (shopMore.ts), par pages de 100. */
export async function gogDealsPage(page: number): Promise<ShopListPage> {
  const products = await catalog(`order=desc:trending&discounted=eq:true&page=${page + 1}`, 100)
  // (rien dès la première page : GOG n'a pas répondu, on réessaiera)
  if (!products.length && page === 0) throw new Error('GOG ne répond pas') // pas-a-traduire (journal)
  return { games: products.map(toCard).filter((card): card is ShopGame => !!card), last: products.length < 100 }
}

/** Cherche des jeux sur GOG par leur nom. */
export async function gogSearch(query: string): Promise<ShopGame[]> {
  return (await catalog(`order=desc:score&query=like:${encodeURIComponent(query)}`, 12))
    .map(toCard)
    .filter((card): card is ShopGame => !!card)
}

/** Le jeu de ce nom sur GOG (nom identique), ou null. */
async function findByName(name: string): Promise<GogProduct | null> {
  const key = gameKey(name)
  if (!key) return null
  const found = await catalog(`order=desc:score&query=like:${encodeURIComponent(name)}`, 10)
  return found.find((product) => product.title && gameKey(product.title) === key && toCard(product)) ?? null
}

/** L'offre de GOG pour un jeu (prix exact), ou null s'il n'y est pas. */
export async function gogOffer(
  name: string
): Promise<{ offer: Omit<ShopOffer, 'id'>; url: string; /** prix plein (avant la promo) */ fullPrice: number } | null> {
  const product = await findByName(name)
  const amount = Number(product?.price?.finalMoney?.amount)
  if (!product || !Number.isFinite(amount)) return null
  const discount = discountOf(product)
  // (GOG ne vend pas dans toutes les monnaies : s'il répond dans une autre, on convertit)
  const currency = product.price?.finalMoney?.currency ?? playerCurrency()
  const price = await convertPrice(amount, currency)
  if (price === null) return null
  const exact = currency === playerCurrency()
  const base = Number(product.price?.baseMoney?.amount)
  const fullPrice = base > 0 && amount > 0 ? Math.round(((price * base) / amount) * 100) / 100 : price
  return {
    fullPrice,
    offer: {
      store: 'GOG',
      kind: 'launcher',
      activatesOn: 'GOG',
      price,
      priceText: exact ? (amount === 0 ? t('Gratuit') : (product.price?.final ?? formatPrice(price))) : formatPrice(price),
      originalPriceText: discount > 0 && base ? (exact ? (product.price?.base ?? null) : formatPrice((price * base) / amount)) : null,
      discountPercent: discount,
      approximate: !exact,
      endsAt: null
    },
    url: product.storeLink ?? `${GOG_PAGES}/${product.slug ?? ''}`
  }
}

/** Texte d'une description GOG : du HTML (vidéos, images, titres) dont on garde le début, en texte simple. */
function plainDescription(html: string): string {
  const text = html
    .replace(/<(video|script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/p>|<\/h\d>|<\/li>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&rsquo;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 40) // (lignes courtes : titres, mentions « multijoueur avec Steam »…)
    .join(' ')
  if (text.length <= 600) return text
  const cut = text.slice(0, 600)
  return `${cut.slice(0, Math.max(cut.lastIndexOf('. ') + 1, 400))}…`
}

/** La fiche d'un jeu GOG (pour un jeu qui n'est pas sur Steam), au même format que celle de Steam. */
export async function gogSheet(gogId: string, name: string): Promise<GameSheet | null> {
  if (!/^\d+$/.test(gogId)) return null
  const [details, product] = await Promise.all([
    getJson(`https://api.gog.com/products/${gogId}?expand=description,screenshots&locale=${gogLanguage()}`) as Promise<{
      description?: { lead?: string; full?: string }
      screenshots?: { formatter_template_url?: string }[]
    } | null>,
    findByName(name)
  ])
  if (!details && !product) return null
  const lead = plainDescription(details?.description?.lead ?? '')
  const release = product?.releaseDate?.split('.')
  return {
    source: 'gog',
    sourceUrl: product?.storeLink ?? null,
    shortDescription: lead || plainDescription(details?.description?.full ?? ''),
    developers: product?.developers ?? [],
    publishers: product?.publishers ?? [],
    releaseDate:
      release?.length === 3
        ? new Date(Number(release[0]), Number(release[1]) - 1, Number(release[2])).toLocaleDateString(locale(), {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
          })
        : '',
    genres: (product?.genres ?? []).map((genre) => genre.name).filter((n): n is string => !!n),
    modes: (product?.features ?? [])
      .filter((f) => f.slug === 'single' || f.slug === 'multi' || f.slug === 'coop')
      .map((f) => (f.name ? f.name.charAt(0).toUpperCase() + f.name.slice(1) : ''))
      .filter(Boolean),
    platforms: [],
    series: null,
    metacritic: null,
    controllerSupport: product?.features?.some((f) => f.slug === 'controller_support') ? 'full' : null,
    recommendations: null,
    screenshots: (details?.screenshots ?? [])
      .map((s) => s.formatter_template_url?.replace('{formatter}', 'ggvgm').replace(/\.png$/, '.jpg'))
      .filter((url): url is string => !!url)
      .slice(0, 6),
    background: product?.galaxyBackgroundImage ?? null,
    trailers: []
  }
}
