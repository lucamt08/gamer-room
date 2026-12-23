// Les COPIES des sauvegardes (« points » dans le code), rangées sur le disque :
//
//   Documents\Gamer Room\Sauvegardes\<jeu>\jeu.json                          (quel jeu c'est : son nom, son numéro)
//   Documents\Gamer Room\Sauvegardes\<jeu>\compte-1\<point>\point.json       (ce que contient la copie)
//   Documents\Gamer Room\Sauvegardes\<jeu>\compte-1\<point>\fichiers\C\Users\…  (les fichiers, rangés par disque)
//
// Le dossier se suffit à lui-même (comme Ludusavi) : même sans Gamer Room, on retrouve chaque fichier et sa place.
// Une copie se fait d'abord dans un dossier « .en-cours-… », chaque fichier est vérifié (empreinte SHA-256), puis le
// dossier est renommé : une copie à moitié faite n'apparaît jamais dans la liste.
// Les fichiers du JEU sont seulement LUS, jamais modifiés. On n'efface JAMAIS rien en dehors de
// Documents\Gamer Room\Sauvegardes (voir insideRoot).

import { app } from 'electron'
import { createHash } from 'node:crypto'
import { createReadStream, existsSync } from 'node:fs'
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import type { Game } from '@shared/types'
import { SAVE_POINTS_KEPT, type SavePoint, type SavePointKind, type SavesCopiedGame } from '@shared/saves'
import { gameKey } from '@shared/duplicates'
import { readJson, writeJson } from '../jsonStore'
import { sameFileKey, type SaveFile } from './savePaths'
import { renameRetry } from './renameRetry'

/** Un fichier d'une copie : sa place sur le PC, sa copie, et son empreinte (pour vérifier qu'il n'a pas changé). */
export interface PointFile {
  path: string
  /** Chemin de la copie, dans le dossier du point (ex. « fichiers\C\Users\isaac\AppData\… »). */
  stored: string
  size: number
  mtimeMs: number
  sha256: string
}

/** Le contenu de point.json (même format qu'avant : les copies déjà faites restent lisibles). */
export interface PointFileData {
  version: 1
  gameId: string
  game: string
  account: string
  createdAt: string
  /** (Les copies d'avant peuvent aussi valoir 'before-restore'.) */
  kind: SavePointKind
  name: string
  pinned: boolean
  keptUntil: string | null
  playtimeSeconds: number | null
  files: PointFile[]
}

/** Une copie lue sur le disque : ce qu'en voit l'interface + ses fichiers. */
export interface StoredPoint {
  info: SavePoint
  data: PointFileData
  dir: string
}

/**
 * Le dossier des copies dans celui d'un jeu. Un seul pour l'instant : « compte-1 » (celles faites quand il y avait
 * plusieurs joueurs restent dans le dossier de chacun, « compte-2 »…, et ne sont jamais effacées).
 */
const ACCOUNT = 'compte-1'

/** Le dossier de toutes les copies. */
export function savesRoot(): string {
  return join(app.getPath('documents'), 'Gamer Room', 'Sauvegardes')
}

/** Ce chemin est-il bien DANS le dossier des copies ? (garde-fou avant d'effacer quoi que ce soit) */
function insideRoot(path: string): boolean {
  const rel = relative(savesRoot(), resolve(path))
  return !!rel && !rel.startsWith('..') && !/^[a-zA-Z]:/.test(rel)
}

// ─────────────────────────── Le dossier d'un jeu ───────────────────────────

/** Jeu → nom de son dossier (retenu : renommer le jeu dans Gamer Room ne perd pas ses copies). */
const FOLDERS_FILE = 'sauvegardes-dossiers.json'

/** Nom de dossier possible sous Windows (sans < > : " / \ | ? * ni point ou espace à la fin). */
function folderName(name: string): string {
  const clean = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '')
  return clean.slice(0, 80) || 'Jeu' // pas-a-traduire
}

interface GameFolderInfo {
  gameId: string
  name: string
  steamAppId: number | null
}

/** Le dossier des copies d'un jeu (créé à la première copie). */
export async function gameDir(game: Game): Promise<string> {
  const folders = readJson<Record<string, string>>(FOLDERS_FILE, {})
  const known = folders[game.id]
  if (known && existsSync(join(savesRoot(), known))) return join(savesRoot(), known)
  // Pas encore retenu (ou dossier déplacé) : un dossier existant du même jeu (même numéro, ou même nom), sinon un
  // nouveau à son nom (avec un numéro s'il est pris par un autre jeu)
  const found = await findExistingFolder(game)
  let name = found ?? folderName(game.name)
  if (!found) {
    for (let n = 2; existsSync(join(savesRoot(), name)); n++) name = `${folderName(game.name)} (${n})`
  }
  writeJson(FOLDERS_FILE, { ...folders, [game.id]: name })
  return join(savesRoot(), name)
}

