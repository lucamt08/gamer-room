// Jeux Steam qui ouvrent le launcher de leur éditeur (The Witcher 3, Cyberpunk 2077 → REDlauncher…) :
// on les lance directement, dès la PREMIÈRE fois, sans que le launcher intervienne.
//
// Comment on le sait avant le premier lancement : Steam note dans son cache (appinfo.vdf, voir steamAppInfo.ts)
// le programme qu'il lance pour chaque jeu. Si c'est un launcher (ex. "redprelauncher.exe"), on cherche le vrai
// jeu dans son dossier (findMainExe, qui ignore les launchers) et on le note comme « vrai .exe » du jeu.
// Le lancement direct lui-même est fait par gameLauncher.ts (seulement si Steam est ouvert, avec retour à Steam
// si le jeu refuse de démarrer sans son launcher).
//
// Si on se trompe de .exe, le premier lancement corrige : Gamer Room retient le .exe de la fenêtre du jeu.

import { basename } from 'node:path'
import { existsSync } from 'node:fs'
import type { Game } from '@shared/types'
import { readAppInfo } from './steamAppInfo'
import { findSteamFolder } from './steamLibrary'
import { findMainExe } from './pcGames/mainExe'
import { isKnownLauncherExe } from './knownLaunchers'
import { updateGame } from './library'

/** Ce programme est-il un launcher ? (un launcher connu, ou un nom qui contient « launch », ex. REDprelauncher) */
function isLauncherExe(exe: string): boolean {
  const name = basename(exe.replace(/\//g, '\\'))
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
  if (game.skipLauncher === true && game.realExePath) return game // déjà prêt

  const steamFolder = findSteamFolder()
  if (!steamFolder) return game
  const launchExe = readAppInfo(steamFolder).get(game.steamAppId)?.launchExe
  if (!launchExe || !isLauncherExe(launchExe)) return game // Steam lance directement le jeu : rien à faire

  const realExe = game.realExePath ?? findMainExe(game.gameFolder)
  if (!realExe || !existsSync(realExe)) return game
  console.log(`[launcher] "${game.name}" : Steam ouvre un launcher (${launchExe}), on lancera directement ${realExe}`)
  return updateGame(game.id, { realExePath: realExe, skipLauncher: true })
}
