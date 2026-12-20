// La fenêtre CACHÉE qui filme l'écran du jeu, pour les clips (shared/clips.ts). Le main ne sait pas filmer : seul
// Chromium (une page) sait capturer un écran et en faire une vidéo (renderer/src/clips/clipRecorder.ts).
// Comme la fenêtre de la partie vocale (social/voiceWindow.ts) : aucune image, elle ne dépend pas du hub, et elle
// n'existe que pendant une partie (créée quand le jeu est là, fermée quand il s'arrête).
//
// Elle a sa propre « partition » : c'est la SEULE fenêtre de Gamer Room qui a le droit de capturer l'écran.

import { app, BrowserWindow, desktopCapturer, ipcMain, session } from 'electron'
import { join } from 'node:path'
import { IPC } from '@shared/ipc'
import type { ClipCommand, ClipEvent } from '@shared/clips'
import { watchRenderer } from '../rendererWatch'

const PARTITION = 'clips'

let clipWindow: BrowserWindow | null = null
let ready = false
/** Ordres donnés avant que la page soit chargée : envoyés dès qu'elle l'est. */
let pending: ClipCommand[] = []
let onEvent: (event: ClipEvent) => void = () => {}
let ipcReady = false
/** L'écran à filmer (son numéro pour Electron), choisi par clips.ts avant « start ». */
let displayToFilm = ''

/** Branche les nouvelles de la fenêtre qui filme (une seule fois, au démarrage). */
export function initClipWindow(listener: (event: ClipEvent) => void): void {
  onEvent = listener
  if (ipcReady) return
  ipcReady = true
  ipcMain.on(IPC.clipEvent, (event, payload: ClipEvent) => {
    // Seulement la fenêtre qui filme a le droit de parler sur ce canal
    if (!clipWindow || event.sender !== clipWindow.webContents) return
    onEvent(payload)
  })
  const clipSession = session.fromPartition(PARTITION)
  // Capture de l'écran : autorisée SEULEMENT dans cette partition (aucune autre fenêtre de Gamer Room ne l'a)
  clipSession.setPermissionRequestHandler((_contents, permission, callback) => callback(permission === 'media' || permission === 'display-capture'))
  clipSession.setPermissionCheckHandler((_contents, permission) => permission === 'media')
  // La page demande « un écran » : on lui donne celui du jeu, avec le son du PC (« loopback » : ce qu'on entend)
  clipSession.setDisplayMediaRequestHandler((_request, callback) => {
    desktopCapturer
      .getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } })
      .then((sources) => {
        const source = sources.find((s) => s.display_id === displayToFilm) ?? sources[0]
        if (source) callback({ video: source, audio: 'loopback' })
        else callback({})
      })
      .catch(() => callback({}))
  })
}

/** Le nom, pour Chromium, de l'écran à filmer (null : introuvable). */
export async function screenSourceId(displayId: string): Promise<string | null> {
  displayToFilm = displayId
  try {
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } })
    return (sources.find((s) => s.display_id === displayId) ?? sources[0])?.id ?? null
  } catch (error) {
    console.warn('[clips] Écran à filmer introuvable', error)
    return null
  }
}

function createClipWindow(): BrowserWindow {
  const window = new BrowserWindow({
    show: false,
    skipTaskbar: true,
    title: 'Gamer Room · Clips',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      partition: PARTITION,
      // Cachée, elle doit quand même filmer sans être ralentie
      backgroundThrottling: false
    }
  })
  ready = false
  window.webContents.once('did-finish-load', () => {
    ready = true
    for (const command of pending) deliver(window, command)
    pending = []
  })
  window.on('closed', () => {
    if (clipWindow === window) {
      clipWindow = null
      ready = false
      pending = []
    }
  })
  watchRenderer(window, 'clips')
  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    void window.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#clips`)
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'clips' })
  }
  return window
}

function deliver(window: BrowserWindow, command: ClipCommand): void {
  if (command.kind === 'start') {
    // Chromium ne laisse capturer l'écran qu'« à la demande de quelqu'un » : ce petit script vide, lancé comme
    // un geste du joueur (2e argument), en tient lieu. C'est bien le joueur qui a allumé les clips.
    void window.webContents.executeJavaScript('void 0', true).catch(() => {})
  }
  window.webContents.send(IPC.clipCommand, command)
}

/** Donne un ordre à la fenêtre qui filme (créée si besoin, sauf pour « stop »). */
export function sendClipCommand(command: ClipCommand): void {
  if (command.kind === 'stop') {
    closeClipWindow()
    return
  }
  if (!clipWindow || clipWindow.isDestroyed()) {
    // (rien à geler ni à enregistrer si elle n'existe pas)
    if (command.kind !== 'start') return
    clipWindow = createClipWindow()
  }
  if (ready) deliver(clipWindow, command)
  else pending.push(command)
}

/** Ferme la fenêtre qui filme : plus rien n'est capturé. */
export function closeClipWindow(): void {
  const window = clipWindow
  clipWindow = null
  ready = false
  pending = []
  if (window && !window.isDestroyed()) window.destroy()
}
