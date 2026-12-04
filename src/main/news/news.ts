// Menu Nouveautés : rassemble tout (promos Steam, jeux gratuits Epic, sorties, actus) en une seule réponse
// pour l'interface (components/NewsPanel.tsx).
//
// Les infos sont gardées 15 minutes en mémoire : rouvrir le menu est instantané, et on ne redemande pas
// sans arrêt aux magasins. Une partie qui échoue (site en panne, pas d'Internet) donne une liste vide :
// le reste s'affiche quand même. Si TOUT est vide, on ne garde rien (on réessaiera à la prochaine ouverture).

import type { NewsFeed } from '@shared/types'
import { steamComingSoon, steamDeals, steamNewReleases } from './steamNews'
import { epicFreeGames } from './epicFree'
import { gamingArticles } from './gamingArticles'

const KEEP_FOR = 15 * 60_000 // ms

let cached: NewsFeed | null = null
/** Téléchargement en cours (deux ouvertures rapprochées n'en lancent qu'un) */
let pending: Promise<NewsFeed> | null = null

/** Ne fait jamais échouer le tout : une partie en erreur = liste vide. */
async function safe<T>(task: Promise<T[]>): Promise<T[]> {
  try {
    return await task
  } catch (error) {
    console.warn('[nouveautés]', error)
    return []
  }
}

async function download(): Promise<NewsFeed> {
  const [steamDealsList, epicFree, comingSoon, newReleases, articles] = await Promise.all([
    safe(steamDeals()),
    safe(epicFreeGames()),
    safe(steamComingSoon()),
    safe(steamNewReleases()),
    safe(gamingArticles())
  ])
  return { steamDeals: steamDealsList, epicFree, comingSoon, newReleases, articles, fetchedAt: Date.now() }
}

/** Tout le menu Nouveautés. `refresh` : retélécharge même si les infos ont moins de 15 minutes. */
export async function getNews(refresh = false): Promise<NewsFeed> {
  if (!refresh && cached && Date.now() - cached.fetchedAt < KEEP_FOR) return cached
  pending ??= download().finally(() => (pending = null))
  const feed = await pending
  const empty = [feed.steamDeals, feed.epicFree, feed.comingSoon, feed.newReleases, feed.articles].every((l) => l.length === 0)
  cached = empty ? null : feed
  return feed
}
