// Jeux Steam qui ouvrent le launcher de leur éditeur (The Witcher 3, Cyberpunk 2077 → REDlauncher…) :
// on les lance directement, dès la PREMIÈRE fois, sans que le launcher intervienne.
//
// Comment on le sait avant le premier lancement : Steam note dans son cache (appinfo.vdf, voir steamAppInfo.ts)
// le programme qu'il lance pour chaque jeu. Si c'est un launcher (ex. "redprelauncher.exe"), on cherche le vrai
// jeu, et on le note comme « vrai .exe » : celui que Windows a déjà vu tourner sur ce PC (pcGames/windowsGames.ts),
// sinon le seul possible dans son dossier (findSureMainExe, qui ignore launchers et installateurs, et ne répond que
// s'il est sûr).
// Le lancement direct lui-même est fait par gameLauncher.ts (seulement si Steam est ouvert, avec retour à Steam
// si le jeu refuse de démarrer sans son launcher).
//
// Si on se trompe de .exe, le premier lancement corrige : Gamer Room retient le .exe de la fenêtre du jeu.

import { basename } from 'node:path'
import { existsSync } from 'node:fs'
import type { Game } from '@shared/types'
import { readAppInfo } from './steamAppInfo'
import { findSteamFolder } from './steamLibrary'
import { hasAntiCheat } from './pcGames/antiCheatFiles'
import { findSureMainExe } from './pcGames/mainExe'
import { lastPlayedExe } from './pcGames/windowsGames'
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

/** Le programme que Steam démarre pour ce jeu, d'après son cache (undefined : on ne sait pas). */
function steamLaunchExe(game: Game): string | null | undefined {
  const steamFolder = findSteamFolder()
  return steamFolder && game.steamAppId ? readAppInfo(steamFolder).get(game.steamAppId)?.launchExe : undefined
}

/**
 * Le vrai .exe d'un jeu que Gamer Room n'a encore jamais lancé, s'il passe par un launcher et qu'il a déjà été joué sur
 * ce PC. null : rien à chercher (la plupart des jeux), ou Windows ne l'a jamais vu. Un jeu avec un anti-triche n'est
 * jamais concerné : c'est peut-être son launcher qui démarre la protection.
 */
export async function findPlayedExe(game: Game): Promise<string | null> {
  if (game.launchKind !== 'steam' || !game.gameFolder || game.realExePath || game.skipLauncher !== undefined) return null
  const launchExe = steamLaunchExe(game)
  if (!launchExe || !isLauncherExe(launchExe)) return null
  const exe = await lastPlayedExe(game.gameFolder)
  return exe && !(await hasAntiCheat(game.gameFolder)) ? exe : null
}

/**
 * Prépare un jeu Steam avant son lancement : s'il passe par le launcher de son éditeur, on note son vrai .exe
 * et on demande à sauter le launcher. Renvoie le jeu (mis à jour si besoin). `played` : voir findPlayedExe.
 * On ne touche jamais à un choix fait dans « Modifier » (skipLauncher déjà décidé).
 */
export function prepareSteamLauncherSkip(game: Game, played: string | null): Game {
  if (game.launchKind !== 'steam' || !game.steamAppId || !game.gameFolder) return game
  if (game.skipLauncher === false) return game // l'utilisateur veut garder le launcher

  const launchExe = steamLaunchExe(game)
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
  const realExe = game.realExePath ?? played ?? findSureMainExe(game.gameFolder)
  if (!realExe || !existsSync(realExe)) return game
  const how = realExe === played ? ' (déjà joué sur ce PC)' : '' // pas-a-traduire (journal)
  console.log(`[launcher] "${game.name}" : Steam ouvre un launcher (${launchExe}), on lancera directement ${realExe}${how}`)
  return updateGame(game.id, { realExePath: realExe, skipLauncher: true })
}
