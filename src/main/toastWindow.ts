// La notification par-dessus un jeu (ou un autre programme) : une petite carte de verre en haut à droite de l'écran, comme sur
// une console. Elle sert à la partie vocale (social/partyToast.ts) et aux jeux qui finissent de s'installer
// (downloads/installedNotice.ts) ; dans le hub, les mêmes nouvelles sont montrées par le hub lui-même.
//
// C'est une petite fenêtre à part, transparente et « toujours au-dessus », qui ne prend JAMAIS la main (`focusable: false`,
// `showInactive`) : le jeu continue, la manette et le clavier restent au jeu.
// Elle est créée quand il y a quelque chose à dire, puis détruite : rien ne tourne pour rien pendant qu'on joue.
// Une seule carte à la fois. La partie vocale passe devant ; un jeu installé attend son tour.
// ⚠️ Comme le menu en jeu : invisible par-dessus un jeu en plein écran EXCLUSIF.

import { app, BrowserWindow, ipcMain, screen } from 'electron'
import { join } from 'node:path'
import { IPC } from '@shared/ipc'
import type { ToastContent } from '@shared/types'
import * as wm from './windowManager'
import { watchRenderer } from './rendererWatch'
import { getPlayingGame } from './gameLauncher'

/** Taille de la fenêtre (la carte est dedans, avec de la place pour son ombre). */
const WIDTH = 460
const HEIGHT = 150
/** Durée de l'animation de sortie (styles.css : .party-toast.leaving). */
const LEAVE_MS = 350
/** Temps laissé à la page pour s'ouvrir, au plus (ms). Passé ce temps, la carte est abandonnée, pour laisser la suivante passer. */
const LOAD_MAX_MS = 10_000

/** Ce qu'on demande de montrer (sans le numéro : il est donné ici). */
type NewToast = ToastContent extends infer T ? (T extends ToastContent ? Omit<T, 'id' | 'leaving'> : never) : never

interface Toast {
  content: ToastContent
  /** Temps d'affichage (ms) */
  ms: number
  onClick: () => void
}

let window: BrowserWindow | null = null
/** La page est là ET elle écoute (IPC.toastReady). « La page est chargée » ne suffit pas : la carte partait parfois trop tôt. */
let ready = false
let current: Toast | null = null
/** Les cartes qui attendent leur tour */
const waiting: Toast[] = []
let hideTimer: NodeJS.Timeout | null = null
let nextId = 1

function create(): BrowserWindow {
  const created = new BrowserWindow({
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
  created.setAlwaysOnTop(true, 'screen-saver')
  created.setContentProtection(true) // pas sur la photo du jeu (gamePhoto.ts) : elle y resterait, une fois partie de l'écran
  ready = false
  created.on('closed', () => {
    if (window === created) {
      window = null
      ready = false
    }
  })
  watchRenderer(created, 'notification')
  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    void created.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#toast`)
  } else {
    void created.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'toast' })
  }
  return created
}

/** En haut à droite de l'écran du jeu (ou de celui où est la souris, hors jeu). */
function place(target: BrowserWindow): void {
  const gameWindow = getPlayingGame()?.gameWindow
  const monitor = gameWindow ? wm.getMonitorRectForWindow(gameWindow) : null
  const display = monitor
    ? screen.getDisplayNearestPoint(
        screen.screenToDipPoint({ x: (monitor.left + monitor.right) / 2, y: (monitor.top + monitor.bottom) / 2 })
      )
    : screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  const area = display.bounds
  target.setBounds({ x: area.x + area.width - WIDTH, y: area.y, width: WIDTH, height: HEIGHT })
}

function display(toast: Toast): void {
  current = toast
  hideIn(toast.ms + LOAD_MAX_MS)
  if (!window || window.isDestroyed()) window = create()
  place(window)
  if (ready) sendCard(window, toast)
}

/** La page écoute : la carte arrive, et son temps d'affichage commence. */
function sendCard(target: BrowserWindow, toast: Toast): void {
  target.webContents.send(IPC.toast, toast.content)
  target.showInactive()
  hideIn(toast.ms)
}

function hideIn(ms: number): void {
  if (hideTimer) clearTimeout(hideTimer)
  hideTimer = setTimeout(() => hideToast(), ms)
}

/**
 * Montre une carte pendant `ms`. `queue` : elle attend que celle qui est à l'écran soit partie (sinon elle la remplace).
 */
export function showToast(content: NewToast, ms: number, options: { queue?: boolean; onClick: () => void }): void {
  const toast: Toast = { content: { ...content, id: nextId++ } as ToastContent, ms, onClick: options.onClick }
  if (current && options.queue) waiting.push(toast)
  else display(toast)
}

/** Fait partir la carte à l'écran (animation de sortie), puis montre la suivante, ou détruit la fenêtre. `only` : seulement elle. */
export function hideToast(only?: (content: ToastContent) => boolean): void {
  if (!current || (only && !only(current.content))) return
  const leaving = current.content
  current = null
  if (hideTimer) clearTimeout(hideTimer)
  hideTimer = null
  const target = window
  if (target && !target.isDestroyed() && ready) target.webContents.send(IPC.toast, { ...leaving, leaving: true })
  setTimeout(() => {
    if (current) return // (une nouvelle carte est arrivée entre-temps : la fenêtre ressert)
    const next = waiting.shift()
    if (next) return display(next)
    if (window !== target) return
    window = null
    ready = false
    if (target && !target.isDestroyed()) target.destroy()
  }, LEAVE_MS)
}

let ipcReady = false

/** Branche la page de la notification : « j'écoute », et le clic sur la carte (une seule fois, au démarrage). */
export function initToastWindow(): void {
  if (ipcReady) return
  ipcReady = true
  ipcMain.on(IPC.toastReady, (event) => {
    if (!window || event.sender !== window.webContents) return
    ready = true
    if (current) sendCard(window, current)
  })
  ipcMain.on(IPC.toastClick, (event) => {
    if (!window || event.sender !== window.webContents || !current) return
    const { onClick } = current
    hideToast()
    onClick()
  })
}
