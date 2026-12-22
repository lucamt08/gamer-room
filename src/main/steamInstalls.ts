// Installation des jeux Steam (et Epic) depuis Gamer Room, et suivi de l'état installé / non installé des jeux Steam.
//
//  - Bouton « Installer » : on ouvre le lien steam://install/<numéro du jeu>. Steam affiche alors sa
//    propre fenêtre d'installation (choix du disque…). Gamer Room ne télécharge rien elle-même.
//  - Toutes les 5 secondes, on relit les fichiers appmanifest de Steam (voir steamLibrary.ts) :
//      • téléchargement en cours → pourcentage envoyé à l'interface (barre de progression) ;
//      • mise à jour d'un jeu installé → pourcentage aussi (l'écran de chargement l'affiche : Steam met
//        le jeu à jour avant de le lancer, voir getSteamDownloadPercent) ;
//      • installation terminée → le jeu devient jouable (dossier, taille exacte) ;
//      • jeu désinstallé dans Steam → il repasse en « Non installé » (ses heures restent affichées).

import { shell } from 'electron'
import type { Game, InstallProgress } from '@shared/types'
import { t } from '@shared/i18n'
import { getGame, getGames, updateGame } from './library'
import { findSteamFolder, readManifests } from './steamLibrary'
import { readAppInfo } from './steamAppInfo'
import { estimateDownloadPercents } from './steamDownloadEstimate'
import { epicInstallUrl, epicUrlFromArgs } from './pcGames/epicGames'
import { openRiotInstall } from './pcGames/riotGames'
import { openBattleNetInstall } from './pcGames/battleNetGames'

const CHECK_INTERVAL = 5_000 // on relit les fichiers de Steam toutes les 5 s

let timer: NodeJS.Timeout | null = null
let lastProgress = '{}'
/** Dernier avancement connu des téléchargements (id du jeu → pourcentage). */
let currentProgress: InstallProgress = {}

/**
 * Avancement du téléchargement (installation ou mise à jour) d'un jeu Steam, en %, ou undefined si rien
 * n'est en cours. Sert au lancement : un jeu qui se met à jour n'est pas « bloqué » (voir gameLauncher.ts).
 */
export function getSteamDownloadPercent(gameId: string): number | undefined {
  return currentProgress[gameId]
}

/**
 * Tous les téléchargements en cours. L'interface le demande à son ouverture : l'avancement n'est envoyé
 * que quand il change, et un hub qui s'ouvre (ou se recharge) aurait sinon raté le dernier envoi.
 */
export function getInstallProgress(): InstallProgress {
  return currentProgress
}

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

/**
 * Démarre le suivi. `onGameUpdated` prévient l'interface quand un jeu change (installé, taille…),
 * `onProgress` lui envoie l'avancement des téléchargements en cours.
 */
export function startSteamInstallWatcher(
  onGameUpdated: (game: Game) => void,
  onProgress: (progress: InstallProgress) => void
): void {
  if (timer) return
  const check = (): void => {
    try {
      refresh(onGameUpdated, onProgress)
    } catch (error) {
      console.error('[steam] Erreur pendant le suivi des installations', error)
    }
  }
  check()
  timer = setInterval(check, CHECK_INTERVAL)
}

/** Une vérification : état installé, taille et téléchargement de chaque jeu Steam de la bibliothèque. */
function refresh(onGameUpdated: (game: Game) => void, onProgress: (progress: InstallProgress) => void): void {
  const steamGames = getGames().filter((g) => g.steamAppId)
  if (steamGames.length === 0) return
  const steamFolder = findSteamFolder()
  if (!steamFolder) return

  const manifests = readManifests(steamFolder)
  const progress: InstallProgress = {}
  let appInfo: ReturnType<typeof readAppInfo> | null = null // lu seulement si besoin
  // Téléchargements en cours (installation, ou mise à jour d'un jeu installé) : avancement EN DIRECT
  // (Steam ne réécrit son fichier que rarement, voir steamDownloadEstimate.ts)
  //  - pas encore installé : tant qu'il y a quelque chose à télécharger ;
  //  - installé : mise à jour pas encore téléchargée en entier
  const downloading = [...manifests.values()].filter((m) =>
    m.installed ? m.updateRequired && m.bytesToDownload > 0 && m.bytesDownloaded < m.bytesToDownload : m.bytesToDownload > 0
  )
  const percents = estimateDownloadPercents(steamFolder, downloading)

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
      // Mise à jour en cours (ou en attente) : Steam la fait avant de lancer le jeu
      const percent = percents.get(m.appId)
      if (percent !== undefined) progress[game.id] = percent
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
      const percent = m ? percents.get(m.appId) : undefined
      if (percent !== undefined) progress[game.id] = percent
    }

    if (Object.keys(patch).length > 0) onGameUpdated(updateGame(game.id, patch))
  }

  // On ne prévient l'interface que si l'avancement a changé
  currentProgress = progress
  const text = JSON.stringify(progress)
  if (text !== lastProgress) {
    lastProgress = text
    onProgress(progress)
  }
}
