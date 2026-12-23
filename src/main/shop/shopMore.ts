// La SUITE des listes du Magasin : « Tout voir » déroule une ligne presque sans fin (pages/ShopPage.tsx).
//
// L'accueil du Magasin (shop.ts) n'a que le début de chaque liste. Ici, une RÉSERVE par liste : on télécharge la suite par
// pages quand le joueur descend, on enlève les doublons (un jeu déjà dans la ligne n'y revient pas), et on la donne à
// l'interface par morceaux. Une seule demande à la fois par liste, et jamais plus loin que nécessaire.
//
// Les listes sans suite : les jeux offerts par Epic, et les clés de DLCompare (il n'en publie qu'une vingtaine).
import type { ShopGame, ShopMore, ShopSection } from '@shared/types'
import { gameKey } from '@shared/duplicates'
import { t } from '@shared/i18n'
import { getNews } from '../news/news'
import { bestDealsPage } from './cheapShark'
import { gogDealsPage } from './gogShop'
import { instantGamingDealsPage } from './instantGaming'
import { GENRES, steamDealsPage, steamGenrePage, steamMostWanted, steamRecentPage, steamTopPage, type ShopListPage } from './steamLists'
import { steamCard } from './steamShop'

/** Un morceau donné à l'interface (des rangées entières : 6 cartes par rangée, 10 sur un écran très large) */
const BATCH = 60
/** Combien de jeux au début d'une liste, sur l'accueil */
const FIRST = 24
/** En dessous, une ligne est trop courte pour avoir une suite */
const WORTH_MORE = 12
/** On s'arrête là : personne ne descend plus loin, et la page reste fluide */
const MAX_GAMES = 1000
/** Pages téléchargées d'affilée si presque tout est écarté (gameFilter.ts, genres) */
const PAGES_AT_ONCE = 4
/** Les genres bougent peu : gardés 1 h */
const GENRE_KEEP_FOR = 60 * 60_000

/** Combien de genres demandés à la fois */
const AT_ONCE = 7

/** D'où vient la suite d'une liste, et jusqu'où on va la chercher. */
interface Source {
  page: (page: number) => Promise<ShopListPage>
  /** Pages au plus */
  pages: number
}

/** À venir : les plus attendus, puis ceux de la page « à venir » de Steam (déjà téléchargés pour les Nouveautés). */
async function soonPage(page: number): Promise<ShopListPage> {
  const games = page === 0 ? await steamMostWanted() : (await getNews()).comingSoon.map(steamCard)
  return { games, last: page > 0 }
}

const SOURCES: Record<string, Source> = {
  best: { page: bestDealsPage, pages: 8 },
  keys: { page: instantGamingDealsPage, pages: 6 },
  'steam-deals': { page: steamDealsPage, pages: 30 },
  'gog-deals': { page: gogDealsPage, pages: 12 },
  top: { page: steamTopPage, pages: 30 },
  new: { page: steamRecentPage, pages: 16 },
  soon: { page: soonPage, pages: 2 },
  ...Object.fromEntries(GENRES.map(({ tag }) => [`genre-${tag}`, { page: (page: number) => steamGenrePage(tag, page), pages: 40 }]))
}

interface Reserve {
  source: Source
  /** Les jeux téléchargés, dans l'ordre ; les `shown` premiers sont déjà sur l'accueil */
  games: ShopGame[]
  shown: number
  /** Les jeux déjà dans la liste (accueil compris), par leur nom */
  seen: Set<string>
  page: number
  done: boolean
  /** La demande en cours : la suivante attend son tour */
  last: Promise<void>
  at: number
}

const reserves = new Map<string, Reserve>()
/** Change avec la langue : une liste demandée avant est dans l'ancienne, on ne la garde pas */
let round = 0

/** Autre langue (shop.ts) : les listes gardées ont des noms, des prix et des dates écrits dans l'ancienne. */
export function forgetReserves(): void {
  reserves.clear()
  round++
}

const newReserve = (source: Source, already: ShopGame[] = []): Reserve => ({
  source,
  games: [],
  shown: 0,
  seen: new Set(already.map((game) => gameKey(game.name))),
  page: 0,
  done: false,
  last: Promise.resolve(),
  at: Date.now()
})

/** Remplit la réserve jusqu'à `count` jeux (ou jusqu'au bout). */
async function fill(reserve: Reserve, count: number): Promise<void> {
  const { source, games, seen } = reserve
  for (let tries = 0; tries < PAGES_AT_ONCE && games.length < count && !reserve.done; tries++) {
    const page = await source.page(reserve.page)
    reserve.page++
    for (const game of page.games) {
      const key = gameKey(game.name)
      if (seen.has(key)) continue
      seen.add(key)
      games.push(game)
    }
    reserve.done = page.last || reserve.page >= source.pages || games.length >= MAX_GAMES
  }
}

/** Le début d'une liste (pour l'accueil), prise à la même source que sa suite. Vide : pas de réponse. */
export async function listStart(id: string, keepFor = 0): Promise<ShopGame[]> {
  const kept = reserves.get(id)
  if (kept?.shown && Date.now() - kept.at < keepFor) return kept.games.slice(0, kept.shown)
  const reserve = newReserve(SOURCES[id])
  const started = round
  try {
    await fill(reserve, FIRST)
  } catch (error) {
    console.warn('[magasin]', id, error)
  }
  reserve.shown = Math.min(FIRST, reserve.games.length)
  if (reserve.shown && started === round) reserves.set(id, reserve)
  return reserve.games.slice(0, reserve.shown)
}

/** L'onglet « Genres » : une ligne par genre (quelques demandes à la fois). */
export async function genreSections(): Promise<ShopSection[]> {
  const sections: ShopSection[] = []
  const left = GENRES.map((genre, index) => ({ ...genre, index }))
  const work = async (): Promise<void> => {
    for (let genre = left.shift(); genre; genre = left.shift()) {
      const id = `genre-${genre.tag}`
      const games = await listStart(id, GENRE_KEEP_FOR)
      sections[genre.index] = { id, label: t(genre.label), hint: t('Les plus vendus sur Steam.'), games }
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work))
  return sections.filter((section) => section.games.length >= WORTH_MORE)
}

/** L'accueil est prêt : ses listes qui ont une suite sont marquées (`more`), et leur réserve repart de zéro. */
export function prepareMore(section: ShopSection): ShopSection {
  const source = SOURCES[section.id]
  if (!source || section.games.length < WORTH_MORE) return section
  // (une ligne qui vient déjà de sa réserve a tout ce qu'il faut : listStart l'a préparée)
  if (reserves.get(section.id)?.games[0] !== section.games[0]) reserves.set(section.id, newReserve(source, section.games))
  return { ...section, more: true }
}

/** La suite d'une liste, après les `from` premiers jeux déjà donnés. Une erreur = on pourra redemander. */
export async function shopMore(id: string, from: number): Promise<ShopMore> {
  const reserve = reserves.get(id)
  if (!reserve) return { games: [], next: null }
  const start = reserve.shown + from
  const task = reserve.last.then(() => fill(reserve, start + BATCH))
  reserve.last = task.catch(() => {})
  try {
    await task
  } catch (error) {
    if (reserve.games.length <= start) throw error
  }
  const games = reserve.games.slice(start, start + BATCH)
  const end = start + games.length
  return { games, next: reserve.done && end >= reserve.games.length ? null : end - reserve.shown }
}
