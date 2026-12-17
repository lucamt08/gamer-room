// L'image ANIMÉE d'un jeu, pour le fond du hub (Paramètres → Apparence → Fond : « Image animée »,
// renderer components/HubBackdrop.tsx). Ce sont les « heroes » animés de SteamGridDB : des WEBP ou APNG animés faits
// par la communauté (en 1920 × 620 ou 3840 × 1240), de 3 à 70 Mo. Il faut la clé SteamGridDB du joueur.
//
// Parmi les images du jeu, on garde la plus LÉGÈRE de celles qui font au plus 1920 de large (assez nette pour un
// écran, et chargée en 1 à 3 s), sans les images pour adultes ni celles qui clignotent fort (épilepsie).
// Le poids se lit avec une requête HEAD (sans télécharger l'image). Le résultat est gardé dans anim-hero-cache.json
// (userData) : on ne redemande pas à chaque passage sur le jeu. Un jeu sans image animée est retenu 7 jours.
// L'image elle-même est téléchargée par l'interface (cache du navigateur d'Electron).

import { net } from 'electron'
import type { Game } from '@shared/types'
import { readJson, writeJson } from './jsonStore'
import { getAnimatedHeroes, type SgdbAnimatedHero } from './steamgriddb'
import { getSettings } from './settings'

const CACHE_FILE = 'anim-hero-cache.json'
/** On redemande l'image d'un jeu qui n'en avait pas au bout de 7 jours (une image peut être ajoutée). */
const RETRY_EMPTY_MS = 7 * 86_400_000
/** Largeur au-delà de laquelle une image est trop lourde pour le fond (3840 de large : souvent 30 à 70 Mo). */
const MAX_WIDTH = 1920
/** Images dont on lit le poids (les mieux notées). */
const MAX_CANDIDATES = 6
/** Au-delà de ce poids, même la plus légère est trop lourde : pas d'image animée (le fond reste fixe). */
const MAX_BYTES = 45 * 1024 * 1024

interface CacheEntry {
  url: string | null
  /** Quand on a cherché (ms). */
  at: number
}

let cache: Record<string, CacheEntry> | null = null
/** Recherches en cours (on ne cherche pas deux fois le même jeu en même temps). */
const pending = new Map<string, Promise<string | null>>()

function readCache(): Record<string, CacheEntry> {
  if (!cache) cache = readJson<Record<string, CacheEntry>>(CACHE_FILE, {})
  return cache
}

/** Poids d'une image (octets), lu sans la télécharger. Infinity si on ne sait pas. */
async function weightOf(url: string): Promise<number> {
  try {
    const response = await net.fetch(url, { method: 'HEAD' })
    const length = Number(response.headers.get('content-length'))
    return response.ok && length > 0 ? length : Infinity
  } catch {
    return Infinity
  }
}

/** Cherche l'image (sans le cache). undefined = SteamGridDB injoignable (pas d'Internet) : rien à retenir. */
async function findAnimatedHero(sgdbGameId: number): Promise<string | null | undefined> {
  let heroes: SgdbAnimatedHero[]
  try {
    heroes = await getAnimatedHeroes(sgdbGameId)
  } catch {
    return undefined
  }
  const safe = heroes.filter((h) => !h.nsfw && !h.epilepsy).slice(0, MAX_CANDIDATES)
  const sized = await Promise.all(safe.map(async (h) => ({ hero: h, bytes: await weightOf(h.url) })))
  const lightest = (list: typeof sized): (typeof sized)[number] | undefined =>
    list.filter((s) => s.bytes <= MAX_BYTES).sort((a, b) => a.bytes - b.bytes)[0]
  // D'abord celles qui ne sont pas trop larges ; s'il n'y en a pas, la plus légère des autres (si elle n'est pas énorme)
  const pick = lightest(sized.filter((s) => s.hero.width > 0 && s.hero.width <= MAX_WIDTH)) ?? lightest(sized)
  return pick?.hero.url ?? null
}

/**
 * Adresse de l'image animée d'un jeu (gardée en cache), ou null : pas de clé SteamGridDB, jeu inconnu de
 * SteamGridDB, ou pas d'image animée pour lui. Ne lance jamais d'erreur.
 */
export async function getAnimatedHero(game: Game): Promise<string | null> {
  const saved = readCache()[game.id]
  if (saved && (saved.url || Date.now() - saved.at < RETRY_EMPTY_MS)) return saved.url
  // (sans clé, ou jeu inconnu de SteamGridDB : rien à chercher, et rien à retenir : la clé peut arriver plus tard)
  if (!game.steamGridDbId || !getSettings().steamGridDbApiKey.trim()) return null

  const running = pending.get(game.id)
  if (running) return running
  const search = findAnimatedHero(game.steamGridDbId).then((url) => {
    pending.delete(game.id)
    if (url === undefined) return null
    readCache()[game.id] = { url, at: Date.now() }
    writeJson(CACHE_FILE, cache)
    return url
  })
  pending.set(game.id, search)
  return search
}
