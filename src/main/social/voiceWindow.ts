// La fenêtre CACHÉE de la partie vocale : c'est elle qui prend le micro, envoie notre voix aux autres membres et
// joue la leur (WebRTC, renderer/src/voice/voiceEngine.ts). Le main ne sait pas faire ça : seul Chromium (une page)
// a le micro et WebRTC.
// Comme le lecteur des radios (radio.ts), elle ne dépend pas du hub : la partie continue quand on ferme le menu,
// pendant qu'on joue, et même si le hub est fermé puis recréé.
// Elle n'existe que pendant une partie vocale (créée à la première connexion, fermée quand on la quitte).

import { app, BrowserWindow, ipcMain, session } from 'electron'
import { join } from 'node:path'
import { IPC } from '@shared/ipc'
import type { VoiceCommand, VoiceEvent } from '@shared/types'
import { watchRenderer } from '../rendererWatch'

/** Partition (cookies, autorisations) à part : c'est la seule où le micro est autorisé. */
const PARTITION = 'voice'

let voiceWindow: BrowserWindow | null = null
let ready = false
/** Ordres donnés avant que la page soit chargée : envoyés dès qu'elle l'est. */
let pending: VoiceCommand[] = []
let onEvent: (event: VoiceEvent) => void = () => {}
let ipcReady = false

/** Branche les nouvelles de la fenêtre de la voix (une seule fois, au démarrage). */
export function initVoiceWindow(listener: (event: VoiceEvent) => void): void {
  onEvent = listener
  if (ipcReady) return
  ipcReady = true
  ipcMain.on(IPC.voiceEvent, (event, payload: VoiceEvent) => {
    // Seulement la fenêtre de la voix a le droit de parler sur ce canal
    if (!voiceWindow || event.sender !== voiceWindow.webContents) return
    onEvent(payload)
  })
  // Micro : autorisé SEULEMENT dans la partition de la voix (aucune autre fenêtre de Gamer Room ne l'a)
  const voiceSession = session.fromPartition(PARTITION)
  voiceSession.setPermissionRequestHandler((_contents, permission, callback) => callback(permission === 'media'))
  voiceSession.setPermissionCheckHandler((_contents, permission) => permission === 'media')
}

function createVoiceWindow(): BrowserWindow {
  const window = new BrowserWindow({
    show: false,
    skipTaskbar: true,
    title: 'Gamer Room · Vocal', // pas-a-traduire (fenêtre cachée)
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      partition: PARTITION,
      // Cachée, elle doit quand même envoyer et jouer le son sans être ralentie, et sans attendre un clic
      backgroundThrottling: false,
      autoplayPolicy: 'no-user-gesture-required'
    }
  })
  ready = false
  window.webContents.once('did-finish-load', () => {
    ready = true
    for (const command of pending) window.webContents.send(IPC.voiceCommand, command)
    pending = []
  })
  window.on('closed', () => {
    if (voiceWindow === window) {
      voiceWindow = null
      ready = false
      pending = []
    }
  })
  watchRenderer(window, 'vocal')
  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    void window.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#voice`)
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'voice' })
  }
  return window
}

/** Donne un ordre à la fenêtre de la voix (créée si besoin, sauf pour « stop »). */
export function sendVoiceCommand(command: VoiceCommand): void {
  if (command.kind === 'stop') {
    closeVoiceWindow()
    return
  }
  if (!voiceWindow || voiceWindow.isDestroyed()) voiceWindow = createVoiceWindow()
  if (ready) voiceWindow.webContents.send(IPC.voiceCommand, command)
  else pending.push(command)
}

/** Ferme la fenêtre de la voix : micro relâché, connexion coupée. */
export function closeVoiceWindow(): void {
  const window = voiceWindow
  voiceWindow = null
  ready = false
  pending = []
  if (window && !window.isDestroyed()) window.destroy()
}
