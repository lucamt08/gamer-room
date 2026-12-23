// Menu Nouveautés, partie Steam : les promos, les jeux attendus et les sorties récentes populaires.
//
// Deux étapes, avec les adresses publiques du magasin Steam (aucune clé, aucun compte) :
//  1. La LISTE des jeux : la recherche du magasin (store.steampowered.com/search/results, en JSON), triée comme
//     sur le site (« meilleures ventes en promo », « sorties à venir populaires », « nouveautés populaires »).
//     Elle ne donne que le nom et une toute petite image, d'où on tire le numéro Steam du jeu.
//  2. Les DÉTAILS de ces jeux en une seule demande (IStoreBrowseService/GetItems) : prix déjà écrits dans la
//     monnaie du pays (« 17,99€ »), réduction, fin de la promo, date de sortie, et les noms des images.
//
// Le pays vient de Windows (app.getLocaleCountryCode) : prix et promos sont ceux du joueur, où qu'il soit.
// Les DLC, et les jeux sexuels, trolls ou politiques, sont écartés (règles : shop/gameFilter.ts).
// Le magasin (main/shop/steamShop.ts) se sert aussi de ces listes et de GetItems (storeItems, toNewsGame).

import type { NewsGame } from '@shared/types'
import { locale, t } from '@shared/i18n'
import { playerCountry, steamLanguage } from '../appLanguage'
import { getJson } from '../httpJson'
import { isDoubtful, isUnwanted } from '../shop/gameFilter'

/** Combien de jeux par liste */
const LIST_SIZE = 24
/** Adresse de base des images du magasin (les noms de fichiers viennent de GetItems) */
const ASSETS = 'https://shared.akamai.steamstatic.com/store_item_assets/'


