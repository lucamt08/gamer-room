// La classification d'âge (PEGI en France…) des jeux de la Collection, pour l'imprimer sur leurs boîtes.
//
// Elle vient de Steam, comme celle de la fiche du hub (steamExtras.ts) : même adresse publique
// (IStoreBrowseService/GetItems, sans clé ni compte), mais ici on demande SEULEMENT la classification, pour
// beaucoup de jeux d'un coup (jusqu'à 30 par demande). Un jeu qui n'est pas un jeu Steam (Epic, PlayStation…) est
// cherché sur Steam par son nom exact (findSteamAppIdByName) ; s'il n'y est pas, il n'a pas de classification.
//
// Une classification ne change presque jamais : elle est gardée 30 jours (userData\game-info\collection-ratings-<pays>.json),
// alors que la fiche du hub redemande tout au bout de 6 heures (avis, actualités…).

import type { AgeRating, CollectionRatingRequest } from '@shared/types'
import { getJson, readCache, writeCache } from './httpJson'
import { playerCountry, steamLanguage } from './appLanguage'
import { findSteamAppIdByName } from './steamStore'
import { toAgeRating } from './steamExtras'

const KEEP_FOR = 30 * 24 * 60 * 60 * 1000 // 30 jours
const PER_REQUEST = 30

interface RatingCache {
  /** Numéro Steam → classification (null : le jeu n'en a pas). */
  ratings: Record<string, { at: number; rating: AgeRating | null }>
}

function cacheName(): string {
  return `collection-ratings-${playerCountry()}`
}

/** Demande à Steam la classification de plusieurs jeux. undefined = pas de réponse (pas d'Internet). */
async function fetchRatings(appIds: number[]): Promise<Map<number, AgeRating | null> | undefined> {
  const input = {
    ids: appIds.map((appid) => ({ appid })),
    context: { language: steamLanguage(), country_code: playerCountry() },
    data_request: { include_ratings: true }
  }
  const result = (await getJson(
    `https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`
  )) as { response?: { store_items?: Record<string, unknown>[] } } | null
  if (!result) return undefined
  const found = new Map<number, AgeRating | null>()
  for (const item of result.response?.store_items ?? []) {
    const appId = Number(item['appid'])
    if (appId > 0) found.set(appId, toAgeRating(item['game_rating']))
  }
  // (un jeu absent de la réponse n'a pas de classification)
  for (const appId of appIds) if (!found.has(appId)) found.set(appId, null)
  return found
}

/**
 * La classification de chaque jeu demandé (clé de la Collection → classification, ou null).
 * Les jeux déjà connus viennent de la copie ; les autres sont demandés à Steam.
 */
export async function getCollectionRatings(requests: CollectionRatingRequest[]): Promise<Record<string, AgeRating | null>> {
  const cache = readCache<RatingCache>(cacheName()) ?? { ratings: {} }
  const now = Date.now()

  // 1. Le numéro Steam de chaque jeu (cherché par son nom s'il n'en a pas)
  const appIdOf = new Map<string, number>()
  for (const request of requests) {
    const appId = request.steamAppId ?? (await findSteamAppIdByName(request.name).catch(() => null))
    if (appId) appIdOf.set(request.key, appId)
  }

  // 2. Les classifications qui manquent (ou trop vieilles), demandées par paquets
  const missing = [...new Set(appIdOf.values())].filter((id) => {
    const known = cache.ratings[id]
    return !known || now - known.at > KEEP_FOR
  })
  let changed = false
  for (let i = 0; i < missing.length; i += PER_REQUEST) {
    const found = await fetchRatings(missing.slice(i, i + PER_REQUEST))
    if (!found) break // pas d'Internet : on garde ce qu'on a
    for (const [appId, rating] of found) cache.ratings[appId] = { at: now, rating }
    changed = true
  }
  if (changed) writeCache(cacheName(), cache)

  const result: Record<string, AgeRating | null> = {}
  for (const request of requests) {
    const appId = appIdOf.get(request.key)
    result[request.key] = appId ? (cache.ratings[appId]?.rating ?? null) : null
  }
  return result
}
