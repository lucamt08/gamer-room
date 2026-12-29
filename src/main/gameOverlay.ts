// Menu en jeu : un menu sur le côté de l'écran, par-dessus le jeu. Dans la DA principale, « Le volet » ou « Un seul
// trait » (au choix, voir shared/gameMenu.ts) ; dans les DA de test, leur panneau.
// Il s'ouvre avec un appui long sur le bouton Guide / PS (voir guideButton.ts).
// Le même menu s'ouvre par-dessus le hub (appui long ; dans la DA principale, aussi le bouton ☰ du hub, celui de la
// manette et la touche M) : il rend la main au hub en se fermant. Son verre est alors une petite photo du hub.
// Ce qu'il ne sait pas faire lui-même (ouvrir une fenêtre du hub, reprendre la partie en pause…), il le demande au hub
// (shared/pages.ts, HubOrder) : il se ferme d'abord, et en pleine partie le hub revient avant.
//
// C'est une 2e fenêtre Electron, transparente, sans bordure et « toujours au-dessus », qui couvre
// l'écran du jeu : le jeu reste visible (assombri) à côté du menu. Elle charge la même
// interface que le hub, avec « #overlay » à la fin de l'adresse (voir renderer/src/main.tsx).
//
// Le jeu se fige à l'instant de l'appui, et sa photo (gamePhoto.ts), exactement la même image, prend sa place : rien ne change à l'écran.
// Le fond noir se glisse entre les deux (curtainBacking.ts : un jeu arrêté ralentit l'écran, et le menu avec), puis le menu entre. À la
// fermeture, la photo cache ce que fait le jeu à son réveil, et s'efface quand il est bien revenu. Deux cas :
//  - un jeu comme les autres : le menu lui prend la main. Figé, il ne s'en rend pas compte ;
//  - un jeu qui tient l'écran à lui tout seul (gameScreen.ts) : il passe au-dessus de tout, le menu ne se verrait pas. Dès qu'il n'a plus
//    la main, on le relance donc, le temps qu'il rende l'écran sous sa photo, et le menu entre ENSUITE.
//    (Essayé, et abandonné : laisser la main à un tel jeu, menu par-dessus. Le vrai écran ne montrait que le jeu.)
//
// La fenêtre n'est créée qu'une fois puis gardée cachée : la réafficher est instantané.

import { app, BrowserWindow, ipcMain, screen } from 'electron'
import { join } from 'node:path'
import { IPC } from '@shared/ipc'
import type { OverlayAction, OverlayClosingStep, OverlayInfo, OverlayView } from '@shared/types'
import { cleanHubOrder, cleanPageRequest, type HubOrder } from '@shared/pages'
import * as wm from './windowManager'
import { getCurtainWindow } from './curtain'
import { shadeGame, unshadeGame } from './curtainBacking'
import { bringHubToFront, getHub, onHubClosed, sendToHub, showHubFullscreen } from './hub'
import { watchRenderer } from './rendererWatch'
import { newPaintRequest } from './paintAck'
import {
  bringGameBack,
  getPlayingGame,
  giveWholeScreen,
  isGameComingBack,
  isGamePaused,
  isGameRunning,
  lookAtScreen,
  openHubDuringGame,
  passesInFront,
  pauseAtPress,
  pauseOnceGiven,
  quitGameFromMenu,
  setGamePaused
} from './gameLauncher'
import { filmReady } from './film/filmCurtain'
import { clipStatus, freezeClips, resumeClips } from './clips/clips'
import { buttonsReleased } from './gamepads'
import { forgetPhoto, photographScreen, photographSmall, type GamePhoto } from './gamePhoto'
import { gameHasHand, holdOf } from './gameScreen'
import { getSettings } from './settings'
import { setMenuSender } from './toWindows'

