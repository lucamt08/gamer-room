// Suivi des jeux Epic : installé ou non installé.
//
// Toutes les 10 secondes, on relit la liste des jeux Epic installés (voir epicGames.ts) :
//  - un jeu de Gamer Room vient d'être installé dans Epic → il devient jouable (dossier, vrai .exe, taille) ;
//  - un jeu a été désinstallé dans Epic → il repasse en « Non installé » (bouton « Installer ») ;
//  - un jeu qu'Epic ne liste plus mais qui est toujours sur le disque reste « installé » (filet de sécurité).
// (L'avancement du téléchargement : downloads/epicDownloads.ts.)
// Il corrige aussi les jeux Epic ajoutés avant que Gamer Room n'ouvre le lien Epic avec rundll32 (voir epicGames.ts).

import { existsSync } from 'node:fs'
import { basename } from 'node:path'
import type { Game } from '@shared/types'
import { getGames, updateGame } from '../library'
import { epicLaunchCommand, epicUrlFromArgs, listEpicGames } from './epicGames'
import { findMainExe } from './mainExe'

const CHECK_INTERVAL = 10_000

/**
 * Un .exe qui ne fait que démarrer le vrai jeu (FortniteLauncher.exe pour l'ancien launcher Epic,
 * FortniteBootstrapper.exe pour le nouveau) : jamais retenu comme « le jeu ».
 */
const STARTER_EXE = /launch|bootstrap/i

let timer: NodeJS.Timeout | null = null
let checkNow: (() => void) | null = null

/** Une vérification tout de suite, sans attendre les 10 s (un téléchargement vient de se terminer : downloads/downloads.ts). */
export function checkEpicInstalls(): void {
  checkNow?.()
}

/** Jeux gardés « installés » par le filet de sécurité (pour ne l'écrire qu'une fois dans le journal) */
const keptAnyway = new Set<string>()

/**
 * Le jeu est-il toujours sur le disque ? (son dossier ET un .exe de jeu dedans.)
 * Filet de sécurité : si Epic change un jour l'endroit où il note ses jeux (c'est arrivé avec son nouveau launcher,
 * voir epicSources.ts), aucun jeu n'est plus « listé » alors que rien n'a été désinstallé. Un jeu vraiment
 * désinstallé n'a plus son dossier (Epic le supprime) : lui repasse bien en « Non installé ».
 */
function stillOnDisk(game: Game): boolean {
  if (!game.gameFolder || !existsSync(game.gameFolder)) return false
  if (game.realExePath) return existsSync(game.realExePath)
  return findMainExe(game.gameFolder) !== null
}

/** Démarre le suivi. `onGameUpdated` prévient l'interface quand un jeu change. */
export function startEpicInstallWatcher(onGameUpdated: (game: Game) => void): void {
  if (timer) return
  const check = (): void => {
    try {
      const epicGames = getGames().filter((g) => g.source === 'epic' && g.storeId)
      if (epicGames.length === 0) return
      const installed = new Map(listEpicGames().map((g) => [g.appName, g]))

      for (const game of epicGames) {
        const found = installed.get(game.storeId!)
        const patch: Partial<Game> = {}
        // Jeux ajoutés avec l'ancienne méthode (explorer.exe, qui ouvrait le dossier Documents) : on corrige
        const url = epicUrlFromArgs(game.args)
        if (url && basename(game.exePath).toLowerCase() === 'explorer.exe') Object.assign(patch, epicLaunchCommand(url))
        if (found) {
          keptAnyway.delete(game.id)
          if (game.installed === false) {
            console.log(`[epic] "${game.name}" est installé`)
            patch.installed = true
          }
          if (game.gameFolder !== found.folder) {
            patch.gameFolder = found.folder
            patch.workingDir = found.folder
            // Le vrai jeu (sauf un petit launcher : on reconnaît alors le jeu à son dossier)
            patch.realExePath = STARTER_EXE.test(basename(found.exePath)) ? null : found.exePath
          } else if (game.realExePath && STARTER_EXE.test(basename(game.realExePath))) {
            patch.realExePath = null // (noté avant que ce nom soit reconnu comme un petit launcher)
          }
          if (found.sizeBytes && (game.sizeBytes !== found.sizeBytes || game.sizeIsEstimate)) {
            patch.sizeBytes = found.sizeBytes
            patch.sizeIsEstimate = false
          }
        } else if (game.installed !== false && stillOnDisk(game)) {
          // Filet de sécurité : Epic ne le liste plus, mais le jeu est là (voir stillOnDisk). On ne touche à rien.
          if (!keptAnyway.has(game.id)) {
            keptAnyway.add(game.id)
            console.warn(`[epic] "${game.name}" n'est plus dans les listes d'Epic mais son dossier est toujours là : gardé comme installé`)
          }
        } else if (game.installed !== false) {
          console.log(`[epic] "${game.name}" n'est pas installé`)
          patch.installed = false
          patch.gameFolder = null
        }
        if (Object.keys(patch).length > 0) onGameUpdated(updateGame(game.id, patch))
      }
    } catch (error) {
      console.error('[epic] Erreur pendant le suivi des installations', error)
    }
  }
  checkNow = check
  check()
  timer = setInterval(check, CHECK_INTERVAL)
}
