// Les téléchargements d'Epic (nouveau launcher). Il ne dit nulle part où il en est en pourcentage. Donc :
//  - quels jeux : son journal, où il note chaque étape d'un téléchargement (« Download.Paused »…) et, toutes les minutes, la liste
//    de ceux qu'il a en route ou en attente ; plus sa file d'attente (queue.json) et, pour un jeu demandé depuis Gamer Room, sa
//    liste de jeux. Commencé dans Epic, ou avant que Gamer Room ne s'ouvre : vu aussi ;
//  - combien : ce qui est déjà dans le dossier du jeu, puis les octets que son programme écrit sur le disque, comparés à la place
//    que prendra le jeu (lue dans sa boîte « Installer », ou dans son cache). Comme pour Steam, c'est une estimation, qui s'arrête
//    à 99 % jusqu'à ce qu'il ait fini.

import { statSync } from 'node:fs'
import type { DownloadState } from '@shared/downloads'
import type { Game } from '@shared/types'
import { folderSize } from '../folderSize'
import { epicFolderOf, epicStartedAt, findEpicLog, readEpicInstallSize, readEpicQueue } from '../pcGames/epicSources'
import { DiskWrites } from './diskWrites'
import { LogTail } from './logTail'
import type { AskedInstall, DownloadReader, StoreDownload } from './storeDownload'

/** Ce que veut dire chaque étape de son journal. null : ce téléchargement n'existe plus. */
const STEPS: [RegExp, DownloadState | 'done' | null][] = [
  [/^(QueueOperationFinished|Completed)$/, 'done'],
  [/^(InstallCancelled|QueueOperationCancelled|QueueCancelledBeforeStart|InstallationRemoved|OperationFailed|InstallFailed\w*)$/, null],
  [/^(Paused|QueueOperationPaused|PausedInManifestPhase|QueuePausedForDataDrive)$/, 'paused'],
  [/^(InstallEnqueued|QueueRestored|QueuePreempted)$/, 'queued'],
  [/^(AssemblyComplete|Prereq\w*)$/, 'finishing'],
  [/^(QueueOperationStarted|InstallStarted|InstallPrepared|AssemblyStarted|DownloadNowResumed)$/, 'downloading']
]
/** Fini d'après son journal, mais pas encore d'après sa liste : on lui laisse ce temps pour l'écrire (ms) */
const DONE_MS = 5_000

const tail = new LogTail(1024 * 1024)
const writes = new DiskWrites('epicgameslauncher.exe')
/** La dernière étape de chaque jeu, d'après le journal, et son heure (ms) */
const steps = new Map<string, { meaning: DownloadState | 'done' | null; at: number }>()
/** Ceux qu'il avait en route ou en attente, la dernière fois qu'il en a noté la liste, et quand (ms) */
let listed: { names: Set<string>; at: number } | null = null
/** Octets de chaque jeu : ce qui était déjà dans son dossier, puis ce qu'Epic y a écrit. null : on est en train de mesurer */
const arrived = new Map<string, number | null>()

/** Lit les nouvelles lignes du journal : l'étape de chacun de ces jeux, et la liste de ceux qui sont en route. */
function followLog(appNames: string[]): void {
  const path = findEpicLog()
  const lines = path ? tail.newLines(path) : []
  if (lines.length === 0) return
  // (« espace:numéro:Salt », mais pas « espace:numéro:SaltyDog »)
  const about = new RegExp(`[:"](${appNames.map((name) => name.replace(/\W/g, '\\$&')).join('|')})(?![\\w-])`, 'g')
  const namesIn = (text: string): string[] => [...text.matchAll(about)].map((found) => found[1])
  for (const line of lines) {
    const step = /category=Download\.(?:Queue\.)?(\w+)/.exec(line)?.[1]
    if (!step) continue
    // (chaque ligne commence par son heure : 2026-12-23T22:15:09.114038Z)
    const at = Date.parse(line.split(' ', 1)[0]) || Date.now()
    if (step === 'RowsServed') {
      const running = /app_ids=(\[[^\]]*\])/.exec(line)?.[1]
      if (running) listed = { names: new Set(namesIn(running)), at }
      continue
    }
    const meaning = STEPS.find(([names]) => names.test(step))
    const appName = meaning && namesIn(line)[0]
    if (appName) steps.set(appName, { meaning: meaning[1], at })
  }
}

