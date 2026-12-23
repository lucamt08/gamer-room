// La « doublure » du rideau : une fenêtre toute noire, posée derrière le jeu pendant la partie, juste derrière
// le rideau.
//
// Pourquoi : pour « Quitter le jeu » (et le bouton Xbox / PS), le rideau quitte sa place derrière le jeu et
// revient PAR-DESSUS lui en fondu, en partant de transparent. Pendant ce fondu (une demi-seconde), plus rien ne
// protège le bureau : si le jeu disparaît à ce moment-là, on voyait le bureau et les fenêtres des launchers à
// travers le rideau. Vu avec Metro 2033 Redux (plein écran exclusif : il se retire dès qu'il perd la main), un
// dixième de seconde, une fois sur deux. Avec la doublure, on voit du noir : jeu → noir → « Retour à Gamer Room… ».
//
// C'est une fenêtre sans page web (BaseWindow) : elle ne coûte rien pendant la partie, rien ne s'y dessine.
// Toutes les fonctions sont appelées par curtain.ts, et par lui seul.

import { BaseWindow, type Rectangle } from 'electron'
import * as wm from './windowManager'

let backing: BaseWindow | null = null
/** Le jeu derrière lequel elle est rangée */
let game: wm.Hwnd | null = null
/** Pendant un fondu : le jeu était-il là au début ? (null = pas encore regardé, voir keepBackingUnder) */
let watching: boolean | null = null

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
    game = behindGame
    watching = null
    window.setBounds(bounds)
    if (!window.isVisible()) window.showInactive()
    wm.setTopmost(hwndOf(window), false)
    wm.placeBehind(hwndOf(window), behindGame)
  } catch (error) {
    console.warn('[rideau] Fond noir impossible', error) // (sans elle, tout marche comme avant)
  }
}

/**
 * Pendant le fondu du rideau par-dessus le jeu, à chaque image : le jeu a disparu ? La doublure se range juste sous
 * le rideau. (Un launcher à qui Windows donne la main à ce moment-là passe devant elle, sinon.)
 * Pas si la fenêtre connue n'était déjà plus là au début du fondu : le jeu en a ouvert une autre, il est toujours
 * à l'écran.
 */
export function keepBackingUnder(curtain: wm.Hwnd): void {
  if (!backing || backing.isDestroyed() || !backing.isVisible() || game === null) return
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

/** Le rideau couvre tout, ou la partie est finie : la doublure ne sert plus. */
export function hideBacking(): void {
  game = null
  watching = null
  if (backing && !backing.isDestroyed() && backing.isVisible()) backing.hide()
}
