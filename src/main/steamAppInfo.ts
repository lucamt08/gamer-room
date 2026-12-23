// Lit le cache de Steam pour connaître TOUS les jeux de la bibliothèque, même non installés.
//
// Ce que Steam range sur le PC, et met à jour lui-même (on ne fait que LIRE) :
//  - appcache\librarycache\<numéro du jeu>\ : un dossier d'images par jeu de la bibliothèque
//    (c'est notre liste des jeux possédés, sans clé ni Internet) ;
//  - les infos sur chaque app (nom, type jeu/démo/outil/DLC, tailles des fichiers), en BINAIRE (format "VDF binaire"
//    de Valve), lues ici octet par octet. Selon la version de Steam, elles sont :
//      · dans le dossier appcache\appinfo\ : 256 petits fichiers (depuis fin 2026, voir steamAppInfoShards.ts) ;
//      · ou dans un seul fichier, appcache\appinfo.vdf (avant, versions 28 et 29).
//    Les deux sont lus : tous les PC n'ont pas la même version de Steam.
//
// Format de appinfo.vdf (versions 28 et 29) :
//   en-tête : magic (4 octets) + univers (4) [+ v29 : position de la table des textes (8)]
//   puis pour chaque app : numéro (4, 0 = fin), taille (4), 60 octets d'infos, puis les données en VDF binaire.
//   VDF binaire : un octet de type, une clé, une valeur. Types : 0 = bloc { }, 1 = texte, 2 = entier 32 bits,
//   3 = décimal, 7 et 10 = entier 64 bits, 8 = fin du bloc. En v29, les clés sont des numéros dans une table de textes.

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, join } from 'node:path'
import { parseShard, SHARD_NAME } from './steamAppInfoShards'
import { sub, VdfReader, type Kv } from './steamVdf'

const MAGIC_V28 = 0x07564428
const MAGIC_V29 = 0x07564429

/** Ce qu'on garde d'une app Steam. */
export interface SteamAppInfo {
  appId: number
  name: string
  /** "game", "demo", "tool", "dlc", "music", "application"… (en minuscules). */
  type: string
  /** Place estimée une fois installé, en octets (0 si inconnue). */
  installBytes: number
  /**
   * Programme que Steam lance quand on clique sur « Jouer » (chemin dans le dossier du jeu), ou null.
   * Ex. The Witcher 3 : "redprelauncher.exe" (le launcher de CD Projekt), Elden Ring : "Game/start_protected_game.exe".
   */
  launchExe: string | null
}

/**
 * Le programme lancé par défaut par Steam sous Windows (section config › launch d'une app) :
 * la première entrée pour Windows, hors version bêta et hors bonus (artbook, bande originale…).
 */
function defaultLaunchExe(app: Kv): string | null {
  const launch = sub(sub(app, 'config'), 'launch')
  if (!launch) return null
  for (const entry of Object.values(launch)) {
    if (typeof entry !== 'object' || entry === null) continue
    const config = sub(entry as Kv, 'config')
    const os = config?.['oslist']
    if (typeof os === 'string' && os && !os.includes('windows')) continue
    if (config?.['BetaKey'] !== undefined || config?.['ownsdlc'] !== undefined) continue
    const exe = (entry as Kv)['executable']
    if (typeof exe === 'string' && exe.toLowerCase().endsWith('.exe')) return exe
  }
  return null
}

/**
 * Taille estimée d'un jeu installé : somme des "dépôts" (paquets de fichiers) qu'on installerait
 * sur Windows, dans la langue de base. Sans les versions 32 bits si une version 64 bits existe,
 * sans les versions "censurées" et sans les dépôts des DLC. C'est une estimation (≈).
 */
function estimateInstallBytes(app: Kv): number {
  const depots = sub(app, 'depots')
  if (!depots) return 0
  const list = Object.entries(depots)
    .filter(([id, depot]) => /^\d+$/.test(id) && typeof depot === 'object')
    .map(([, depot]) => depot as Kv)
  const has64 = list.some((d) => sub(d, 'config')?.['osarch'] === '64')
  let total = 0
  for (const depot of list) {
    const config = sub(depot, 'config')
    const os = config?.['oslist']
    if (typeof os === 'string' && os && !os.includes('windows')) continue
    const language = config?.['language']
    if (typeof language === 'string' && language && language !== 'english') continue
    if (has64 && config?.['osarch'] === '32') continue
    if (config?.['lowviolence'] === '1' || depot['dlcappid'] !== undefined) continue
    const size = sub(sub(depot, 'manifests'), 'public')?.['size'] ?? depot['maxsize']
    if (size !== undefined && Number.isFinite(Number(size))) total += Number(size)
  }
  return total
}

/** Ce qu'on garde d'une app, d'après ses infos complètes (null si elle n'a pas de nom). */
function toAppInfo(appId: number, root: Kv): SteamAppInfo | null {
  const app = sub(root, 'appinfo') ?? root
  const common = sub(app, 'common')
  const name = common?.['name']
  if (typeof name !== 'string' || !name) return null
  return {
    appId,
    name,
    type: String(common?.['type'] ?? '').toLowerCase(),
    installBytes: estimateInstallBytes(app),
    launchExe: defaultLaunchExe(app)
  }
}

