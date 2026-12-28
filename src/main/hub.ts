// La fenêtre du hub (l'interface de Gamer Room).
//
// Quand l'option « Compter le temps de jeu en dehors de l'appli » est activée, fermer le hub
// DÉTRUIT sa fenêtre (pour libérer la mémoire) mais Gamer Room continue de tourner près de l'horloge.
// La fenêtre est recréée quand on rouvre le hub. C'est pourquoi les autres modules ne gardent jamais
// la fenêtre de côté : ils la demandent à getHub() au moment où ils en ont besoin.

import { app, BrowserWindow, screen, shell } from 'electron'
import { join } from 'node:path'
import { getSettings } from './settings'
import { paletteOf } from '@shared/palettes'
import * as wm from './windowManager'
import { watchRenderer } from './rendererWatch'
import { listenForFlashes } from './summonedWindows'

let hub: BrowserWindow | null = null

/** La fenêtre du hub, ou null si elle est fermée (Gamer Room tourne alors en arrière-plan). */
export function getHub(): BrowserWindow | null {
  return hub && !hub.isDestroyed() ? hub : null
}

const closedListeners: (() => void)[] = []

/** Prévient quand la fenêtre du hub est fermée (sa croix). */
export function onHubClosed(listener: () => void): void {
  closedListeners.push(listener)
}

const visibleListeners: ((visible: boolean) => void)[] = []

/** Prévient quand le hub apparaît à l'écran, et quand il se cache (partie en cours) ou se ferme. */
export function onHubVisible(listener: (visible: boolean) => void): void {
  visibleListeners.push(listener)
}

/** Envoie un message à l'interface (ignoré si le hub est fermé). */
export function sendToHub(channel: string, payload: unknown): void {
  getHub()?.webContents.send(channel, payload)
}

/**
 * Crée la fenêtre du hub. Elle s'affiche toute seule une fois prête.
 * `fullscreen` : forcer le plein écran (bouton Guide / PS), sinon on suit le paramètre « Démarrer en plein écran ».
 */
export function createHub(fullscreen = false): BrowserWindow {
  const startFullscreen = fullscreen || getSettings().startFullscreen
  const window = new BrowserWindow({
    width: 1400,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    // Cachée tant que sa première image n'est pas dessinée (voir ready-to-show)
    show: false,
    backgroundColor: paletteOf(getSettings()).background,
    autoHideMenuBar: true,
    title: 'Gamer Room',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      // Sécurité Electron de base :
      contextIsolation: true, // l'interface ne voit pas les objets du preload directement
      nodeIntegration: false, // l'interface n'a PAS accès à Node.js
      sandbox: true,
      // Les bandes-annonces de la fiche d'un jeu démarrent AVEC le son (Chromium l'interdit sinon sans clic)
      autoplayPolicy: 'no-user-gesture-required'
    }
  })

  // Plein écran TOUT DE SUITE, fenêtre encore cachée et interface pas encore chargée : sa toute première image
  // est dessinée à la taille de l'écran. Fait seulement à l'affichage (ready-to-show), on voyait l'ancienne
  // image en 1400 × 860 dans le coin en haut à gauche, le reste noir, le temps que l'interface se redessine en grand.
  if (startFullscreen) setHubFullscreen(window, true)

  window.once('ready-to-show', () => {
    window.show()
    if (fullscreen) wm.bringToFront(wm.hwndFromBuffer(window.getNativeWindowHandle()))
  })

  // Les liens externes (ex. site SteamGridDB) s'ouvrent dans le navigateur, pas dans le hub
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url)
    return { action: 'deny' }
  })

  // En développement, electron-vite fournit une adresse locale avec rechargement à chaud
  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    window.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    window.loadFile(join(__dirname, '../renderer/index.html'))
  }

  // Le hub en plein écran a changé de taille (écran changé…) : on lui redonne celle de l'écran (keepHubFullSize)
  // (Juste après, pas pendant : changer la taille d'une fenêtre pendant qu'elle change de taille = cascade)
  window.on('resize', () => setImmediate(keepHubFullSize))

  window.on('show', () => visibleListeners.forEach((listener) => listener(true)))
  window.on('hide', () => visibleListeners.forEach((listener) => listener(false)))
  window.on('closed', () => {
    if (hub === window) hub = null
    visibleListeners.forEach((listener) => listener(false))
    closedListeners.forEach((listener) => listener())
  })
  watchRenderer(window, 'hub')
  // Windows prévient le hub quand une fenêtre clignote dans la barre des tâches (voir summonedWindows.ts)
  listenForFlashes(window)
  hub = window
  return window
}