/**
 * Où en est ce jeu ? null : il ne se télécharge pas. `pausedInQueue` : en pause dans sa file d'attente ? (undefined : il n'y est
 * pas.) `ask` : demandé depuis Gamer Room.
 * (« Pas fini » dans sa liste de jeux ne suffit jamais : un jeu abandonné un jour, ou confié à Ubisoft Connect, le reste pour toujours.)
 */
function stateOf(game: Game, pausedInQueue: boolean | undefined, ask: AskedInstall | undefined): DownloadState | null {
  const name = game.storeId!
  // (une étape d'avant ce « Installer » parle d'un ancien essai)
  const noted = steps.get(name)
  const step = noted && noted.at >= (ask?.openedAt ?? 0) ? noted : undefined
  if (step?.meaning === 'done') return Date.now() - step.at < DONE_MS && epicStartedAt(name, 0) !== null ? 'finishing' : null
  if (pausedInQueue !== undefined) return pausedInQueue ? 'paused' : (step?.meaning ?? 'downloading')
  if (game.installed !== false) return null // (une mise à jour : seule sa file d'attente compte)

  const startedAt = ask ? epicStartedAt(name, ask.openedAt) : null
  const state = step ? step.meaning : startedAt !== null ? 'downloading' : null
  // Le plus récent a raison : la liste notée depuis dit s'il est toujours en route (une annulation a pu nous échapper)
  if (!listed || listed.at <= (step?.at ?? startedAt ?? 0)) return state
  // (aucune étape connue, Gamer Room vient de s'ouvrir : le premier de la liste est en route, les autres attendent)
  if (listed.names.has(name)) return state ?? ([...listed.names][0] === name ? 'downloading' : 'queued')
  return state === 'paused' ? state : null
}

/** Ce dossier n'existe pas encore, ou vient d'être créé, après `since` ? */
function isNewFolder(folder: string, since: number): boolean {
  try {
    return statSync(folder).birthtimeMs >= since
  } catch {
    return true
  }
}

/**
 * Un téléchargement repris, ou déjà en route quand Gamer Room s'ouvre, ne repart pas de 0 % : ce qui est dans son dossier est
 * mesuré d'abord. (Epic garde ce qui était arrivé d'un téléchargement annulé.) `askedAt` : demandé à l'instant, il part de zéro.
 */
function startCounting(appName: string, askedAt: number | undefined): void {
  const folder = epicFolderOf(appName)
  if (!folder || (askedAt !== undefined && isNewFolder(folder, askedAt))) {
    arrived.set(appName, 0)
    return
  }
  arrived.set(appName, null)
  void folderSize(folder).then((bytes) => {
    if (arrived.get(appName) === null) arrived.set(appName, bytes)
  })
}

export const readEpicDownloads: DownloadReader = (games, asked) => {
  const epicGames = games.filter((g) => g.source === 'epic' && g.storeId)
  if (epicGames.length === 0) return []
  const names = epicGames.map((g) => g.storeId!)
  const queue = readEpicQueue(names)
  followLog(names)

  const active = epicGames.flatMap((game) => {
    const state = stateOf(game, queue.get(game.storeId!), asked.get(game.id))
    return state ? [{ game, name: game.storeId!, state }] : []
  })
  for (const name of arrived.keys()) if (!active.some((a) => a.name === name)) arrived.delete(name)
  if (active.length === 0) {
    writes.reset()
    return []
  }
  const written = writes.sinceLast()

  return active.map(({ game, name, state }): StoreDownload => {
    const update = game.installed !== false
    const now = written === null ? 'paused' : state // (Epic est fermé)
    // (Une mise à jour n'écrit qu'un morceau du jeu, on ne sait pas lequel : pas de pourcentage)
    const total = update ? null : (asked.get(game.id)?.diskBytes ?? readEpicInstallSize(name))
    if (total && !arrived.has(name)) startCounting(name, asked.get(game.id)?.openedAt)
    const before = arrived.get(name) ?? null
    const done = before !== null && now === 'downloading' ? before + (written ?? 0) : before
    if (done !== null) arrived.set(name, done)
    return { gameId: game.id, state: now, done: total && done !== null ? Math.min(done, total) : null, total, update }
  })
}
