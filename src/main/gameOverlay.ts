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

import { app, BrowserWindow, desktopCapturer, ipcMain, nativeImage, screen, type Display } from 'electron'
import { join } from 'node:path'
import { IPC } from '@shared/ipc'
import type { OverlayAction, OverlayInfo, OverlayView } from '@shared/types'
import * as wm from './windowManager'
import { bringHubToFront, getHub } from './hub'
import { watchRenderer } from './rendererWatch'
import { newPaintRequest } from './paintAck'
import { getPlayingGame, isGameRunning, quitGameFromMenu, setGamePaused } from './gameLauncher'
import { filmReady } from './film/filmCurtain'
import { clipStatus, freezeClips, resumeClips } from './clips/clips'

let overlay: BrowserWindow | null = null
/** La fenêtre a fini de charger l'interface ? (avant, on ne peut pas lui envoyer de message) */
let ready = false
/** Infos à envoyer dès que l'interface du menu est chargée (première ouverture). */
let pendingInfo: OverlayInfo | null = null
/** Heure d'ouverture du menu (voir BLUR_GRACE). */
let openedAt = 0
/** Juste après l'ouverture, le menu reprend la main s'il la perd, au lieu de se fermer (ms). */
const BLUR_GRACE = 1500
/**
 * Juste après l'ouverture, un choix venu du menu est ignoré (ms) : personne ne choisit aussi vite. C'était un
 * bouton de la manette encore enfoncé (ou resté « enfoncé » dans la mémoire de la page depuis la dernière fois) :
 * le menu s'ouvrait et repartait aussitôt.
 */
const CHOICE_GRACE = 350
/** Fermeture, étape 1 : le panneau sort par la droite et l'ombre s'efface (ms, comme dans styles.css). */
const EXIT_MS = 220
/** Fermeture, étape 2 : la photo du jeu s'efface, le vrai jeu (reparti) apparaît dessous (ms, comme dans styles.css). */
const UNFREEZE_MS = 180
/**
 * Jeu qui s'était RÉDUIT en perdant la main : Windows le rouvre avec sa propre animation (la fenêtre grandit).
 * La photo reste ce temps-là par-dessus, pour la cacher (ms).
 */
const RESTORE_HOLD_MS = 260
/** Le menu joue son animation de sortie (voir hideOverlay) : il est encore à l'écran, mais ne répond plus. */
let closing = false
let closeTimers: NodeJS.Timeout[] = []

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
  // Windows n'anime pas son apparition ni sa disparition : c'est NOTRE animation qui joue (le panneau glisse).
  // Sinon toute la fenêtre, photo du jeu comprise, grandissait en s'affichant : un « zoom » par-dessus le jeu.
  wm.disableWindowAnimations(wm.hwndFromBuffer(window.getNativeWindowHandle()))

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
      if (!isOverlayOpen() || closing) return // (en train de se fermer : c'est le jeu qui reprend la main, normal)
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
    closing = false
  })
  watchRenderer(window, 'menu en jeu') // pas-a-traduire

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

/**
 * Le menu est à l'écran et accepte un choix : dessiné (opacité 1), passé ses premiers instants (CHOICE_GRACE) et
 * pas en train de sortir. Pour le robot testeur (testBridge.ts) : il attend ce moment pour choisir, comme un
 * joueur qui voit le menu. (La fenêtre existe, invisible, avant d'être dessinée : la première fois, 1 s et plus.)
 */
