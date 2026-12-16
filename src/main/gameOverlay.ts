// Menu en jeu : un panneau sur le côté droit de l'écran, par-dessus le jeu.
// Il s'ouvre avec un appui long sur le bouton Guide / PS (voir guideButton.ts).
// Le même menu s'ouvre par-dessus le hub (appui long hors jeu, ou tuile « Partie vocale » du hub) : il n'a
// alors que la partie vocale et le son, et rend la main au hub en se fermant.
//
// C'est une 2e fenêtre Electron, transparente, sans bordure et « toujours au-dessus », qui couvre
// l'écran du jeu : à gauche le jeu reste visible (assombri), à droite le menu. Elle charge la même
// interface que le hub, avec « #overlay » à la fin de l'adresse (voir renderer/src/main.tsx).
//
// ⚠️ Ça marche avec le plein écran fenêtré sans bordure (ce que Gamer Room force).
//    Un jeu en plein écran EXCLUSIF passe au-dessus de tout : le menu ne peut pas s'afficher par-dessus.
//
// La fenêtre n'est créée qu'une fois puis gardée cachée : la réafficher est instantané.

import { app, BrowserWindow, desktopCapturer, ipcMain, screen, type Display } from 'electron'
import { join } from 'node:path'
import { IPC } from '@shared/ipc'
import type { OverlayAction, OverlayInfo, OverlayView } from '@shared/types'
import * as wm from './windowManager'
import { bringHubToFront, getHub } from './hub'
import { watchRenderer } from './rendererWatch'
import { newPaintRequest } from './paintAck'
import { getPlayingGame, isGameRunning, quitGameFromMenu, setGamePaused } from './gameLauncher'

let overlay: BrowserWindow | null = null
/** La fenêtre a fini de charger l'interface ? (avant, on ne peut pas lui envoyer de message) */
let ready = false
/** Infos à envoyer dès que l'interface du menu est chargée (première ouverture). */
let pendingInfo: OverlayInfo | null = null
/** Heure d'ouverture du menu (voir BLUR_GRACE). */
let openedAt = 0
/** Juste après l'ouverture, le menu reprend la main s'il la perd, au lieu de se fermer (ms). */
const BLUR_GRACE = 1500
/** Délai avant de figer le jeu : il a le temps de réagir à la perte de la main (pause, son coupé…) (ms). */
const PAUSE_DELAY = 300

function createOverlay(): BrowserWindow {
  const window = new BrowserWindow({
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true, // pas d'icône dans la barre des tâches
    hasShadow: false,
    title: 'Gamer Room — menu',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false // le menu doit réagir tout de suite, même juste après avoir été caché
    }
  })
  // Au-dessus du jeu (niveau le plus haut que Windows accepte pour une fenêtre normale)
  window.setAlwaysOnTop(true, 'screen-saver')

  window.webContents.once('did-finish-load', () => {
    ready = true
    if (pendingInfo) window.webContents.send(IPC.overlayOpened, pendingInfo)
    pendingInfo = null
  })
  // Le menu perd le focus (Alt+Tab, clic ailleurs…) : on le ferme.
  // Sauf si c'est Gamer Room qui a pris la main : le hub reste derrière le jeu pendant la partie
  // (voir gameLauncher.ts), et Windows le réactive quand le jeu se réduit. Le menu reprend alors la main.
  // Pareil juste après l'ouverture (1,5 s) : le jeu ou Steam peuvent reprendre la main en réagissant au
  // bouton PS (le menu se refermait au moment où on relâchait le bouton).
  window.on('blur', () => {
    setTimeout(() => {
      if (!isOverlayOpen()) return
      const focused = BrowserWindow.getFocusedWindow()
      if (focused === window) return
      const foreground = wm.getForegroundWindow()
      const who = foreground ? wm.getWindowInfo(foreground) : null
      const justOpened = Date.now() - openedAt < BLUR_GRACE
      console.log(
        `[menu en jeu] Perd la main au profit de « ${focused ? 'Gamer Room' : (who?.title ?? '?')} »` +
          `${who ? ` (pid ${who.pid})` : ''}${justOpened ? ' : on la reprend' : ''}`
      )
      if (focused || justOpened) {
        wm.bringToFront(wm.hwndFromBuffer(window.getNativeWindowHandle()))
        window.focus()
      } else {
        hideOverlay(false)
      }
    }, 100)
  })
  window.on('closed', () => {
    overlay = null
    ready = false
  })
  watchRenderer(window, 'menu en jeu')

  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    window.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#overlay`)
  } else {
    window.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'overlay' })
  }
  overlay = window
  return window
}

