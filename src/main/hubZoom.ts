// Passage du hub de la fenêtre au plein écran, et retour, tout en douceur (F11, « Plein écran » du bandeau).
//
// Le problème : une fenêtre qui change de taille d'un coup montre son ancienne image dans un coin et du noir autour,
// le temps que l'interface se redessine à sa nouvelle taille (étagère 3D, fond animé…). On voyait un à-coup.
//
// La solution, comme le rideau des lancements (curtain.ts) : ce moment-là ne se voit jamais. Un « voile »
// transparent, posé sur tout l'écran, dessine un hub qui grandit ; le vrai hub change de taille DESSOUS :
//  1. une photo de l'écran est posée sur le voile, pile à sa place (l'œil ne voit rien changer) ;
//  2. le hub passe d'un coup à sa nouvelle taille (setHubFullscreen, hub.ts), caché par le voile, et le mouvement part ;
//  3. le hub dit qu'il est redessiné (hubResized.ts) : on le photographie, le voile fond l'ancienne image dans la
//     nouvelle pendant que ça bouge ;
//  4. le voile s'efface sur le vrai hub, déjà prêt.
// Le dessin lui-même est dans l'interface : renderer/src/hubZoom/zoom.ts.
//
// Le voile laisse passer la souris, ne prend jamais la main, et n'existe que quand le hub est à l'écran (rien pendant
// une partie). S'il ne peut pas servir (panneau ouvert, lancement…), le hub change de taille d'un coup, comme avant.

import { app, BrowserWindow, screen } from 'electron'
import { join } from 'node:path'
import { IPC } from '@shared/ipc'
import type { HubMark, HubSizeRequest, ZoomBox, ZoomMessage, ZoomWindow } from '@shared/hubZoom'
import * as wm from './windowManager'
import { getHub, isHubFullscreen, onHubVisible, setHubFullscreen, showHubFullscreen } from './hub'
import { getCurtainWindow } from './curtain'
import { isGameRunning } from './gameLauncher'
import { isPanelOpen } from './launcherEmbed'
import { newPaintRequest, onPainted } from './paintAck'

/** Le voile est préparé un peu après l'arrivée du hub (ms), pour ne pas le ralentir. */
const PREPARE_AFTER_MS = 2_500
/**
 * Temps laissé au hub pour se redessiner (ms ; il lui en faut 300 à 600). Large exprès : tant qu'il n'est pas prêt, le voile
 * garde l'ancienne image agrandie. Trop court, on photographiait un hub à moitié dessiné, avec du noir autour.
 */
const REDRAW_MAX_MS = 3_000
/** Temps laissé au voile pour finir (ms) : le redessin ci-dessus, puis les fondus. */
const FINISH_MAX_MS = 5_000

let veil: BrowserWindow | null = null
let veilReady: Promise<unknown> | null = null
let prepareTimer: NodeJS.Timeout | undefined
/** Un passage est en cours ; `wanted` : ce que le joueur a redemandé pendant ce temps (F11 appuyé deux fois). */
let moving = false
let wanted: boolean | null = null

/** À appeler au démarrage : le voile suit le hub (prêt quand il est à l'écran, supprimé quand il se cache). */
export function startHubZoom(): void {
  onHubVisible((visible) => {
    clearTimeout(prepareTimer)
    if (visible) prepareTimer = setTimeout(() => getVeil(), PREPARE_AFTER_MS)
    else if (!moving) veil?.destroy()
  })
}

/** F11, « Plein écran » du bandeau : passe du plein écran à la fenêtre, ou l'inverse. */
export function toggleHubFullscreen(): Promise<void> {
  const hub = getHub()
  return hub ? switchHubFullscreen(!(wanted ?? isHubFullscreen(hub))) : Promise.resolve()
}

/** Bouton Xbox / PS hors partie : le hub en plein écran, devant tout (en douceur s'il est déjà sous les yeux du joueur). */
export function openHubFullscreen(): void {
  const hub = getHub()
  if (hub && hub.isFocused() && canZoom(hub)) void switchHubFullscreen(true)
  else showHubFullscreen()
}

/** Met le hub en plein écran (ou en fenêtre), avec le mouvement si c'est possible. */
export async function switchHubFullscreen(on: boolean): Promise<void> {
  if (moving) {
    wanted = on
    return
  }
  const hub = getHub()
  if (!hub || on === isHubFullscreen(hub)) return
  if (!canZoom(hub)) return setHubFullscreen(hub, on)
  moving = true
  try {
    await zoom(hub, on)
  } catch (error) {
    console.warn('[plein écran] Passage en douceur impossible', error)
    veil?.destroy() // (jamais une photo qui resterait posée sur l'écran)
    if (!hub.isDestroyed()) setHubFullscreen(hub, on)
  } finally {
    moving = false
    const next = wanted
    wanted = null
    if (next !== null) void switchHubFullscreen(next)
  }
}

/** Le hub est-il tout seul à l'écran ? (Fenêtre d'un autre programme posée dessus, rideau… : pas de mouvement.) */
function canZoom(hub: BrowserWindow): boolean {
  return hub.isVisible() && !hub.isMinimized() && !isPanelOpen() && !isGameRunning() && getCurtainWindow() === null
}

