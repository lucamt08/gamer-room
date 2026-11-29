// La fenêtre du hub (l'interface de Gamer Room).
//
// Quand l'option « Compter le temps de jeu en dehors de l'appli » est activée, fermer le hub
// DÉTRUIT sa fenêtre (pour libérer la mémoire) mais Gamer Room continue de tourner près de l'horloge.
// La fenêtre est recréée quand on rouvre le hub. C'est pourquoi les autres modules ne gardent jamais
// la fenêtre de côté : ils la demandent à getHub() au moment où ils en ont besoin.

import { app, BrowserWindow, screen, shell } from 'electron'
import { join } from 'node:path'
import { getSettings } from './settings'
import * as wm from './windowManager'
import { watchRenderer } from './rendererWatch'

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
    // Plein écran dès la création : sinon on voit une seconde la fenêtre normale (sa barre en haut)
    // avant qu'elle passe en plein écran
    fullscreen: startFullscreen,
    show: false,
    backgroundColor: '#0d0f14',
    autoHideMenuBar: true,
    title: 'Gamer Room',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      // Sécurité Electron de base :
      contextIsolation: true, // l'interface ne voit pas les objets du preload directement
      nodeIntegration: false, // l'interface n'a PAS accès à Node.js
      sandbox: true
    }
  })

  window.once('ready-to-show', () => {
    if (startFullscreen && !window.isFullScreen()) window.setFullScreen(true)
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

  // Chromium raccourcit parfois le hub d'1 pixel (voir keepHubFullSize) : on lui redonne la taille de l'écran
  // (Juste après, pas pendant : changer la taille d'une fenêtre pendant qu'elle change de taille = cascade)
  window.on('resize', () => setImmediate(keepHubFullSize))

  window.on('closed', () => {
    if (hub === window) hub = null
    closedListeners.forEach((listener) => listener())
  })
  watchRenderer(window, 'hub')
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
 * Le hub en plein écran doit couvrir l'écran ENTIER, tout le temps. Or Chromium (le moteur d'Electron) le
 * raccourcit d'1 pixel en bas dès qu'une autre fenêtre a la main (ex. Steam dans le panneau, launcherEmbed.ts)
 * quand la barre des tâches est en « masquage automatique » : il laisse ce pixel pour qu'on puisse la faire
 * ressortir à la souris. Ça faisait une petite bande en bas de l'écran. On lui redonne aussitôt la taille de
 * l'écran (appelé à chaque changement de premier plan, voir taskbar.ts, et quand il change de taille).
 */
export function keepHubFullSize(): void {
  const window = getHub()
  if (!window || !window.isVisible() || !window.isFullScreen() || window.isMinimized()) return
  const hwnd = wm.hwndFromBuffer(window.getNativeWindowHandle())
  const display = screen.getDisplayMatching(window.getBounds())
  const full = screen.dipToScreenRect(null, display.bounds)
  const target = { left: full.x, top: full.y, right: full.x + full.width, bottom: full.y + full.height }
  const now = wm.getWindowScreenRect(hwnd)
  if (now.left === target.left && now.top === target.top && now.right === target.right && now.bottom === target.bottom) return
  // (Pas plus d'une fois toutes les 0,25 s : si Chromium insistait, on ne se renverrait pas la balle sans fin)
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
  // Fenêtre pas encore en plein écran : on la rend invisible le temps du passage en plein écran,
  // pour ne pas voir la fenêtre normale (et sa barre en haut) pendant une fraction de seconde
  if (!window.isFullScreen()) {
    window.setOpacity(0)
    const reveal = (): void => {
      if (!window.isDestroyed()) window.setOpacity(1)
    }
    window.once('enter-full-screen', () => setTimeout(reveal, 50))
    setTimeout(reveal, 600) // au cas où l'événement n'arrive pas
    window.setFullScreen(true)
  }
  window.show()
  // Windows empêche une appli en arrière-plan de prendre le focus : on utilise l'astuce de windowManager
  wm.bringToFront(wm.hwndFromBuffer(window.getNativeWindowHandle()))
  window.focus()
}
