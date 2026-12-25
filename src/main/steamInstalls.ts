// Ouvre la fenêtre « Installer » du magasin d'un jeu, et suit l'état installé / non installé des jeux Steam.
//
//  - Bouton « Installer » : on ouvre le lien steam://install/<numéro du jeu>. Steam affiche alors sa
//    propre fenêtre d'installation (choix du disque…). Gamer Room ne télécharge rien elle-même.
//  - Toutes les 5 secondes, on relit les fichiers appmanifest de Steam (voir steamLibrary.ts) :
//      • installation terminée → le jeu devient jouable (dossier, taille exacte) ;
//      • jeu désinstallé dans Steam → il repasse en « Non installé » (ses heures restent affichées) ;
//      • téléchargement en cours → suivi à part, chaque seconde (downloads/steamDownloads.ts).

import { shell } from 'electron'
import type { Game } from '@shared/types'
import { t } from '@shared/i18n'
import { getGame, getGames, updateGame } from './library'
import { findSteamFolder, readManifests } from './steamLibrary'
import { readAppInfo } from './steamAppInfo'
import { noteSteamManifests } from './downloads/steamDownloads'
import { epicInstallUrl, epicUrlFromArgs } from './pcGames/epicGames'
import { openRiotInstall } from './pcGames/riotGames'
import { openBattleNetInstall } from './pcGames/battleNetGames'

const CHECK_INTERVAL = 5_000 // on relit les fichiers de Steam toutes les 5 s

let timer: NodeJS.Timeout | null = null
let onUpdated: ((game: Game) => void) | null = null

/**
 * Ouvre la fenêtre d'installation du magasin pour ce jeu :
 *  - Steam : steam://install/<numéro du jeu> ;
 *  - Epic Games : le lien du launcher Epic avec action=install (voir pcGames/epicGames.ts) ;
 *  - Riot Games : le Riot Client s'ouvre sur la page du jeu, avec son bouton « Installer » (voir pcGames/riotGames.ts) ;
 *  - Battle.net : Battle.net.exe --exec="launch <code>" ouvre Battle.net sur la page du jeu (voir pcGames/battleNetGames.ts).
 */
export async function installGame(gameId: string): Promise<void> {
  const game = getGame(gameId)
  const epicUrl = game?.source === 'epic' ? epicUrlFromArgs(game.args) : null
  if (game?.steamAppId) {
    await shell.openExternal(`steam://install/${game.steamAppId}`)
  } else if (epicUrl) {
    await shell.openExternal(epicInstallUrl(epicUrl))
  } else if (game?.source === 'riot' && game.storeId) {
    openRiotInstall(game.storeId)
  } else if (game?.source === 'battlenet' && openBattleNetInstall(game)) {
    // (Battle.net s'ouvre sur la page du jeu, voir pcGames/battleNetGames.ts)
  } else {
    throw new Error(t('Ce jeu ne peut pas être installé depuis Gamer Room.'))
  }
}

/** Démarre le suivi. `onGameUpdated` prévient l'interface quand un jeu change (installé, taille…). */
export function startSteamInstallWatcher(onGameUpdated: (game: Game) => void): void {
  if (timer) return
  onUpdated = onGameUpdated
  checkSteamInstalls()
  timer = setInterval(checkSteamInstalls, CHECK_INTERVAL)
}

/** Une vérification tout de suite (toutes les 5 s, et dès qu'un téléchargement se termine). */
export function checkSteamInstalls(): void {
  if (!onUpdated) return
  try {
    refresh(onUpdated)
  } catch (error) {
    console.error('[steam] Erreur pendant le suivi des installations', error)
  }
}

/** Une vérification : état installé et taille de chaque jeu Steam de la bibliothèque. */
function refresh(onGameUpdated: (game: Game) => void): void {
  const steamGames = getGames().filter((g) => g.steamAppId)
  if (steamGames.length === 0) return
  const steamFolder = findSteamFolder()
  if (!steamFolder) return

  const manifests = readManifests(steamFolder)
  noteSteamManifests(manifests.values())
  let appInfo: ReturnType<typeof readAppInfo> | null = null // lu seulement si besoin

  for (const game of steamGames) {
    const m = manifests.get(game.steamAppId!)
    const patch: Partial<Game> = {}

    if (m?.installed) {
      // Installé : dossier et taille exacte sur le disque
      if (game.installed === false) {
        patch.installed = true
        console.log(`[steam] "${game.name}" est installé`)
      }
      if (game.gameFolder !== m.installDir) patch.gameFolder = m.installDir
      if (m.sizeOnDisk > 0 && (game.sizeBytes !== m.sizeOnDisk || game.sizeIsEstimate)) {
        patch.sizeBytes = m.sizeOnDisk
        patch.sizeIsEstimate = false
      }
    } else {
      // Pas installé (ou téléchargement en cours) : taille estimée à installer
      if (game.installed !== false) {
        patch.installed = false
        console.log(`[steam] "${game.name}" n'est pas installé`)
      }
      if (!game.sizeIsEstimate || !game.sizeBytes) {
        appInfo ??= readAppInfo(steamFolder)
        const estimate = appInfo.get(game.steamAppId!)?.installBytes || null
        if (estimate !== (game.sizeBytes ?? null) || !game.sizeIsEstimate) {
          patch.sizeBytes = estimate
          patch.sizeIsEstimate = true
        }
      }
    }

    if (Object.keys(patch).length > 0) onGameUpdated(updateGame(game.id, patch))
  }
}