async function findExistingFolder(game: Game): Promise<string | null> {
  let entries: string[] = []
  try {
    entries = await readdir(savesRoot())
  } catch {
    return null
  }
  for (const entry of entries) {
    try {
      const info = JSON.parse(await readFile(join(savesRoot(), entry, 'jeu.json'), 'utf-8')) as GameFolderInfo
      const same =
        info.gameId === game.id ||
        (!!game.steamAppId && info.steamAppId === game.steamAppId) ||
        gameKey(info.name) === gameKey(game.name)
      if (same) return entry
    } catch {
      // (pas un dossier de jeu de Gamer Room)
    }
  }
  return null
}

// ─────────────────────────── Empreintes ───────────────────────────

/** Empreintes déjà calculées : chemin + taille + date → SHA-256 (un fichier qui n'a pas bougé n'est pas relu). */
const hashCache = new Map<string, string>()

function hashFile(path: string): Promise<string> {
  return new Promise((resolveHash, reject) => {
    const hash = createHash('sha256')
    createReadStream(path)
      .on('data', (chunk) => hash.update(chunk))
      .on('error', reject)
      .on('end', () => resolveHash(hash.digest('hex')))
  })
}

/** Empreinte d'un fichier du jeu (gardée tant qu'il ne change ni de taille ni de date). */
async function hashOf(file: SaveFile): Promise<string> {
  const key = `${sameFileKey(file.path)}|${file.size}|${file.mtimeMs}`
  const known = hashCache.get(key)
  if (known) return known
  const hash = await hashFile(file.path)
  hashCache.set(key, hash)
  return hash
}

/** Les fichiers du jeu sont-ils exactement ceux de la copie (mêmes fichiers, même contenu) ? */
export async function sameAsPoint(files: SaveFile[], point: PointFileData): Promise<boolean> {
  if (files.length !== point.files.length) return false
  const byPath = new Map(point.files.map((f) => [sameFileKey(f.path), f]))
  for (const file of files) {
    const stored = byPath.get(sameFileKey(file.path))
    if (!stored || stored.size !== file.size) return false
    if ((await hashOf(file)) !== stored.sha256) return false
  }
  return true
}

// ─────────────────────────── Lire les copies ───────────────────────────

/** Les copies d'un jeu, de la plus récente à la plus ancienne. */
export async function readPoints(game: Game): Promise<StoredPoint[]> {
  return readPointsIn(join(await gameDir(game), ACCOUNT))
}

/** Les copies rangées dans ce dossier, de la plus récente à la plus ancienne. */
async function readPointsIn(dir: string): Promise<StoredPoint[]> {
  let entries: string[] = []
  try {
    entries = await readdir(dir)
  } catch {
    return []
  }
  const points: StoredPoint[] = []
  for (const entry of entries) {
    if (entry.startsWith('.')) continue // (copie pas finie, ou en train d'être effacée)
    try {
      const data = JSON.parse(await readFile(join(dir, entry, 'point.json'), 'utf-8')) as PointFileData
      if (data.version !== 1 || !Array.isArray(data.files)) continue
      points.push({ info: toInfo(entry, data), data, dir: join(dir, entry) })
    } catch {
      // (dossier abîmé ou étranger : ignoré, jamais effacé)
    }
  }
  return points.sort((a, b) => b.info.createdAt.localeCompare(a.info.createdAt))
}

function toInfo(id: string, data: PointFileData): SavePoint {
  return {
    id,
    createdAt: data.createdAt,
    kind: data.kind,
    name: data.name,
    pinned: data.pinned,
    keptUntil: data.keptUntil,
    playtimeSeconds: data.playtimeSeconds,
    fileCount: data.files.length,
    sizeBytes: data.files.reduce((sum, f) => sum + f.size, 0)
  }
}

/**
 * Les jeux qui ont des copies, d'après le dossier lui-même (aussi ceux qui ne sont plus dans la bibliothèque), du plus
 * récemment copié au plus ancien. Toutes les copies d'un jeu comptent, celles des anciens joueurs comprises.
 */
