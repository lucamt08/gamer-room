// Le RIDEAU : une fenêtre plein écran qui ne sert qu'aux transitions (hub → jeu, jeu → hub).
//
// Principe (comme les écrans de démarrage de LaunchBox Big Box ou de Playnite) : pendant un changement,
// le rideau couvre TOUT l'écran, au-dessus de tout. Derrière, il peut se passer n'importe quoi (Steam qui
// s'ouvre, un launcher, l'anti-triche, le jeu qui recrée sa fenêtre…) : on ne le voit pas. Le rideau ne se
// lève qu'une fois ce qu'il y a derrière prêt et vérifié, et toujours en FONDU : jamais de fenêtre qui
// apparaît ou disparaît d'un coup, donc jamais de vieille image remontrée par Windows, jamais le bureau.
//
// Trois états :
//  - caché ;
//  - « couvre » : au-dessus de tout, opaque (écran de chargement, « Retour à Gamer Room… ») ;
//  - « fond » : pendant la partie, juste DERRIÈRE le jeu, figé (rien ne se dessine). Si le jeu se ferme ou
//    se réduit, c'est lui qu'on voit (« Retour à Gamer Room… »), jamais le bureau.
//
// Ce que le rideau affiche : voir CurtainApp.tsx (même interface que le hub, adresse « #curtain »).
// Les opérations passent l'une après l'autre (file d'attente) : un fondu n'en croise jamais un autre.

import { app, BrowserWindow, screen } from 'electron'
import { join } from 'node:path'
import { IPC } from '@shared/ipc'
import type { CurtainContent } from '@shared/types'
import * as wm from './windowManager'
import { getHub } from './hub'
import { newPaintRequest } from './paintAck'
import { watchRenderer } from './rendererWatch'

/** Durée d'un fondu (ms). */
const FADE_MS = 220

let curtain: BrowserWindow | null = null
let state: 'hidden' | 'covering' | 'backdrop' = 'hidden'
/** Dernier contenu demandé (renvoyé si l'interface du rideau se recharge). */
let content: CurtainContent | null = null
let queue: Promise<void> = Promise.resolve()
let backdropFocusListener: () => void = () => {}

/** À appeler au démarrage : le rideau est créé tout de suite (caché), pour être prêt au premier lancement. */
export function createCurtain(): void {
  getCurtain()
}

/** Le rideau sert de fond derrière le jeu et Windows lui donne la main (le jeu s'est réduit…). */
export function onBackdropFocused(listener: () => void): void {
  backdropFocusListener = listener
}

function getCurtain(): BrowserWindow {
  if (curtain && !curtain.isDestroyed()) return curtain
  const window = new BrowserWindow({
    show: false,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    hasShadow: false,
    backgroundColor: '#0d0f14', // (même avant d'être dessiné, jamais blanc)
    title: 'Gamer Room',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false // il doit se dessiner tout de suite, même juste après avoir été caché
    }
  })
  window.webContents.on('did-finish-load', () => {
    if (content) window.webContents.send(IPC.curtainContent, content)
  })
  window.on('focus', () => {
    if (state === 'backdrop') backdropFocusListener()
  })
  window.on('closed', () => {
    if (curtain === window) {
      curtain = null
      state = 'hidden'
    }
  })
  watchRenderer(window, 'rideau')
  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    window.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#curtain`)
  } else {
    window.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'curtain' })
  }
  curtain = window
  return window
}

function hwndOf(window: BrowserWindow): wm.Hwnd {
  return wm.hwndFromBuffer(window.getNativeWindowHandle())
}

/** Une opération à la fois (voir l'en-tête). */
function enqueue(operation: () => Promise<void>): Promise<void> {
  const run = queue.then(operation).catch((error: unknown) => console.error('[rideau] Erreur', error))
  queue = run
  return run
}

/** Le rideau couvre l'écran du hub (ou l'écran principal), barre des tâches comprise. */
function fitToScreen(window: BrowserWindow): void {
  const hub = getHub()
  const display = hub ? screen.getDisplayMatching(hub.getBounds()) : screen.getPrimaryDisplay()
  window.setBounds(display.bounds)
}

/** Envoie le contenu au rideau et attend qu'il soit dessiné (voir paintAck.ts). */
function showContent(window: BrowserWindow, next: CurtainContent): Promise<void> {
  const request = newPaintRequest()
  content = { ...next, paintId: request.id }
  window.webContents.send(IPC.curtainContent, content)
  return request.done
}

