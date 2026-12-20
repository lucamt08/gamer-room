// Remettre les fichiers d'un point à leur place (le « retour en arrière »), fichier par fichier, sans risque :
//  - chaque fichier est d'abord copié à côté (« ….gamerroom »), puis renommé par-dessus l'ancien : un fichier n'est
//    jamais à moitié écrit, même si le PC s'éteint au milieu ;
//  - les fichiers en place qui ne font pas partie du point sont effacés (sinon le jeu verrait un mélange des deux
//    parties) : ils ont été gardés juste avant dans « Avant le retour » (saves.ts) ;
//  - à la fin, chaque fichier est relu et comparé à l'empreinte du point.
// L'ordre complet (point de la partie actuelle d'abord, et retour à elle si quelque chose rate) est dans saves.ts.

import { chmod, copyFile, mkdir, rename, rm, stat, unlink } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { hashFile, type StoredPoint } from './savePoints'
import { sameFileKey, type SaveFile } from './savePaths'
import { renameRetry } from './renameRetry'

/** Les copies du point sont-elles intactes (toutes là, même contenu qu'au moment du point) ? */
export async function pointCopiesIntact(point: StoredPoint): Promise<boolean> {
  for (const file of point.data.files) {
    try {
      if ((await hashFile(join(point.dir, file.stored))) !== file.sha256) return false
    } catch {
      return false
    }
  }
  return true
}

/** Écrit les fichiers du point à leur place et efface ceux de `filesNow` qui n'en font pas partie. */
export async function putPointInPlace(point: StoredPoint, filesNow: SaveFile[]): Promise<void> {
  for (const file of point.data.files) {
    const tmp = `${file.path}.gamerroom`
    await mkdir(dirname(file.path), { recursive: true })
    await copyFile(join(point.dir, file.stored), tmp)
    try {
      await rename(tmp, file.path)
    } catch {
      // (fichier en lecture seule : Windows refuse de le remplacer ; on lui retire ce drapeau et on réessaie, un peu
      // plus longtemps si l'antivirus le lit à ce moment-là)
      await chmod(file.path, 0o666).catch(() => undefined)
      try {
        await renameRetry(tmp, file.path)
      } catch (error) {
        await rm(tmp, { force: true }).catch(() => undefined)
        throw error
      }
    }
  }
  const inPoint = new Set(point.data.files.map((f) => sameFileKey(f.path)))
  for (const file of filesNow) {
    if (!inPoint.has(sameFileKey(file.path))) await unlink(file.path).catch(() => undefined)
  }
}

/**
 * « Nouvelle partie » pour un joueur qui n'en a pas encore : les fichiers en place (ceux d'un autre joueur, déjà rangés
 * dans un point à lui) sont effacés. Renvoie true s'ils ont bien tous disparu.
 */
export async function clearInPlace(filesNow: SaveFile[]): Promise<boolean> {
  for (const file of filesNow) {
    await chmod(file.path, 0o666).catch(() => undefined)
    await unlink(file.path).catch(() => undefined)
  }
  for (const file of filesNow) {
    try {
      await stat(file.path)
      return false
    } catch {
      // (effacé)
    }
  }
  return true
}

/** Relit chaque fichier remis : renvoie combien sont identiques au point, ou null si l'un d'eux ne l'est pas. */
export async function verifyInPlace(point: StoredPoint, filesNow: SaveFile[]): Promise<number | null> {
  for (const file of point.data.files) {
    try {
      if ((await hashFile(file.path)) !== file.sha256) return null
    } catch {
      return null
    }
  }
  // (et les fichiers en trop ont bien disparu)
  const inPoint = new Set(point.data.files.map((f) => sameFileKey(f.path)))
  for (const file of filesNow) {
    if (inPoint.has(sameFileKey(file.path))) continue
    try {
      await stat(file.path)
      return null
    } catch {
      // (effacé : c'est ce qu'on voulait)
    }
  }
  return point.data.files.length
}