/** Numéros Steam d'une recherche du magasin (`filter` : topsellers, popularcomingsoon, popularnew…). */
async function searchAppIds(params: string): Promise<number[]> {
  const url = `https://store.steampowered.com/search/results/?json=1&count=50&l=${steamLanguage()}&cc=${playerCountry()}&${params}`
  const data = (await getJson(url)) as { items?: { logo?: string }[] } | null
  const ids: number[] = []
  for (const item of data?.items ?? []) {
    // L'image ressemble à …/store_item_assets/steam/apps/1091500/…/capsule_sm_120.jpg : le numéro est dedans
    const id = Number(/\/apps\/(\d+)\//.exec(item.logo ?? '')?.[1])
    if (id && !ids.includes(id)) ids.push(id)
  }
  return ids
}

/** Ce que GetItems renvoie pour un jeu (seulement ce qu'on lit). */
export interface StoreItem {
  appid?: number
  type?: number // 0 = jeu, 4 = DLC…
  name?: string
  visible?: boolean
  store_url_path?: string
  content_descriptorids?: number[]
  /** Mots-clés du jeu, du plus fort au plus faible (numéros) : servent au tri (shop/gameFilter.ts) */
  tags?: { tagid?: number }[]
  assets?: { asset_url_format?: string; header?: string; main_capsule?: string; library_hero?: string }
  release?: {
    steam_release_date?: number
    is_coming_soon?: boolean
    coming_soon_display?: string // date_full, date_month, date_quarter, date_year, text_comingsoon…
    custom_release_date_message?: string
  }
  /** Jeu gratuit (free-to-play) */
  is_free?: boolean
  /** Avis des joueurs : pour la fiche du magasin, et pour savoir si un jeu est connu (shop/gameFilter.ts) */
  reviews?: { summary_filtered?: { review_count?: number; percent_positive?: number; review_score_label?: string } }
  best_purchase_option?: {
    /** Prix en centimes, dans la monnaie du pays (texte : « 3899 ») */
    final_price_in_cents?: string
    original_price_in_cents?: string
    formatted_final_price?: string
    formatted_original_price?: string
    discount_pct?: number
    active_discounts?: { discount_end_date?: number }[]
  }
}

/**
 * Détails de plusieurs jeux d'un coup (avis des joueurs et mots-clés compris : ils servent au tri). `spoken` : la
 * langue demandée (celle du joueur, sauf pour retrouver le nom anglais d'un jeu).
 */
export async function storeItems(appIds: number[], spoken = steamLanguage()): Promise<StoreItem[]> {
  if (appIds.length === 0) return []
  const input = {
    ids: appIds.map((appid) => ({ appid })),
    context: { language: spoken, country_code: playerCountry() },
    data_request: { include_assets: true, include_release: true, include_reviews: true, include_tag_count: 20 }
  }
  const url = `https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`
  const data = (await getJson(url)) as { response?: { store_items?: StoreItem[] } } | null
  return data?.response?.store_items ?? []
}

/** Date de sortie pas précise : le texte à afficher (« décembre 2026 », « T1 2027 », « 2027 », « Prochainement »). */
function releaseText(release: StoreItem['release']): string | null {
  if (!release?.is_coming_soon) return null
  if (release.custom_release_date_message) return release.custom_release_date_message
  const date = release.steam_release_date ? new Date(release.steam_release_date * 1000) : null
  switch (release.coming_soon_display) {
    case 'date_full':
      return null // date précise : l'interface l'écrit elle-même
    case 'date_month':
      return date ? date.toLocaleDateString(locale(), { month: 'long', year: 'numeric' }) : null
    case 'date_quarter':
      return date
        ? t('T{trimestre} {annee}¦trimestre de sortie d’un jeu', {
            trimestre: Math.floor(date.getMonth() / 3) + 1,
            annee: date.getFullYear()
          })
        : null
    case 'date_year':
      return date ? String(date.getFullYear()) : null
    default:
      return t('Prochainement')
  }
}

/** Un jeu du magasin → une carte du menu Nouveautés (null s'il ne faut pas le montrer, même dans la recherche). */
export function toNewsGame(item: StoreItem): NewsGame | null {
  if (!item.appid || !item.name || item.visible === false || item.type !== 0) return null
  if (isUnwanted(item)) return null
  const file = item.assets?.header ?? item.assets?.main_capsule
  const image = file && item.assets?.asset_url_format ? ASSETS + item.assets.asset_url_format.replace('${FILENAME}', file) : null
  // (la très grande image, sans titre dessus : le fond de la page Magasin, pages/ShopPage.tsx)
  const heroFile = item.assets?.library_hero
  const hero = heroFile && item.assets?.asset_url_format ? ASSETS + item.assets.asset_url_format.replace('${FILENAME}', heroFile) : null
  const offer = item.best_purchase_option
  const discount = offer?.discount_pct ?? 0
  const end = offer?.active_discounts?.[0]?.discount_end_date
  const release = item.release
  return {
    id: `steam-${item.appid}`,
    name: item.name,
    image,
    hero,
    url: `https://store.steampowered.com/${item.store_url_path ?? `app/${item.appid}`}`,
    steamAppId: item.appid,
    discountPercent: discount,
    // (jeu gratuit, free-to-play : Steam n'a pas d'offre à vendre, seulement « is_free »)
    price: offer?.formatted_final_price ?? (item.is_free ? t('Gratuit') : null),
    originalPrice: discount > 0 ? (offer?.formatted_original_price ?? null) : null,
    endsAt: discount > 0 && end ? end * 1000 : null,
    startsAt: release?.steam_release_date ? release.steam_release_date * 1000 : null,
    releaseText: releaseText(release)
  }
}

/** Comme toNewsGame, pour une LISTE de jeux proposés : les jeux « douteux » sont écartés aussi (gameFilter.ts). */
export function toListedGame(item: StoreItem): NewsGame | null {
  return isDoubtful(item) ? null : toNewsGame(item)
}

/** Une liste de jeux Steam, dans l'ordre de la recherche du magasin (`params` : voir searchAppIds). */
export async function steamList(params: string, keep: (game: NewsGame) => boolean): Promise<NewsGame[]> {
  const ids = await searchAppIds(params)
  const items = await storeItems(ids.slice(0, LIST_SIZE * 2)) // en trop : certains sont écartés (DLC…)
  const byId = new Map(items.map((item) => [item.appid, item]))
  const games: NewsGame[] = []
  for (const id of ids) {
    const item = byId.get(id)
    const game = item ? toListedGame(item) : null
    if (game && keep(game)) games.push(game)
  }
  return games.slice(0, LIST_SIZE)
}

/** Les promos : meilleures ventes en réduction. */
export function steamDeals(): Promise<NewsGame[]> {
  return steamList('specials=1&filter=topsellers', (game) => game.discountPercent > 0)
}

/** Les jeux attendus (pas encore sortis), les plus suivis d'abord. */
export function steamComingSoon(): Promise<NewsGame[]> {
  return steamList('filter=popularcomingsoon', () => true)
}

/** Les sorties récentes populaires. */
export function steamNewReleases(): Promise<NewsGame[]> {
  return steamList('filter=popularnew', (game) => !game.releaseText)
}
