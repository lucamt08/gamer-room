// La place libre sur les disques où il y a des jeux : le menu sous le carrousel dessine le disque dur, avec chaque jeu à sa
// vraie taille (renderer/src/floors/pcLine.tsx). On ne regarde que les disques où un jeu est installé (dossier noté dans
// la bibliothèque), et sans bloquer l'appli : un disque qui dort met du temps à répondre.
import { statfs } from 'node:fs/promises'
import { parse } from 'node:path'
import type { DiskSpace } from '@shared/types'
import { getGames } from './library'

export async function diskSpaces(): Promise<DiskSpace[]> {
  const roots = new Set<string>()
  for (const game of getGames()) {
    if (game.installed === false) continue
    const root = parse(game.gameFolder || game.exePath || '').root.toUpperCase()
    // (« C:\ » ; un dossier du réseau « \\serveur » ne compte pas)
    if (/^[A-Z]:\\$/.test(root)) roots.add(root)
  }
  const found = await Promise.all(
    [...roots].sort().map(async (root): Promise<DiskSpace | null> => {
      try {
        const disk = await statfs(root)
        return { root, freeBytes: disk.bavail * disk.bsize, totalBytes: disk.blocks * disk.bsize }
      } catch {
        return null // disque débranché
      }
    })
  )
  return found.filter((disk): disk is DiskSpace => !!disk && disk.totalBytes > 0)
}
