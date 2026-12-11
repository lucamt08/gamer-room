// Les grandes images d'un jeu pour l'accueil (Home.tsx) : l'image de fond en largeur (« hero ») et le logo (le
// titre du jeu dessiné, sur fond transparent), affichés en haut à gauche quand le jeu est choisi.
//
// On cherche dans cet ordre :
//  1. Steam : les images de la bibliothèque Steam du jeu (library_hero.jpg, logo.png). Marche aussi pour un jeu
//     Epic, GOG… qui existe sur Steam sous le même nom (steamAppIdOf, gameInfo.ts). Certains jeux n'en ont pas :
//     on vérifie que l'image existe (requête HEAD) avant de la donner ;
//  2. SteamGridDB (si le joueur a mis sa clé) : la première image « heroes » / « logos » du jeu.
// Le résultat est gardé dans art-cache.json (userData) : on ne redemande pas à chaque fois qu'on passe sur le jeu.
// Un jeu sans rien est retenu aussi, mais seulement 7 jours (une image peut être ajoutée plus tard).

import { net } from 'electron'
import type { Game, GameArt } from '@shared/types'
import { readJson, writeJson } from './jsonStore'
import { steamAppIdOf } from './gameInfo'
import { getFirstArt } from './steamgriddb'
import { getSettings } from './settings'

const CACHE_FILE = 'art-cache.json'
/** On redemande les images d'un jeu qui n'en avait pas au bout de 7 jours. */
const RETRY_EMPTY_MS = 7 * 86_400_000

/** Adresse des images de la bibliothèque Steam d'un jeu. */
const steamAsset = (appId: number, file: string): string =>
  `https://shared.steamstatic.com/store_item_assets/steam/apps/${appId}/${file}`

interface CacheEntry extends GameArt {
  /** Quand on a cherché (ms). */
  at: number
}

let cache: Record<string, CacheEntry> | null = null
/** Recherches en cours (on ne cherche pas deux fois le même jeu en même temps). */
const pending = new Map<string, Promise<GameArt>>()

function readCache(): Record<string, CacheEntry> {
  if (!cache) cache = readJson<Record<string, CacheEntry>>(CACHE_FILE, {})
  return cache
}

/** Cette image existe-t-elle ? (requête HEAD, sans télécharger l'image) */
async function exists(url: string): Promise<boolean> {
  try {
    const response = await net.fetch(url, { method: 'HEAD' })
    return response.ok
  } catch {
    return false
  }
}

/** Cherche les images (sans le cache). Ne lance jamais d'erreur. */
async function findArt(game: Game): Promise<GameArt> {
  const art: GameArt = { hero: null, logo: null }

  // 1. Steam
  const appId = await steamAppIdOf(game).catch(() => null)
  if (appId) {
    const [hero, logo] = [steamAsset(appId, 'library_hero.jpg'), steamAsset(appId, 'logo.png')]
    const [heroOk, logoOk] = await Promise.all([exists(hero), exists(logo)])
    if (heroOk) art.hero = hero
    if (logoOk) art.logo = logo
  }

  // 2. SteamGridDB, pour ce qui manque encore (seulement avec la clé du joueur)
  if ((!art.hero || !art.logo) && game.steamGridDbId && getSettings().steamGridDbApiKey.trim()) {
    const id = game.steamGridDbId
    const [hero, logo] = await Promise.all([
      art.hero ? Promise.resolve(art.hero) : getFirstArt('heroes', id).catch(() => null),
      art.logo ? Promise.resolve(art.logo) : getFirstArt('logos', id).catch(() => null)
    ])
    art.hero = hero
    art.logo = logo
  }
  return art
}

/** Les images d'un jeu pour l'accueil (gardées en cache). Ne lance jamais d'erreur. */
export async function getGameArt(game: Game): Promise<GameArt> {
  const saved = readCache()[game.id]
  const empty = saved && !saved.hero && !saved.logo
  if (saved && !(empty && Date.now() - saved.at > RETRY_EMPTY_MS)) return { hero: saved.hero, logo: saved.logo }

  const running = pending.get(game.id)
  if (running) return running
  const search = findArt(game).then((art) => {
    readCache()[game.id] = { ...art, at: Date.now() }
    writeJson(CACHE_FILE, cache)
    pending.delete(game.id)
    return art
  })
  pending.set(game.id, search)
  return search
}
