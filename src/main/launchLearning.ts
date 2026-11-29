// Ce que le hub apprend en lançant un jeu.
//
// Au premier lancement d'un jeu, on voit QUEL programme ouvre vraiment la fenêtre du jeu.
// Si ce n'est pas le .exe ajouté (launcher, relais, Steam...), on le retient dans `realExePath`.
// Si le jeu porte encore le nom de son launcher ("Longshot", "REDprelauncher", "b1"...),
// on cherche son vrai nom et sa jaquette (voir autoCover dans steamgriddb.ts).

import type { Game } from '@shared/types'
import { getGame, getGames, updateGame } from './library'
import { readExeInfo } from './exeInfo'
import { removeRunAsAdmin } from './compatFlags'
import { autoCover, nameComesFromLauncher } from './steamgriddb'
import { isAntiCheatExe, isInstallerExe } from './knownLaunchers'

/** Deux chemins Windows désignent-ils le même fichier ? (Windows ne fait pas la différence majuscules/minuscules) */
export function samePath(a: string | null | undefined, b: string | null | undefined): boolean {
  return !!a && !!b && a.toLowerCase() === b.toLowerCase()
}

/** Le chemin est-il dans ce dossier (ou un de ses sous-dossiers) ? */
export function isInside(path: string, folder: string): boolean {
  const base = folder.toLowerCase().replace(/\\+$/, '') + '\\'
  return path.toLowerCase().startsWith(base)
}

/**
 * Les anciennes versions de Gamer Room ont pu retenir un lanceur d'anti-triche comme « vrai .exe » du jeu
 * (ARK : ShooterGame_BE.exe, la fenêtre « BattlEye Launcher »). On l'oublie : le vrai jeu sera réappris
 * au prochain lancement. Renvoie le jeu (corrigé si besoin).
 */
export function forgetAntiCheatExe(game: Game): Game {
  if (!isAntiCheatExe(game.realExePath) && !isInstallerExe(game.realExePath)) return game
  // Pareil pour un installateur (ex. l'installateur de .NET rangé dans le dossier de Divinity: Original Sin 2,
  // deviné par erreur comme vrai jeu par une ancienne version) : voir isInstallerExe
  console.log(`[launcher] "${game.name}" : ${game.realExePath} est un anti-triche ou un installateur, pas le jeu : on l'oublie`)
  return updateGame(game.id, { realExePath: null, ...(game.launchKind === 'steam' ? { skipLauncher: undefined } : {}) })
}

/** Cherche le vrai nom + la jaquette si le jeu porte le nom de son launcher. Renvoie le jeu à jour. */
export async function fixNameIfFromLauncher(gameId: string): Promise<Game | null> {
  const game = getGame(gameId)
  if (!game || !nameComesFromLauncher(game)) return null
  const result = await autoCover(gameId)
  return result.status === 'applied' ? result.game : null
}

/**
 * Au démarrage du hub : corrige les jeux qui portent encore le nom de leur launcher
 * (ex. "Longshot" → "The Legend of Zelda: Ocarina of Time"). `onUpdated` prévient l'interface.
 */
export async function fixLauncherNamesAtStartup(onUpdated: (game: Game) => void): Promise<void> {
  for (const game of getGames()) {
    try {
      const updated = await fixNameIfFromLauncher(game.id)
      if (updated) onUpdated(updated)
    } catch (error) {
      console.warn(`[launcher] Correction du nom de "${game.name}" impossible`, error)
    }
  }
}

/**
 * Appelé quand la fenêtre du jeu est trouvée.
 * `windowExePath` = chemin du programme qui a ouvert cette fenêtre.
 * Renvoie le jeu à jour si on a appris quelque chose, sinon null.
 */
export async function learnFromGameWindow(gameId: string, windowExePath: string | null): Promise<Game | null> {
  const game = getGame(gameId)
  if (!game || !windowExePath) return null
  // Un anti-triche ou un installateur n'est jamais le vrai jeu (voir knownLaunchers.ts)
  if (isAntiCheatExe(windowExePath) || isInstallerExe(windowExePath)) return null
  if (samePath(windowExePath, game.exePath) || samePath(windowExePath, game.realExePath)) return null

  console.log(`[launcher] Vrai .exe du jeu appris : ${windowExePath}`)
  let updated = updateGame(gameId, {
    realExePath: windowExePath,
    // Un "jeu" qui fait ouvrir sa fenêtre par un autre programme est en fait un relais
    launchKind: !game.launchKind || game.launchKind === 'game' ? 'relay' : game.launchKind
  })
  // Jeu Steam ou relais : on découvre seulement maintenant son vrai .exe → on décoche
  // « Exécuter en tant qu'administrateur » pour que les prochains lancements se passent bien
  removeRunAsAdmin(windowExePath)
  const publisher = readExeInfo(windowExePath).publisher
  if (publisher && !updated.publisher) updated = updateGame(gameId, { publisher })

  return (await fixNameIfFromLauncher(gameId)) ?? updated
}
