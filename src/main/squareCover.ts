// La jaquette CARRÉE d'un jeu, pour les tuiles carrées de la DA « Pop » (pop/PopCover.tsx).
//
// Pourquoi ? Les jaquettes normales sont en hauteur (600x900) : dans une tuile carrée, on en coupait le haut et le
// bas. SteamGridDB propose aussi des jaquettes carrées (512x512, 1024x1024), faites pour ce format.
//
// Comment :
//  1. on trouve le jeu sur SteamGridDB (son numéro, gardé dans la bibliothèque, ou sinon par son numéro Steam) ;
//  2. on prend sa première jaquette carrée et on la TÉLÉCHARGE dans le dossier des jaquettes (comme les autres,
//     covers.ts) : elle s'affiche tout de suite ensuite, même sans Internet, et aussi sur l'écran de chargement ;
//  3. pas de jaquette carrée (ou pas de clé SteamGridDB) → null : l'interface montre alors la jaquette normale EN
//     ENTIER sur un fond flou fait de la même image.
// Le résultat est gardé dans square-covers.json (userData). Un jeu sans jaquette carrée est retenu 7 jours
// seulement (quelqu'un peut en ajouter une sur SteamGridDB). Si le joueur change de jeu SteamGridDB (autre
// jaquette choisie), on recherche.

import { existsSync, rmSync } from 'node:fs'
import type { Game } from '@shared/types'
import { readJson, writeJson } from './jsonStore'
import { coverPath, downloadCover } from './covers'
import { findBySteamId, getFirstSquareGrid } from './steamgriddb'
import { getSettings } from './settings'

const CACHE_FILE = 'square-covers.json'
/** On recherche une jaquette carrée pour un jeu qui n'en avait pas au bout de 7 jours. */
const RETRY_EMPTY_MS = 7 * 86_400_000

interface CacheEntry {
  /** Nom du fichier dans le dossier des jaquettes, ou null : pas de jaquette carrée. */
  file: string | null
  /** Le jeu SteamGridDB pour lequel on a cherché (null : jeu inconnu de SteamGridDB). */
  sgdbId: number | null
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

/** Le numéro SteamGridDB du jeu : celui de la bibliothèque, sinon trouvé par son numéro Steam. */
async function sgdbIdOf(game: Game): Promise<number | null> {
  if (game.steamGridDbId) return game.steamGridDbId
  if (game.steamAppId) return (await findBySteamId(game.steamAppId))?.id ?? null
  return null
}

/** Cherche et télécharge la jaquette carrée (sans le cache). Lance une erreur si Internet ou SteamGridDB ne répond pas. */
async function findSquare(game: Game, sgdbId: number | null): Promise<string | null> {
  if (!sgdbId) return null
  const url = await getFirstSquareGrid(sgdbId)
  return url ? await downloadCover(url, `${game.id}-carre`) : null
}

/**
 * Le nom du fichier de la jaquette carrée du jeu (à afficher par cover://img/…), ou null s'il n'y en a pas.
 * Gardé en cache. Ne lance jamais d'erreur.
 */
export async function getSquareCover(game: Game): Promise<string | null> {
  // Sans clé, on ne peut rien demander à SteamGridDB (et on ne retient rien : la clé peut arriver plus tard)
  if (!getSettings().steamGridDbApiKey.trim()) return readCache()[game.id]?.file ?? null

  const saved = readCache()[game.id]
  const stillGood =
    saved &&
    (!game.steamGridDbId || saved.sgdbId === game.steamGridDbId) &&
    (saved.file ? existsSync(coverPath(saved.file)) : Date.now() - saved.at < RETRY_EMPTY_MS)
  if (stillGood) return saved.file

  const running = pending.get(game.id)
  if (running) return running
  const search = (async (): Promise<string | null> => {
    try {
      const sgdbId = await sgdbIdOf(game)
      const file = await findSquare(game, sgdbId)
      // L'ancienne image (autre jeu SteamGridDB choisi) ne sert plus
      if (saved?.file && saved.file !== file) rmSync(coverPath(saved.file), { force: true })
      readCache()[game.id] = { file, sgdbId, at: Date.now() }
      writeJson(CACHE_FILE, cache)
      return file
    } catch {
      // Pas d'Internet, SteamGridDB en panne… : on ne retient rien, on réessaiera la prochaine fois
      return saved?.file && existsSync(coverPath(saved.file)) ? saved.file : null
    } finally {
      pending.delete(game.id)
    }
  })()
  pending.set(game.id, search)
  return search
}
