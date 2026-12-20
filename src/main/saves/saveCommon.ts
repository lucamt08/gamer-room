// Les briques communes des sauvegardes (saves.ts : les points ; saveReturn.ts : revenir à un point, changer de joueur).
//  - une file d'attente par jeu : un point de fin de partie ne croise jamais un retour ;
//  - les fichiers en place d'un jeu, et le point qui leur est identique ;
//  - « ranger » la partie en place dans un point de son joueur.

import type { Game } from '@shared/types'
import { SAVE_MAX_BYTES } from '@shared/saves'
import { totalPlaytimeSeconds } from '@shared/playtime'
import { getSettings } from '../settings'
import { manifestFor } from './manifest'
import type { ManifestGame } from './manifestEntry'
import { findSaveFiles, type SaveFile } from './savePaths'
import { createPoint, prunePoints, readPoints, sameAsPoint, type StoredPoint } from './savePoints'
import { getPlayers } from './players'
import { setCurrentPointOf } from './inPlace'

// ─────────────────────────── File d'attente par jeu ───────────────────────────

const queues = new Map<string, Promise<unknown>>()

/** Fait `job` quand les travaux précédents sur ce jeu sont finis (un seul à la fois par jeu). */
export function queued<T>(gameId: string, job: () => Promise<T>): Promise<T> {
  const before = queues.get(gameId) ?? Promise.resolve()
  const next = before.catch(() => undefined).then(job)
  queues.set(gameId, next)
  void next.finally(() => {
    if (queues.get(gameId) === next) queues.delete(gameId)
  })
  return next
}

// ─────────────────────────── Les fichiers en place ───────────────────────────

/** Les fichiers en place d'un jeu (vide si on ne sait pas où ils sont). */
export async function filesOf(game: Game): Promise<{ manifest: ManifestGame | null | 'loading'; files: SaveFile[] }> {
  const manifest = manifestFor(game)
  if (!manifest || manifest === 'loading') return { manifest, files: [] }
  return { manifest, files: await findSaveFiles(game, manifest) }
}

export function tooBig(files: SaveFile[]): boolean {
  return files.reduce((sum, f) => sum + f.size, 0) > SAVE_MAX_BYTES
}

/** Le point identique aux fichiers en place (« ta partie actuelle »), ou null. */
export async function currentPoint(files: SaveFile[], points: StoredPoint[]): Promise<StoredPoint | null> {
  if (files.length === 0) return null
  for (const point of points) if (await sameAsPoint(files, point.data)) return point
  return null
}

/**
 * Ces fichiers sont-ils exactement un point d'un AUTRE joueur que `owner` ? (Le Cloud d'un magasin a remis la partie
 * du dernier qui a joué, par ex.) Renvoie ce joueur, ou null.
 */
export async function otherOwnerOf(game: Game, files: SaveFile[], owner: string): Promise<string | null> {
  if (files.length === 0) return null
  for (const player of getPlayers().players) {
    if (player.id === owner) continue
    if (await currentPoint(files, await readPoints(game, player.id))) return player.id
  }
  return null
}

/** Points gardés par jeu et par joueur (Paramètres › Sauvegardes). */
export function keptCount(): number {
  return getSettings().savesKept
}

/**
 * RANGER la partie en place, celle de `owner` : le point qui lui est identique s'il y en a un, sinon un nouveau point
 * (puis les plus vieux s'effacent). Ce point devient sa partie actuelle. null = rien en place.
 */
export async function storeInPlace(game: Game, owner: string, files: SaveFile[]): Promise<StoredPoint | null> {
  if (files.length === 0) return null
  const points = await readPoints(game, owner)
  let point = await currentPoint(files, points)
  if (!point) {
    point = await createPoint(game, owner, files, { kind: 'auto', playtimeSeconds: totalPlaytimeSeconds(game) })
    await prunePoints(await readPoints(game, owner), point.info.id, keptCount())
  }
  setCurrentPointOf(game.id, owner, point.info.id)
  return point
}

/** Le nom du magasin d'un jeu, pour les messages sur son Cloud (« Steam a remis la partie de son Cloud… »). */
export function cloudName(game: Game): string {
  if (game.steamAppId || game.launchKind === 'steam') return 'Steam'
  if (game.source === 'epic') return 'Epic Games'
  if (game.source === 'gog') return 'GOG'
  return 'Le magasin du jeu'
}
