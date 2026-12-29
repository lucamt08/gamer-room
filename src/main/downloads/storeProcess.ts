// Le programme d'un magasin est-il ouvert ? Pour le savoir, il faut faire la liste de TOUS les programmes du PC : une quinzaine
// de millisecondes, pendant lesquelles l'interface ne reçoit rien (docs/vue-d-ensemble.md). C'est trop pour le suivi des
// téléchargements, qui regarde chaque seconde : la liste n'est donc refaite que de temps en temps. Entre les deux, on vérifie
// seulement que ceux qu'on a trouvés sont toujours là (instantané).

import { basename } from 'node:path'
import * as wm from '../windowManager'

/** On refait la liste des programmes au plus toutes les … (ms) */
const LIST_MS = 5_000

/** Nom du programme, en minuscules → ses numéros (pid) : il peut tourner en plusieurs exemplaires */
let byName = new Map<string, number[]>()
let listedAt = 0

/** Windows redonne le numéro d'un programme fermé à un autre : on vérifie aussi son nom. */
const isStill = (pid: number, name: string): boolean => basename(wm.getProcessPath(pid) ?? '').toLowerCase() === name

/** Les numéros des programmes ouverts qui portent ce nom (« steam.exe »). Aucun : il est fermé, ou ouvert depuis moins de 5 s. */
export function runningPids(exeName: string): number[] {
  const name = exeName.toLowerCase()
  if (Date.now() - listedAt >= LIST_MS) {
    listedAt = Date.now()
    byName = new Map()
    for (const { pid, exeName: found } of wm.snapshotProcesses().values()) {
      const key = found.toLowerCase()
      byName.set(key, [...(byName.get(key) ?? []), pid])
    }
  }
  return (byName.get(name) ?? []).filter((pid) => isStill(pid, name))
}
