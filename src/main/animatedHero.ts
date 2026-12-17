// L'image ANIMÉE d'un jeu, pour le fond du hub (Paramètres → Apparence → Fond : « Image animée »,
// renderer components/HubBackdrop.tsx). Ce sont les « heroes » animés de SteamGridDB : des WEBP ou APNG animés faits
// par la communauté (en 1920 × 620 ou 3840 × 1240), de 3 à 70 Mo. Il faut la clé SteamGridDB du joueur.
//
// Parmi les images du jeu, les plus LÉGÈRES d'abord, celles qui font au plus 1920 de large en premier (assez nettes
// pour un écran, et chargées en 1 à 3 s), sans les images pour adultes ni celles qui clignotent fort (épilepsie).
// Le poids se lit avec une requête HEAD (sans télécharger l'image). La liste est gardée dans anim-hero-cache.json
// (userData) : on ne redemande pas à chaque passage sur le jeu, mais une fois par semaine (REFRESH_MS) : quelqu'un a pu
// ajouter une image animée sur SteamGridDB. Les images déjà regardées ne le sont pas de nouveau (verdicts par image).
// L'image elle-même est téléchargée par l'interface (cache du navigateur d'Electron).
//
// ⚠️ Certaines « images animées » sont en fait des EXTRAITS DE VIDÉO (caméra qui bouge, plans qui changent : Zelda
// Ocarina of Time, Forza Horizon). Isaac préfère alors l'image fixe. Ça ne se voit qu'en regardant l'image : c'est
// l'interface qui le fait (components/animationCheck.ts), une fois par image, puis le dit ici (setAnimatedHeroChecked) ;
// le verdict est gardé dans anim-hero-checks.json, et un extrait de vidéo n'est plus jamais proposé.

import { net } from 'electron'
import type { AnimatedHeroCandidate, Game } from '@shared/types'
import { readJson, writeJson } from './jsonStore'
import { getAnimatedHeroes, type SgdbAnimatedHero } from './steamgriddb'
import { getSettings } from './settings'

const CACHE_FILE = 'anim-hero-cache.json'
/** Verdict de l'interface pour chaque image regardée : true = vraie image animée, false = extrait de vidéo. */
const CHECKS_FILE = 'anim-hero-checks.json'
/** Version de la façon de regarder (animationCheck.ts) : une autre version = tout est regardé de nouveau. */
const CHECKS_VERSION = 2
/** Seules les images de SteamGridDB sont acceptées (ce que l'interface regarde passe par cover://sgdb/…, covers.ts). */
const SGDB_HERO_URL = /^https:\/\/cdn2\.steamgriddb\.com\/hero\/[0-9a-f]{32}\.(webp|png|gif)$/
/** On redemande la liste des images d'un jeu au bout de 7 jours (une image peut être ajoutée sur SteamGridDB). */
const REFRESH_MS = 7 * 86_400_000
/** Largeur au-delà de laquelle une image est trop lourde pour le fond (3840 de large : souvent 30 à 70 Mo). */
const MAX_WIDTH = 1920
/** Images dont on lit le poids (les mieux notées). */
const MAX_CANDIDATES = 6
/** Au-delà de ce poids, même la plus légère est trop lourde : pas d'image animée (le fond reste fixe). */
const MAX_BYTES = 45 * 1024 * 1024

interface CacheEntry {
  /** Les images possibles, la meilleure d'abord (vide : pas d'image animée). Absent : ancienne version du cache,
   * qui ne gardait qu'une image (on cherche de nouveau). */
  urls?: string[]
  /** Quand on a cherché (ms). */
  at: number
}

let cache: Record<string, CacheEntry> | null = null
let checks: Record<string, boolean> | null = null
/** Recherches en cours (on ne cherche pas deux fois le même jeu en même temps). */
const pending = new Map<string, Promise<string[]>>()

function readCache(): Record<string, CacheEntry> {
  if (!cache) cache = readJson<Record<string, CacheEntry>>(CACHE_FILE, {})
  return cache
}

function readChecks(): Record<string, boolean> {
  if (!checks) {
    const saved = readJson<{ version?: number; verdicts?: Record<string, boolean> }>(CHECKS_FILE, {})
    checks = saved.version === CHECKS_VERSION && saved.verdicts ? saved.verdicts : {}
  }
  return checks
}

/** Les images possibles, avec ce qu'on en sait (les extraits de vidéo déjà repérés sont retirés). */
function candidates(urls: string[]): AnimatedHeroCandidate[] {
  const known = readChecks()
  return urls.filter((url) => known[url] !== false).map((url) => (url in known ? { url, calm: known[url] } : { url }))
}

/** L'interface a regardé une image : vraie image animée (`calm`) ou extrait de vidéo. */
export function setAnimatedHeroChecked(url: string, calm: boolean): void {
  if (!SGDB_HERO_URL.test(url)) return
  readChecks()[url] = calm
  writeJson(CHECKS_FILE, { version: CHECKS_VERSION, verdicts: checks })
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

/** Cherche les images (sans le cache). undefined = SteamGridDB injoignable (pas d'Internet) : rien à retenir. */
async function findAnimatedHeroes(sgdbGameId: number): Promise<string[] | undefined> {
  let heroes: SgdbAnimatedHero[]
  try {
    heroes = await getAnimatedHeroes(sgdbGameId)
  } catch {
    return undefined
  }
  const safe = heroes.filter((h) => !h.nsfw && !h.epilepsy).slice(0, MAX_CANDIDATES)
  const sized = await Promise.all(safe.map(async (h) => ({ hero: h, bytes: await weightOf(h.url) })))
  const byWeight = (list: typeof sized): string[] =>
    list
      .filter((s) => s.bytes <= MAX_BYTES)
      .sort((a, b) => a.bytes - b.bytes)
      .map((s) => s.hero.url)
  // D'abord celles qui ne sont pas trop larges, puis les autres (si elles ne sont pas énormes)
  const narrow = (s: (typeof sized)[number]): boolean => s.hero.width > 0 && s.hero.width <= MAX_WIDTH
  return [...byWeight(sized.filter(narrow)), ...byWeight(sized.filter((s) => !narrow(s)))]
}

/**
 * Les images animées possibles d'un jeu, la meilleure d'abord (liste gardée en cache, sans les extraits de vidéo
 * déjà repérés). Vide : pas de clé SteamGridDB, jeu inconnu de SteamGridDB, ou pas d'image animée pour lui.
 * Ne lance jamais d'erreur.
 */
export async function getAnimatedHero(game: Game): Promise<AnimatedHeroCandidate[]> {
  const saved = readCache()[game.id]
  if (saved?.urls && Date.now() - saved.at < REFRESH_MS) return candidates(saved.urls)
  // (sans clé, ou jeu inconnu de SteamGridDB : rien à chercher, et rien à retenir : la clé peut arriver plus tard ;
  // une ancienne liste reste bonne)
  if (!game.steamGridDbId || !getSettings().steamGridDbApiKey.trim()) return candidates(saved?.urls ?? [])

  let search = pending.get(game.id)
  if (!search) {
    search = findAnimatedHeroes(game.steamGridDbId).then((urls) => {
      pending.delete(game.id)
      // (SteamGridDB injoignable : on garde l'ancienne liste, et on redemandera au prochain passage)
      if (urls === undefined) return saved?.urls ?? []
      readCache()[game.id] = { urls, at: Date.now() }
      writeJson(CACHE_FILE, cache)
      return urls
    })
    pending.set(game.id, search)
  }
  return candidates(await search)
}
