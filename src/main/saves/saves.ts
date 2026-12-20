// Les sauvegardes d'un jeu, vues de l'interface (ipc.ts) : la liste des points du joueur, faire un point, le nommer,
// l'épingler, l'effacer. Revenir à un point et changer de joueur : saveReturn.ts. Façon Ludusavi : où sont les fichiers
// (manifest.ts + savePaths.ts), les copies (savePoints.ts). Page de la doc : docs/fonctionnalites/sauvegardes.md.
//
// Les points sont ceux du joueur choisi (players.ts). La partie en place dans le jeu peut être celle d'un autre joueur
// (inPlace.ts) : on ne fait alors pas de point « maintenant » (ce ne serait pas la sienne) ; elle sera rangée au lancement.

import type { Game } from '@shared/types'
import { type GameSaves, type SavePoint, type SavesAllResult, type SavesInfo } from '@shared/saves'
import { totalPlaytimeSeconds } from '@shared/playtime'
import { getGame, getGames } from '../library'
import { getSettings } from '../settings'
import { onGameClosed } from '../playtimeTracker'
import { manifestCheckedAt, manifestFor, onManifestUpdated, refreshManifest } from './manifest'
import type { ManifestGame } from './manifestEntry'
import { createPoint, deletePoint, prunePoints, readPoints, savesRoot, updatePoint } from './savePoints'
import { currentPlayer, onPlayersChanged, playerName } from './players'
import { currentPointOf, playerInPlace, setPlayerInPlace } from './inPlace'
import { clearRestored } from './saveReturn'
import { currentPoint, filesOf, keptCount, otherOwnerOf, queued, tooBig } from './saveCommon'

/** Après la fermeture d'un jeu, on attend un peu : certains écrivent encore leur sauvegarde en quittant. */
const AFTER_GAME_DELAY = 5_000

// ─────────────────────────── Démarrage ───────────────────────────

/**
 * Démarre les sauvegardes : la liste de Ludusavi (un peu après le démarrage), un point à la fin de chaque partie.
 * `onChanged(gameId)` : un point a été fait (null = tous les jeux : liste de Ludusavi lue, autre joueur choisi).
 */
export function startSaves(onChanged: (gameId: string | null) => void): void {
  setTimeout(() => void refreshManifest(), 20_000)
  onManifestUpdated(() => onChanged(null))
  onPlayersChanged(() => onChanged(null))
  onGameClosed((gameId) => {
    setTimeout(() => {
      void autoPoint(gameId).then((made) => {
        if (made) onChanged(gameId)
      })
    }, AFTER_GAME_DELAY)
  })
}

// ─────────────────────────── Lire ───────────────────────────

/** Le nom du magasin qui garde aussi les sauvegardes en ligne, s'il le fait pour ce jeu. */
function cloudOf(game: Game, manifest: ManifestGame): string | null {
  const steam = !!game.steamAppId || game.launchKind === 'steam'
  if (steam && manifest.cloud.includes('steam')) return 'Steam'
  if (game.source === 'epic' && manifest.cloud.includes('epic')) return 'Epic Games'
  if (game.source === 'gog' && manifest.cloud.includes('gog')) return 'GOG'
  return null
}

export function getGameSaves(gameId: string): Promise<GameSaves> {
  return queued(gameId, async () => {
    const game = getGame(gameId)
    if (!game) throw new Error('Jeu introuvable')
    const player = currentPlayer()
    const owner = playerInPlace(gameId)
    const mine = owner === player
    const { manifest, files } = await filesOf(game)
    const points = await readPoints(game, player)
    const big = tooBig(files)
    // Sa partie actuelle : les fichiers en place si c'est la sienne, sinon le point rangé pour lui (ou son dernier)
    const current = mine
      ? big
        ? null
        : await currentPoint(files, points)
      : (points.find((p) => p.info.id === currentPointOf(gameId, player)) ?? points[0] ?? null)
    const status: GameSaves['status'] =
      manifest === 'loading'
        ? 'loading'
        : manifest === null
          ? 'unknown'
          : big
            ? 'too-big'
            : files.length === 0 && (mine || points.length === 0)
              ? 'nothing'
              : 'ok'
    return {
      gameId,
      status,
      player,
      inPlaceName: !mine && files.length > 0 ? playerName(owner) : null,
      cloud: manifest && manifest !== 'loading' ? cloudOf(game, manifest) : null,
      points: points.map((p): SavePoint => ({ ...p.info, current: p === current })),
      fileCount: files.length,
      changedSinceLastPoint: mine && status === 'ok' && files.length > 0 && !current,
      kept: keptCount()
    }
  })
}

/** Ce que montre Paramètres › Sauvegardes. */
export function savesInfo(): SavesInfo {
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
    manifestCheckedAt: manifestCheckedAt()
  }
}

// ─────────────────────────── Faire un point ───────────────────────────

export interface MakePointResult {
  ok: boolean
  message: string
}

