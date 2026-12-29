// Les sauvegardes, vues du reste de l'appli : une COPIE des sauvegardes de chaque jeu à la fin de chaque partie
// (seulement si elles ont changé), « Copier tous les jeux maintenant » et ce que montre Paramètres › Sauvegardes.
// Façon Ludusavi : où sont les fichiers (manifest.ts + savePaths.ts), les copies (savePoints.ts).
// Page de la doc : docs/fonctionnalites/sauvegardes.md.
//
// Gamer Room ne fait que LIRE les fichiers d'un jeu : il n'y écrit, ne remplace et n'efface jamais rien. (Le retour en
// arrière et les joueurs, qui remettaient d'autres fichiers à la place, ont été retirés : trop risqué pour les parties.)

import type { Game } from '@shared/types'
import { SAVE_MAX_BYTES, type GameSaves, type SaveOneResult, type SavesAllResult, type SavesInfo } from '@shared/saves'
import { totalPlaytimeSeconds } from '@shared/playtime'
import { getGame, getGames } from '../library'
import { getSettings } from '../settings'
import { onGameClosed } from '../playtimeTracker'
import { manifestCheckedAt, manifestFor, refreshManifest } from './manifest'
import { findSaveFiles, type SaveFile } from './savePaths'
import { createPoint, listCopiedGames, prunePoints, readPoints, sameAsPoint, savesRoot } from './savePoints'

/** Après la fermeture d'un jeu, on attend un peu : certains écrivent encore leur sauvegarde en quittant. */
const AFTER_GAME_DELAY = 5_000

// ─────────────────────────── Démarrage ───────────────────────────

/** Démarre les sauvegardes : la liste de Ludusavi (un peu après le démarrage), une copie à la fin de chaque partie. */
export function startSaves(): void {
  setTimeout(() => void refreshManifest(), 20_000)
  onGameClosed((gameId) => {
    setTimeout(() => void autoCopy(gameId), AFTER_GAME_DELAY)
  })
}

// ─────────────────────────── Briques ───────────────────────────

const queues = new Map<string, Promise<unknown>>()

/** Fait `job` quand les travaux précédents sur ce jeu sont finis (une seule copie à la fois par jeu). */
function queued<T>(gameId: string, job: () => Promise<T>): Promise<T> {
  const before = queues.get(gameId) ?? Promise.resolve()
  const next = before.catch(() => undefined).then(job)
  queues.set(gameId, next)
  void next.finally(() => {
    if (queues.get(gameId) === next) queues.delete(gameId)
  })
  return next
}

/** Les fichiers de sauvegarde d'un jeu sur ce PC (vide si on ne sait pas où ils sont). */
async function filesOf(game: Game): Promise<SaveFile[]> {
  const manifest = manifestFor(game)
  if (!manifest || manifest === 'loading') return []
  return findSaveFiles(game, manifest)
}

function tooBig(files: SaveFile[]): boolean {
  return files.reduce((sum, f) => sum + f.size, 0) > SAVE_MAX_BYTES
}

/**
 * Copie les sauvegardes du jeu, si elles ont changé depuis une de ses copies (sinon, pas de copie en double), puis
 * efface les plus vieilles copies (Paramètres › Sauvegardes : combien en garder). Renvoie ce qui s'est passé.
 */
async function copyIfChanged(game: Game, kind: 'auto' | 'manual'): Promise<'made' | 'unchanged' | 'nothing'> {
  const files = await filesOf(game)
  if (files.length === 0 || tooBig(files)) return 'nothing'
  const points = await readPoints(game)
  for (const point of points) if (await sameAsPoint(files, point.data)) return 'unchanged'
  const point = await createPoint(game, files, { kind, playtimeSeconds: totalPlaytimeSeconds(game) })
  await prunePoints(await readPoints(game), point.info.id, getSettings().savesKept)
  return 'made'
}

// ─────────────────────────── Copier ───────────────────────────

/** Copie à la fin d'une partie (réglage « Copie automatique »). */
function autoCopy(gameId: string): Promise<void> {
  return queued(gameId, async () => {
    try {
      const game = getGame(gameId)
      if (!game || !getSettings().savesAuto) return
      if ((await copyIfChanged(game, 'auto')) === 'made') {
        console.log(`[sauvegardes] Copie de fin de partie : "${game.name}"`)
      }
    } catch (error) {
      console.error('[sauvegardes] Copie de fin de partie impossible', error)
    }
  })
}

/** « Copier tous les jeux maintenant » (Paramètres › Sauvegardes) : chaque jeu dont les sauvegardes ont changé. */
export async function makeAllPoints(): Promise<SavesAllResult> {
  const result: SavesAllResult = { made: 0, unchanged: 0, failed: 0 }
  for (const game of getGames()) {
    await queued(game.id, async () => {
      try {
        const done = await copyIfChanged(game, 'manual')
        if (done === 'made') result.made++
        else if (done === 'unchanged') result.unchanged++
      } catch (error) {
        console.error(`[sauvegardes] Copie de "${game.name}" impossible`, error)
        result.failed++
      }
    })
  }
  return result
}

/** « Copier la sauvegarde » du menu en jeu : ce jeu-là, tout de suite (seulement si quelque chose a changé). */
export function makeOnePoint(gameId: string): Promise<SaveOneResult> {
  return queued(gameId, async () => {
    const game = getGame(gameId)
    if (!game) return 'nothing'
    try {
      return await copyIfChanged(game, 'manual')
    } catch (error) {
      console.error(`[sauvegardes] Copie de "${game.name}" impossible`, error)
      return 'failed'
    }
  })
}

// ─────────────────────────── Lire ───────────────────────────

/** Le menu sous le carrousel : les copies d'un jeu (les plus récentes d'abord), et si on sait en faire une (ses sauvegardes
 *  sont trouvées). « Faire une copie maintenant », c'est makeOnePoint. */
export async function gameSaves(gameId: string): Promise<GameSaves> {
  const game = getGame(gameId)
  if (!game) return { points: [], canCopy: false }
  const points = (await readPoints(game).catch(() => [])).map((point) => point.info)
  points.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const files = await filesOf(game).catch(() => [])
  return { points, canCopy: files.length > 0 && !tooBig(files) }
}

/** Ce que montre Paramètres › Sauvegardes. */
export async function savesInfo(): Promise<SavesInfo> {
  const games = getGames()
  let known = 0
  let loading = false
  for (const game of games) {
    const manifest = manifestFor(game)
    if (manifest === 'loading') loading = true
    else if (manifest) known++
  }
  return {
    folder: savesRoot(),
    knownGames: loading && known === 0 ? null : known,
    totalGames: games.length,
    manifestCheckedAt: manifestCheckedAt(),
    copied: await listCopiedGames().catch(() => [])
  }
}
