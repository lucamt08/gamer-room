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
//  - « fond » : pendant la partie, juste DERRIÈRE le jeu, NOIR et figé (rien ne se dessine). Si le jeu se
//    ferme ou se réduit, c'est lui qu'on voit, jamais le bureau : le noir s'efface alors en fondu sur
//    « Retour à Gamer Room… », animé tout de suite (voir syncBackdrop). Derrière lui, une doublure toute noire
//    (curtainBacking.ts) garde la place quand il repasse devant le jeu en fondu.
//
// Ce que le rideau affiche : voir CurtainApp.tsx (même interface que le hub, adresse « #curtain »).
// Les opérations passent l'une après l'autre (file d'attente) : un fondu n'en croise jamais un autre.
//
// Une autre animation de lancement est choisie dans les Paramètres : c'est elle qui tient le rideau (film/filmCurtain.ts,
// avec les outils `curtainTools` en bas de ce fichier). Sa fenêtre est alors transparente : le jeu se voit au travers
// pendant qu'il s'ouvre et se referme. Tout ce qui est ici reste vrai, et sert dès que l'animation ne peut pas se jouer.

import { app, BrowserWindow, screen } from 'electron'
import { join } from 'node:path'
import { IPC } from '@shared/ipc'
import type { CurtainContent } from '@shared/types'
import * as wm from './windowManager'
import { getHub } from './hub'
import { hideBacking, keepBackingUnder, placeBacking } from './curtainBacking'
import { holdOf } from './gameScreen'
import { newPaintRequest } from './paintAck'
import { watchRenderer } from './rendererWatch'
import { getSettings } from './settings'
import { paletteOf } from '@shared/palettes'
import { filmStyle } from './film/filmChoice'
import { lastKit } from './film/filmKit'

/** Durée d'un fondu (ms). */
const FADE_MS = 220
/** Fondu du rideau quand sa lave prend la suite de celle du hub (lancement, retour, reprise). */
const LAVA_FADE_MS = 550

let curtain: BrowserWindow | null = null
/** Sa page peut-elle laisser voir ce qu'il y a derrière ? (décidé à sa création, voir refreshCurtain) */
let transparent = false
let state: 'hidden' | 'covering' | 'backdrop' = 'hidden'
/** Dernier contenu demandé (renvoyé si l'interface du rideau se recharge). null : une animation choisie tient le rideau. */
let content: CurtainContent | null = null
let queue: Promise<unknown> = Promise.resolve()
let backdropFocusListener: () => void = () => {}
/** Le jeu a-t-il déjà dessiné une image depuis que le rideau est derrière lui ? (voir watchGameDrawn) */
let gameDrawn = false
/** Le jeu derrière lequel il est rangé (sa fenêtre). */
let behindGame: wm.Hwnd | null = null

/** À appeler au démarrage : le rideau est créé tout de suite (caché), pour être prêt au premier lancement. */
export function createCurtain(): void {
  getCurtain()
}

/**
 * L'animation de lancement a peut-être changé (Paramètres) : les nouvelles ont besoin d'une fenêtre transparente, celle
 * d'origine garde la sienne, opaque. Une fenêtre ne peut pas changer d'avis : elle est refaite, pendant qu'elle est cachée.
 */
export function refreshCurtain(): void {
  if (state !== 'hidden' || transparent === (filmStyle() !== null)) return
  curtain?.destroy()
  createCurtain()
}

/** Le rideau sert de fond derrière le jeu et Windows lui donne la main (le jeu s'est réduit…). */
export function onBackdropFocused(listener: () => void): void {
  backdropFocusListener = listener
}