/** Lit l'ancien appinfo.vdf en entier (environ 1 Mo, quelques millisecondes). */
function parseAppInfo(file: string): Map<number, SteamAppInfo> {
  const buf = readFileSync(file)
  const magic = buf.readUInt32LE(0)
  if (magic !== MAGIC_V28 && magic !== MAGIC_V29) throw new Error(`Format de appinfo.vdf inconnu (${magic.toString(16)})`) // pas-a-traduire

  // v29 : table des textes à la fin du fichier
  let strings: string[] | null = null
  let pos = 8
  if (magic === MAGIC_V29) {
    let p = Number(buf.readBigUInt64LE(8))
    pos = 16
    const count = buf.readUInt32LE(p)
    p += 4
    strings = []
    for (let i = 0; i < count; i++) {
      const end = buf.indexOf(0, p)
      strings.push(buf.toString('utf8', p, end))
      p = end + 1
    }
  }

  const apps = new Map<number, SteamAppInfo>()
  for (;;) {
    const appId = buf.readUInt32LE(pos)
    if (appId === 0) break
    const size = buf.readUInt32LE(pos + 4)
    const next = pos + 8 + size
    try {
      const reader = new VdfReader(buf, strings)
      reader.pos = pos + 8 + 60 // on saute les 60 octets d'infos (dates, empreintes…)
      const info = toAppInfo(appId, reader.block())
      if (info) apps.set(appId, info)
    } catch {
      // une app illisible n'empêche pas de lire les autres
    }
    pos = next
  }
  return apps
}

/** Un fichier d'infos de Steam, et sa version (date et taille) : inchangés = pas besoin de le relire. */
interface InfoFile {
  path: string
  modifiedAt: number
  size: number
}

function infoFile(path: string): InfoFile | null {
  try {
    const { mtimeMs, size } = statSync(path)
    return { path, modifiedAt: mtimeMs, size }
  } catch {
    return null // (pas de fichier)
  }
}

/** Les fichiers à lire : ceux du nouveau dossier, ou l'ancien fichier. Les deux sont là ? Le plus récent sert. */
function findInfoFiles(steamFolder: string): InfoFile[] {
  const folder = join(steamFolder, 'appcache', 'appinfo')
  let names: string[] = []
  try {
    names = readdirSync(folder).filter((name) => SHARD_NAME.test(name))
  } catch {
    // pas de dossier : ancienne version de Steam
  }
  const shards = names.map((name) => infoFile(join(folder, name))).filter((f) => f !== null)
  const single = infoFile(join(steamFolder, 'appcache', 'appinfo.vdf'))
  if (!single) return shards
  return shards.some((f) => f.modifiedAt >= single.modifiedAt) ? shards : [single]
}

/** Lit un de ces fichiers, quel que soit son format. */
function parseInfoFile(path: string): Map<number, SteamAppInfo> {
  if (!SHARD_NAME.test(basename(path))) return parseAppInfo(path)
  const apps = new Map<number, SteamAppInfo>()
  for (const [appId, root] of parseShard(readFileSync(path))) {
    const info = toAppInfo(appId, root)
    if (info) apps.set(appId, info)
  }
  return apps
}

/** Fichiers déjà lus (chemin → version lue et ses apps), et toutes leurs apps réunies. */
let filesRead = new Map<string, { file: InfoFile; apps: Map<number, SteamAppInfo> }>()
let allApps = new Map<number, SteamAppInfo>()
let missingNoted = false

/** Infos de toutes les apps connues de Steam (seuls les fichiers qui ont changé sont relus). */
export function readAppInfo(steamFolder: string): Map<number, SteamAppInfo> {
  const files = findInfoFiles(steamFolder)
  if (files.length === 0) {
    if (!missingNoted) console.warn("[steam] Cache d'infos de Steam introuvable (ni appcache\\appinfo, ni appinfo.vdf)")
    missingNoted = true
    return allApps
  }

  let changed = files.length !== filesRead.size
  const problems: string[] = []
  const read: typeof filesRead = new Map()
  for (const file of files) {
    const before = filesRead.get(file.path)
    if (before && before.file.modifiedAt === file.modifiedAt && before.file.size === file.size) {
      read.set(file.path, before)
      continue
    }
    changed = true
    try {
      read.set(file.path, { file, apps: parseInfoFile(file.path) })
    } catch (error) {
      // Illisible (Steam est peut-être en train de l'écrire) : on garde ce qu'on en savait. Il sera relu dès que sa
      // date changera.
      problems.push(`${basename(file.path)} : ${error instanceof Error ? error.message : String(error)}`)
      read.set(file.path, { file, apps: before?.apps ?? new Map() })
    }
  }
  if (problems.length > 0) console.warn(`[steam] ${problems.length} fichier(s) d'infos illisible(s), dont ${problems[0]}`)
  if (!changed) return allApps

  filesRead = read
  allApps = new Map([...read.values()].flatMap(({ apps }) => [...apps]))
  return allApps
}

/** Numéros des jeux de la bibliothèque Steam : un dossier d'images par jeu dans librarycache. */
export function libraryAppIds(steamFolder: string): Set<number> {
  try {
    return new Set(
      readdirSync(join(steamFolder, 'appcache', 'librarycache'))
        .filter((name) => /^\d+$/.test(name))
        .map(Number)
    )
  } catch {
    return new Set()
  }
}
