// Les téléchargements de Riot : le Riot Client note dans son journal l'état de chaque jeu, avec son avancement :
//   patch-proxy: HandleProductPatchlineStatusUpdate: productId: valorant, patchlineId: live, status: UpToDate, progress: 0
// On ne lit que ces lignes-là. Son interface locale, elle, ne sert qu'à lancer un jeu, jamais à ça (docs/decisions/0005-…).

import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { DownloadState } from '@shared/downloads'
import { LogTail } from './logTail'
import { runningPids } from './storeProcess'
import type { DownloadReader, StoreDownload } from './storeDownload'

const CLIENT = 'riotclientservices.exe'
const STATUS = /productId: (\S+), patchlineId: (\S+), status: (\w+), progress: ([\d.]+)/

const tail = new LogTail(1024 * 1024)
/** « valorant.live » → où il en est (les jeux dont rien n'est en cours n'y sont pas) */
const downloading = new Map<string, { state: DownloadState; progress: number }>()
/**
 * Il compte de 0 à 100, ou de 0 à 1 ? Pas écrit dans son journal. Un nombre plus grand que 1 : de 0 à 100. Toujours pas dépassé 1
 * après plusieurs minutes : de 0 à 1. Tant qu'on n'en sait rien (null), pas de pourcentage : « 0.4 » serait devenu 40 %.
 */
let outOf: 1 | 100 | null = null
/** Quand le premier nombre plus grand que 0 a été vu (ms) */
let countingSince = 0
const COUNT_KNOWN_MS = 5 * 60_000

/** Ce que veut dire l'état écrit par Riot. null : rien en cours. */
function stateOf(status: string, progress: number): DownloadState | null {
  if (/^(UpToDate|NotInstalled|Unknown|Invalid)/i.test(status)) return null
  if (/paus|stop/i.test(status)) return 'paused'
  if (/queue|pending|wait/i.test(status)) return 'queued'
  // « mise à jour disponible » : elle ne se fait pas forcément maintenant
  if (/outofdate|required|available/i.test(status)) return progress > 0 ? 'downloading' : null
  return 'downloading'
}

/** Le journal du Riot Client en cours (leur nom commence par la date), ou null. */
function findLog(): string | null {
  const folder = join(process.env['LOCALAPPDATA'] ?? '', 'Riot Games', 'Riot Client', 'Logs', 'Riot Client Logs')
  try {
    const name = readdirSync(folder)
      .filter((f) => f.endsWith('.log'))
      .sort()
      .at(-1)
    return name ? join(folder, name) : null
  } catch {
    return null
  }
}

function followLog(): void {
  const path = findLog()
  for (const line of path ? tail.newLines(path) : []) {
    const found = STATUS.exec(line)
    if (!found) continue
    const [, product, patchline, status] = found
    const progress = Number(found[4])
    if (progress > 1) outOf = 100
    else if (progress > 0) countingSince ||= Date.now()
    const state = stateOf(status, progress)
    const id = `${product}.${patchline}`.toLowerCase()
    if (state) downloading.set(id, { state, progress })
    else downloading.delete(id)
  }
  if (downloading.size > 0 && runningPids(CLIENT).length === 0) downloading.clear() // (fermé : plus rien ne se télécharge)
  if (downloading.size === 0) countingSince = 0
  if (outOf === null && countingSince && Date.now() - countingSince > COUNT_KNOWN_MS) outOf = 1
}

/** Ce jeu Riot est-il en train d'arriver ? (Son .exe est peut-être déjà là, pas le reste : riotInstalls.ts.) */
export function isRiotDownloading(riotId: string): boolean {
  return downloading.has(riotId.toLowerCase())
}

/** « Installer » vient d'être validé (installCard/) : son installation a-t-elle commencé ? Relu tout de suite, sans attendre le suivi. */
export function riotHasStarted(riotId: string): boolean {
  followLog()
  return isRiotDownloading(riotId)
}

export const readRiotDownloads: DownloadReader = (games) => {
  const mine = games.filter((g) => g.source === 'riot' && g.storeId)
  if (mine.length === 0) return []
  followLog()
  return mine.flatMap((game): StoreDownload[] => {
    const now = downloading.get(game.storeId!.toLowerCase())
    if (!now) return []
    const percent = outOf !== null && now.progress > 0 ? (now.progress / outOf) * 100 : null
    return [{ gameId: game.id, state: now.state, percent, done: null, total: null, update: game.installed !== false }]
  })
}