/** « Faire un point maintenant ». Rien n'a changé depuis un point : on ne fait pas de copie en double. */
export function makePoint(gameId: string, name = ''): Promise<MakePointResult> {
  return queued(gameId, async () => {
    const game = getGame(gameId)
    if (!game) return { ok: false, message: 'Jeu introuvable.' }
    const player = currentPlayer()
    const owner = playerInPlace(gameId)
    if (owner !== player) {
      return { ok: false, message: `C’est la partie de ${playerName(owner)} qui est dans le jeu : la tienne sera mise en place au lancement.` }
    }
    const { files } = await filesOf(game)
    if (files.length === 0) return { ok: false, message: 'Aucune sauvegarde de ce jeu sur ce PC pour l’instant.' }
    if (tooBig(files)) return { ok: false, message: 'Ses sauvegardes sont trop grosses.' }
    const points = await readPoints(game, player)
    const same = await currentPoint(files, points)
    if (same) {
      if (name && !same.info.name) await updatePoint(same, { name })
      return { ok: true, message: 'Ta partie n’a pas changé depuis le dernier point : il est gardé.' }
    }
    const point = await createPoint(game, player, files, { kind: 'manual', name, playtimeSeconds: totalPlaytimeSeconds(game) })
    await prunePoints(await readPoints(game, player), point.info.id, keptCount())
    return { ok: true, message: 'Point fait.' }
  })
}

/**
 * Point automatique à la fin d'une partie, pour le joueur dont la partie est en place, seulement si les fichiers ont
 * changé. Si ce sont exactement ceux d'un AUTRE joueur (le Cloud a remis sa partie), c'est la sienne : pas de point.
 * Renvoie true si un point a été fait.
 */
function autoPoint(gameId: string): Promise<boolean> {
  return queued(gameId, async () => {
    try {
      const game = getGame(gameId)
      if (!game) return false
      clearRestored(gameId) // (le jeu a tourné : la vérification d'après un retour n'a plus lieu d'être)
      if (!getSettings().savesAuto) return false
      const owner = playerInPlace(gameId)
      const { files } = await filesOf(game)
      if (files.length === 0 || tooBig(files)) return false
      const points = await readPoints(game, owner)
      if (await currentPoint(files, points)) return false
      const other = await otherOwnerOf(game, files, owner)
      if (other) {
        setPlayerInPlace(gameId, other)
        console.log(`[sauvegardes] "${game.name}" : la partie en place est celle d'un autre joueur, pas de point`)
        return true
      }
      const point = await createPoint(game, owner, files, { kind: 'auto', playtimeSeconds: totalPlaytimeSeconds(game) })
      await prunePoints(await readPoints(game, owner), point.info.id, keptCount())
      console.log(`[sauvegardes] Point de fin de partie : "${game.name}" (${files.length} fichiers)`)
      return true
    } catch (error) {
      console.error('[sauvegardes] Point de fin de partie impossible', error)
      return false
    }
  })
}

/** « Faire un point de tous les jeux » (Paramètres › Sauvegardes) : chaque jeu, pour le joueur dont la partie est en place. */
export async function makeAllPoints(): Promise<SavesAllResult> {
  const result: SavesAllResult = { made: 0, unchanged: 0, failed: 0 }
  for (const game of getGames()) {
    await queued(game.id, async () => {
      try {
        const owner = playerInPlace(game.id)
        const { files } = await filesOf(game)
        if (files.length === 0 || tooBig(files)) return
        const points = await readPoints(game, owner)
        if (await currentPoint(files, points)) {
          result.unchanged++
          return
        }
        if (await otherOwnerOf(game, files, owner)) return
        const point = await createPoint(game, owner, files, { kind: 'manual', playtimeSeconds: totalPlaytimeSeconds(game) })
        await prunePoints(await readPoints(game, owner), point.info.id, keptCount())
        result.made++
      } catch (error) {
        console.error(`[sauvegardes] Point de "${game.name}" impossible`, error)
        result.failed++
      }
    })
  }
  return result
}

// ─────────────────────────── Nom, épingle, effacer ───────────────────────────

export function editPoint(gameId: string, pointId: string, patch: { name?: string; pinned?: boolean }): Promise<void> {
  return queued(gameId, async () => {
    const game = getGame(gameId)
    const point = game ? (await readPoints(game, currentPlayer())).find((p) => p.info.id === pointId) : undefined
    if (!point) throw new Error('Point introuvable')
    await updatePoint(point, {
      ...(patch.name !== undefined ? { name: patch.name.replace(/\s+/g, ' ').trim().slice(0, 60) } : {}),
      ...(patch.pinned !== undefined ? { pinned: patch.pinned } : {})
    })
  })
}

/** Efface un point. Jamais la partie actuelle (en place : il n'y aurait plus de copie ; rangée : « Jouer » la remet). */
export function removePoint(gameId: string, pointId: string): Promise<MakePointResult> {
  return queued(gameId, async () => {
    const game = getGame(gameId)
    if (!game) return { ok: false, message: 'Jeu introuvable.' }
    const player = currentPlayer()
    const points = await readPoints(game, player)
    const point = points.find((p) => p.info.id === pointId)
    if (!point) return { ok: false, message: 'Point introuvable.' }
    const isCurrent =
      playerInPlace(gameId) === player
        ? (await currentPoint((await filesOf(game)).files, points)) === point
        : currentPointOf(gameId, player) === pointId
    if (isCurrent) return { ok: false, message: 'C’est ta partie actuelle : elle est gardée.' }
    await deletePoint(point)
    return { ok: true, message: 'Point effacé.' }
  })
}