let overlay: BrowserWindow | null = null
/** La fenêtre a fini de charger l'interface ? (avant, on ne peut pas lui envoyer de message) */
let ready = false
/** Infos à envoyer dès que l'interface du menu est chargée (première ouverture). */
let pendingInfo: OverlayInfo | null = null
/** Heure d'ouverture du menu (voir BLUR_GRACE). Infinity : sa fenêtre est là, mais il n'est pas encore entré. */
let openedAt = 0
/** Juste après l'ouverture, le menu reprend la main s'il la perd, au lieu de se fermer (ms). */
const BLUR_GRACE = 1500
/**
 * Juste après l'ouverture, un choix venu du menu est ignoré (ms) : personne ne choisit aussi vite. C'était un
 * bouton de la manette encore enfoncé (ou resté « enfoncé » dans la mémoire de la page depuis la dernière fois) :
 * le menu s'ouvrait et repartait aussitôt.
 */
const CHOICE_GRACE = 350
/** Fermeture, étape 1 : le panneau des DA de test sort par la droite et l'ombre s'efface (ms, comme dans styles.css). */
const EXIT_MS = 220
/**
 * Pareil pour les menus de la DA principale : leur sortie dure un peu moins (EXIT_SECONDS et HUB_EXIT_SECONDS,
 * renderer gamemenu/motion.ts), il n'en reste donc plus rien à l'écran à ce moment-là. Changer une durée ici = la
 * changer là-bas. Par-dessus le hub, rien ne presse (pas de jeu qui attend) : elle est plus longue, donc plus douce.
 */
const MENU_EXIT_MS = 260
const MENU_HUB_EXIT_MS = 420
/** Fermeture, étape 2 : la photo du jeu s'efface, le vrai jeu (reparti) apparaît dessous (ms, comme dans styles.css). */
const UNFREEZE_MS = 180
/** Le temps que Windows montre vraiment la fenêtre du menu, une fois rendue visible (ms). */
const ON_SCREEN_MS = 40
/** Le jeu ne repart pas tant que le bouton qui a fermé le menu est enfoncé, sinon il compterait aussi pour lui (ms, au plus). */
const RELEASE_MAX = 400
/** Le jeu est à l'écran : la fenêtre du menu est créée au bout de ce temps, une fois l'écran de chargement effacé (ms). */
const PREPARE_DELAY = 2_500
/** Augmente à chaque ouverture et à chaque fermeture : ce qui attendait encore pour l'ancienne ne compte plus. */
let turn = 0
/** Le menu joue son animation de sortie (voir hideOverlay) : il est encore à l'écran, mais ne répond plus. */
let closing = false
let closeTimers: NodeJS.Timeout[] = []
/** La photo du jeu figé derrière le menu. */
let photo: GamePhoto | null = null
/** Ce jeu tenait l'écran à lui tout seul à l'ouverture (gameScreen.ts). */
let held = false
/** Le menu est fermé, mais sa fenêtre est encore là, invisible (voir park). */
let parked: NodeJS.Timeout | null = null
/** Elle s'en va quand le jeu n'a plus la main : écart entre deux coups d'œil (ms). */
const PARK_LOOK = 250
let preparing: NodeJS.Timeout | undefined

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

/** Le jeu est à l'écran : la fenêtre du menu est créée d'avance, cachée. Sinon, sa première ouverture prenait une seconde de plus. */
export function prepareOverlay(): void {
  if (overlay || preparing) return
  preparing = setTimeout(() => {
    preparing = undefined
    if (!overlay && getPlayingGame()) createOverlay()
  }, PREPARE_DELAY)
}

export function isOverlayOpen(): boolean {
  return !!overlay && !overlay.isDestroyed() && overlay.isVisible() && !parked
}

/**
 * Le jeu vient de reprendre l'écran pour lui tout seul. Il le rendrait aussitôt si une fenêtre disparaissait, même derrière lui
 * (gameScreen.ts) : celle du menu reste donc là, invisible, jusqu'à ce qu'il n'ait plus la main.
 */
function park(game: wm.Hwnd): void {
  overlay!.setOpacity(0)
  parked = setInterval(() => {
    if (!wm.windowExists(game) || !gameHasHand(game)) unpark()
  }, PARK_LOOK)
}
function unpark(): void {
  if (!parked) return
  clearInterval(parked)
  parked = null
  if (overlay && !overlay.isDestroyed()) overlay.hide()
}

