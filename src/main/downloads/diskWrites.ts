// Combien un programme écrit sur le disque (le compteur du Gestionnaire des tâches) : pendant un téléchargement, c'est presque
// uniquement le jeu qui arrive. Pour les magasins qui ne disent pas où ils en sont, ou pas assez souvent.
// Rien de ce qui est écrit n'est lu : seulement le nombre d'octets.

import * as wm from '../windowManager'
import { runningPids } from './storeProcess'

export class DiskWrites {
  /** Le compteur de chaque programme à la dernière mesure (pid → octets) */
  private last = new Map<number, number>()

  /** `exeName` : le nom du programme (il peut tourner en plusieurs exemplaires, tous comptés). */
  constructor(private readonly exeName: string) {}

  /** On ne regarde plus : la prochaine mesure repartira de zéro (sans compter ce qui aura été écrit entre-temps). */
  reset(): void {
    this.last.clear()
  }

  /** Les octets écrits depuis la dernière fois, ou null si le programme ne tourne pas. (Premier passage : 0.) */
  sinceLast(): number | null {
    const now = new Map<number, number>()
    const pids = runningPids(this.exeName)
    let written = 0
    for (const pid of pids) {
      const bytes = wm.getProcessWriteBytes(pid)
      if (bytes === null) continue
      now.set(pid, bytes)
      const before = this.last.get(pid)
      if (before !== undefined && bytes > before) written += bytes - before
    }
    this.last = now
    return pids.length > 0 ? written : null
  }
}