export function isOverlayOpen(): boolean {
  return !!overlay && !overlay.isDestroyed() && overlay.isVisible()
}

/** Envoie un message à l'interface du menu (ex. l'état de la partie vocale). Ignoré si elle n'est pas chargée. */
export function sendToOverlay(channel: string, payload: unknown): void {
  if (overlay && !overlay.isDestroyed() && ready) overlay.webContents.send(channel, payload)
}

const shownListeners: (() => void)[] = []

/** Prévient chaque fois que le menu s'ouvre (la notification de la partie vocale s'en va, voir social/partyToast.ts). */
export function onOverlayShown(listener: () => void): void {
  shownListeners.push(listener)
}

/**
 * Capture de l'écran où se trouve le jeu (sa dernière image), en JPEG. null si la capture échoue.
 * Prise AVANT d'ouvrir le menu : ensuite, certains jeux deviennent noirs ou se réduisent (Hades II).
 */
async function captureScreen(display: Display): Promise<string | null> {
  try {
    const size = {
      width: Math.round(display.size.width * display.scaleFactor),
      height: Math.round(display.size.height * display.scaleFactor)
    }
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: size })
    const source = sources.find((s) => s.display_id === String(display.id)) ?? sources[0]
    if (!source || source.thumbnail.isEmpty()) return null
    return `data:image/jpeg;base64,${source.thumbnail.toJPEG(85).toString('base64')}`
  } catch (error) {
    console.warn('[menu en jeu] Capture de l\'écran impossible', error)
    return null
  }
}

/** Le menu est en train de s'ouvrir (capture en cours) : on ignore un 2e appui. */
let opening = false

/** Le menu ouvert est celui d'une partie (sinon : menu du hub, seulement la partie vocale et le son). */
let inGameMode = true
/** Un jeu tournait-il à l'ouverture du menu ? (s'il se lance ou se ferme ensuite, le menu se ferme) */
let openedWhileRunning = false

/**
 * Ouvre le menu : par-dessus le jeu en cours, ou par-dessus le hub (la partie vocale, le volume et la sortie du
 * son). `view` : la page à montrer tout de suite ('party' = la partie vocale). Ne fait rien pendant un lancement
 * (écran de chargement).
 */
export async function showOverlay(view?: OverlayView): Promise<void> {
  if (isOverlayOpen() || opening) return
  // Le hub est devant (hors jeu, ou ouvert par un appui court pendant la partie, jeu figé derrière) : c'est le
  // menu du hub, même si un jeu tourne. Il ne touche pas au jeu et rend la main au hub en se fermant.
  const hub = getHub()
  const overHub = !!hub && hub.isVisible() && !hub.isMinimized() && hub.isFocused()
  const playing = overHub ? null : getPlayingGame()
  if (!playing && !overHub && isGameRunning()) return
  opening = true

  // On couvre l'écran où se trouve le jeu (Windows compte en pixels réels, Electron en pixels « logiques »).
  // Par-dessus le hub : son écran. Sinon (Gamer Room près de l'horloge) : l'écran où est la souris.
  const monitor = playing?.gameWindow ? wm.getMonitorRectForWindow(playing.gameWindow) : null
  const display = monitor
    ? screen.getDisplayNearestPoint(
        screen.screenToDipPoint({ x: (monitor.left + monitor.right) / 2, y: (monitor.top + monitor.bottom) / 2 })
      )
    : playing
      ? screen.getPrimaryDisplay()
      : overHub
        ? screen.getDisplayMatching(hub.getBounds())
        : screen.getDisplayNearestPoint(screen.getCursorScreenPoint())

  // La dernière image du jeu, prise avant que le menu lui prenne la main (hors jeu : rien à photographier,
  // le hub reste visible derrière le menu)
  const background = playing ? await captureScreen(display) : null
  opening = false
  if (playing && !getPlayingGame()) return // jeu fermé pendant la capture
  if (!playing && !overHub && isGameRunning()) return // un jeu s'est lancé pendant ce temps
  inGameMode = !!playing
  openedWhileRunning = isGameRunning()

  const window = overlay && !overlay.isDestroyed() ? overlay : createOverlay()
  window.setBounds(display.bounds)

  // La fenêtre apparaît INVISIBLE (opacité 0) : quand une fenêtre cachée réapparaît, Windows remontre d'abord sa
  // dernière image, ici l'ancien menu (autre jeu, autre choix sélectionné). On voyait le menu s'afficher, disparaître,
  // puis revenir. Elle ne devient visible qu'une fois le nouveau menu dessiné (paintAck.ts), et son animation
  // d'arrivée démarre à ce moment-là.
  window.setOpacity(0)
  const painted = newPaintRequest(1_000)
  const info: OverlayInfo = {
    game: playing?.game,
    startedAt: playing?.startedAt,
    background: background ?? undefined,
    paintId: painted.id,
    view
  }

  openedAt = Date.now()
  window.show()
  window.setAlwaysOnTop(true, 'screen-saver')
  // Le jeu a le focus : on le lui prend (astuce de windowManager), pour que la manette et le clavier
  // pilotent le menu (et que la plupart des jeux se mettent en pause ou ignorent la manette)
  wm.bringToFront(wm.hwndFromBuffer(window.getNativeWindowHandle()))
  window.focus()
  // (envoyé une fois la fenêtre affichée : cachée, elle ne dessinerait rien et ne pourrait pas confirmer)
  if (ready) window.webContents.send(IPC.overlayOpened, info)
  else pendingInfo = info
  for (const listener of shownListeners) listener()
  await painted.done
  if (!window.isDestroyed() && window.isVisible()) window.setOpacity(1)
  // Le jeu est figé tant que le menu est ouvert : la manette ne pilote que le menu (voir setGamePaused).
  // Un court délai d'abord, pour qu'il ait le temps de réagir à la perte de la main.
  if (!playing) return // par-dessus le hub : rien à figer
  setTimeout(() => {
    if (isOverlayOpen()) setGamePaused(true)
  }, PAUSE_DELAY)
}