async function zoom(hub: BrowserWindow, on: boolean): Promise<void> {
  const hwnd = hwndOf(hub)
  const monitor = wm.getMonitorRectForWindow(hwnd)
  if (!monitor) return setHubFullscreen(hub, on)
  const window = getVeil()
  await veilReady
  // Le voile sur l'écran du hub, au-dessus de tout, encore vide (rien ne se voit)
  window.setBounds(screen.getDisplayMatching(hub.getBounds()).bounds)
  window.showInactive()
  wm.setTopmost(hwndOf(window), true)

  const start = Date.now()
  const photo = wm.captureScreenRect(monitor)
  const photographed = Date.now()
  if (!photo) throw new Error("photo de l'écran impossible") // pas-a-traduire (journal)
  const covered = newPaintRequest(1_000)
  send(window, { step: 'cover', id: covered.id, toFullscreen: on, photo, window: on ? windowShape(hwnd, monitor) : null })
  // (en même temps : où sont la carte et les infos du jeu, avant de changer de taille)
  const [marksBefore] = await Promise.all([redrawn(hub, 200), covered.done])
  const veiled = Date.now()

  // Dessous, d'un coup : le hub prend sa nouvelle taille (sans l'animation de Windows, qu'on photographierait en route)
  wm.disableWindowAnimations(hwnd)
  const before = on ? windowShape(hwnd, monitor) : null
  setHubFullscreen(hub, on)
  const finished = newPaintRequest(FINISH_MAX_MS)
  send(window, { step: 'go', id: finished.id, window: before ?? windowShape(hwnd, monitor), marks: marksBefore })

  const resized = Date.now()
  const marks = await redrawn(hub, REDRAW_MAX_MS)
  const ready = Date.now()
  const arrival = await wm.captureWindowInBackground(hwnd)
  if (!arrival) throw new Error('photo du hub impossible') // pas-a-traduire (journal)
  send(window, { step: 'arrival', photo: arrival, at: boxIn(wm.getWindowScreenRect(hwnd), monitor), marks })
  if (!app.isPackaged) {
    console.log(
      `[plein écran] ${on ? 'fenêtre → plein écran' : 'plein écran → fenêtre'} : photo ${photographed - start} ms, voile posé ${veiled - photographed} ms, ` +
        `changement de taille ${resized - veiled} ms, hub redessiné ${ready - resized} ms, sa photo ${Date.now() - ready} ms`
    )
  }
  await finished.done
  if (!window.isDestroyed()) window.hide()
}

/** Les repères envoyés par le hub, en attendant que `redrawn` les prenne (par numéro de demande). */
const answers = new Map<number, HubMark[]>()

/** Le hub répond : il est redessiné, sa carte et les infos du jeu sont là. */
export function onHubRedrawn(id: number, marks: HubMark[]): void {
  answers.set(id, marks)
  onPainted(id)
}

/**
 * Attend que l'interface du hub soit redessinée à sa taille actuelle (renderer/src/hubZoom/hubResized.ts), et renvoie ses
 * repères. Aucun (autre page, hub trop lent) : le mouvement se fait quand même, d'après la hauteur seulement.
 */
export async function redrawn(hub: BrowserWindow, maxMs: number): Promise<HubMark[]> {
  const { width, height } = hub.getContentBounds()
  const request = newPaintRequest(maxMs)
  const message: HubSizeRequest = { id: request.id, width, height }
  hub.webContents.send(IPC.hubSize, message)
  await request.done
  const marks = answers.get(request.id) ?? []
  answers.clear()
  return marks
}

/** La fenêtre normale du hub, vue depuis le coin de son écran. */
function windowShape(hwnd: wm.Hwnd, monitor: wm.Rect): ZoomWindow {
  return { frame: boxIn(wm.getVisibleWindowRect(hwnd), monitor), client: boxIn(wm.getClientScreenRect(hwnd), monitor) }
}

function boxIn(rect: wm.Rect, monitor: wm.Rect): ZoomBox {
  return { x: rect.left - monitor.left, y: rect.top - monitor.top, width: rect.right - rect.left, height: rect.bottom - rect.top }
}

function send(window: BrowserWindow, message: ZoomMessage): void {
  window.webContents.send(IPC.hubZoom, message)
}

function hwndOf(window: BrowserWindow): wm.Hwnd {
  return wm.hwndFromBuffer(window.getNativeWindowHandle())
}

/** Le voile (créé s'il n'existe pas encore). */
function getVeil(): BrowserWindow {
  if (veil && !veil.isDestroyed()) return veil
  const window = new BrowserWindow({
    show: false,
    frame: false,
    thickFrame: false, // (comme le rideau : sinon une ligne d'1 pixel en haut)
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    focusable: false, // ne prend jamais la main
    skipTaskbar: true,
    hasShadow: false,
    title: 'Gamer Room — plein écran', // pas-a-traduire
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false // il doit dessiner dès qu'on l'affiche
    }
  })
  window.setIgnoreMouseEvents(true)
  // En développement : la fluidité de chaque passage, mesurée par le voile, dans le journal
  if (!app.isPackaged) window.webContents.on('console-message', (event) => console.log(`[plein écran] ${event.message}`))
  wm.removeWindowDecorations(hwndOf(window))
  wm.disableWindowAnimations(hwndOf(window))
  window.on('closed', () => {
    if (veil === window) veil = null
  })
  veilReady =
    !app.isPackaged && process.env['ELECTRON_RENDERER_URL']
      ? window.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/zoom.html`)
      : window.loadFile(join(__dirname, '../renderer/zoom.html'))
  veilReady.catch((error) => console.warn('[plein écran] Page du voile illisible', error))
  veil = window
  return window
}
