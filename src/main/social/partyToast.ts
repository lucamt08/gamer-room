// La notification de la partie vocale par-dessus le jeu : une petite carte de verre en haut à droite de l'écran
// (« Luca t'invite en partie vocale », « Tom a rejoint la partie vocale »…), comme sur une console.
//
// C'est une petite fenêtre à part, transparente et « toujours au-dessus », qui ne prend JAMAIS la main
// (`focusable: false`, `showInactive`) : le jeu continue, la manette et le clavier restent au jeu. Elle remplace
// la notification de Windows d'avant (qui sortait du jeu quand on cliquait dessus).
// Elle est créée quand il y a quelque chose à dire, puis détruite : rien ne tourne pour rien pendant qu'on joue.
// Un clic dessus ouvre le menu sur le côté, directement sur la partie vocale.
// ⚠️ Comme le menu en jeu : invisible par-dessus un jeu en plein écran EXCLUSIF.

import { app, BrowserWindow, ipcMain, screen } from 'electron'
import { join } from 'node:path'
import { IPC } from '@shared/ipc'
import type { PartyToastContent } from '@shared/types'
import * as wm from '../windowManager'
import { watchRenderer } from '../rendererWatch'
import { getPlayingGame } from '../gameLauncher'
import { onOverlayShown, showOverlay } from '../gameOverlay'

/** Taille de la fenêtre (la carte est dedans, avec de la place pour son ombre). */
const WIDTH = 460
const HEIGHT = 150
/** Temps d'affichage d'un message simple ; une invitation reste tant qu'elle attend une réponse. */
const INFO_MS = 4_500
const INVITE_MS = 35_000
/** Durée de l'animation de sortie (styles.css : .party-toast.leaving). */
const LEAVE_MS = 350

let toast: BrowserWindow | null = null
let ready = false
let content: PartyToastContent | null = null
let hideTimer: NodeJS.Timeout | null = null
let nextId = 1
let ipcReady = false

function createToast(): BrowserWindow {
  const window = new BrowserWindow({
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    hasShadow: false,
    focusable: false, // ne prend jamais la main au jeu
    width: WIDTH,
    height: HEIGHT,
    title: 'Gamer Room · Notification',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      autoplayPolicy: 'no-user-gesture-required' // le petit son de l'invitation, sans clic
    }
  })
  window.setAlwaysOnTop(true, 'screen-saver')
  ready = false
  window.webContents.once('did-finish-load', () => {
    if (toast !== window) return
    ready = true
    if (content) window.webContents.send(IPC.partyToast, content)
    window.showInactive()
  })
  window.on('closed', () => {
    if (toast === window) {
      toast = null
      ready = false
    }
  })
  watchRenderer(window, 'notification')
  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    void window.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#toast`)
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'toast' })
  }
  return window
}

/** En haut à droite de l'écran du jeu (ou de celui où est la souris, hors jeu). */
function place(window: BrowserWindow): void {
  const gameWindow = getPlayingGame()?.gameWindow
  const monitor = gameWindow ? wm.getMonitorRectForWindow(gameWindow) : null
  const display = monitor
    ? screen.getDisplayNearestPoint(
        screen.screenToDipPoint({ x: (monitor.left + monitor.right) / 2, y: (monitor.top + monitor.bottom) / 2 })
      )
    : screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  const area = display.bounds
  window.setBounds({ x: area.x + area.width - WIDTH, y: area.y, width: WIDTH, height: HEIGHT })
}

/** Montre un message par-dessus tout (il remplace celui d'avant). */
export function showPartyToast(text: string, kind: PartyToastContent['kind']): void {
  content = { id: nextId++, text, kind }
  if (hideTimer) clearTimeout(hideTimer)
  hideTimer = setTimeout(() => hidePartyToast(), kind === 'invite' ? INVITE_MS : INFO_MS)
  if (!toast || toast.isDestroyed()) toast = createToast()
  place(toast)
  if (ready) {
    toast.webContents.send(IPC.partyToast, content)
    toast.showInactive()
  }
}

/** Fait partir la notification (animation de sortie, puis la fenêtre est détruite). `onlyInvite` : seulement si c'est une invitation. */
export function hidePartyToast(onlyInvite = false): void {
  if (!content || (onlyInvite && content.kind !== 'invite')) return
  const leaving = content
  content = null
  if (hideTimer) clearTimeout(hideTimer)
  hideTimer = null
  const window = toast
  if (!window || window.isDestroyed()) return
  if (ready) window.webContents.send(IPC.partyToast, { ...leaving, leaving: true })
  setTimeout(() => {
    // (un nouveau message est arrivé entre-temps : la fenêtre ressert)
    if (content || toast !== window) return
    toast = null
    ready = false
    if (!window.isDestroyed()) window.destroy()
  }, LEAVE_MS)
}

/** Branche le clic sur la notification, et la fait partir quand le menu s'ouvre (une seule fois, au démarrage). */
export function initPartyToast(): void {
  if (ipcReady) return
  ipcReady = true
  ipcMain.on(IPC.partyToastClick, (event) => {
    if (!toast || event.sender !== toast.webContents) return
    hidePartyToast()
    void showOverlay('party')
  })
  onOverlayShown(() => hidePartyToast())
}