export async function listCopiedGames(): Promise<SavesCopiedGame[]> {
  let folders: string[] = []
  try {
    folders = await readdir(savesRoot())
  } catch {
    return [] // (pas encore de dossier : aucune copie)
  }
  const games: SavesCopiedGame[] = []
  for (const folder of folders) {
    const dir = join(savesRoot(), folder)
    let accounts: string[] = []
    try {
      accounts = (await readdir(dir, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name)
    } catch {
      continue // (un fichier, pas un dossier de jeu)
    }
    const points: StoredPoint[] = []
    for (const account of accounts) points.push(...(await readPointsIn(join(dir, account))))
    if (points.length === 0) continue
    points.sort((a, b) => b.info.createdAt.localeCompare(a.info.createdAt))
    games.push({
      name: points[0].data.game || folder,
      copies: points.length,
      lastAt: points[0].info.createdAt,
      sizeBytes: points.reduce((sum, p) => sum + p.info.sizeBytes, 0)
    })
  }
  return games.sort((a, b) => b.lastAt.localeCompare(a.lastAt))
}

/** Efface une copie (seulement dans le dossier des copies : renommée d'abord, puis effacée). */
async function deletePoint(point: StoredPoint): Promise<void> {
  if (!insideRoot(point.dir)) throw new Error(`Refus d'effacer hors du dossier des copies : ${point.dir}`) // pas-a-traduire
  const trash = join(point.dir, '..', `.efface-${point.info.id}`)
  await renameRetry(point.dir, trash)
  await rm(trash, { recursive: true, force: true })
}

// ─────────────────────────── Faire une copie ───────────────────────────

/** Nom du dossier d'une copie : la date et l'heure, ex. « 2026-12-20_18-02-11 ». */
function pointId(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`
}

/** Où ranger la copie d'un fichier : « fichiers\C\Users\… » (le disque devient un dossier). */
function storedPath(path: string): string {
  return join('fichiers', path.replace(/^([a-zA-Z]):[\\/]/, '$1\\'))
}

export interface NewPoint {
  kind: SavePointKind
  playtimeSeconds: number | null
}

/**
 * Copie les fichiers du jeu dans une nouvelle copie. Chaque fichier copié est relu et comparé à l'original : un fichier
 * que le jeu réécrivait pendant la copie est recopié (deux fois au plus), sinon la copie n'est pas faite. Le fichier
 * d'origine n'est que LU.
 */
export async function createPoint(game: Game, files: SaveFile[], what: NewPoint): Promise<StoredPoint> {
  const parent = join(await gameDir(game), ACCOUNT)
  await mkdir(parent, { recursive: true })
  const folderInfo: GameFolderInfo = { gameId: game.id, name: game.name, steamAppId: game.steamAppId ?? null }
  await writeFile(join(parent, '..', 'jeu.json'), JSON.stringify(folderInfo, null, 2), 'utf-8')

  let date = new Date()
  while (existsSync(join(parent, pointId(date)))) date = new Date(date.getTime() + 1000)
  const id = pointId(date)
  const work = join(parent, `.en-cours-${id}`)
  try {
    const stored: PointFile[] = []
    for (const file of files) stored.push(await copyChecked(file, work))
    const data: PointFileData = {
      version: 1,
      gameId: game.id,
      game: game.name,
      account: ACCOUNT,
      createdAt: date.toISOString(),
      kind: what.kind,
      name: '',
      pinned: false,
      keptUntil: null,
      playtimeSeconds: what.playtimeSeconds,
      files: stored
    }
    await writeFile(join(work, 'point.json'), JSON.stringify(data, null, 2), 'utf-8')
    await renameRetry(work, join(parent, id))
    return { info: toInfo(id, data), data, dir: join(parent, id) }
  } catch (error) {
    if (insideRoot(work)) await rm(work, { recursive: true, force: true }).catch(() => undefined)
    throw error
  }
}

async function copyChecked(file: SaveFile, work: string): Promise<PointFile> {
  const stored = storedPath(file.path)
  const target = join(work, stored)
  await mkdir(join(target, '..'), { recursive: true })
  for (let attempt = 0; attempt < 3; attempt++) {
    const before = await hashFile(file.path)
    await copyFile(file.path, target)
    const copy = await hashFile(target)
    if (copy === before) return { path: file.path, stored, size: file.size, mtimeMs: file.mtimeMs, sha256: copy }
    await new Promise((r) => setTimeout(r, 400)) // (le jeu écrivait encore dedans : on réessaie un peu après)
  }
  throw new Error(`Copie impossible à vérifier : ${file.path}`) // pas-a-traduire
}

// ─────────────────────────── Ménage ───────────────────────────

/**
 * Garde les `keep` copies les plus récentes (Paramètres › Sauvegardes) ; les épinglées et celles « gardées jusqu'à »
 * une date pas encore passée (des copies d'avant) restent en plus. La copie `keepId` (celle qui vient d'être faite)
 * n'est jamais effacée. Seulement dans le dossier des copies : jamais un fichier du jeu.
 */
export async function prunePoints(points: StoredPoint[], keepId: string | null, keep = SAVE_POINTS_KEPT): Promise<number> {
  const now = Date.now()
  let kept = 0
  let removed = 0
  for (const point of points) {
    // (épinglées et « gardées jusqu'à » : en plus des `keep`)
    if (point.info.pinned || (point.info.keptUntil !== null && new Date(point.info.keptUntil).getTime() > now)) continue
    kept++
    if (kept <= keep || point.info.id === keepId) continue
    await deletePoint(point)
    removed++
  }
  return removed
}
