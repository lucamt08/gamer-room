// Le joueur choisit un disque où le magasin n'a encore rien : Gamer Room lui propose un dossier à son nom, « C:\Epic Games ». La fenêtre
// « Choisir un dossier » de Windows n'accepte que des dossiers qui existent : il est donc créé juste avant. Le joueur change d'avis ? Il
// est retiré, SEULEMENT s'il est resté vide. Rien d'autre n'est jamais effacé.

import { mkdir, rmdir, stat } from 'node:fs/promises'
import { dirname } from 'node:path'
import { isInside } from './places'

const isFolder = (path: string): Promise<boolean> => stat(path).then((found) => found.isDirectory(), () => false)

export class CreatedFolders {
  /** Ceux que Gamer Room a créés pour cette carte, le plus profond d'abord */
  private made: string[] = []

  /** Fait en sorte que ce dossier existe. Faux : impossible (disque débranché, interdit…). */
  async make(folder: string): Promise<boolean> {
    // Ce qui manque, en remontant. (mkdir dit aussi ce qu'il a créé, mais en « \\?\C:\… » : pas comparable à nos chemins)
    const missing: string[] = []
    for (let path = folder; !(await isFolder(path)); path = dirname(path)) {
      if (dirname(path) === path) return false // (pas de disque)
      missing.push(path)
    }
    if (missing.length === 0) return true
    this.made.unshift(...missing)
    return mkdir(folder, { recursive: true }).then(() => true, () => false)
  }

  /** Retire ceux qui n'ont servi à rien. `kept` : le dossier choisi maintenant (null : aucun, le joueur a annulé). */
  async clean(kept: string | null): Promise<void> {
    const left: string[] = []
    for (const folder of this.made) {
      if (kept !== null && isInside(kept, folder)) left.push(folder)
      // (Pas vide, ou encore tenu par le magasin : refusé par Windows, il reste)
      else await rmdir(folder).catch((error: NodeJS.ErrnoException) => error.code === 'ENOENT' || left.push(folder))
    }
    this.made = left
  }
}
