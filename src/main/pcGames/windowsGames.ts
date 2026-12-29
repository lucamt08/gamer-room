// Les jeux que Windows a vus tourner sur ce PC (Game Bar / Mode Jeu). Il garde pour chacun le chemin de son .exe et
// l'heure de sa dernière partie : HKCU\System\GameConfigStore\Children → MatchedExeFullPath et LastAccessed.
//
// Sert à lancer directement, dès la PREMIÈRE fois depuis Gamer Room, un jeu déjà joué sur ce PC et qui passe par le
// launcher de son éditeur (steamLauncherSkip.ts). On ne devine toujours pas (docs/decisions/0010-…) : Windows l'a vu.
// (« + Jeux de ce PC » lit la même liste pour proposer des jeux : pcGameDetect.ts.)

import { existsSync } from 'node:fs'
import { basename, join } from 'node:path'
import { isInstallerExe, isKnownLauncherExe } from '../knownLaunchers'
import { NOT_THE_GAME } from './mainExe'
import { readRegistryValueAsync } from './registry'

const KEY = 'HKCU\\System\\GameConfigStore\\Children'

/**
 * Ce .exe, s'il est rangé dans ce dossier de jeu (sinon null). On compare à partir du NOM du dossier, puis on regarde si
 * le fichier existe : cette réponse de Windows abîme les accents (« D:\Jeux vidéo\… »), et le jeu a pu changer de disque.
 */
function exeInFolder(exe: string, folder: string): string | null {
  const parts = exe.split('\\')
  const at = parts.findIndex((part) => part.toLowerCase() === basename(folder).toLowerCase())
  if (at < 0 || !/\.exe$/i.test(exe)) return null
  const path = join(folder, ...parts.slice(at + 1))
  return existsSync(path) ? path : null
}

/**
 * Le .exe de la dernière partie du jeu rangé dans ce dossier, ou null si Windows ne l'a jamais vu tourner. Il y en a
 * parfois plusieurs : Baldur's Gate 3 a bg3.exe et bg3_dx11.exe, selon le choix fait dans son launcher. Le plus récent
 * est donc celui que le joueur utilise (sans dates pour les départager : null, on ne devine pas).
 */
export async function lastPlayedExe(folder: string): Promise<string | null> {
  const [exes, times] = await Promise.all([
    readRegistryValueAsync(KEY, 'MatchedExeFullPath'),
    readRegistryValueAsync(KEY, 'LastAccessed')
  ])
  const found = new Map<string, number>() // .exe → heure de sa dernière partie
  for (const [key, exe] of exes) {
    const path = exeInFolder(exe, folder)
    if (!path || NOT_THE_GAME.test(basename(path)) || isInstallerExe(path) || isKnownLauncherExe(path)) continue
    found.set(path, Math.max(found.get(path) ?? 0, Number(times.get(key) ?? 0)))
  }
  const [last, before] = [...found].sort((a, b) => b[1] - a[1])
  return last && (!before || last[1] > before[1]) ? last[0] : null
}
