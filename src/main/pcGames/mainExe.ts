// Trouver le .exe principal d'un dossier de jeu (celui qu'on double-cliquerait pour jouer).
//
// On regarde les .exe du dossier et de ses sous-dossiers (3 niveaux max), en ignorant :
//  - les installateurs, désinstalleurs, redistribuables, rapports de plantage, anti-triche, launchers…
//    (dont les launchers connus, voir knownLaunchers.ts : LeagueClient.exe n'est pas le jeu) ;
//  - les dossiers d'outils (_CommonRedist, DirectX, DotNetCore, Support…).
// Puis on garde le moins profond (un jeu Unreal a un petit .exe à la racine qui lance le vrai jeu :
// c'est lui qu'on lance), et à égalité le plus gros.
//
// findSureMainExe est plus prudent : il ne répond que s'il n'y a aucune hésitation (voir plus bas).

import { readdirSync, statSync } from 'node:fs'
import { basename, join } from 'node:path'
import { isInstallerExe, isKnownLauncherExe } from '../knownLaunchers'

/** .exe qui ne sont jamais le jeu : installateurs, rapports de plantage, anti-triche, launchers, outils… */
export const NOT_THE_GAME =
  /setup|unins|install|redist|dotnet|ndp\d|dxsetup|vcredist|crash|report|helper|updater|uploader|handler|prompt|launch|bootstrap|anticheat|easyanticheat|battleye|cef|service|benchmark|config|settings|editor|server|unitycrashhandler|ue4prereq|dxwebsetup|touchup|cleanup|checker|runtime/i

/** Dossiers qu'on ne fouille pas (installateurs, outils, moteur…). */
export const SKIPPED_FOLDERS =
  /^(_?redist|_commonredist|__installer|directx|dotnet.*|vcredist.*|support|installers?|redistributables?|prereqs?|prerequisites|tools?|easyanticheat|battleye|\.[^.]+)$/i

interface Candidate {
  path: string
  depth: number
  size: number
}

/** Tous les .exe du dossier qui pourraient être le jeu. */
function listCandidates(folder: string): Candidate[] {
  const found: Candidate[] = []
  const walk = (dir: string, depth: number): void => {
    if (depth > 3) return
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) {
        if (!SKIPPED_FOLDERS.test(entry.name)) walk(path, depth + 1)
      } else if (
        entry.name.toLowerCase().endsWith('.exe') &&
        !NOT_THE_GAME.test(entry.name) &&
        !isInstallerExe(entry.name) &&
        !isKnownLauncherExe(entry.name)
      ) {
        try {
          found.push({ path, depth, size: statSync(path).size })
        } catch {
          continue
        }
      }
    }
  }
  walk(folder, 0)
  // Le moins profond d'abord, à égalité le plus gros
  return found.sort((a, b) => a.depth - b.depth || b.size - a.size)
}

/** Le .exe principal du dossier, ou null s'il n'y en a pas. */
export function findMainExe(folder: string): string | null {
  return listCandidates(folder)[0]?.path ?? null
}

/**
 * Le .exe principal, SEULEMENT s'il n'y a aucune hésitation, sinon null :
 *  - c'est le seul .exe possible à sa profondeur ;
 *  - aucun autre .exe du dossier ne porte le même nom (ex. Divinity: Original Sin 2 a Classic\EoCApp.exe ET
 *    DefEd\bin\EoCApp.exe : deux éditions du jeu, impossible de savoir laquelle lancer).
 * Sert à sauter un launcher dès le premier lancement (steamLauncherSkip.ts) : un mauvais choix lancerait un
 * autre programme que le jeu. En cas de doute, on passe par le launcher et on apprend le vrai jeu en le voyant.
 */
export function findSureMainExe(folder: string): string | null {
  const [best, ...others] = listCandidates(folder)
  if (!best) return null
  const name = basename(best.path).toLowerCase()
  const doubt = others.some((c) => c.depth === best.depth || basename(c.path).toLowerCase() === name)
  return doubt ? null : best.path
}