/**
 * Le menu est à l'écran et accepte un choix : dessiné (opacité 1), passé ses premiers instants (CHOICE_GRACE) et
 * pas en train de sortir. Pour le robot testeur (testBridge.ts) : il attend ce moment pour choisir, comme un
 * joueur qui voit le menu. (La fenêtre existe, invisible, avant d'être dessinée : la première fois, 1 s et plus.)
 */
export function isOverlayReadyForChoice(): boolean {
  return isOverlayOpen() && !closing && overlay!.getOpacity() === 1 && Date.now() - openedAt >= CHOICE_GRACE
}

/**
 * Le jeu s'est réduit, et Windows a donné la main au rideau resté derrière lui : si le menu est ouvert, c'est à lui de l'avoir.
 * false : pas de menu. (Il s'ouvre ou se ferme : il s'en occupe lui-même, voir showOverlay et giveScreenBack.)
 */
export function menuTakesHand(): boolean {
  if (opening) return true
  if (!isOverlayOpen()) return false
  if (overlay!.getOpacity() === 1) takeHand()
  return true
}

/** Le menu prend la main. */
function takeHand(): void {
  if (!isOverlayOpen() || closing) return
  wm.bringToFront(wm.hwndFromBuffer(overlay!.getNativeWindowHandle()))
  overlay!.focus()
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

/** Le menu est en train de s'ouvrir (capture en cours) : on ignore un 2e appui. */
let opening = false

/** Le menu ouvert est celui d'une partie (sinon : celui du hub). */
let inGameMode = true
/** Un jeu tournait-il à l'ouverture du menu ? (s'il se lance ou se ferme ensuite, le menu se ferme) */
let openedWhileRunning = false

/**
 * Ouvre le menu : par-dessus le jeu en cours, ou par-dessus le hub. `view` : la page à montrer tout de suite. Ne fait
 * rien pendant un lancement (écran de chargement).
 */
export async function showOverlay(view?: OverlayView): Promise<void> {
  if (isOverlayOpen() || opening || isGameComingBack()) return
  // Le hub est devant (hors jeu, ou ouvert par un appui court pendant la partie, jeu figé derrière) : c'est le
  // menu du hub, même si un jeu tourne. Il ne touche pas au jeu et rend la main au hub en se fermant.
  const hub = getHub()
  const overHub = !!hub && hub.isVisible() && !hub.isMinimized() && hub.isFocused()
  const playing = overHub ? null : getPlayingGame()
  if (isGameRunning() && !getPlayingGame()) return // (écran de chargement, ou un jeu en train de se fermer)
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

  const startedAt = Date.now()
  // Le jeu est figé TOUT DE SUITE, avant sa photo et avant le menu (voir setGamePaused) : l'image s'arrête net au
  // moment de l'appui, et la photo est exactement cette image-là. Avant, le jeu continuait pendant la photo (une
  // demi-seconde) puis encore 300 ms sous le menu : la photo, plus vieille que le jeu, le faisait « sauter » en
  // arrière en apparaissant. Figé, le jeu ne peut pas non plus réagir à la perte de la main. (Il l'avait déjà perdue ? Voir pauseAtPress.)
  const hold = playing ? lookAtScreen() : null // (tient-il l'écran à lui tout seul ? voir gameScreen.ts)
  if (playing) pauseAtPress()
  // Les clips s'arrêtent de filmer ICI : « les 30 dernières secondes » finissent avant le menu (clips/clips.ts)
  if (playing) freezeClips()
  // Sa photo. Hors jeu, une toute petite suffit : ce qui est derrière le menu reste visible, elle n'est que pour son verre
  // (les DA de test ont un panneau sans verre)
  forgetPhoto(photo)
  photo = playing ? await photographScreen(display, monitor) : null
  const classic = getSettings().homeStyle === 'classic'
  const glass = playing || !classic ? null : ((overHub && (await photographHub())) || (await photographSmall(display, pixelsOf(display))))
  /** Une partie attend, en pause, derrière le hub : le menu la montre, et la reprend. */
  const paused = overHub && classic ? getPlayingGame() : null
  held = hold !== null
  const capturedAt = Date.now()
  unpark()
  const window = overlay && !overlay.isDestroyed() ? overlay : createOverlay()
  window.setBounds(display.bounds)

  opening = false
  if (playing && !getPlayingGame()) {
    // (jeu fermé pendant ce temps)
    resumeClips()
    return setGamePaused(false)
  }
  if (!playing && isGameRunning() && !(overHub && getPlayingGame())) return // (un jeu s'est lancé pendant ce temps)
  inGameMode = !!playing
  openedWhileRunning = isGameRunning()

  // La fenêtre apparaît INVISIBLE (opacité 0) : quand une fenêtre cachée réapparaît, Windows remontre d'abord sa
  // dernière image, ici l'ancien menu (autre jeu, autre choix sélectionné). On voyait le menu s'afficher, disparaître,
  // puis revenir. Elle ne devient visible qu'une fois le nouveau menu dessiné (paintAck.ts), et son animation
  // d'arrivée démarre à ce moment-là.
  window.setOpacity(0)
  const painted = newPaintRequest(1_000)
  const mine = ++turn
  const info: OverlayInfo = {
    waits: held || photo !== null,
    game: (playing ?? paused)?.game,
    startedAt: (playing ?? paused)?.startedAt,
    overHub: !playing,
    small: photo?.small ?? glass ?? undefined,
    background: photo?.src,
    paintId: painted.id,
    view,
    clips: playing ? clipStatus() : undefined,
    menu: { kind: getSettings().gameMenu, layout: getSettings().gameMenuLayout }
  }

  openedAt = Infinity // (pas encore dessiné : aucun choix ne compte, et il ne se ferme pas tout seul)

  // Elle apparaît SANS prendre la main (showInactive) : le jeu la garde tant que le menu n'est pas dessiné.
  // Avant, le menu prenait la main tout de suite, encore invisible : un jeu qui réagit à la perte de la main
  // (il se réduit, change de taille, devient noir) le faisait À L'ÉCRAN, juste avant que sa photo le recouvre.
  // On voyait le jeu rétrécir puis revenir : un « zoom / dézoom ».
  window.showInactive()
  window.setAlwaysOnTop(true, 'screen-saver')
  wm.setTopmost(wm.hwndFromBuffer(window.getNativeWindowHandle()), true) // (retiré par giveScreenBack, sans qu'Electron le sache)
  // (envoyé une fois la fenêtre affichée : cachée, elle ne dessinerait rien et ne pourrait pas confirmer)
  if (ready) window.webContents.send(IPC.overlayOpened, info)
  else pendingInfo = info
  if (!playing) sendToHub(IPC.overlayOverHub, true) // (il n'a plus la main, mais on le voit : il continue de bouger)
  for (const listener of shownListeners) listener()
  const complete = await painted.done
  if (window.isDestroyed() || !window.isVisible()) return setGamePaused(false)
  // Le menu est dessiné, encore hors de l'écran : sa fenêtre ne montre rien d'autre que le jeu, ou sa photo
  window.setOpacity(1)
  const visibleAt = Date.now()
  const onShot = photo !== null && complete
  openedAt = info.waits ? Infinity : visibleAt
  console.log(
    `[menu en jeu] Affiché en ${visibleAt - startedAt} ms (dont photo du jeu : ${capturedAt - startedAt} ms)${onShot ? ', sur sa photo' : ''}`
  )
  // MAINTENANT seulement, on prend la main au jeu (astuce de windowManager), pour que la manette et le clavier
  // pilotent le menu. Le jeu, figé, ne réagit pas ; et s'il n'a pas pu être figé (Riot), c'est caché derrière sa photo.
  const hwnd = wm.hwndFromBuffer(window.getNativeWindowHandle())
  wm.bringToFront(hwnd)
  window.focus()
  wm.putOnTop(hwnd, playing?.gameWindow)
  if (info.waits) await enterWhenReady(window, mine, onShot, visibleAt)
}

/**
 * Le menu a la main, mais sa fenêtre ne montre encore que la photo du jeu. Dessous, tout se met en place ; puis il entre :
 *  - un jeu qui tient l'écran à lui tout seul (gameScreen.ts) repart, le temps de le rendre. Il sera figé de nouveau une fois sa fenêtre
 *    rangée, parfois après l'entrée du menu : on ne l'attend pas ;
 *  - le fond noir passe devant le jeu (curtainBacking.ts), une fois sa photo vraiment à l'écran (`onShot` : elle a pu être lue).
 */
async function enterWhenReady(window: BrowserWindow, mine: number, onShot: boolean, visibleAt: number): Promise<void> {
  const given = !held || (await pauseOnceGiven())
  await new Promise((resolve) => setTimeout(resolve, Math.max(0, visibleAt + ON_SCREEN_MS - Date.now())))
  if (mine !== turn || !isOverlayOpen() || closing) return
  if (!given) {
    console.warn("[menu en jeu] Il ne peut pas se voir : le jeu garde l'écran pour lui")
    return closeNow(true)
  }
  // (l'écran a pu changer de taille en revenant à Windows : un jeu exclusif choisit la sienne)
  if (held) window.setBounds(screen.getDisplayMatching(window.getBounds()).bounds)
  const game = getPlayingGame()?.gameWindow
  if (onShot && (held || isGamePaused()) && game && wm.isWindowShown(game) && !wm.isMinimized(game)) {
    shadeGame(wm.hwndFromBuffer(window.getNativeWindowHandle()), game, window.getBounds())
  }
  openedAt = Date.now()
  sendToOverlay(IPC.overlayEnter, null)
}

/** Cet écran, en pixels réels (Electron compte en pixels « logiques »). */
function pixelsOf(display: Electron.Display): wm.Rect {
  const { x, y, width, height } = screen.dipToScreenRect(null, display.bounds)
  return { left: x, top: y, right: x + width, bottom: y + height }
}

/** Le hub ne répond pas (il charge) : au bout de ce temps, on copie l'écran à la place (ms). Le menu ne l'attend jamais sans fin. */
const HUB_PHOTO_MS = 400

/**
 * Le hub en tout petit (« data: »), sans le menu posé dessus : c'est le verre du menu, à l'ouverture, puis chaque fois qu'une couleur
 * change. Demandé au hub lui-même, les deux fois : les deux photos ont ainsi exactement les mêmes couleurs. null : impossible.
 */
async function photographHub(): Promise<string | null> {
  const hub = getHub()
  if (!hub) return null
  try {
    const late = new Promise<null>((resolve) => setTimeout(() => resolve(null), HUB_PHOTO_MS))
    const image = await Promise.race([hub.webContents.capturePage(), late])
    if (!image || image.isEmpty()) return null
    return `data:image/jpeg;base64,${image.resize({ width: 640 }).toJPEG(90).toString('base64')}`
  } catch {
    return null
  }
}

/** Le jeu va se réveiller, ou le menu disparaître : le fond noir n'est plus devant lui (il retourne derrière le rideau, s'il y en a un). */
function uncoverGame(): void {
  const curtain = getCurtainWindow()
  unshadeGame(curtain && wm.hwndFromBuffer(curtain.getNativeWindowHandle()))
}

/** Le jeu se lance ou se ferme : le menu ouvert ne correspond plus à la situation, on le ferme. */
export function closeOverlayOnStateChange(running: boolean): void {
  if (running === openedWhileRunning) return
  unpark()
  hideOverlay(false)
}

/**
 * Le jeu repart (`refocus` : et reprend la main, s'il existe encore), sans attendre. Menu du hub : rien (le jeu reste figé
 * derrière, voir openHubDuringGame).
 */
function giveBackToGame(refocus: boolean): void {
  if (!inGameMode) return
  if (refocus) void bringGameBack()
  else setGamePaused(false)
}

/**
 * Fermeture, étape 2 : le jeu repart et reprend la main SOUS sa photo. Elle ne s'efface qu'une fois le jeu vraiment revenu : s'il
 * s'est réduit, il se rouvre caché derrière elle. `onceBack` : à faire à ce moment-là, encore sous sa photo.
 */
async function giveScreenBack(onceBack?: () => Promise<void>): Promise<void> {
  const mine = ++turn
  const still = (): boolean => mine === turn && isOverlayOpen()
  await buttonsReleased(RELEASE_MAX)
  if (!still()) return
  uncoverGame()
  // Un jeu qui tenait l'écran à lui tout seul (gameScreen.ts). D'habitude, sa photo reste au-dessus de lui : elle cache la fenêtre ordinaire
  // qu'il rouvre d'abord, et il passe devant en reprenant l'écran. Sinon, elle s'écarte avant.
  const hwnd = wm.hwndFromBuffer(overlay!.getNativeWindowHandle())
  const makeRoom = (): boolean => wm.setTopmost(hwnd, false)
  const passes = passesInFront()
  if (lookAtScreen() && !passes) makeRoom()
  const back = await bringGameBack(passes ? makeRoom : undefined)
  if (back && still()) await onceBack?.()
  if (!still()) return
  if (!back && getPlayingGame()) {
    console.warn('[menu en jeu] Le jeu ne revient pas : le hub s’ouvre')
    closeNow(false)
    openHubDuringGame()
    return
  }
  sendClosing('photo')
  closeTimers.push(setTimeout(() => closeNow(true), UNFREEZE_MS))
}

/**
 * Cache la fenêtre du menu tout de suite (fin de l'animation de sortie, ou fermeture sans animation). `toHub` : « Retour au hub », qui
 * garde le jeu figé, et sa photo (voir openHubDuringGame).
 */
function closeNow(refocusGame: boolean, toHub = false): void {
  closeTimers.forEach(clearTimeout)
  closeTimers = []
  turn++
  const givenBack = closing // (le jeu a déjà repris la main pendant l'animation de sortie)
  closing = false
  if (!toHub) forgetPhoto(photo)
  photo = null
  if (!isOverlayOpen()) return
  uncoverGame()
  const game = getPlayingGame()?.gameWindow
  if (held && refocusGame && game && gameHasHand(game) && holdOf(game)) park(game)
  else overlay!.hide()
  sendClosing('hidden') // (plus rien à l'écran : la page arrête ce qu'elle écoutait, la musique surtout)
  if (!inGameMode) sendToHub(IPC.overlayOverHub, false)
  resumeClips() // (le menu est parti : les clips refilment le jeu)
  if (toHub) return
  if (givenBack) setGamePaused(false) // (au cas où l'animation a été coupée avant : un jeu ne reste jamais figé)
  else giveBackToGame(refocusGame)
  // Menu du hub : la main revient au hub (sinon la manette ne marche plus : une page sans le focus
  // ne reçoit pas la manette, il fallait cliquer dessus à la souris). Seulement s'il est affiché.
  if (!inGameMode && getHub()?.isVisible()) bringHubToFront()
}

/** Dit à la page du menu où en est la fermeture. */
function sendClosing(step: OverlayClosingStep): void {
  sendToOverlay(IPC.overlayClosing, step)
}

/** La durée de la sortie du menu affiché (ms). */
function exitMs(): number {
  if (!inGameMode && getSettings().homeStyle === 'classic') return MENU_HUB_EXIT_MS
  return getSettings().homeStyle === 'classic' ? MENU_EXIT_MS : EXIT_MS
}

/**
 * « Quitter », « Retour au hub », une demande au hub : le menu sort d'abord, puis `next` prend l'écran (avec le rideau, en
 * jeu). Coupé d'un coup, un menu qui couvre la moitié de l'écran disparaîtrait d'une image à l'autre. (DA de test : leur
 * panneau se ferme tout de suite, comme avant.) `toHub` : voir closeNow.
 */
function leaveMenuThen(next: () => void, toHub = false): void {
  if (!isOverlayOpen() || closing || getSettings().homeStyle !== 'classic') {
    if (isOverlayOpen()) closeNow(false, toHub)
    return next()
  }
  closing = true
  sendClosing('panel')
  closeTimers = [
    setTimeout(() => {
      closing = false // (le jeu n'a pas repris la main : closeNow s'en occupe)
      closeNow(false, toHub)
      next()
    }, exitMs())
  ]
}

/**
 * Ferme le menu. `refocusGame` : redonner le focus au jeu (sinon on laisse Windows faire).
 *
 * Retour au jeu ou au hub (`refocusGame`) : en douceur, au lieu de couper d'un coup.
 *  1. Le menu sort par son côté et l'ombre s'efface (exitMs). Le jeu est toujours figé, sa photo en fond.
 *  2. Le jeu repart et reprend la main SOUS le menu (giveScreenBack), puis la photo s'efface (UNFREEZE_MS) : s'il a bougé
 *     ou s'est réduit pendant le menu, il se remet en place caché derrière sa photo, et on passe de l'image figée au
 *     jeu vivant par un fondu, sans saut.
 * Les autres fermetures (Alt+Tab, « Quitter », le jeu qui se ferme…) restent immédiates : autre chose prend l'écran.
 * `onceBack` : voir giveScreenBack.
 */
export function hideOverlay(refocusGame = true, onceBack?: () => Promise<void>): void {
  if (!isOverlayOpen()) return
  if (!refocusGame) return closeNow(false)
  if (closing) return // déjà en train de sortir
  closing = true
  sendClosing('panel')
  closeTimers = [
    setTimeout(() => {
      if (!inGameMode) return closeNow(true) // menu du hub : pas de jeu à relancer ni de photo à effacer
      void giveScreenBack(onceBack)
    }, exitMs())
  ]
}

/** « Quitter », « Retour au hub » : le menu disparaît au plus tard au bout de ce temps, même si le rideau n'est pas arrivé (ms). */
const CURTAIN_MAX_MS = 4_000

/**
 * « Quitter », « Retour au hub » avec une animation de lancement choisie dans les Paramètres : le rideau se referme par-dessus le menu.
 * Le panneau sort, le jeu (toujours figé, ou sa photo) reste ; tout ça ne disparaît qu'une fois caché. `go` : ferme le rideau, et
 * prévient quand il cache tout.
 */
function leaveUnderCurtain(go: (covered: () => void) => void, toHub = false): void {
  closing = true
  sendClosing('panel')
  const covered = (): void => {
    if (closing) closeNow(false, toHub)
  }
  closeTimers = [setTimeout(covered, CURTAIN_MAX_MS)]
  go(covered)
}

/**
 * « Retour au hub » : comme un appui court. Le jeu reste figé, et sa photo le suit (« Reprendre » s'ouvrira dessus).
 * `onShown` : le hub est là, le rideau levé.
 */
function goToHub(gameId: string, onShown?: () => void): void {
  const from = photo
  const open = (menu: boolean, onCovered?: () => void): void => {
    if (openHubDuringGame({ photo: from, menu, onCovered, onShown })) return
    // (le hub ne peut pas s'ouvrir maintenant : jamais un jeu figé pour rien, et il ne fera pas plus tard ce qu'on lui demandait)
    waitingOrder = null
    onCovered ? hideOverlay(false) : setGamePaused(false)
  }
  if (filmReady(gameId)) leaveUnderCurtain((covered) => open(true, covered), true)
  else leaveMenuThen(() => open(false), true)
}

export function toggleOverlay(view?: OverlayView): void {
  if (isOverlayOpen()) hideOverlay()
  else void showOverlay(view)
}

/** Demandé pendant que le hub était fermé : il vient le chercher une fois ouvert (App.tsx). */
let waitingOrder: HubOrder | null = null

/**
 * Le menu demande quelque chose au hub : il se ferme d'abord. En pleine partie, le hub revient, le jeu attend derrière. Hub fermé
 * (Gamer Room près de l'horloge) : il s'ouvre, comme avec un appui court.
 */
function askHub(order: HubOrder): void {
  if (closing) return
  if (!inGameMode) {
    return leaveMenuThen(() => {
      if (getHub()) return sendToHub(IPC.hubOrder, order)
      waitingOrder = order
      showHubFullscreen()
    })
  }
  const playing = getPlayingGame()
  if (!playing) return
  if (getHub()) return goToHub(playing.game.id, () => sendToHub(IPC.hubOrder, order))
  // (il se rouvre sous le rideau : quand celui-ci se lève, il n'écoute peut-être pas encore)
  waitingOrder = order
  goToHub(playing.game.id)
}

/** Ce que le menu demande compte-t-il ? Pas s'il vient d'une autre fenêtre, ni juste après l'ouverture (CHOICE_GRACE). */
function accepts(event: Electron.IpcMainInvokeEvent, what: string): boolean {
  if (!overlay || event.sender !== overlay.webContents) return false
  if (Date.now() - openedAt < CHOICE_GRACE) {
    console.log(`[menu en jeu] Choix ignoré, trop tôt après l'ouverture : ${what}`)
    return false
  }
  console.log(`[menu en jeu] Choix : ${what}`)
  return true
}

/** Branche les choix du menu. Seule la fenêtre du menu a le droit de les envoyer. */
export function registerOverlayIpc(): void {
  setMenuSender(sendToOverlay)
  // Le hub se ferme (barre des tâches) : son menu ne reste pas tout seul à l'écran
  onHubClosed(() => {
    waitingOrder = null
    if (!inGameMode) hideOverlay(false)
  })
  ipcMain.handle(IPC.hubOrderWaiting, (event) => {
    if (event.sender !== getHub()?.webContents) return null
    const order = waitingOrder
    waitingOrder = null
    return order
  })
  // Le hub l'ouvre par-dessus lui : son bouton ☰, quelqu'un qui appelle, une fenêtre refermée qui en venait
  ipcMain.handle(IPC.overlayOpen, (event, view: unknown) => {
    if (event.sender === getHub()?.webContents) toggleOverlay(cleanPageRequest(view) ?? undefined)
  })
  ipcMain.handle(IPC.overlayAskHub, (event, value: unknown) => {
    const order = cleanHubOrder(value)
    if (order && accepts(event, `au hub, « ${order.do === 'window' ? order.window : order.do} »`)) askHub(order) // pas-a-traduire (journal)
  })
  // (une couleur vient de changer : le verre du menu doit la prendre)
  ipcMain.handle(IPC.overlayGlass, (event) => (overlay && event.sender === overlay.webContents && isOverlayOpen() && !inGameMode ? photographHub() : null))
  ipcMain.handle(IPC.overlayAction, (event, action: OverlayAction) => {
    if (!accepts(event, action)) return
    // (menu du hub : pas de jeu à remettre en plein écran ni à quitter)
    if (!inGameMode && action !== 'resume' && action !== 'quit-app') return
    const playing = getPlayingGame()
    switch (action) {
      case 'resume':
        hideOverlay()
        break
      case 'fullscreen':
        // Le jeu a remis sa bordure ou changé de taille : on réapplique le plein écran sans bordure. Une fois qu'il est REVENU : la demande,
        // sinon, attendrait son réveil, alors qu'il n'a pas encore la main (voir makeBorderlessFullscreen)
        hideOverlay(true, giveWholeScreen)
        break
      case 'quit':
        // L'écran « Retour à Gamer Room… » apparaît, puis le jeu est fermé derrière comme avec sa croix
        // (voir quitGameFromMenu dans gameLauncher.ts : jamais le bureau, et le jeu revient devant s'il
        // demande « Voulez-vous vraiment quitter ? »)
        if (playing && filmReady(playing.game.id)) leaveUnderCurtain((covered) => quitGameFromMenu(covered, true))
        else leaveMenuThen(quitGameFromMenu)
        break
      case 'hub':
        // Comme un appui court : le hub revient sous le rideau, le jeu attend derrière (« Reprendre le jeu »)
        if (playing) goToHub(playing.game.id)
        break
      case 'quit-app':
        // « Quitter Gamer Room », comme dans le menu de son icône près de l'horloge. (Un jeu en pause repart tout seul,
        // voir will-quit dans index.ts.)
        if (!inGameMode) leaveMenuThen(() => app.quit())
        break
    }
  })
}
