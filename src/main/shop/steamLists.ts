// Magasin, partie Steam : les listes qu'on peut dérouler presque SANS FIN (« Tout voir ») et les GENRES.
//
// Les lignes de l'accueil du Magasin viennent de la recherche du site de Steam (news/steamNews.ts) : 24 jeux, et Steam
// refuse vite si on lui en redemande beaucoup (« 429 »). La suite vient donc d'une autre adresse publique (sans clé ni
// compte), faite pour ça : IStoreQueryService/Query. Une demande = 100 jeux, avec leurs prix, leurs images et leurs
// mots-clés, triés comme on veut (~0,5 s). Même tri des jeux gênants que partout (toListedGame, gameFilter.ts).
//
// Un GENRE est un mot-clé de Steam (numéro). Un jeu en porte vingt, du plus fort au plus faible : on ne le range dans un
// genre que si ce mot-clé est parmi les 5 premiers. Sans ça, « Path of Exile 2 » se retrouvait dans « Horreur ».
import type { ShopGame } from '@shared/types'
import { later } from '@shared/i18n'
import { getJson } from '../httpJson'
import { playerCountry, steamLanguage } from '../appLanguage'
import { toListedGame, type StoreItem } from '../news/steamNews'
import { steamCard } from './steamShop'

/** Combien de jeux par demande */
const PER_PAGE = 100
/** Les jeux « les plus attendus » : combien Steam en classe vraiment */
const WANTED = 24
/** L'ordre des jeux (numéros de Steam) : les plus vendus, ou les plus suivis (pour ceux qui ne sont pas sortis) */
const BEST_SELLERS = 10
const MOST_WANTED = 11
/** Un mot-clé compte pour le genre d'un jeu jusqu'à cette place */
const GENRE_RANK = 5
/** « Sorties récentes » : depuis moins de 4 mois */
const RECENT_MS = 120 * 24 * 60 * 60_000

/** Un morceau d'une liste ; `last` : il n'y a plus rien après. */
export interface ShopListPage {
  games: ShopGame[]
  last: boolean
}

/** Les genres du Magasin, les plus joués d'abord : leur nom (traduit dans shopMore.ts), et le numéro du mot-clé de Steam. */
export const GENRES: { label: string; tag: number }[] = [
  { label: later('Action¦genre de jeu'), tag: 19 },
  { label: later('Aventure¦genre de jeu'), tag: 21 },
  { label: later('RPG¦genre de jeu'), tag: 122 },
  { label: later('FPS¦genre de jeu'), tag: 1663 },
  { label: later('Monde ouvert¦genre de jeu'), tag: 1695 },
  { label: later('Coopération¦genre de jeu'), tag: 1685 },
  { label: later('Survie¦genre de jeu'), tag: 1662 },
  { label: later('Horreur¦genre de jeu'), tag: 1667 },
  { label: later('Stratégie¦genre de jeu'), tag: 9 },
  { label: later('Simulation¦genre de jeu'), tag: 599 },
  { label: later('Course¦genre de jeu'), tag: 699 },
  { label: later('Sport¦genre de jeu'), tag: 701 },
  { label: later('Combat¦genre de jeu'), tag: 1743 },
  { label: later('Plateforme¦genre de jeu'), tag: 1625 }
]

interface Query {
  sort: number
  filters?: object
  keep?: (item: StoreItem) => boolean
}

/** La page n° `page` d'une liste de Steam. Une erreur (pas d'Internet, refus) est signalée : on réessaiera. */
async function steamPage({ sort, filters, keep }: Query, page: number, count = PER_PAGE): Promise<ShopListPage> {
  const input = {
    query: { start: page * count, count, sort, filters: { type_filters: { include_games: true }, ...filters } },
    context: { language: steamLanguage(), country_code: playerCountry() },
    data_request: { include_assets: true, include_release: true, include_reviews: true, include_tag_count: 20 }
  }
  const url = `https://api.steampowered.com/IStoreQueryService/Query/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`
  const data = (await getJson(url)) as { response?: { metadata?: { total_matching_records?: number }; store_items?: StoreItem[] } } | null
  const items = data?.response?.store_items
  if (!items) throw new Error('Steam ne répond pas') // pas-a-traduire (journal)
  const games: ShopGame[] = []
  for (const item of items) {
    const game = !keep || keep(item) ? toListedGame(item) : null
    if (game) games.push(steamCard(game))
  }
  const total = data.response?.metadata?.total_matching_records ?? 0
  return { games, last: items.length === 0 || (page + 1) * count >= total }
}

/** Les promos, les plus vendues d'abord. */
export const steamDealsPage = (page: number): Promise<ShopListPage> =>
  steamPage(
    {
      sort: BEST_SELLERS,
      filters: { released_only: true, price_filters: { min_discount_percent: 1 } },
      keep: (item) => (item.best_purchase_option?.discount_pct ?? 0) > 0
    },
    page
  )

/** Les meilleures ventes. */
export const steamTopPage = (page: number): Promise<ShopListPage> => steamPage({ sort: BEST_SELLERS }, page)

/** Les meilleures ventes sorties depuis peu. */
export const steamRecentPage = (page: number): Promise<ShopListPage> =>
  steamPage(
    {
      sort: BEST_SELLERS,
      filters: { released_only: true },
      keep: (item) => (item.release?.steam_release_date ?? 0) * 1000 > Date.now() - RECENT_MS
    },
    page
  )

/** Les jeux à venir les plus attendus. Les premiers seulement : après, Steam les donne dans le désordre, les inconnus
 *  mêlés aux autres. */
export async function steamMostWanted(): Promise<ShopGame[]> {
  const query = { sort: MOST_WANTED, filters: { coming_soon_only: true }, keep: (item: StoreItem) => !!item.release?.is_coming_soon }
  return (await steamPage(query, 0, WANTED)).games
}

/** Les jeux d'un genre, les plus vendus d'abord. */
export const steamGenrePage = (tag: number, page: number): Promise<ShopListPage> =>
  steamPage(
    {
      sort: BEST_SELLERS,
      filters: { released_only: true, tagids_must_match: [{ tagids: [String(tag)] }] },
      keep: (item) => (item.tags ?? []).slice(0, GENRE_RANK).some(({ tagid }) => tagid === tag)
    },
    page
  )