/** Fondu de l'opacité du rideau de `from` à `to`. */
function fade(window: BrowserWindow, from: number, to: number): Promise<void> {
  return new Promise((resolve) => {
    const start = Date.now()
    window.setOpacity(from)
    const timer = setInterval(() => {
      if (window.isDestroyed()) {
        clearInterval(timer)
        return resolve()
      }
      const t = Math.min(1, (Date.now() - start) / FADE_MS)
      const eased = t * t * (3 - 2 * t) // départ et arrivée en douceur
      window.setOpacity(from + (to - from) * eased)
      if (t >= 1) {
        clearInterval(timer)
        resolve()
      }
    }, 16)
  })
}

/**
 * Le rideau couvre l'écran (fondu), avec ce contenu. Résolu quand il est opaque : ce qu'il y a derrière
 * ne se voit plus. `focus` : il prend aussi la main (écran de chargement : boutons, manette).
 */
export function coverScreen(next: CurtainContent, focus = false): Promise<void> {
  return enqueue(async () => {
    const window = getCurtain()
    const hwnd = hwndOf(window)
    if (state !== 'covering') {
      // Invisible d'abord (opacité 0), au-dessus de tout, avec le bon contenu déjà dessiné… puis le fondu
      window.setOpacity(0)
      fitToScreen(window)
      if (!window.isVisible()) {
        if (focus) window.show()
        else window.showInactive()
      }
      wm.setTopmost(hwnd, true)
      await showContent(window, next)
      await fade(window, 0, 1)
      state = 'covering'
    } else {
      wm.setTopmost(hwnd, true)
      await showContent(window, next)
    }
    if (focus) {
      wm.bringToFront(hwnd)
      window.focus()
    }
  })
}

/**
 * Lève le rideau (fondu). `behind` : fenêtre du jeu, derrière laquelle le rideau reste en fond (figé)
 * pendant la partie. Sans `behind`, il est caché.
 */
export function liftCurtain(behind?: wm.Hwnd | null): Promise<void> {
  return enqueue(async () => {
    const window = curtain
    if (!window || window.isDestroyed() || state === 'hidden') return
    const hwnd = hwndOf(window)
    if (state === 'covering') await fade(window, 1, 0)
    else window.setOpacity(0)
    wm.setTopmost(hwnd, false)
    if (behind && wm.windowExists(behind)) {
      // En fond derrière le jeu : « Retour à Gamer Room… », figé. On le redessine pendant qu'il est invisible,
      // puis il redevient opaque (le jeu le couvre : rien ne change à l'écran)
      wm.placeBehind(hwnd, behind)
      await showContent(window, { mode: 'return', game: content?.game ?? null, still: true })
      window.setOpacity(1)
      state = 'backdrop'
    } else {
      window.hide()
      state = 'hidden'
    }
  })
}

/** Le rideau couvre-t-il l'écran en ce moment (ou va-t-il le faire) ? */
export function isCurtainCovering(): boolean {
  return state === 'covering'
}

/**
 * Pendant un lancement : le rideau reste « toujours au-dessus » (les launchers s'ouvrent derrière) ou
 * non (« Afficher le launcher » : le launcher passe devant, le rideau reste visible derrière lui).
 */
export function setCurtainTopmost(on: boolean): boolean {
  if (!curtain || curtain.isDestroyed() || !curtain.isVisible()) return false
  return wm.setTopmost(hwndOf(curtain), on)
}

/** Le rideau reprend la main (un launcher l'avait prise pendant le lancement). */
export function bringCurtainToFront(): void {
  if (!curtain || curtain.isDestroyed() || !curtain.isVisible()) return
  wm.bringToFront(hwndOf(curtain))
}

/** Envoie un message à l'interface du rideau (état du lancement, avancement d'une mise à jour Steam…). */
export function sendToCurtain(channel: string, payload: unknown): void {
  if (curtain && !curtain.isDestroyed()) curtain.webContents.send(channel, payload)
}

/** La fenêtre du rideau, si elle est affichée (le panneau « fenêtre dans Gamer Room » s'y pose, voir launcherEmbed.ts). */
export function getCurtainWindow(): BrowserWindow | null {
  return curtain && !curtain.isDestroyed() && curtain.isVisible() ? curtain : null
}

/** La fenêtre du rideau (pour reconnaître qu'une fenêtre au premier plan est la nôtre). */
export function curtainHwnd(): wm.Hwnd | null {
  return curtain && !curtain.isDestroyed() ? hwndOf(curtain) : null
}
