// Les CLIPS côté main : quand filmer, et quoi faire du film (shared/clips.ts).
//
//  1. Une partie commence et le réglage « Clips » est allumé : la fenêtre cachée (clipWindow.ts) filme l'écran du jeu.
//     Elle ne garde que la dernière minute, en mémoire : rien n'est écrit sur le disque tant qu'on ne le demande pas.
//  2. Le menu en jeu s'ouvre (appui long sur le bouton Xbox / PS) : on GÈLE le film (`freezeClips`). Le clip finira
//     donc juste avant le menu, pas sur lui. Le menu se referme : on refilme (`resumeClips`).
//  3. « Enregistrer les 30 dernières secondes » (`saveClip`) : la fenêtre nous donne la vidéo, on la range
//     (clipStore.ts). Le menu propose alors de la publier dans le carnet (carnet/carnet.ts : publishClip).
//  4. La partie finit : la fenêtre qui filme est fermée.
//
// Le réglage est coupé par défaut : filmer en continu demande un peu de travail à la carte graphique.

import { randomBytes } from 'node:crypto'
import { screen } from 'electron'
import { CLIP_SECONDS, type Clip, type ClipEvent, type ClipSaved, type ClipStatus } from '@shared/clips'
import { carnetKey } from '@shared/carnet'
import * as wm from '../windowManager'
import { getPlayingGame } from '../gameLauncher'
import { getSettings } from '../settings'
import { saveAndTell } from '../toWindows'
import { initClipWindow, screenSourceId, sendClipCommand } from './clipWindow'
import { addClip, clipView } from './clipStore'

/** On regarde toutes les 2 s s'il faut commencer (le jeu a une fenêtre) ou arrêter (réglage coupé) de filmer. */
const WATCH_MS = 2000
/** Il faut au moins ça de film pour proposer un clip (ms). */
const MIN_FILM_MS = 3000
/** La fenêtre qui filme n'a pas répondu après ce temps : tant pis (ms). */
const SAVE_TIMEOUT_MS = 20_000

/** La fenêtre qui filme a reçu « start » pour cette partie. */
let started = false
/** Elle filme vraiment (elle l'a confirmé), depuis quand. */
let filmingSince = 0
/** Le menu en jeu est ouvert : film gelé. */
let frozen = false
let watchTimer: ReturnType<typeof setInterval> | null = null
/** Hors partie, pour les essais (testBridge.ts) : on filme quand même. */
let forTests = false
/** Les demandes d'enregistrement en attente de leur vidéo (numéro du clip → suite). */
const waiting = new Map<string, (event: ClipEvent | null) => void>()

export function initClips(): void {
  initClipWindow((event) => {
    switch (event.kind) {
      case 'recording':
        filmingSince = Date.now()
        console.log('[clips] La partie est filmée (dernière minute gardée en mémoire)')
        break
      case 'error':
        filmingSince = 0
        console.warn(`[clips] Capture impossible : ${event.message}`)
        break
      case 'clip':
      case 'empty':
        waiting.get(event.id)?.(event)
        waiting.delete(event.id)
        break
    }
  })
}

/** Le jeu se lance ou se ferme (index.ts). */
export function onGameRunning(running: boolean): void {
  if (!running) {
    if (watchTimer) clearInterval(watchTimer)
    watchTimer = null
    stopFilming()
    return
  }
  if (!watchTimer) watchTimer = setInterval(watch, WATCH_MS)
}

function watch(): void {
  if (!getSettings().clips) {
    if (started) stopFilming()
    return
  }
  if (started) return
  const window = getPlayingGame()?.gameWindow
  if (window) void startFilming(window)
}

/** Commence à filmer l'écran où se trouve cette fenêtre (null : l'écran principal). */
async function startFilming(window: wm.Hwnd | null): Promise<void> {
  started = true
  const monitor = window ? wm.getMonitorRectForWindow(window) : null
  const display = monitor
    ? screen.getDisplayNearestPoint(screen.screenToDipPoint({ x: (monitor.left + monitor.right) / 2, y: (monitor.top + monitor.bottom) / 2 }))
    : screen.getPrimaryDisplay()
  const sourceId = await screenSourceId(String(display.id))
  if (!started) return // (la partie s'est finie entre-temps)
  if (!sourceId) {
    started = false
    return
  }
  sendClipCommand({ kind: 'start', sourceId })
  // (allumé depuis le menu en jeu, encore ouvert : on ne filme pas le menu)
  if (frozen) sendClipCommand({ kind: 'freeze' })
}

function stopFilming(): void {
  if (!started) return
  started = false
  filmingSince = 0
  forTests = false
  for (const done of waiting.values()) done(null)
  waiting.clear()
  sendClipCommand({ kind: 'stop' })
}

/** Où en est l'enregistrement (pour le menu en jeu). */
export function clipStatus(): ClipStatus {
  if (!getSettings().clips && !forTests) return 'off'
  return filmingSince > 0 && Date.now() - filmingSince >= MIN_FILM_MS ? 'ready' : 'waiting'
}

/** Allume ou coupe les clips (menu en jeu, Paramètres). Allumés pendant une partie : le film commence tout de suite. */
export function setClipsEnabled(on: boolean): ClipStatus {
  if (getSettings().clips !== on) saveAndTell({ clips: on })
  watch()
  return clipStatus()
}

/** Le menu en jeu s'ouvre : le film s'arrête là. */
export function freezeClips(): void {
  frozen = true
  if (started) sendClipCommand({ kind: 'freeze' })
}

/** Le menu en jeu est refermé : on refilme. */
export function resumeClips(): void {
  if (!frozen) return
  frozen = false
  if (started) sendClipCommand({ kind: 'resume' })
}

/**
 * Fait un clip des dernières secondes filmées, pour ce jeu. null : rien à enregistrer (clips coupés, partie à
 * peine commencée, capture impossible).
 */
export async function saveClip(game: { name: string; steamAppId?: number | null }): Promise<ClipSaved | null> {
  if (!started || clipStatus() !== 'ready') return null
  const id = randomBytes(6).toString('hex')
  const event = await new Promise<ClipEvent | null>((resolve) => {
    waiting.set(id, resolve)
    sendClipCommand({ kind: 'save', id })
    setTimeout(() => {
      if (waiting.delete(id)) resolve(null)
    }, SAVE_TIMEOUT_MS)
  })
  if (!event || event.kind !== 'clip' || !(event.bytes instanceof Uint8Array) || event.bytes.length === 0) {
    console.warn('[clips] Clip pas enregistré (pas assez d’images, ou la fenêtre qui filme ne répond pas)')
    return null
  }
  const end = Number.isFinite(event.end) ? Math.max(0, event.end) : CLIP_SECONDS
  const start = Number.isFinite(event.start) ? Math.min(Math.max(0, event.start), end) : Math.max(0, end - CLIP_SECONDS)
  const clip: Clip = { id, key: carnetKey(game.name), name: game.name, steamAppId: game.steamAppId ?? null, at: Date.now(), start, end }
  try {
    addClip(clip, event.bytes, event.poster, event.thumb)
  } catch (error) {
    console.warn('[clips] Clip impossible à ranger sur le disque', error)
    return null
  }
  console.log(`[clips] Clip enregistré : ${Math.round(end - start)} s, ${(event.bytes.length / 1_048_576).toFixed(1)} Mo`)
  return { clip: clipView(clip, null), seconds: Math.round(end - start) }
}

/** Pour les essais (testBridge.ts) : filme l'écran principal sans qu'un jeu tourne. */
export function startClipsForTests(): void {
  if (started) return
  forTests = true
  void startFilming(null)
}
