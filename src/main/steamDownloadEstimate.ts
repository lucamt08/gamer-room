// Avancement EN DIRECT d'un téléchargement Steam.
//
// Problème : Steam écrit l'avancement dans le fichier appmanifest_<jeu>.acf (BytesStaged / BytesToStage)…
// mais seulement de temps en temps (au début, en pause, à la fin). Entre les deux, Gamer Room restait
// bloqué à « Installation… 0 % » alors que Steam téléchargeait à pleine vitesse.
//
// Solution : Windows compte tout ce que steam.exe ÉCRIT sur le disque (le compteur du Gestionnaire des
// tâches). Pendant un téléchargement, c'est presque uniquement le jeu qui arrive. Donc :
//   avancement ≈ BytesStaged (dernière valeur écrite par Steam) + octets écrits par steam.exe depuis.
// Dès que Steam réécrit son fichier, on repart de sa valeur (l'estimation ne dérive jamais longtemps).
//
// Steam ne télécharge qu'un jeu à la fois : seul celui dont il s'occupe (steamDownloadLog.ts ; sinon celui dont le fichier a
// été réécrit en dernier) profite de l'estimation, les autres (en attente) gardent la valeur du fichier.
//
// Gamer Room démarré EN PLEIN téléchargement : le fichier de Steam peut dater de plusieurs minutes (0 %).
// Point de départ alors lu dans le journal des téléchargements de Steam (logs\content_log.txt) : la ligne
// « AppID <jeu> update started : download <déjà téléchargé>/<total> » puis la vitesse notée chaque minute
// (« Current download rate: 203.474 Mbps ») : déjà téléchargé + vitesse × temps = où il en est.

