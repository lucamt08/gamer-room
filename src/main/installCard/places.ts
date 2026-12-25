// Où installer le jeu : les disques, et le dossier à donner au magasin quand le joueur en choisit un autre.
//  - Steam : un disque, parmi ceux où il a une bibliothèque (libraryfolders.vdf). Sa boîte les montre tous ;
//  - Epic, Riot, Battle.net : leur boîte n'écrit qu'UN dossier. Gamer Room propose aussi les autres disques du PC. Le dossier donné
//    au magasin est celui où il a déjà des jeux, sinon un dossier à son nom, « C:\Epic Games » (createdFolders.ts).
// Ce qui est VRAIMENT choisi, c'est toujours la boîte du magasin qui le dit (storeCard.ts).

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { statfs } from 'node:fs/promises'
import { dirname, join, normalize, parse } from 'node:path'
import type { InstallPlace } from '@shared/install'
import { readBattleNetFolders } from '../pcGames/battleNetGames'
import { readEpicDefaultFolder, readEpicInstalls } from '../pcGames/epicSources'
import { readRiotRoots } from '../pcGames/riotGames'
import { findSteamFolder, libraryFolders } from '../steamLibrary'
import { getDriveName, listDrives } from '../windowManager'

/** Le disque d'un dossier : « D:\Jeux » → « D: » */
export function driveOf(folder: string): string {
  return parse(normalize(folder)).root.slice(0, 2).toUpperCase()
}

/** Un chemin prêt à être comparé : « C:/Riot Games » → « c:\riot games\ » */
const plain = (path: string): string => `${normalize(path).replace(/[\\/]+$/, '').toLowerCase()}\\`

export function samePath(a: string, b: string): boolean {
  return plain(a) === plain(b)
}

/** Ce chemin est-il ce dossier, ou dedans ? (Un magasin l'écrit parfois raccourci, « D:\Mes je…\Hearthstone » : son début suffit alors.) */
export function isInside(path: string, folder: string): boolean {
  const [start, cut] = plain(path).split(/…|\.\.\./)
  const wanted = plain(folder)
  return start.startsWith(wanted) || (cut !== undefined && wanted.startsWith(start))
}

/** Steam : les disques où il a une bibliothèque. */
export function steamDrives(): string[] {
  const steam = findSteamFolder()
  return steam ? [...new Set(libraryFolders(steam).map(driveOf))].sort() : []
}

/**
 * Steam : le disque de sa dernière installation, ou null. Il note le NUMÉRO de sa bibliothèque (« LastInstallFolderIndex ») dans les
 * réglages du compte, et le dossier de chaque numéro dans libraryfolders.vdf.
 */
export function lastSteamDrive(): string | null {
  try {
    const steam = findSteamFolder()!
    const userdata = join(steam, 'userdata')
    const settings = readdirSync(userdata)
      .map((account) => join(userdata, account, 'config', 'localconfig.vdf'))
      .filter((file) => existsSync(file))
      .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0]
    const index = /"LastInstallFolderIndex"\s+"(\d+)"/i.exec(readFileSync(settings, 'utf8'))?.[1]
    const list = readFileSync(join(steam, 'steamapps', 'libraryfolders.vdf'), 'utf8')
    const path = new RegExp(`"${index}"\\s*\\{[^{}]*?"path"\\s+"([^"]+)"`, 'i').exec(list)?.[1]
    return path ? driveOf(path.replace(/\\\\/g, '\\')) : null
  } catch {
    return null // (jamais noté)
  }
}

/** Les magasins qui installent dans un dossier, pas seulement sur un disque */
export type FolderStore = 'Epic Games' | 'Riot Client' | 'Battle.net'

/**
 * Ce qu'on sait déjà de chacun : le dossier qu'il va proposer (null : on ne sait pas), ceux où il a des jeux, et le nom du dossier
 * à créer sur les autres disques.
 */
function foldersOf(store: FolderStore, storeId: string): { own: string | null; used: string[]; name: string } {
  if (store === 'Epic Games') return { own: readEpicDefaultFolder(), used: readEpicInstalls().map(({ folder }) => dirname(folder)), name: 'Epic Games' }
  if (store === 'Battle.net') {
    const { own, games } = readBattleNetFolders()
    return { own, used: games.map((folder) => dirname(folder)), name: 'Battle.net' }
  }
  const { own, used } = readRiotRoots(storeId)
  return { own: own ?? 'C:\\Riot Games', used, name: 'Riot Games' } // pas-a-traduire
}

/** Epic, Riot, Battle.net : pour chaque disque du PC, le dossier à leur donner. */
export function folderPerDrive(store: FolderStore, storeId: string): Map<string, string> {
  const { own, used, name } = foldersOf(store, storeId)
  const folders = new Map<string, string>()
  if (own) folders.set(driveOf(own), withoutSlash(normalize(own)))
  for (const folder of mostUsed(used)) if (!folders.has(driveOf(folder))) folders.set(driveOf(folder), withoutSlash(folder))
  // (Les disques DU PC : une clé USB ou un dossier du réseau ne sont pas proposés d'office)
  for (const { letter, fixed } of listDrives()) if (fixed && !folders.has(letter)) folders.set(letter, `${letter}\\${name}`)
  return folders
}

/** « C:\Riot Games\ » → « C:\Riot Games » (mais « D:\ » reste « D:\ »). */
function withoutSlash(folder: string): string {
  return folder.length > 3 ? folder.replace(/\\+$/, '') : folder
}

/** Ces dossiers (ceux qui existent), le plus utilisé d'abord. */
function mostUsed(folders: string[]): string[] {
  const count = new Map<string, { folder: string; times: number }>()
  for (const folder of folders) {
    const known = count.get(folder.toLowerCase())
    count.set(folder.toLowerCase(), { folder, times: (known?.times ?? 0) + 1 })
  }
  return [...count.values()].sort((a, b) => b.times - a.times).map(({ folder }) => folder).filter((folder) => existsSync(folder))
}

/** Le nom du disque et sa place libre (un disque endormi met des secondes à répondre : la carte ne l'attend pas). */
export async function readDrive(drive: string): Promise<Pick<InstallPlace, 'name' | 'freeBytes'>> {
  const [name, freeBytes] = await Promise.all([getDriveName(drive), freeSpaceOn(drive)])
  return { name, freeBytes }
}

/** Place libre sur ce disque (octets), ou null. */
export async function freeSpaceOn(drive: string): Promise<number | null> {
  try {
    const disk = await statfs(`${drive}\\`)
    return disk.bavail * disk.bsize
  } catch {
    return null
  }
}
