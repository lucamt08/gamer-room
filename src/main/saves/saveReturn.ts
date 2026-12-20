// Remettre une AUTRE partie dans les dossiers d'un jeu : revenir à un point, ou changer de joueur au lancement.
// Puis, au lancement, vérifier que c'est bien elle que le jeu va lire (le Cloud d'un magasin peut la remplacer).
//
// Revenir à un point (le joueur dont la partie est en place), dans l'ordre — rien n'est jamais perdu :
//  1. refusé si le jeu est ouvert (il réécrirait ses fichiers par-dessus, ou planterait) ;
//  2. les copies du point sont relues : un point abîmé n'est jamais remis ;
//  3. la partie actuelle est gardée 30 jours (« Avant le retour ») : le point qui lui est identique s'il y en a un,
//     sinon un nouveau point. Si ça rate, on s'arrête là : rien n'a été changé ;
//  4. les fichiers du point sont remis, puis relus un par un ;
//  5. si l'un d'eux n'est pas identique, la partie d'avant est remise à sa place.
//
// Changer de joueur (« Qui joue ? ») : même ordre, mais en 3. la partie en place est RANGÉE chez le joueur à qui elle
// est (un point à lui, sa partie actuelle), et en 4. on remet celle du joueur choisi : sa partie actuelle, ou rien du
// tout s'il n'en a pas encore (une nouvelle partie).

import { stat } from 'node:fs/promises'
import type { Game } from '@shared/types'
import type { RestoreResult } from '@shared/saves'
import { totalPlaytimeSeconds } from '@shared/playtime'
import { getGame } from '../library'
import { readJson, writeJson } from '../jsonStore'
import { isGameOpenNow } from '../playtimeTracker'
import type { SaveFile } from './savePaths'
import {
  beforeRestoreKeptUntil,
  createPoint,
  forgetHashes,
  hashOf,
  readPoints,
  sameAsPoint,
  updatePoint,
  type StoredPoint
} from './savePoints'
import { clearInPlace, pointCopiesIntact, putPointInPlace, verifyInPlace } from './saveRestore'
import { currentPlayer, getPlayers, playerName } from './players'
import { currentPointOf, playerInPlace, setPlayerInPlace } from './inPlace'
import { cloudName, currentPoint, filesOf, otherOwnerOf, queued, storeInPlace, tooBig } from './saveCommon'

/** Jeux dont la partie vient d'être changée, pas encore relancés : ce qui doit être en place (vérifié au lancement). */
const RESTORED_FILE = 'sauvegardes-retours.json'
/**
 * Au-delà, la vérification n'a plus lieu (jours) : le jeu a pu être joué hors de Gamer Room entre-temps sans qu'on le
 * voie (suivi hors appli coupé), et ses fichiers changés seraient pris pour la copie du Cloud.
 */
const RESTORED_CHECK_DAYS = 7

type Fingerprint = { path: string; sha256: string }

export interface RestoredState {
  /** 'restore' = retour à un point ; 'switch' = la partie d'un autre joueur ; 'new' = nouvelle partie (rien en place). */
  kind?: 'restore' | 'switch' | 'new'
  pointId: string
  at: string
  /** Les fichiers qui doivent être en place. */
  files: Fingerprint[]
  /** Nouvelle partie : les fichiers du joueur d'avant, qui ne doivent PAS revenir (le Cloud les remettrait). */
  others?: Fingerprint[]
  /** Le joueur d'avant (pour le message). */
  otherName?: string
}

const fail = (message: string): RestoreResult => ({ ok: false, message, verifiedFiles: 0 })
const fingerprints = (point: StoredPoint | null): Fingerprint[] =>
  point ? point.data.files.map((f) => ({ path: f.path, sha256: f.sha256 })) : []

// ─────────────────────────── Revenir à un point ───────────────────────────

