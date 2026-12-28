// Le FOND NOIR : une fenêtre toute noire, qui sert à deux moments.
//
// 1. La « doublure » du rideau : elle est derrière le jeu pendant la partie, juste derrière le rideau.
// Pourquoi : pour « Quitter le jeu » (et le bouton Xbox / PS), le rideau quitte sa place derrière le jeu et
// revient PAR-DESSUS lui en fondu, en partant de transparent. Pendant ce fondu (une demi-seconde), plus rien ne
// protège le bureau : si le jeu disparaît à ce moment-là, on voyait le bureau et les fenêtres des launchers à
// travers le rideau. Vu avec Metro 2033 Redux (plein écran exclusif : il se retire dès qu'il perd la main), un
// dixième de seconde, une fois sur deux. Avec la doublure, on voit du noir : jeu → noir → « Retour à Gamer Room… ».
//
// 2. Le « cache » : elle passe DEVANT le jeu figé, juste sous notre fenêtre qui montre sa photo (menu en jeu, rideau). On ne la voit pas.
// Pourquoi : un jeu figé ne dessine plus rien, mais Windows le voit encore, derrière notre fenêtre transparente. Or, sur un écran qui
// suit le rythme du jeu (G-Sync, FreeSync), c'est lui qui le donne : figé, il fait tomber l'écran au plus lent, 48 images par seconde au
// lieu de 174, et nos animations avec lui. Elles saccadaient donc juste quand on voyait le jeu, et jamais quand le hub le cachait
// (mesuré avec Baldur's Gate 3, 26/12/2026). Caché par cette fenêtre, qui n'est pas transparente, le jeu ne compte plus.
//
// C'est une fenêtre sans page web (BaseWindow) : elle ne coûte rien, rien ne s'y dessine.

import { BaseWindow, type Rectangle } from 'electron'
import * as wm from './windowManager'

let backing: BaseWindow | null = null
/** Le jeu derrière lequel elle est rangée */
let game: wm.Hwnd | null = null
/** Pendant un fondu : le jeu était-il là au début ? (null = pas encore regardé, voir keepBackingUnder) */
let watching: boolean | null = null
/** Elle sert de cache : le minuteur qui vérifie que notre fenêtre est toujours par-dessus (voir shadeGame). */
let shade: NodeJS.Timeout | null = null
/** Écart entre deux vérifications (ms). */
const SHADE_WATCH_EVERY = 250

function getBacking(): BaseWindow {
  if (backing && !backing.isDestroyed()) return backing
  const window = new BaseWindow({
    show: false,
    frame: false,
    thickFrame: false, // (comme le rideau : sinon une ligne d'1 pixel en haut)
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    focusable: false, // ne prend jamais la main
    skipTaskbar: true,
    hasShadow: false,
    backgroundColor: '#000000',
    title: 'Gamer Room — fond noir' // pas-a-traduire
  })
  window.on('closed', () => {
    if (backing === window) backing = null
  })
  wm.removeWindowDecorations(hwndOf(window))
  backing = window
  return window
}

function hwndOf(window: BaseWindow): wm.Hwnd {
  return wm.hwndFromBuffer(window.getNativeWindowHandle())
}

/**
 * Pose la doublure derrière le jeu. À appeler pendant que le rideau, opaque, couvre encore tout (une fenêtre qui
 * s'affiche passe un instant devant les autres), et AVANT de ranger le rideau derrière le jeu : la pile devient
 * jeu, rideau, doublure.
 */
export function placeBacking(bounds: Rectangle, behindGame: wm.Hwnd): void {
  try {
    const window = getBacking()
    stopShade()
    game = behindGame
    watching = null
    show(window, bounds)
    wm.setTopmost(hwndOf(window), false)
    wm.tuckBehindGame(hwndOf(window), behindGame)
  } catch (error) {
    console.warn('[rideau] Fond noir impossible', error) // (sans elle, tout marche comme avant)
  }
}

/** À l'écran, en haut des fenêtres normales. (Cachée « toujours au-dessus », elle réapparaîtrait par-dessus NOTRE fenêtre.) */
function show(window: BaseWindow, bounds: Rectangle): void {
  window.setBounds(bounds)
  if (window.isVisible()) return
  wm.setTopmost(hwndOf(window), false)
  window.showInactive()
}

/**
 * Le cache : elle passe devant `frozen`, le jeu FIGÉ (ou qui va l'être), juste sous `ours`, une de nos fenêtres qui couvre l'écran et montre
 * DÉJÀ la photo du jeu (sinon le joueur verrait du noir). Elle ne se montre pas si `ours` n'est pas devant, et s'en va toute seule si elle n'y est plus.
 */
export function shadeGame(ours: wm.Hwnd, frozen: wm.Hwnd, bounds: Rectangle): void {
  try {
    if (!wm.isShownAbove(ours, frozen)) return
    const window = getBacking()
    const hwnd = hwndOf(window)
    stopShade()
    show(window, bounds)
    wm.placeBehind(hwnd, ours)
    shade = setInterval(() => {
      if (wm.isShownAbove(ours, hwnd)) return
      console.warn('[rideau] Fond noir : plus rien ne le cache, il s’en va')
      hideBacking()
    }, SHADE_WATCH_EVERY)
  } catch (error) {
    console.warn('[rideau] Fond noir devant le jeu impossible', error) // (sans lui, l'animation est seulement moins fluide)
  }
}

/** Sert-elle de cache en ce moment ? */
export const isGameShaded = (): boolean => shade !== null

/**
 * Fin du cache. TOUJOURS avant que le jeu se réveille, et avant que notre fenêtre s'en aille. Elle redevient la doublure du rideau, juste
 * derrière lui ; ou, s'il n'est pas à l'écran (`curtain` : null, le jeu est dans une petite fenêtre), elle disparaît.
 */
export function unshadeGame(curtain: wm.Hwnd | null): void {
  if (!shade) return
  if (!curtain || !backing || backing.isDestroyed()) return hideBacking()
  stopShade()
  wm.tuckBehindGame(hwndOf(backing), curtain)
}

function stopShade(): void {
  if (shade) clearInterval(shade)
  shade = null
}

/**
 * Pendant le fondu du rideau par-dessus le jeu, à chaque image : le jeu a disparu ? La doublure se range juste sous
 * le rideau. (Un launcher à qui Windows donne la main à ce moment-là passe devant elle, sinon.)
 * Pas si la fenêtre connue n'était déjà plus là au début du fondu : le jeu en a ouvert une autre, il est toujours
 * à l'écran.
 */
export function keepBackingUnder(curtain: wm.Hwnd): void {
  if (!backing || backing.isDestroyed() || !backing.isVisible() || game === null || shade) return
  try {
    const shown = wm.isWindowShown(game) && !wm.isMinimized(game)
    if (watching === null) watching = shown
    if (shown || !watching) return
    game = null // (une seule fois)
    console.log('[rideau] Le jeu a disparu pendant le fondu : fond noir juste sous le rideau')
    wm.placeBehind(hwndOf(backing), curtain)
  } catch (error) {
    console.warn('[rideau] Fond noir : impossible de le remonter', error)
  }
}

/** Le rideau couvre tout, ou la partie est finie : elle ne sert plus. */
export function hideBacking(): void {
  stopShade()
  game = null
  watching = null
  if (backing && !backing.isDestroyed() && backing.isVisible()) backing.hide()
}