export function isOverlayReadyForChoice(): boolean {
  return isOverlayOpen() && !closing && overlay!.getOpacity() === 1 && Date.now() - openedAt >= CHOICE_GRACE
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
 * Photo de l'écran du jeu, copiée directement depuis l'écran (pixels exacts, quelques dizaines de ms).
 * null si elle est impossible ou toute d'une couleur (certains jeux ne se laissent pas copier ainsi).
 */
function copyScreen(rect: wm.Rect): string | null {
  const image = wm.captureScreenRect(rect)
  if (!image) return null
  const { width, height, pixels } = image
  // Tout d'une couleur (noir) ? On regarde un pixel de temps en temps.
  const first = pixels.readUInt32LE(0) & 0xffffff
  let blank = true
  for (let i = 0; i < pixels.length && blank; i += 4 * 9973) blank = (pixels.readUInt32LE(i) & 0xffffff) === first
  if (blank) return null
  // (Les pixels arrivent sans transparence remplie : on les rend tous opaques)
  for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255
  const photo = nativeImage.createFromBitmap(pixels, { width, height })
  return photo.isEmpty() ? null : `data:image/jpeg;base64,${photo.toJPEG(95).toString('base64')}`
}

/**
 * Capture de l'écran où se trouve le jeu (sa dernière image), en JPEG. null si la capture échoue.
 * Prise AVANT d'ouvrir le menu : ensuite, certains jeux deviennent noirs ou se réduisent (Hades II).
 * `rect` : cet écran en pixels réels. On le copie directement (copyScreen) ; si ça ne donne rien, on passe par
 * la capture d'Electron, bien plus lente (une demi-seconde) et pas toujours à la taille exacte.
 */
async function captureScreen(display: Display, rect: wm.Rect | null): Promise<string | null> {
  try {
    const copied = rect ? copyScreen(rect) : null
    if (copied) return copied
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
  const startedAt = Date.now()
  // Le jeu est figé TOUT DE SUITE, avant la photo et avant le menu (voir setGamePaused) : l'image s'arrête net au
  // moment de l'appui, et la photo est exactement cette image-là. Avant, le jeu continuait pendant la photo (une
  // demi-seconde) puis encore 300 ms sous le menu : la photo, plus vieille que le jeu, le faisait « sauter » en
  // arrière en apparaissant. Figé, le jeu ne peut pas non plus réagir à la perte de la main.
  if (playing) setGamePaused(true)
  // Les clips s'arrêtent de filmer ICI : « les 30 dernières secondes » finissent avant le menu (clips/clips.ts)
  if (playing) freezeClips()
  const background = playing ? await captureScreen(display, monitor) : null
  const capturedAt = Date.now()
  opening = false
  if (playing && !getPlayingGame()) {
    resumeClips()
    return setGamePaused(false) // jeu fermé pendant la capture
  }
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
    view,
    clips: playing ? clipStatus() : undefined
  }

  // Elle apparaît SANS prendre la main (showInactive) : le jeu la garde tant que le menu n'est pas dessiné.
  // Avant, le menu prenait la main tout de suite, encore invisible : un jeu qui réagit à la perte de la main
  // (il se réduit, change de taille, devient noir) le faisait À L'ÉCRAN, juste avant que sa photo le recouvre.
  // On voyait le jeu rétrécir puis revenir : un « zoom / dézoom ».
  window.showInactive()
  window.setAlwaysOnTop(true, 'screen-saver')
  // (envoyé une fois la fenêtre affichée : cachée, elle ne dessinerait rien et ne pourrait pas confirmer)
  if (ready) window.webContents.send(IPC.overlayOpened, info)
  else pendingInfo = info
  for (const listener of shownListeners) listener()
  await painted.done
  if (window.isDestroyed() || !window.isVisible()) return setGamePaused(false)
  // Le menu est dessiné, avec la photo du jeu en fond (la même image que le jeu : on ne voit pas le passage)
  window.setOpacity(1)
  openedAt = Date.now()
  console.log(`[menu en jeu] Affiché en ${openedAt - startedAt} ms (dont photo du jeu : ${capturedAt - startedAt} ms)`)
  // MAINTENANT seulement, on prend la main au jeu (astuce de windowManager), pour que la manette et le clavier
  // pilotent le menu. Le jeu, figé, ne réagit pas ; et s'il n'a pas pu être figé (Riot), c'est caché derrière sa photo.
  wm.bringToFront(wm.hwndFromBuffer(window.getNativeWindowHandle()))
  window.focus()
}

/** Le jeu se lance ou se ferme : le menu ouvert ne correspond plus à la situation, on le ferme. */
export function closeOverlayOnStateChange(running: boolean): void {
  if (running === openedWhileRunning) return
  hideOverlay(false)
}

/**
 * Le jeu repart (`refocus` : et reprend la main, s'il existe encore). Renvoie true s'il était réduit (Windows
 * va le rouvrir, avec son animation). Menu du hub : rien (le jeu reste figé derrière, voir openHubDuringGame).
 */
function giveBackToGame(refocus: boolean): boolean {
  if (!inGameMode) return false
  const playing = getPlayingGame()
  if (!refocus || !playing?.gameWindow || !wm.windowExists(playing.gameWindow)) {
    setGamePaused(false)
    return false
  }
  const minimized = wm.isMinimized(playing.gameWindow)
  // Il reprend la main AVANT de repartir : à son réveil, il l'a déjà
  wm.bringToFront(playing.gameWindow)
  setGamePaused(false)
  return minimized
}

/** Cache la fenêtre du menu tout de suite (fin de l'animation de sortie, ou fermeture sans animation). */
function closeNow(refocusGame: boolean): void {
  closeTimers.forEach(clearTimeout)
  closeTimers = []
  const givenBack = closing // (le jeu a déjà repris la main pendant l'animation de sortie)
  closing = false
  if (!overlay || overlay.isDestroyed() || !overlay.isVisible()) return
  overlay.hide()
  resumeClips() // (le menu est parti : les clips refilment le jeu)
  if (givenBack) setGamePaused(false) // (au cas où l'animation a été coupée avant : un jeu ne reste jamais figé)
  else giveBackToGame(refocusGame)
  // Menu du hub : la main revient au hub (sinon la manette ne marche plus : une page sans le focus
  // ne reçoit pas la manette, il fallait cliquer dessus à la souris). Seulement s'il est affiché.
  if (!inGameMode && getHub()?.isVisible()) bringHubToFront()
}

/**
 * Ferme le menu. `refocusGame` : redonner le focus au jeu (sinon on laisse Windows faire).
 *
 * Retour au jeu ou au hub (`refocusGame`) : en douceur, au lieu de couper d'un coup.
 *  1. Le panneau sort par la droite et l'ombre s'efface (EXIT_MS). Le jeu est toujours figé, sa photo en fond.
 *  2. Le jeu repart et reprend la main SOUS le menu, puis la photo s'efface (UNFREEZE_MS, après RESTORE_HOLD_MS
 *     si le jeu s'était réduit) : s'il a bougé ou s'est réduit pendant le menu, il se remet en place caché derrière
 *     sa photo, et on passe de l'image figée au jeu vivant par un fondu, sans saut.
 * Les autres fermetures (Alt+Tab, « Quitter », le jeu qui se ferme…) restent immédiates : autre chose prend l'écran.
 */
export function hideOverlay(refocusGame = true): void {
  if (!isOverlayOpen()) return
  if (!refocusGame) return closeNow(false)
  if (closing) return // déjà en train de sortir
  closing = true
  const window = overlay!
  window.webContents.send(IPC.overlayClosing, 'panel')
  closeTimers = [
    setTimeout(() => {
      if (!inGameMode) return closeNow(true) // menu du hub : pas de jeu à relancer ni de photo à effacer
      // Le jeu repart sous sa photo ; s'il doit se rouvrir, on attend la fin de l'animation de Windows
      const hold = giveBackToGame(true) ? RESTORE_HOLD_MS : 0
      closeTimers.push(
        setTimeout(() => !window.isDestroyed() && window.webContents.send(IPC.overlayClosing, 'photo'), hold),
        setTimeout(() => closeNow(true), hold + UNFREEZE_MS)
      )
    }, EXIT_MS)
  ]
}

/** « Quitter » : le menu disparaît au plus tard au bout de ce temps, même si le rideau n'est pas arrivé (ms). */
const QUIT_MAX_MS = 4_000

/**
 * « Quitter le jeu » avec une animation de lancement choisie dans les Paramètres : le rideau se referme par-dessus le menu.
 * Le panneau sort, la photo du jeu (toujours figé) reste ; tout ça ne disparaît, et le jeu ne repart, qu'une fois caché.
 */
function quitUnderCurtain(): void {
  closing = true
  overlay!.webContents.send(IPC.overlayClosing, 'panel')
  const covered = (): void => {
    if (closing) closeNow(false)
  }
  closeTimers = [setTimeout(covered, QUIT_MAX_MS)]
  quitGameFromMenu(covered)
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
    if (Date.now() - openedAt < CHOICE_GRACE) {
      console.log(`[menu en jeu] Choix ignoré, trop tôt après l'ouverture : ${action}`)
      return
    }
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
        if (playing && filmReady(playing.game.id)) quitUnderCurtain()
        else {
          hideOverlay(false)
          quitGameFromMenu()
        }
        break
    }
  })
}
