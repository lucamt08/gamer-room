// Où sont les fichiers de sauvegarde d'un jeu SUR CE PC : les chemins de la liste de Ludusavi (manifest.ts), avec
// leurs « mots à remplacer » (<winAppData>, <base>, <storeUserId>…) remplacés par les vrais dossiers, puis les
// étoiles (*) cherchées sur le disque.
//
// Règles de prudence (une erreur dans la liste ne doit jamais faire copier, ni effacer au retour, un dossier entier) :
//  - un chemin qui retombe sur un grand dossier (le dossier de l'utilisateur, Documents, AppData, un disque…) est
//    ignoré ; de même le dossier du jeu entier (<base> tout seul) ;
//  - seulement les fichiers marqués « save » (ou sans étiquette) : les réglages (« config » : graphismes, touches)
//    ne bougent jamais, même quand on revient en arrière ;
//  - les clés du registre ne sont pas (encore) gardées.
// Tout est lu sans bloquer (fs.promises) : le processus principal reste libre pour la manette.

import { app } from 'electron'
import { readdir, stat } from 'node:fs/promises'
import { homedir, userInfo } from 'node:os'
import { basename, dirname, join } from 'node:path'
import type { Game } from '@shared/types'
import { findSteamFolder } from '../steamLibrary'
import type { ManifestGame } from './manifestEntry'

/** Un fichier de sauvegarde en place sur le PC. */
export interface SaveFile {
  /** Chemin complet (avec des \ ), ex. C:\Users\isaac\AppData\Roaming\EldenRing\7656…\ER0000.sl2 */
  path: string
  size: number
  mtimeMs: number
}

/** Au-delà, on arrête de chercher (une liste qui viserait un dossier énorme). */
const MAX_FILES = 5000

/** Le magasin du jeu, avec les mots de la liste de Ludusavi. */
function storeOf(game: Game): string | null {
  if (game.steamAppId || game.launchKind === 'steam') return 'steam'
  switch (game.source) {
    case 'epic':
      return 'epic'
    case 'gog':
      return 'gog'
    default:
      return null
  }
}

/** Le dossier d'installation du jeu (ce que remplace <base>), ou null si on ne le connaît pas sûrement. */
function baseOf(game: Game): string | null {
  if (game.gameFolder) return game.gameFolder
  // (jeu ajouté à la main, lancé directement : son .exe est souvent dans son dossier ; jamais pour un launcher)
  if (!game.launchKind || game.launchKind === 'game') return dirname(game.realExePath ?? game.exePath)
  return null
}

/** Les vrais dossiers derrière les mots de la liste. Absent = mot inconnu sur Windows : le chemin est ignoré. */
function placeholders(game: Game, manifest: ManifestGame): Record<string, string> {
  const home = homedir()
  const env = process.env
  const map: Record<string, string> = {
    '<home>': home,
    '<osUserName>': userInfo().username,
    '<winAppData>': app.getPath('appData'),
    '<winLocalAppData>': env.LOCALAPPDATA ?? join(home, 'AppData', 'Local'),
    '<winLocalAppDataLow>': join(home, 'AppData', 'LocalLow'),
    '<winDocuments>': app.getPath('documents'),
    '<winPublic>': env.PUBLIC ?? 'C:\\Users\\Public',
    '<winProgramData>': env.ProgramData ?? 'C:\\ProgramData',
    '<winDir>': env.WINDIR ?? 'C:\\Windows',
    // (le compte du magasin : on ne le connaît pas, toutes les possibilités sont cherchées)
    '<storeUserId>': '*',
    '<storeGameId>': game.steamAppId ? String(game.steamAppId) : '*'
  }
  const base = baseOf(game)
  if (base) {
    map['<base>'] = base
    map['<game>'] = basename(base)
  } else if (manifest.installDirs[0]) map['<game>'] = manifest.installDirs[0]
  // <root> : chez Steam, son dossier (ses sauvegardes en ligne sont dans <root>/userdata/…) ; sinon le dossier qui
  // contient celui du jeu
  const steam = storeOf(game) === 'steam' ? findSteamFolder() : null
  if (steam) map['<root>'] = steam
  else if (base) map['<root>'] = dirname(base)
  return map
}

/** Ce chemin de la liste compte-t-il sur ce PC (Windows, ce magasin) ? */
function applies(when: ManifestGame['files'][number]['when'], store: string | null): boolean {
  if (when.length === 0) return true
  return when.some((w) => (!w.os || w.os === 'windows') && (!w.store || !store || w.store === store))
}

/** Dossiers trop grands pour être une sauvegarde : un chemin qui retombe dessus est ignoré. */
function tooBroad(game: Game): Set<string> {
  const env = process.env
  const home = homedir()
  const broad = [
    home,
    app.getPath('appData'),
    env.LOCALAPPDATA ?? join(home, 'AppData', 'Local'),
    join(home, 'AppData', 'LocalLow'),
    join(home, 'AppData'),
    app.getPath('documents'),
    join(home, 'Saved Games'),
    env.PUBLIC ?? 'C:\\Users\\Public',
    env.ProgramData ?? 'C:\\ProgramData',
    env.WINDIR ?? 'C:\\Windows',
    dirname(home)
  ]
  const base = baseOf(game)
  if (base) broad.push(base, dirname(base))
  return new Set(broad.map(simplify))
}

/** Chemin comparable : / partout, minuscules, sans / à la fin. */
function simplify(path: string): string {
  return path.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
}