function getCurtain(): BrowserWindow {
  if (curtain && !curtain.isDestroyed()) return curtain
  transparent = filmStyle() !== null
  const window = new BrowserWindow({
    show: false,
    frame: false,
    transparent,
    // Pas de « cadre épais » invisible (redimensionnement, ombre) : sous Windows, il laissait une ligne d'1 pixel en
    // haut de l'écran et 8 pixels de bordure invisible autour du rideau
    thickFrame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    hasShadow: false,
    // (même avant d'être dessiné, jamais blanc)
    backgroundColor: transparent ? '#00000000' : paletteOf(getSettings()).background,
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
    const kit = lastKit()
    if (kit) window.webContents.send(IPC.filmKit, kit)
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
  // Ni coins arrondis ni bordure de Windows 11 : le rideau couvre l'écran comme une image (ligne grise en haut sinon)
  wm.removeWindowDecorations(hwndOf(window))
  // (transparente, l'animation de Windows à son apparition et à sa disparition se verrait)
  if (transparent) wm.disableWindowAnimations(hwndOf(window))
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

/** Une opération à la fois (voir l'en-tête). Rend ce qu'elle rend (rien si elle a échoué). */
function enqueue<T>(operation: () => Promise<T>): Promise<T | void> {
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
async function showContent(window: BrowserWindow, next: CurtainContent): Promise<void> {
  const request = newPaintRequest()
  content = { ...next, paintId: request.id }
  window.webContents.send(IPC.curtainContent, content)
  await request.done
}

/** Fondu de l'opacité du rideau de `from` à `to`. `onStep` : à chaque image du fondu. */
function fade(window: BrowserWindow, from: number, to: number, ms = FADE_MS, onStep?: () => void): Promise<void> {
  return new Promise((resolve) => {
    const start = Date.now()
    window.setOpacity(from)
    const timer = setInterval(() => {
      if (window.isDestroyed()) {
        clearInterval(timer)
        return resolve()
      }
      onStep?.()
      const t = Math.min(1, (Date.now() - start) / ms)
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
export function coverScreen(next: CurtainContent, focus = false, instant = false): Promise<void> {
  return enqueue(async () => {
    const window = getCurtain()
    const hwnd = hwndOf(window)
    stopLowering()
    // (une animation tenait le rideau derrière le jeu : il redevient d'abord le fond noir d'origine)
    if (state === 'backdrop' && !content) await showContent(window, { mode: 'return', game: next.game, still: true, dark: true })
    if (state === 'backdrop' && window.isVisible() && (!gameDrawn || !wm.isFullyCovered(hwnd))) {
      // En fond derrière le jeu, mais plus rien ne le cache (le jeu s'est fermé tout seul, ou a caché sa
      // fenêtre) : c'est LUI que le joueur voit déjà. Pas de fondu de la fenêtre : la rendre transparente,
      // même un instant, montrerait le bureau. Elle passe juste au-dessus de tout, opaque, et change de
      // contenu : le noir s'efface en fondu DANS le rideau (voir .curtain-dark-out).
      // Le jeu n'a encore rien dessiné (`gameDrawn`) : on voit peut-être le rideau à travers lui (Windows ne
      // peut pas le dire) : même chose, par prudence.
      wm.putOnTop(hwnd)
      await showContent(window, next)
      state = 'covering'
    } else if (state !== 'covering') {
      // Invisible d'abord (opacité 0), au-dessus de tout, avec le bon contenu déjà dessiné… puis le fondu
      window.setOpacity(0)
      fitToScreen(window)
      if (!window.isVisible()) {
        if (focus) window.show()
        else window.showInactive()
      }
      wm.putOnTop(hwnd)
      await showContent(window, next)
      // Lancement, retour, reprise : l'écran de chargement (lave embrasée, comme celle du hub) apparaît
      // en fondu LONG, pour que la lave du hub devienne naturellement celle du rideau
      // `instant` : le rideau montre déjà la même image que le hub (le même noir absolu, à la fin de l'animation de
      // lancement ou de reprise) : il apparaît presque d'un coup (un fondu de 80 ms)
      // (Le jeu peut disparaître pendant ce fondu : la doublure noire est derrière lui, voir curtainBacking.ts)
      if (state === 'backdrop' && behindGame && wm.isWindowShown(behindGame) && !wm.isMinimized(behindGame)) {
        placeBacking(window.getBounds(), behindGame)
      }
      await fade(window, 0, 1, instant ? 80 : next.mode === 'launcher' ? FADE_MS : LAVA_FADE_MS, () => keepBackingUnder(hwnd))
      state = 'covering'
    } else {
      wm.putOnTop(hwnd)
      await showContent(window, next)
    }
    hideBacking() // (le rideau, opaque, couvre tout)
    if (focus) {
      wm.bringToFront(hwnd)
      window.focus()
    }
  })
}

/**
 * Lève le rideau. Sans `behind` : fondu, puis il est caché (on revient au hub).
 * Avec `behind` (la fenêtre du jeu) : il reste en fond derrière le jeu pendant la partie, et il ne devient
 * JAMAIS transparent. Un jeu qui vient d'ouvrir sa fenêtre n'y a souvent encore rien dessiné (Unity : ~2 s) :
 * une fenêtre vide laisse voir ce qu'il y a derrière elle. Un fondu du rideau par-dessus montrait donc le
 * bureau à travers le jeu. À la place :
 *  1. le rideau (encore devant) passe au noir, en fondu ;
 *  2. il passe derrière le jeu, toujours opaque : le jeu apparaît sur ce noir (s'il n'a encore rien dessiné,
 *     on voit le noir du rideau à travers lui ; les jeux commencent presque tous par du noir) ;
 *  3. il reste noir pendant toute la partie. Si le jeu disparaît, le noir s'efface en fondu sur « Retour à
 *     Gamer Room… » (voir syncBackdrop) : jeu → noir → fondu, comme au lancement mais à l'envers.
 */
export function liftCurtain(behind?: wm.Hwnd | null): Promise<void> {
  return enqueue(async () => {
    const window = curtain
    if (!window || window.isDestroyed() || state === 'hidden') return
    const hwnd = hwndOf(window)
    if (behind && wm.windowExists(behind)) {
      behindGame = behind
      // (Déjà en fond, noir : le jeu tient l'écran à lui tout seul, et il l'a repris, voir stepAside. On ne touche plus à AUCUNE fenêtre :
      // un tel jeu rend l'écran dès que l'une d'elles bouge, même derrière lui. Baldur's Gate 3, 25/12/2026.)
      if (state === 'covering') {
        await showContent(window, { ...(content ?? { mode: 'return', game: null }), dark: true })
        await delay(FADE_MS) // (le noir apparaît en fondu, voir .curtain-dark)
        placeBacking(window.getBounds(), behind) // (tant que le rideau est encore devant : ça ne se voit pas)
        wm.setTopmost(hwnd, false)
        wm.tuckBehindGame(hwnd, behind)
      }
      // Figé derrière le jeu (rien ne se dessine), encore noir
      await showContent(window, { mode: 'return', game: content?.game ?? null, still: true, dark: true })
      state = 'backdrop'
      gameDrawn = false
      watchGameDrawn(window)
      return
    }
    hideBacking()
    if (state === 'covering') await fade(window, 1, 0)
    else window.setOpacity(0)
    wm.setTopmost(hwnd, false)
    window.hide()
    state = 'hidden'
    behindGame = null
    refreshCurtain()
  })
}

/**
 * Le rideau, tout noir, laisse la place à un jeu qui tient l'écran à lui tout seul (gameScreen.ts), et que notre image gêne : Windows ne
 * rend pas l'écran à un jeu exclusif si une fenêtre le couvre. Le rideau n'est donc plus au-dessus de rien : en haut des fenêtres normales,
 * le jeu passe devant lui en revenant. (Un jeu « toujours au-dessus » passe devant tout seul : le rideau reste, voir passesInFront.)
 * `over` : ce jeu a déjà pris l'écran, par-dessus le rideau (isGameOverCurtain). Il devient son fond sans bouger (lowerOnceGiven).
 */
export function stepAside(over: wm.Hwnd | null = null): Promise<void> {
  return enqueue(async () => {
    if (!curtain || curtain.isDestroyed() || state === 'hidden') return
    stopLowering()
    if (!over && state === 'covering' && content?.mode !== 'resume') {
      // (« Reprendre » : déjà noir. Sinon, le noir apparaît en fondu, voir .curtain-dark)
      await showContent(curtain, content ? { ...content, dark: true } : { mode: 'resume', game: null })
      await delay(FADE_MS)
    }
    if (!over) wm.setTopmost(hwndOf(curtain), false)
    state = 'backdrop'
    gameDrawn = false
    if (over) lowerOnceGiven(over)
  })
}

/** Ce jeu tient-il l'écran à lui tout seul (gameScreen.ts), PAR-DESSUS le rideau ? Le joueur ne voit alors déjà plus que lui. */
export function isGameOverCurtain(game: wm.Hwnd): boolean {
  if (!curtain || curtain.isDestroyed() || !curtain.isVisible()) return false
  const hold = holdOf(game)
  return hold !== null && (hold.exclusive || wm.isShownAbove(game, hwndOf(curtain)))
}

/** Le minuteur de lowerOnceGiven, et l'écart entre deux coups d'œil (ms). */
let lowering: NodeJS.Timeout | null = null
const LOWER_LOOK = 50

/**
 * Un jeu a pris l'écran tout seul, par-dessus le rideau, et le rendrait si une fenêtre bougeait (gameScreen.ts). Le rideau reste donc où il
 * est, dessous, encore « toujours au-dessus » des autres programmes. Il redescend dès que le jeu a rendu l'écran, derrière le programme où
 * le joueur est allé : il le cacherait.
 */
function lowerOnceGiven(game: wm.Hwnd): void {
  stopLowering()
  lowering = setInterval(() => {
    if (!curtain || curtain.isDestroyed() || state !== 'backdrop') return stopLowering()
    if (wm.windowExists(game) && holdOf(game)) return
    stopLowering()
    const hwnd = hwndOf(curtain)
    const front = wm.getForegroundWindow()
    if (front !== null && wm.getWindowPid(front) !== process.pid) wm.stepBehind(hwnd, front)
    if (wm.isTopmost(hwnd)) wm.setTopmost(hwnd, false)
  }, LOWER_LOOK)
}

function stopLowering(): void {
  if (lowering) clearInterval(lowering)
  lowering = null
}

/** Attend `ms` millisecondes. */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Combien de temps on attend au plus que le jeu dessine quelque chose. */
const DRAWN_MAX_WAIT = 120_000

/**
 * Rideau en fond derrière le jeu : dès que le jeu a dessiné une image (le centre de l'écran n'est plus tout
 * noir), on sait qu'il cache entièrement le rideau. « Quitter » ou le bouton Xbox / PS pourront alors faire
 * apparaître le rideau en fondu PAR-DESSUS le jeu (voir coverScreen). Avant, un fondu du rideau aurait pu
 * laisser voir le bureau à travers un jeu encore vide.
 */
function watchGameDrawn(window: BrowserWindow): void {
  const started = Date.now()
  const timer = setInterval(() => {
    const stillWaiting = !window.isDestroyed() && state === 'backdrop' && !gameDrawn
    if (!stillWaiting || Date.now() - started > DRAWN_MAX_WAIT) return clearInterval(timer)
    if (!wm.isFullyCovered(hwndOf(window)) || !screenCenterHasPicture(window)) return
    clearInterval(timer)
    gameDrawn = true
  }, 500)
}

/**
 * À appeler régulièrement pendant la partie (chaque seconde, voir gameLauncher.ts). Le rideau est en fond,
 * noir et figé derrière le jeu :
 *  - plus rien ne le cache (le jeu a fermé ou caché sa fenêtre) : c'est lui que le joueur voit. Il se remet
 *    en marche TOUT DE SUITE : le noir s'efface en fondu, « Retour à Gamer Room… » s'anime. Sans ça, il
 *    restait figé jusqu'à la fin de la partie, qui attend que les programmes du jeu soient fermés (souvent
 *    quelques secondes après sa fenêtre : sauvegarde…). Il reste DERRIÈRE : si le jeu rouvre une fenêtre,
 *    elle passe toujours devant ;
 *  - de nouveau caché (le jeu est revenu devant) : il redevient noir et figé, sans que ça se voie.
 */
export function syncBackdrop(): void {
  const window = curtain
  if (!window || window.isDestroyed() || state !== 'backdrop' || !content) return
  const exposed = window.isVisible() && !wm.isFullyCovered(hwndOf(window))
  if (exposed === !content.still) return // (déjà dans le bon état)
  void enqueue(async () => {
    if (state !== 'backdrop' || !content) return
    await showContent(window, { ...content, still: !exposed, dark: !exposed })
  })
}

/** Le centre de l'écran du rideau contient-il autre chose que du noir ? (une photo d'un tiers de l'écran) */
function screenCenterHasPicture(window: BrowserWindow): boolean {
  const b = window.getBounds()
  const s = screen.dipToScreenRect(window, b) // (en vrais pixels, si Windows agrandit l'affichage)
  const rect = {
    left: s.x + Math.round(s.width / 3),
    top: s.y + Math.round(s.height / 3),
    right: s.x + Math.round((s.width * 2) / 3),
    bottom: s.y + Math.round((s.height * 2) / 3)
  }
  const image = wm.captureScreenRect(rect)
  if (!image) return false
  // Un pixel sur 16 suffit ; « pas noir » = assez lumineux. Il en faut au moins 1 % (pas un simple curseur)
  let bright = 0
  let total = 0
  for (let i = 0; i < image.pixels.length; i += 64) {
    total++
    if (image.pixels[i] + image.pixels[i + 1] + image.pixels[i + 2] > 60) bright++
  }
  return bright > total / 100
}

/** Les outils du rideau, pour les animations de lancement choisies dans les Paramètres (film/filmCurtain.ts, et lui seul). */
export const curtainTools = {
  /** Le rideau peut-il jouer une de ces animations ? (Changée à l'instant dans les Paramètres : pas encore.) */
  ready: (): boolean => !!curtain && !curtain.isDestroyed() && transparent && !curtain.webContents.isLoading(),
  window: getCurtain,
  hwndOf,
  enqueue,
  fade,
  state: () => state,
  /**
   * Il prend la place de l'écran, sans se montrer : au pixel près la même que le hub en plein écran (hub.ts). Avec un écran
   * agrandi par Windows (125 %…), la place d'Electron tombe parfois un pixel à côté : l'image bougerait au passage.
   */
  fit(window: BrowserWindow): void {
    const hub = getHub()
    const hwnd = hwndOf(window)
    const monitor = wm.getMonitorRectForWindow(hub ? hwndOf(hub) : hwnd)
    const off = (): number => {
      const now = wm.getWindowScreenRect(hwnd)
      return monitor ? Math.max(...(['left', 'top', 'right', 'bottom'] as const).map((side) => Math.abs(now[side] - monitor[side]))) : 0
    }
    if (off() > 0) fitToScreen(window)
    // (un vrai écart, plus grand, ce serait des bordures invisibles : les corriger rétrécirait le rideau)
    if (monitor && off() > 0 && off() <= 2) wm.setWindowRect(hwnd, monitor)
  },
  lowerOnceGiven,
  /** L'animation l'a posé là. (Son contenu d'origine ne compte plus. `gameDrawn` : s'il doit resservir, par prudence.) */
  set(next: typeof state): void {
    stopLowering()
    state = next
    content = null
    gameDrawn = false
    if (next === 'hidden') refreshCurtain()
  },
  /** L'animation tient toujours le rideau ? (Non : il a repris son contenu d'origine.) */
  held: (): boolean => content === null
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