/** Le jeu se lance ou se ferme : le menu ouvert ne correspond plus à la situation, on le ferme. */
export function closeOverlayOnStateChange(running: boolean): void {
  if (running === openedWhileRunning) return
  hideOverlay(false)
}

/** Ferme le menu. `refocusGame` : redonner le focus au jeu (sinon on laisse Windows faire). */
export function hideOverlay(refocusGame = true): void {
  if (!isOverlayOpen()) return
  // (menu du hub ouvert pendant une partie, hub devant : le jeu reste figé derrière, voir openHubDuringGame)
  if (inGameMode) setGamePaused(false) // le jeu repart
  overlay!.hide()
  const playing = inGameMode ? getPlayingGame() : null
  if (refocusGame && playing?.gameWindow && wm.windowExists(playing.gameWindow)) wm.bringToFront(playing.gameWindow)
  // Menu du hub : la main revient au hub (sinon la manette ne marche plus : une page sans le focus
  // ne reçoit pas la manette, il fallait cliquer dessus à la souris). Seulement s'il est affiché.
  if (!inGameMode && getHub()?.isVisible()) bringHubToFront()
}

export function toggleOverlay(view?: OverlayView): void {
  if (isOverlayOpen()) hideOverlay()
  else void showOverlay(view)
}

/** Branche les choix du menu. Seule la fenêtre du menu a le droit de les envoyer. */
export function registerOverlayIpc(): void {
  // « Partie vocale » du hub (tuile des étages, carte en haut à droite) : le menu s'ouvre directement dessus
  ipcMain.handle(IPC.overlayOpenParty, () => showOverlay('party'))
  ipcMain.handle(IPC.overlayAction, (event, action: OverlayAction) => {
    if (!overlay || event.sender !== overlay.webContents) return
    console.log(`[menu en jeu] Choix : ${action}`)
    if (!inGameMode && action !== 'resume') return // (menu du hub : pas de jeu à remettre en plein écran ni à quitter)
    const playing = getPlayingGame()
    switch (action) {
      case 'resume':
        hideOverlay()
        break
      case 'fullscreen':
        // Le jeu a remis sa bordure ou changé de taille : on réapplique le plein écran sans bordure
        hideOverlay(false)
        if (playing?.gameWindow) void wm.makeBorderlessFullscreen(playing.gameWindow)
        break
      case 'quit':
        // L'écran « Retour à Gamer Room… » apparaît, puis le jeu est fermé derrière comme avec sa croix
        // (voir quitGameFromMenu dans gameLauncher.ts : jamais le bureau, et le jeu revient devant s'il
        // demande « Voulez-vous vraiment quitter ? »)
        hideOverlay(false)
        quitGameFromMenu()
        break
    }
  })
}