export function restorePoint(gameId: string, pointId: string): Promise<RestoreResult> {
  return queued(gameId, async () => {
    const game = getGame(gameId)
    if (!game) return fail('Jeu introuvable.')
    // 1. Jamais pendant que le jeu tourne
    if (isGameOpenNow(game)) return fail(`Ferme ${game.name} avant de revenir à un point.`)
    const player = currentPlayer()
    const points = await readPoints(game, player)
    const point = points.find((p) => p.info.id === pointId)
    if (!point) return fail('Point introuvable.')
    // 2. Le point est-il intact ?
    if (!(await pointCopiesIntact(point))) return fail('Ce point est abîmé : rien n’a été changé.')

    // (la partie en place est celle d'un autre joueur : elle est rangée chez lui, puis ce point est mis à la place)
    const owner = playerInPlace(gameId)
    if (owner !== player) return switchPlayer(game, player, owner, point, 'restore')

    const { manifest, files: found } = await filesOf(game)
    // (liste de Ludusavi pas prête : on regarde au moins les fichiers du point ; les fichiers en trop restent)
    const files = manifest && manifest !== 'loading' ? found : await existingFiles(point)
    if (await sameAsPoint(files, point.data)) return { ok: true, message: 'C’est déjà ta partie actuelle.', verifiedFiles: point.data.files.length }

    // 3. La partie actuelle est gardée d'abord (« Avant le retour »)
    let before: StoredPoint | null = null
    if (files.length > 0) {
      try {
        before = await currentPoint(files, points)
        if (before) await updatePoint(before, { keptUntil: beforeRestoreKeptUntil() })
        else {
          before = await createPoint(game, player, files, {
            kind: 'before-restore',
            keptUntil: beforeRestoreKeptUntil(),
            playtimeSeconds: totalPlaytimeSeconds(game)
          })
        }
      } catch (error) {
        console.error('[sauvegardes] Partie actuelle pas gardée : retour annulé', error)
        return fail('Impossible de garder ta partie actuelle : rien n’a été changé.')
      }
    }

    // 4. Le point est remis, puis vérifié fichier par fichier
    try {
      await putPointInPlace(point, files)
      forgetHashes()
      const verified = await verifyInPlace(point, files)
      if (verified === null) throw new Error('vérification ratée')
      writeRestored(gameId, { kind: 'restore', pointId, at: new Date().toISOString(), files: fingerprints(point) })
      console.log(`[sauvegardes] "${game.name}" : retour au point ${pointId} (${verified} fichiers vérifiés)`)
      return { ok: true, message: '', verifiedFiles: verified }
    } catch (error) {
      // 5. Quelque chose a raté : la partie d'avant revient
      console.error('[sauvegardes] Retour raté, on remet la partie d’avant', error)
      if (before) {
        try {
          await putPointInPlace(before, await existingFiles(point))
          forgetHashes()
          return fail('Le retour n’a pas marché : ta partie d’avant a été remise, rien n’est perdu.')
        } catch (again) {
          console.error('[sauvegardes] Partie d’avant pas remise', again)
          return fail('Le retour n’a pas marché. Ta partie d’avant est gardée dans « Avant le retour » : reviens-y.')
        }
      }
      return fail('Le retour n’a pas marché.')
    }
  })
}

// ─────────────────────────── Changer de joueur ───────────────────────────

/**
 * Juste avant de lancer un jeu : la partie du joueur choisi est-elle en place ? Sinon, celle du dernier joueur est
 * rangée et la sienne mise à la place. Renvoie null si tout est prêt, sinon pourquoi le jeu ne doit pas démarrer
 * (rien n'a été changé, ou tout a été remis comme avant).
 */
export function readyForPlayer(gameId: string): Promise<string | null> {
  return queued(gameId, async () => {
    const game = getGame(gameId)
    if (!game) return null
    const player = currentPlayer()
    const owner = playerInPlace(gameId)
    if (owner === player || getPlayers().players.length < 2) return null
    const { manifest, files } = await filesOf(game)
    // (on ne sait pas où ce jeu range ses parties : une seule partie pour tous, on ne peut rien y faire)
    if (manifest === null) return null
    if (manifest === 'loading') return 'Gamer Room lit encore la liste des sauvegardes : réessaie dans un instant.'
    if (tooBig(files)) return null
    if (isGameOpenNow(game)) return `${game.name} est déjà ouvert : ferme-le d’abord, pour que ta partie soit mise en place.`
    const points = await readPoints(game, player)
    const mine = points.find((p) => p.info.id === currentPointOf(gameId, player)) ?? points[0] ?? null
    if (mine && !(await pointCopiesIntact(mine))) return 'Ta partie de ce jeu est abîmée : rien n’a été changé.'
    if (!mine && files.length === 0) {
      setPlayerInPlace(gameId, player) // (rien en place, rien à remettre : sa nouvelle partie commence)
      return null
    }
    const result = await switchPlayer(game, player, owner, mine, mine ? 'switch' : 'new')
    return result.ok ? null : result.message
  })
}

