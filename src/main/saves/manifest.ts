// La liste de Ludusavi : OÙ chaque jeu range ses sauvegardes (des dizaines de milliers de jeux, tirés de PCGamingWiki).
// Projet de mtkennerly, licence MIT : https://github.com/mtkennerly/ludusavi-manifest
//
//  - Téléchargée dans userData\ludusavi\manifest.yaml, au plus une fois par jour, et seulement si elle a changé
//    (« ETag » : le serveur répond 304 sans rien envoyer quand on a déjà la dernière version).
//  - Lue dans un fil à part (manifestWorker.ts), qui ne garde que les jeux de la bibliothèque, rangés dans
//    userData\ludusavi\jeux.json. C'est ce petit fichier qui sert ensuite (savePaths.ts).
//  - Un jeu ajouté à la bibliothèque : la liste est relue pour lui (en arrière-plan, quelques secondes).

import { existsSync, renameSync, writeFileSync } from 'node:fs'
import { net } from 'electron'
import type { Game } from '@shared/types'
import { getGames } from '../library'
import { ensureDir, readJson, userDataPath, writeJson } from '../jsonStore'
import { USER_AGENT } from '../httpJson'
import createManifestWorker from './manifestWorker?nodeWorker'
import type { ManifestGame, ManifestQuery } from './manifestEntry'

const URL = 'https://raw.githubusercontent.com/mtkennerly/ludusavi-manifest/refs/heads/data/data/manifest.yaml'
const DIR = 'ludusavi'
const YAML_FILE = `${DIR}/manifest.yaml`
const INFO_FILE = `${DIR}/manifest.json`
const GAMES_FILE = `${DIR}/jeux.json`
/** On redemande au serveur si la liste a changé au plus une fois par jour. */
const CHECK_EVERY = 24 * 60 * 60 * 1000
const DOWNLOAD_TIMEOUT = 120_000

interface ManifestInfo {
  etag: string | null
  checkedAt: number
}
interface GamesFile {
  /** Version de la liste qui a servi (son ETag). */
  etag: string | null
  /** Jeux trouvés dans la liste. */
  games: Record<string, ManifestGame>
  /** Jeux cherchés mais absents de la liste (pour ne pas les rechercher à chaque fois). */
  missing: string[]
}

let gamesFile: GamesFile | null = null
let working: Promise<void> | null = null
const listeners = new Set<() => void>()

/** Ce que la liste dit d'un jeu : ses chemins, null = absent de la liste, 'loading' = pas encore lue. */
export function manifestFor(game: Game): ManifestGame | null | 'loading' {
  const file = loadGamesFile()
  if (!file) return 'loading'
  if (file.games[game.id]) return file.games[game.id]
  if (file.missing.includes(game.id)) return null
  void refreshManifest() // (un jeu qui vient d'arriver : la liste est relue pour lui)
  return 'loading'
}

/** La dernière fois que la liste a été regardée sur Internet (Paramètres › Sauvegardes), ou null. */
export function manifestCheckedAt(): string | null {
  const info = readJson<ManifestInfo>(INFO_FILE, { etag: null, checkedAt: 0 })
  return info.checkedAt ? new Date(info.checkedAt).toISOString() : null
}

/** Prévenu quand de nouveaux jeux ont été lus (l'interface redemande alors leurs sauvegardes). */
export function onManifestUpdated(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * Télécharge la liste si besoin (une fois par jour au plus), puis la relit pour les jeux de la bibliothèque qu'on
 * ne connaît pas encore. Jamais deux fois en même temps. Sans Internet : on garde ce qu'on a.
 */
export function refreshManifest(): Promise<void> {
  if (!working) {
    working = (async () => {
      try {
        const etag = await downloadIfChanged()
        await readForLibrary(etag)
      } catch (error) {
        console.error('[sauvegardes] Liste de Ludusavi :', error)
      } finally {
        working = null
      }
    })()
  }
  return working
}

function loadGamesFile(): GamesFile | null {
  if (!gamesFile) gamesFile = readJson<GamesFile | null>(GAMES_FILE, null)
  return gamesFile
}

/** Renvoie l'ETag de la liste sur le PC (null = pas de liste du tout). */
async function downloadIfChanged(): Promise<string | null> {
  const info = readJson<ManifestInfo>(INFO_FILE, { etag: null, checkedAt: 0 })
  const have = existsSync(userDataPath(YAML_FILE))
  if (have && Date.now() - info.checkedAt < CHECK_EVERY) return info.etag
  const headers: Record<string, string> = { 'User-Agent': USER_AGENT }
  if (have && info.etag) headers['If-None-Match'] = info.etag
  try {
    const response = await net.fetch(URL, { headers, signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT) })
    if (response.status === 304 && have) {
      writeJson(INFO_FILE, { ...info, checkedAt: Date.now() })
      return info.etag
    }
    if (!response.ok) throw new Error(`réponse ${response.status}`)
    const bytes = Buffer.from(await response.arrayBuffer())
    ensureDir(userDataPath(DIR))
    // (écrite à côté puis renommée : une liste à moitié téléchargée ne remplace jamais la bonne)
    writeFileSync(userDataPath(`${YAML_FILE}.tmp`), bytes)
    renameSync(userDataPath(`${YAML_FILE}.tmp`), userDataPath(YAML_FILE))
    const etag = response.headers.get('etag')
    writeJson(INFO_FILE, { etag, checkedAt: Date.now() })
    console.log(`[sauvegardes] Liste de Ludusavi téléchargée (${Math.round(bytes.length / 1e6)} Mo)`)
    return etag
  } catch (error) {
    console.warn('[sauvegardes] Liste de Ludusavi pas téléchargée (on garde celle du PC) :', error)
    return have ? info.etag : null
  }
}

/** Relit la liste pour les jeux de la bibliothèque, si elle a changé ou si des jeux sont nouveaux. */
async function readForLibrary(etag: string | null): Promise<void> {
  if (!existsSync(userDataPath(YAML_FILE))) return
  const file = loadGamesFile()
  const games = getGames()
  const known = new Set([...Object.keys(file?.games ?? {}), ...(file?.missing ?? [])])
  const sameList = !!file && file.etag === etag
  if (sameList && games.every((g) => known.has(g.id))) return
  const queries: ManifestQuery[] = games.map((g) => ({
    gameId: g.id,
    name: g.name,
    steamAppId: g.steamAppId ?? null,
    gogId: g.source === 'gog' && g.storeId && /^\d+$/.test(g.storeId) ? Number(g.storeId) : null
  }))
  const found = await runWorker(queries)
  gamesFile = { etag, games: found, missing: games.filter((g) => !found[g.id]).map((g) => g.id) }
  writeJson(GAMES_FILE, gamesFile)
  console.log(`[sauvegardes] ${Object.keys(found).length} jeux sur ${games.length} trouvés dans la liste de Ludusavi`)
  listeners.forEach((listener) => listener())
}

function runWorker(queries: ManifestQuery[]): Promise<Record<string, ManifestGame>> {
  return new Promise((resolve, reject) => {
    const worker = createManifestWorker({ workerData: { file: userDataPath(YAML_FILE), queries } })
    worker.once('message', (answer: { games?: Record<string, ManifestGame>; error?: string }) => {
      void worker.terminate()
      if (answer.games) resolve(answer.games)
      else reject(new Error(answer.error ?? 'pas de réponse'))
    })
    worker.once('error', reject)
  })
}
