// Jeux Steam qui ouvrent le launcher de leur éditeur (The Witcher 3, Cyberpunk 2077 → REDlauncher…) :
// on les lance directement, dès la PREMIÈRE fois, sans que le launcher intervienne.
//
// Comment on le sait avant le premier lancement : Steam note dans son cache (appinfo.vdf, voir steamAppInfo.ts)
// le programme qu'il lance pour chaque jeu. Si c'est un launcher (ex. "redprelauncher.exe"), on cherche le vrai
// jeu dans son dossier (findSureMainExe, qui ignore launchers et installateurs, et ne répond que s'il est sûr) et on le note comme « vrai .exe » du jeu.
// Le lancement direct lui-même est fait par gameLauncher.ts (seulement si Steam est ouvert, avec retour à Steam
// si le jeu refuse de démarrer sans son launcher).
//
// Si on se trompe de .exe, le premier lancement corrige : Gamer Room retient le .exe de la fenêtre du jeu.

import { basename } from 'node:path'
import { existsSync } from 'node:fs'
import type { Game } from '@shared/types'
import { readAppInfo } from './steamAppInfo'
import { findSteamFolder } from './steamLibrary'
import { findSureMainExe } from './pcGames/mainExe'
import { isAntiCheatExe, isKnownLauncherExe } from './knownLaunchers'
import { updateGame } from './library'

/** Nom du .exe que lance Steam ("ShooterGame/Binaries/Win64/ShooterGame_BE.exe" → "ShooterGame_BE.exe"). */
function exeName(exe: string): string {
  return basename(exe.replace(/\//g, '\\'))
}

/**
 * Ce programme est-il un launcher qu'on peut sauter ? (un launcher connu, ou un nom qui contient « launch »,
 * ex. REDprelauncher). Jamais un lanceur d'anti-triche (EACLauncher.exe, ShooterGame_BE.exe…) : sans lui,
 * le jeu tournerait sans sa protection (jeu en ligne refusé), voir isAntiCheatExe.
 */
function isLauncherExe(exe: string): boolean {
  const name = exeName(exe)
  if (isAntiCheatExe(name)) return false
  return isKnownLauncherExe(name) || /launch/i.test(name)
}

/**
 * Prépare un jeu Steam avant son lancement : s'il passe par le launcher de son éditeur, on note son vrai .exe
 * et on demande à sauter le launcher. Renvoie le jeu (mis à jour si besoin).
 * On ne touche jamais à un choix fait dans « Modifier » (skipLauncher déjà décidé).
 */
export function prepareSteamLauncherSkip(game: Game): Game {
  if (game.launchKind !== 'steam' || !game.steamAppId || !game.gameFolder) return game
  if (game.skipLauncher === false) return game // l'utilisateur veut garder le launcher

  const steamFolder = findSteamFolder()
  if (!steamFolder) return game
  const launchExe = readAppInfo(steamFolder).get(game.steamAppId)?.launchExe
  // Steam démarre un anti-triche (ex. EACLauncher.exe d'Inazuma Eleven) : on passe TOUJOURS par Steam.
  // Les anciennes versions de Gamer Room le prenaient pour un launcher à sauter : on corrige.
  if (launchExe && isAntiCheatExe(exeName(launchExe))) {
    if (game.skipLauncher !== true) return game
    console.log(`[launcher] "${game.name}" : Steam lance un anti-triche (${launchExe}), on ne le saute plus`)
    return updateGame(game.id, { skipLauncher: undefined })
  }
  if (game.skipLauncher === true && game.realExePath) return game // déjà prêt
  if (!launchExe || !isLauncherExe(launchExe)) return game // Steam lance directement le jeu : rien à faire

  // Seulement si on est SÛR du vrai jeu (voir findSureMainExe). Sinon : premier lancement par le launcher
  // (montré dans le panneau), et Gamer Room apprend le vrai jeu en voyant sa fenêtre.
  const realExe = game.realExePath ?? findSureMainExe(game.gameFolder)
  if (!realExe || !existsSync(realExe)) return game
  console.log(`[launcher] "${game.name}" : Steam ouvre un launcher (${launchExe}), on lancera directement ${realExe}`)
  return updateGame(game.id, { realExePath: realExe, skipLauncher: true })
}
