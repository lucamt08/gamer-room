// Ce que la fiche d'un jeu affiche EN PLUS de sa page Steam : avis des joueurs, joueurs en ligne en ce moment,
// classification d'âge (PEGI…) et dernières actualités. Pour tous les jeux trouvés sur Steam, y compris un jeu
// Epic ou GOG qui existe aussi sur Steam (voir gameInfo.ts). Demandé après la fiche : elle s'affiche sans attendre.
//
// Adresses publiques de Steam (sans clé, sans compte : on envoie seulement le numéro du jeu, la langue et le pays) :
//  - https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=…
//      → avis (texte déjà traduit, ex. « extrêmement positives ») et classification d'âge DU PAYS du joueur
//        (PEGI en France, ESRB aux États-Unis, USK en Allemagne…) avec son logo officiel.
//        (L'ancienne adresse des avis, store.steampowered.com/appreviews, renvoie maintenant vers l'accueil.)
//  - https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=<jeu>
//      → nombre de joueurs sur Steam en ce moment ;
//  - https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=<jeu>
//      → annonces de l'éditeur (mises à jour…). Elles sont dans la langue choisie par l'éditeur (souvent l'anglais) :
//        Steam ne les traduit pas.
//
// Avis, âge et actualités sont gardés 6 heures dans userData\game-info ; les joueurs en ligne, 5 minutes en mémoire.

import type { AgeRating, GameNews, SteamReviews } from '@shared/types'
import { getJson, readCache, writeCache } from './httpJson'
import { appLanguage, playerCountry, steamLanguage } from './appLanguage'

const KEEP_FOR = 6 * 60 * 60 * 1000 // 6 heures
const PLAYERS_KEEP_FOR = 5 * 60 * 1000 // 5 minutes

/** Adresse des images du magasin Steam (le logo PEGI est donné sans elle : « public/shared/images/… »). */
const STEAM_STATIC = 'https://store.fastly.steamstatic.com/'

/** Ce qu'on garde en cache pour un jeu. */
interface CachedExtras {
  fetchedAt: number
  reviews: SteamReviews | null
  ageRating: AgeRating | null
  news: GameNews[]
}

/** Avis + classification d'âge (une seule demande à Steam). undefined = pas de réponse (pas d'Internet). */
async function fetchStoreItem(appId: number): Promise<{ reviews: SteamReviews | null; ageRating: AgeRating | null } | undefined> {
  const input = {
    ids: [{ appid: appId }],
    context: { language: steamLanguage(), country_code: playerCountry() },
    data_request: { include_reviews: true, include_ratings: true }
  }
  const result = (await getJson(
    `https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`
  )) as { response?: { store_items?: Record<string, unknown>[] } } | null
  if (!result) return undefined
  const item = result.response?.store_items?.[0]
  if (!item) return { reviews: null, ageRating: null }
  return { reviews: toReviews(item['reviews']), ageRating: toAgeRating(item['game_rating']) }
}

/** Les avis de tous les joueurs (« summary_filtered » : sans les avis hors sujet que Steam écarte). */
function toReviews(value: unknown): SteamReviews | null {
  const summary = (value as { summary_filtered?: Record<string, unknown> } | undefined)?.summary_filtered
  const count = Number(summary?.['review_count'])
  if (!summary || !(count > 0)) return null
  return {
    label: String(summary['review_score_label'] ?? ''),
    score: Number(summary['review_score']) || 0,
    percentPositive: Number(summary['percent_positive']) || 0,
    count
  }
}

