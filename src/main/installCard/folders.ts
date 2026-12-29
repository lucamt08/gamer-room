// Choisir un dossier SANS quitter Gamer Room (components/FolderPicker.tsx) : les disques du PC, puis les dossiers qu'ils
// contiennent. On ne lit que des NOMS de dossiers, jamais des fichiers, et rien n'est gardé.

import { readdir } from 'node:fs/promises'
import { dirname, join, normalize, parse } from 'node:path'
import type { FolderListing } from '@shared/install'
import { compareNames, t } from '@shared/i18n'
import { isHiddenPath, listDrives } from '../windowManager'
import { freeSpaceOn, readDrive } from './places'

/** Un vrai chemin de dossier sur un disque du PC : « D:\Jeux » */
export function isFolderPath(path: unknown): path is string {
  return typeof path === 'string' && path.length < 400 && /^[a-z]:[\\/]/i.test(path) && !/[<>"|?*\0]/.test(path)
}

/** Les dossiers à l'intérieur de `path` (null : la liste des disques). */
export async function listFolders(path: string | null): Promise<FolderListing> {
  if (path === null) {
    const drives = listDrives()
    const names = await Promise.all(drives.map(({ letter }) => readDrive(letter)))
    return {
      path: null,
      parent: null,
      folders: drives.map(({ letter }, i) => ({ name: `${names[i].name ?? t('Disque local')} (${letter})`, path: `${letter}\\`, freeBytes: names[i].freeBytes })),
      freeBytes: null
    }
  }
  const folder = normalize(path)
  const root = parse(folder).root
  let folders: FolderListing['folders'] = []
  try {
    const entries = await readdir(folder, { withFileTypes: true })
    folders = entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => ({ name: entry.name, path: join(folder, entry.name), freeBytes: null }))
      .filter((entry) => !isHiddenPath(entry.path)) // (la corbeille, les dossiers de Windows)
      .sort((a, b) => compareNames(a.name, b.name))
  } catch {
    // (dossier interdit, ou disque débranché : une liste vide)
  }
  return { path: folder, parent: folder === root ? null : dirname(folder), folders, freeBytes: await freeSpaceOn(root.slice(0, 2)) }
}