/** Range la partie de `owner` (en place), puis met `target` à la place (null = rien : nouvelle partie de `player`). */
async function switchPlayer(
  game: Game,
  player: string,
  owner: string,
  target: StoredPoint | null,
  kind: 'restore' | 'switch' | 'new'
): Promise<RestoreResult> {
  const ownerName = playerName(owner)
  const { manifest, files: found } = await filesOf(game)
  const files = manifest && manifest !== 'loading' ? found : target ? await existingFiles(target) : []
  if (tooBig(files)) return fail('Ses sauvegardes sont trop grosses : rien n’a été changé.')

  // La partie en place est rangée chez son joueur
  let stored: StoredPoint | null = null
  try {
    stored = await storeInPlace(game, owner, files)
  } catch (error) {
    console.error('[sauvegardes] Partie pas rangée : rien n’est changé', error)
    return fail(`Impossible de ranger la partie de ${ownerName} : rien n’a été changé.`)
  }

  // Puis celle du joueur choisi est mise en place (ou rien du tout), et vérifiée
  try {
    let verified = 0
    if (target) {
      await putPointInPlace(target, files)
      forgetHashes()
      const count = await verifyInPlace(target, files)
      if (count === null) throw new Error('vérification ratée')
      verified = count
    } else {
      if (!(await clearInPlace(files))) throw new Error('fichiers pas effacés')
      forgetHashes()
    }
    setPlayerInPlace(game.id, player)
    writeRestored(game.id, {
      kind,
      pointId: target?.info.id ?? '',
      at: new Date().toISOString(),
      files: fingerprints(target),
      others: target ? undefined : fingerprints(stored),
      otherName: ownerName
    })
    console.log(`[sauvegardes] "${game.name}" : partie de ${owner} rangée, ${target ? `point ${target.info.id}` : 'nouvelle partie'} pour ${player}`)
    return { ok: true, message: '', verifiedFiles: verified }
  } catch (error) {
    console.error('[sauvegardes] Changement de partie raté, on remet celle d’avant', error)
    if (stored) {
      try {
        await putPointInPlace(stored, target ? await existingFiles(target) : [])
        forgetHashes()
        return fail(`Ta partie n’a pas pu être mise en place : celle de ${ownerName} a été remise, rien n’est perdu.`)
      } catch (again) {
        console.error('[sauvegardes] Partie d’avant pas remise', again)
        return fail(`Ta partie n’a pas pu être mise en place. Celle de ${ownerName} est gardée dans ses points.`)
      }
    }
    return fail('Ta partie n’a pas pu être mise en place.')
  }
}

/** Les fichiers d'un point qui existent en ce moment sur le PC (avec leur taille et leur date). */
async function existingFiles(point: StoredPoint): Promise<SaveFile[]> {
  const files: SaveFile[] = []
  for (const file of point.data.files) {
    try {
      const info = await stat(file.path)
      if (info.isFile()) files.push({ path: file.path, size: info.size, mtimeMs: info.mtimeMs })
    } catch {
      // (absent)
    }
  }
  return files
}

// ─────────────────────────── Vérification au lancement (Cloud) ───────────────────────────

function readRestored(): Record<string, RestoredState> {
  return readJson<Record<string, RestoredState>>(RESTORED_FILE, {})
}
function writeRestored(gameId: string, state: RestoredState): void {
  writeJson(RESTORED_FILE, { ...readRestored(), [gameId]: state })
}
export function clearRestored(gameId: string): void {
  const all = readRestored()
  if (!all[gameId]) return
  delete all[gameId]
  writeJson(RESTORED_FILE, all)
}

async function sameHash(file: Fingerprint): Promise<boolean> {
  const info = await stat(file.path)
  return (await hashOf({ path: file.path, size: info.size, mtimeMs: info.mtimeMs })) === file.sha256
}

/**
 * Juste après le démarrage d'un jeu dont la partie vient d'être changée : ses fichiers sont-ils toujours ceux qu'on a
 * mis ? Un magasin (Steam Cloud…) peut avoir remis sa propre copie juste avant de lancer le jeu. Renvoie le message à
 * montrer au joueur si c'est arrivé, sinon null. Vérifié une seule fois : relancé ensuite, le jeu démarre avec ce qui
 * est en place (la copie du Cloud).
 */
export async function checkRestoredFiles(gameId: string): Promise<string | null> {
  const state = readRestored()[gameId]
  if (!state) return null
  clearRestored(gameId)
  if (Date.now() - Date.parse(state.at) > RESTORED_CHECK_DAYS * 86_400_000) return null
  let changed = false
  for (const file of state.files) {
    try {
      if (!(await sameHash(file))) changed = true
    } catch {
      changed = true
    }
    if (changed) break
  }
  // Nouvelle partie : la partie du joueur d'avant ne doit pas être revenue
  if (!changed && state.files.length === 0) {
    for (const file of state.others ?? []) {
      try {
        if (await sameHash(file)) changed = true
      } catch {
        // (toujours absent : bien)
      }
      if (changed) break
    }
  }
  if (!changed) return null
  const game = getGame(gameId)
  if (!game) return null
  // (si c'est exactement la partie d'un autre joueur que le Cloud a remise, c'est maintenant la sienne qui est en place)
  try {
    const { files } = await filesOf(game)
    const other = await otherOwnerOf(game, files, playerInPlace(gameId))
    if (other) setPlayerInPlace(gameId, other)
  } catch {
    // (pas grave : le point de fin de partie fera le tri)
  }
  const store = cloudName(game)
  if (state.kind === 'new') {
    return `${store} a remis la partie de ${state.otherName ?? 'l’autre joueur'} depuis son Cloud : ta nouvelle partie n’a pas commencé. Rien n’est perdu.`
  }
  if (state.kind === 'switch') return `${store} a remis la partie de son Cloud à la place de la tienne. Rien n’est perdu.`
  return `${store} a remis la partie de son Cloud : ton point n’est pas chargé. Rien n’est perdu.`
}