/** Affiche le hub (en le recréant s'il a été fermé) et le met au premier plan. */
export function showHub(): void {
  const window = getHub()
  if (!window) {
    createHub() // il s'affichera tout seul une fois prêt
    return
  }
  if (window.isMinimized()) window.restore()
  window.show()
  window.focus()
}

/**
 * Remet le hub devant les autres fenêtres, sans changer son mode (plein écran ou non).
 * Sert pendant le lancement d'un jeu : un launcher qui s'ouvre passe derrière Gamer Room (voir gameLauncher.ts).
 */
export function bringHubToFront(): void {
  const window = getHub()
  if (!window) return
  if (window.isMinimized()) window.restore()
  window.show()
  // Windows empêche une appli en arrière-plan de prendre le focus : on utilise l'astuce de windowManager
  wm.bringToFront(wm.hwndFromBuffer(window.getNativeWindowHandle()))
  window.focus()
}

/**
 * Plein écran du hub, « fait maison » : la fenêtre perd ses bords (barre de titre, bordure) et prend la taille
 * de son écran. PAS le plein écran d'Electron (setFullScreen) : Chromium raccourcit une fenêtre en plein écran
 * d'1 pixel dès qu'un autre programme prend la main (Steam dans le panneau des fenêtres, un launcher…), quand la
 * barre des tâches est en masquage automatique. Chaque changement de taille de tout l'écran faisait un petit
 * flash noir et un à-coup (docs/decisions/0017-…). Une fenêtre sans bords à la taille de l'écran, elle, ne bouge pas.
 * On retient ses bords et sa place d'avant, pour la remettre en fenêtre normale.
 */
const fullscreenState = new WeakMap<BrowserWindow, { style: number; bounds: Electron.Rectangle; maximized: boolean }>()

/** Le hub est-il en plein écran ? */
export function isHubFullscreen(window: BrowserWindow): boolean {
  return fullscreenState.has(window)
}

/**
 * Met le hub en plein écran (sans bords, à la taille de son écran) ou le remet en fenêtre normale, D'UN COUP.
 * Sous les yeux du joueur, passer par hubZoom.ts (switchHubFullscreen) : même chose, avec le mouvement.
 */
export function setHubFullscreen(window: BrowserWindow, on: boolean): void {
  if (window.isDestroyed() || on === isHubFullscreen(window)) return
  const hwnd = wm.hwndFromBuffer(window.getNativeWindowHandle())
  if (on) {
    const maximized = window.isMaximized()
    const bounds = window.getNormalBounds()
    if (maximized) window.unmaximize() // (sinon Windows garde l'état « agrandie » sous le plein écran)
    if (window.isMinimized()) window.restore()
    const screenRect = wm.getMonitorRectForWindow(hwnd) ?? screenRectOf(window)
    const style = wm.makeOwnWindowBorderless(hwnd, screenRect)
    fullscreenState.set(window, { style, bounds, maximized })
    if (behindAwake) keepBehindHubAwake(true)
  } else {
    const saved = fullscreenState.get(window)!
    fullscreenState.delete(window)
    wm.keepAwakeBehind(hwnd, false) // (AVANT de lui rendre ses bords, voir keepAwakeBehind)
    wm.restoreFramedWindow(hwnd, saved.style)
    window.setBounds(saved.bounds)
    if (saved.maximized) window.maximize()
    if (behindAwake) keepBehindHubAwake(true)
  }
}

/** Les fenêtres derrière le hub doivent-elles rester « réveillées » en ce moment ? */
let behindAwake = false