/** La classification d'âge. Le nom du système (PEGI, ESRB…) se lit dans l'adresse de son logo. */
export function toAgeRating(value: unknown): AgeRating | null {
  const rating = value as { rating?: unknown; descriptors?: unknown; image_url?: unknown; agency?: unknown } | undefined
  if (!rating || typeof rating.rating !== 'string' || !rating.rating) return null
  const image = typeof rating.image_url === 'string' ? rating.image_url : ''
  const agency = /game_ratings\/([^/]+)\//.exec(image)?.[1] ?? (rating.agency === 1 ? 'ESRB' : rating.agency === 2 ? 'PEGI' : '')
  return {
    agency: agency.toUpperCase(),
    rating: rating.rating,
    imageUrl: image ? (image.startsWith('https://') ? image : STEAM_STATIC + image.replace(/^\//, '')) : null,
    descriptors: Array.isArray(rating.descriptors) ? rating.descriptors.filter((d): d is string => typeof d === 'string') : []
  }
}

/** Texte d'une actualité sans sa mise en forme (Steam y met du BBCode « [b] », du HTML, des images…). */
function plainExcerpt(text: string): string {
  return text
    .replace(/\{STEAM_CLAN_IMAGE\}\S*/g, '')
    .replace(/\[\/?[a-z0-9*]+(=[^\]]*)?\]/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Les 3 dernières annonces de l'éditeur. undefined = pas de réponse (pas d'Internet). */
async function fetchNews(appId: number): Promise<GameNews[] | undefined> {
  const result = (await getJson(
    `https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=${appId}&count=3&maxlength=280&feeds=steam_community_announcements&format=json`
  )) as { appnews?: { newsitems?: { title?: unknown; contents?: unknown; url?: unknown; date?: unknown }[] } } | null
  if (!result) return undefined
  return (result.appnews?.newsitems ?? [])
    .filter((n) => typeof n.title === 'string' && typeof n.url === 'string' && n.url.startsWith('https://'))
    .map((n) => ({
      title: n.title as string,
      excerpt: plainExcerpt(typeof n.contents === 'string' ? n.contents : ''),
      url: n.url as string,
      date: new Date((Number(n.date) || 0) * 1000).toISOString()
    }))
}

/**
 * Avis, classification d'âge et actualités d'un jeu Steam (depuis le cache s'il a moins de 6 heures).
 * Ne lance jamais d'erreur : sans Internet, renvoie la dernière réponse connue (ou rien).
 */
export async function getSteamExtras(appId: number): Promise<Omit<CachedExtras, 'fetchedAt'>> {
  // La langue ET le pays changent la réponse (texte des avis, système de classification)
  const cacheName = `steam-extras-${appId}-${appLanguage()}-${playerCountry()}`
  const cached = readCache<CachedExtras>(cacheName)
  if (cached && Date.now() - cached.fetchedAt < KEEP_FOR) return cached

  const [item, news] = await Promise.all([fetchStoreItem(appId), fetchNews(appId)])
  if (!item && !news) return cached ?? { reviews: null, ageRating: null, news: [] }

  const result: CachedExtras = {
    fetchedAt: Date.now(),
    reviews: item ? item.reviews : (cached?.reviews ?? null),
    ageRating: item ? item.ageRating : (cached?.ageRating ?? null),
    news: news ?? cached?.news ?? []
  }
  writeCache(cacheName, result)
  return result
}

/** Dernier nombre de joueurs connu par jeu (gardé 5 minutes : inutile de redemander à chaque clic). */
const playersCache = new Map<number, { at: number; count: number | null }>()

/** Nombre de joueurs sur Steam en ce moment, ou null (inconnu, pas d'Internet). */
export async function getPlayersNow(appId: number): Promise<number | null> {
  const known = playersCache.get(appId)
  if (known && Date.now() - known.at < PLAYERS_KEEP_FOR) return known.count
  const result = (await getJson(
    `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${appId}`
  )) as { response?: { player_count?: unknown; result?: unknown } } | null
  if (!result) return known?.count ?? null
  const count = result.response?.result === 1 ? Number(result.response.player_count) : NaN
  const value = Number.isFinite(count) ? count : null
  playersCache.set(appId, { at: Date.now(), count: value })
  return value
}