import { closeSync, openSync, readSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { runningPids } from './downloads/storeProcess'
import * as wm from './windowManager'
import type { SteamManifest } from './steamLibrary'

/** On ne lit que la fin du journal de Steam (il peut faire plusieurs Mo) */
const LOG_TAIL_BYTES = 2 * 1024 * 1024
/** Fichier de Steam plus vieux que ça au premier passage : on demande au journal où en est le téléchargement */
const STALE_FILE_MS = 30_000

/** Point de départ de l'estimation pour un jeu : valeur du fichier de Steam + compteur d'écriture à ce moment-là. */
interface Base {
  /** Le fichier de Steam au moment du départ (réécrit → on repart de zéro) */
  modifiedAt: number
  staged: number
  writes: number
  steamPid: number
}

const bases = new Map<number, Base>()

/** Octets déjà arrivés, et en tout. */
export interface Progress {
  done: number
  total: number
}

/**
 * Où en sont les téléchargements Steam en cours, d'après leurs fichiers appmanifest (numéro du jeu → octets).
 * `downloading` : les jeux en cours de téléchargement (installation ou mise à jour). `activeId` : celui dont Steam s'occupe
 * (null : aucun ; undefined : on ne sait pas).
 */
export function estimateProgress(steamFolder: string, downloading: SteamManifest[], activeId?: number | null): Map<number, Progress> {
  const result = new Map<number, Progress>()
  for (const m of downloading) result.set(m.appId, progressFromFile(m))

  const active =
    activeId === undefined
      ? [...downloading].sort((a, b) => b.modifiedAt - a.modifiedAt)[0]
      : downloading.find((m) => m.appId === activeId)
  for (const appId of [...bases.keys()]) if (appId !== active?.appId) bases.delete(appId)
  if (!active || active.bytesToStage <= 0) return result

  const steamPid = runningPids('steam.exe')[0] ?? null
  const writes = steamPid !== null ? wm.getProcessWriteBytes(steamPid) : null
  if (steamPid === null || writes === null) return result

  let base = bases.get(active.appId)
  // Nouveau départ : premier passage, fichier réécrit par Steam, ou Steam redémarré
  if (!base || base.modifiedAt !== active.modifiedAt || base.steamPid !== steamPid || writes < base.writes) {
    let staged = active.bytesStaged
    // Premier passage avec un fichier ancien (Gamer Room démarré en plein téléchargement) : le journal de Steam
    if (!base && Date.now() - active.modifiedAt > STALE_FILE_MS && active.bytesToDownload > 0) {
      const downloaded = downloadedFromLog(steamFolder, active.appId)
      if (downloaded !== null) {
        const fromLog = Math.floor((downloaded * active.bytesToStage) / active.bytesToDownload)
        console.log(`[steam] Téléchargement ${active.appId} déjà en cours : ≈ ${Math.round((fromLog / active.bytesToStage) * 100)} % (journal de Steam)`)
        staged = Math.max(staged, fromLog)
      }
    }
    base = { modifiedAt: active.modifiedAt, staged, writes, steamPid }
    bases.set(active.appId, base)
  }
  // Jamais en dessous de ce que dit le fichier de Steam, ni au-dessus du total
  const staged = Math.max(active.bytesStaged, base.staged + (writes - base.writes))
  result.set(active.appId, { done: Math.min(staged, active.bytesToStage), total: active.bytesToStage })
  return result
}

/**
 * Octets déjà téléchargés pour ce jeu d'après le journal de Steam (null si on ne trouve pas le début) :
 * valeur notée au début du téléchargement + vitesse notée chaque minute × temps écoulé.
 */
function downloadedFromLog(steamFolder: string, appId: number): number | null {
  const lines = readLogTail(join(steamFolder, 'logs', 'content_log.txt'))
  if (!lines) return null
  const startRe = new RegExp(`^\\[(.+?)\\] AppID ${appId} update started : download (\\d+)/(\\d+)`)
  const rateRe = /^\[(.+?)\] Current download rate: ([\d.]+) Mbps/
  // Le dernier début de téléchargement de ce jeu
  let startIndex = -1
  let downloaded = 0
  let lastTime = 0
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = startRe.exec(lines[i])
    if (m) {
      startIndex = i
      downloaded = Number(m[2])
      lastTime = parseLogTime(m[1])
      break
    }
  }
  if (startIndex < 0 || !lastTime) return null
  // Puis chaque vitesse notée : on compte les octets reçus depuis la mesure précédente
  let lastRate = 0
  for (let i = startIndex + 1; i < lines.length; i++) {
    const m = rateRe.exec(lines[i])
    if (!m) continue
    const time = parseLogTime(m[1])
    const rate = (Number(m[2]) * 1_000_000) / 8 // Mbps → octets par seconde
    if (!time || !Number.isFinite(rate)) continue
    downloaded += (rate * (time - lastTime)) / 1000
    lastTime = time
    lastRate = rate
  }
  // Depuis la dernière mesure : à la dernière vitesse connue
  downloaded += (lastRate * Math.max(0, Date.now() - lastTime)) / 1000
  return downloaded
}

/** Les dernières lignes du journal de Steam (seulement la fin du fichier). */
function readLogTail(path: string): string[] | null {
  let fd: number | null = null
  try {
    const size = statSync(path).size
    const length = Math.min(size, LOG_TAIL_BYTES)
    const buffer = Buffer.alloc(length)
    fd = openSync(path, 'r')
    readSync(fd, buffer, 0, length, size - length)
    return buffer.toString('utf8').split(/\r?\n/)
  } catch {
    return null
  } finally {
    if (fd !== null) closeSync(fd)
  }
}

/** « 2026-11-29 00:48:51 » (heure du PC) → millisecondes. */
function parseLogTime(text: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(text)
  if (!m) return 0
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime()
}

/** Avancement d'après le fichier de Steam seulement. */
function progressFromFile(m: SteamManifest): Progress {
  if (m.bytesToStage > 0) return { done: m.bytesStaged, total: m.bytesToStage }
  return { done: m.bytesDownloaded, total: m.bytesToDownload }
}
