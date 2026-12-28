// La taille d'un dossier : la somme de ses fichiers. En arrière-plan, sans jamais bloquer l'appli. Rien n'est lu dedans.

import { lstat, readdir } from 'node:fs/promises'
import { join } from 'node:path'

/** Taille totale d'un dossier, en octets, 0 s'il n'existe pas (les raccourcis/liens symboliques ne sont pas suivis). */
export async function folderSize(folder: string): Promise<number> {
  let total = 0
  let entries
  try {
    entries = await readdir(folder, { withFileTypes: true })
  } catch {
    return 0
  }
  for (const entry of entries) {
    const path = join(folder, entry.name)
    if (entry.isSymbolicLink()) continue
    if (entry.isDirectory()) total += await folderSize(path)
    else {
      try {
        total += (await lstat(path)).size
      } catch {
        // fichier verrouillé ou supprimé entre-temps
      }
    }
  }
  return total
}