/**
 * Les fenêtres cachées derrière le hub continuent-elles de se dessiner ? Oui pendant que le panneau des fenêtres
 * (launcherEmbed.ts) en prépare une : Steam ou Epic, caché par le hub, arrêtait sinon de se dessiner, et on le
 * découvrait tout noir ; et endormis, ils ne disent plus rien d'eux (carte « Installer », installCard/).
 * Deux façons de faire, en plein écran et en fenêtre : voir wm.keepAwakeBehind et wm.keepAwakeBehindFramed.
 * ⚠️ Pas plus longtemps que nécessaire : une fenêtre éveillée se croit visible, et Steam y ouvre ses boîtes (voir wakeHidden).
 */
export function keepBehindHubAwake(on: boolean): void {
  behindAwake = on
  const window = getHub()
  if (!window) return
  const hwnd = wm.hwndFromBuffer(window.getNativeWindowHandle())
  const full = isHubFullscreen(window)
  wm.keepAwakeBehindFramed(hwnd, on && !full)
  wm.keepAwakeBehind(hwnd, on && full)
}

/** L'écran du hub, en pixels réels */
function screenRectOf(window: BrowserWindow): wm.Rect {
  const display = screen.getDisplayMatching(window.getBounds())
  const full = screen.dipToScreenRect(null, display.bounds)
  return { left: full.x, top: full.y, right: full.x + full.width, bottom: full.y + full.height }
}

/**
 * Le hub en plein écran doit couvrir l'écran ENTIER, tout le temps (ex. après un changement de résolution ou
 * d'écran). Appelé à chaque changement de premier plan (taskbar.ts) et quand il change de taille.
 */
export function keepHubFullSize(): void {
  const window = getHub()
  if (!window || !window.isVisible() || !isHubFullscreen(window) || window.isMinimized()) return
  const hwnd = wm.hwndFromBuffer(window.getNativeWindowHandle())
  const target = wm.getMonitorRectForWindow(hwnd) ?? screenRectOf(window)
  const now = wm.getWindowScreenRect(hwnd)
  if (now.left === target.left && now.top === target.top && now.right === target.right && now.bottom === target.bottom) return
  // (Pas plus d'une fois toutes les 0,25 s : si quelque chose insistait, on ne se renverrait pas la balle sans fin)
  if (Date.now() - lastFullSizeFix < 250) return
  lastFullSizeFix = Date.now()
  wm.setWindowRect(hwnd, target)
}
let lastFullSizeFix = 0

/**
 * Bouton Guide / PS de la manette : ouvre le hub en plein écran, devant tout le reste
 * (même si Gamer Room était seulement près de l'horloge, ou si un jeu est au premier plan).
 * `underCurtain` : le rideau des transitions couvre déjà l'écran (voir curtain.ts) : pas de « toujours au-dessus »
 * pour le hub, qui passerait sinon par-dessus le rideau et montrerait une vieille image.
 */
export function showHubFullscreen(underCurtain = false): void {
  const window = getHub()
  if (!window) {
    createHub(true)
    return
  }
  if (window.isMinimized()) window.restore()
  // Hub déjà affiché mais derrière le jeu (voir gameLauncher.ts) : Windows refuse de lui donner la main
  // (barre des tâches visible, manette qui ne répond plus). En revanche, il active une fenêtre qui
  // RÉAPPARAÎT : on le cache puis on le réaffiche (invisible pour l'œil, il était derrière le jeu).
  if (window.isVisible() && !window.isFocused()) window.hide()
  // Un jeu au premier plan empêche parfois Windows de nous laisser passer devant : le hub passe
  // « toujours au-dessus » le temps d'apparaître, puis redevient une fenêtre normale.
  // (Directement avec Windows : setAlwaysOnTop d'Electron fait d'autres réglages sur une fenêtre en plein
  // écran, et toutes les fenêtres du PC apparaissaient une fraction de seconde.)
  const hwnd = wm.hwndFromBuffer(window.getNativeWindowHandle())
  if (!underCurtain) {
    wm.setTopmost(hwnd, true)
    setTimeout(() => {
      if (!window.isDestroyed()) wm.setTopmost(hwnd, false)
    }, 800)
  }
  // (Le passage en plein écran se fait d'un coup, avant l'affichage : on ne voit jamais la fenêtre normale)
  setHubFullscreen(window, true)
  window.show()
  // Windows empêche une appli en arrière-plan de prendre le focus : on utilise l'astuce de windowManager
  wm.bringToFront(wm.hwndFromBuffer(window.getNativeWindowHandle()))
  window.focus()
}