/** Un morceau de chemin avec des étoiles → une expression régulière (sans tenir compte des majuscules). */
function segmentRegex(segment: string): RegExp {
  let source = ''
  for (let i = 0; i < segment.length; i++) {
    const c = segment[i]
    if (c === '*') source += '.*'
    else if (c === '?') source += '.'
    else if (c === '[') {
      const end = segment.indexOf(']', i)
      if (end > i) {
        source += `[${segment.slice(i + 1, end).replace(/\\/g, '\\\\')}]`
        i = end
      } else source += '\\['
    } else source += c.replace(/[.+^${}()|\\]/g, '\\$&')
  }
  return new RegExp(`^${source}$`, 'i')
}

const hasGlob = (segment: string): boolean => /[*?[]/.test(segment)

/** Les chemins complets du disque qui correspondent à un chemin à étoiles (fichiers ou dossiers). */
async function expand(pattern: string): Promise<string[]> {
  const parts = pattern.split('/').filter((p, i) => p !== '' || i === 0)
  const firstGlob = parts.findIndex(hasGlob)
  if (firstGlob === -1) return [parts.join('\\')]
  // (« C: » tout seul veut dire « le dossier en cours du disque C » : on écrit « C:\ »)
  let current = [parts.slice(0, firstGlob).join('\\').replace(/^([a-zA-Z]:)$/, '$1\\')]
  for (let i = firstGlob; i < parts.length && current.length > 0; i++) {
    const part = parts[i]
    const next: string[] = []
    if (part === '**') {
      // ** = ce dossier et tous ceux dessous (peu courant dans la liste, gardé simple)
      for (const dir of current) next.push(dir, ...(await allDirs(dir)))
    } else if (hasGlob(part)) {
      const regex = segmentRegex(part)
      for (const dir of current) {
        for (const name of await names(dir)) if (regex.test(name)) next.push(join(dir, name))
      }
    } else for (const dir of current) next.push(join(dir, part))
    current = next
  }
  return current
}

async function names(dir: string): Promise<string[]> {
  try {
    return await readdir(dir)
  } catch {
    return []
  }
}

async function allDirs(dir: string, depth = 0): Promise<string[]> {
  if (depth > 8) return []
  const found: string[] = []
  try {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue
      const path = join(dir, entry.name)
      found.push(path, ...(await allDirs(path, depth + 1)))
    }
  } catch {
    // (dossier illisible : ignoré)
  }
  return found
}

/** Un fichier trouvé, et la précision du chemin de la liste qui l'a trouvé (longueur du chemin trouvé). */
interface Found {
  file: SaveFile
  /** Le chemin « save » le plus précis qui le contient (0 = aucun). */
  save: number
  /** Le chemin « config » seul le plus précis qui le contient (0 = aucun). */
  config: number
}

/** Ajoute un fichier, ou tous ceux d'un dossier (et de ses sous-dossiers), en notant qui les a trouvés. */
async function collect(path: string, rootLength: number, kind: 'save' | 'config', into: Map<string, Found>, depth = 0): Promise<void> {
  if (into.size >= MAX_FILES || depth > 12) return
  let info
  try {
    info = await stat(path)
  } catch {
    return
  }
  if (info.isFile()) {
    const key = simplify(path)
    const found = into.get(key) ?? { file: { path, size: info.size, mtimeMs: info.mtimeMs }, save: 0, config: 0 }
    found[kind] = Math.max(found[kind], rootLength)
    into.set(key, found)
    return
  }
  if (!info.isDirectory()) return
  for (const name of await names(path)) await collect(join(path, name), rootLength, kind, into, depth + 1)
}

/**
 * Les fichiers de sauvegarde du jeu en place sur ce PC, triés par chemin. Liste vide = aucun (jamais joué…).
 *
 * Les réglages (chemins « config » seulement) ne font jamais partie d'un point. Mais un chemin « save » à étoile peut
 * les attraper aussi (Elden Ring : « EldenRing/* » pour les sauvegardes, « EldenRing/GraphicsConfig.xml » pour les
 * réglages) : un fichier est alors un réglage si le chemin « config » qui le trouve est AU MOINS aussi précis que le
 * chemin « save ». (Persona 5 Royal : le dossier « …/Steam/<compte> » est « config », son sous-dossier « savedata » est
 * « save » : les fichiers de savedata restent des sauvegardes.)
 */
export async function findSaveFiles(game: Game, manifest: ManifestGame): Promise<SaveFile[]> {
  const words = placeholders(game, manifest)
  const store = storeOf(game)
  const broad = tooBroad(game)
  const found = new Map<string, Found>()
  for (const entry of manifest.files) {
    if (!applies(entry.when, store)) continue
    const kind = entry.tags.length === 0 || entry.tags.includes('save') ? 'save' : entry.tags.includes('config') ? 'config' : null
    if (!kind) continue
    let path = entry.path
    let unknownWord = false
    path = path.replace(/<[a-zA-Z]+>/g, (word) => {
      const value = words[word]
      if (value === undefined) unknownWord = true
      return (value ?? '').replace(/\\/g, '/')
    })
    if (unknownWord || !/^[a-zA-Z]:\//.test(path)) continue // (mot inconnu sur Windows, ou chemin pas complet)
    if (path.split('/').includes('..')) continue
    for (const match of await expand(path)) {
      if (broad.has(simplify(match))) continue // (un grand dossier : jamais tout entier)
      await collect(match, simplify(match).length, kind, found)
    }
  }
  return [...found.values()]
    .filter((f) => f.save > 0 && f.config < f.save)
    .map((f) => f.file)
    .sort((a, b) => a.path.localeCompare(b.path))
}

/** Chemin comparable d'un fichier (pour dire « c'est le même fichier » sans tenir compte des majuscules). */
export function sameFileKey(path: string): string {
  return simplify(path)
}
