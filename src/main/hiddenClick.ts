// Cliquer dans la fenêtre d'un autre programme SANS la montrer : elle reste cachée derrière Gamer Room
// (l'écran de chargement, ou le hub), et Gamer Room laisse passer UN clic à travers lui.
//
// Pourquoi une vraie souris ? Beaucoup de launchers ignorent les faux clics envoyés par message (essayé avec
// le launcher Larian, en WPF), et les pages web (Steam, Epic) ne se laissent pas « appuyer » par
// l'accessibilité de Windows. Un vrai clic marche partout où un humain peut cliquer.
//
// Comment :
//  1. la fenêtre monte en haut des fenêtres normales, mais reste sous Gamer Room (« toujours au-dessus ») ;
//  2. Gamer Room laisse passer la souris (setIgnoreMouseEvents) ;
//  3. on VÉRIFIE que le clic tomberait bien sur cette fenêtre (sinon on ne clique pas : jamais à l'aveugle) ;
//  4. le curseur devient invisible, va sur le bouton, clique, revient à sa place ; Gamer Room reprend la souris
//     et la main (le clic a donné la main à l'autre programme).
//  5. Gamer Room laisse encore passer la souris ≈ 0,5 s : un programme fait avec Chrome (Steam…) ne se redessine
//     que pendant qu'il n'est pas complètement caché, et doit dessiner le résultat du clic (case cochée…).
// Tout ça dure ≈ 0,7 s, derrière l'écran : le joueur ne voit rien.
//
// Limite : Windows interdit de cliquer dans un programme lancé en administrateur (le clic ne part pas).

import type { BrowserWindow } from 'electron'
import * as wm from './windowManager'
import { hidePadCursor, showPadCursor } from './padCursor'

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/** Après le clic, le temps laissé au programme pour dessiner le résultat (voir plus bas) */
const REDRAW_MS = 450

/** Un clic à la fois (deux clics mélangés feraient n'importe quoi avec la souris) */
let busy = false

/**
 * Clique à (`x`, `y`) — pixels réels de l'écran — dans la fenêtre `target`, cachée derrière `host` (la fenêtre de
 * Gamer Room qui la couvre). `refocus` : redonne la main à Gamer Room après le clic.
 * Renvoie false si le clic n'a pas été fait (il serait tombé ailleurs, ou un autre clic est en cours).
 */
export async function clickBehind(
  host: BrowserWindow | null,
  target: wm.Hwnd,
  x: number,
  y: number,
  refocus: () => void
): Promise<boolean> {
  if (busy || !host || host.isDestroyed() || !wm.windowExists(target)) return false
  busy = true
  const cursor = wm.getCursorPos()
  let clicked = false
  try {
    wm.setTopmost(target, false)
    wm.raiseWithoutFocus(target)
    host.setIgnoreMouseEvents(true)
    await delay(50)
    const under = wm.windowAtPoint(x, y)
    if (under === null || BigInt(under) !== BigInt(target)) {
      console.log(`[clic-caché] Le clic tomberait sur une autre fenêtre (${under}) : pas de clic`)
      return false
    }
    showPadCursor('invisible')
    wm.setCursorPos(x, y)
    await delay(60) // (le programme doit « voir » la souris arriver, sinon certains ignorent le clic)
    wm.mouseButton('left', true)
    await delay(50)
    wm.mouseButton('left', false)
    await delay(30)
    clicked = true
    // Les programmes faits avec Chrome (Steam, Epic…) ne se redessinent PAS quand leur fenêtre est complètement
    // cachée : la photo suivante montrerait encore l'ancien état (case toujours cochée). Pendant que Gamer Room
    // laisse passer la souris, Windows les compte comme visibles : on lui laisse le temps de dessiner le résultat.
    wm.setCursorPos(cursor.x, cursor.y)
    await delay(REDRAW_MS)
    return true
  } finally {
    wm.setCursorPos(cursor.x, cursor.y)
    if (!host.isDestroyed()) host.setIgnoreMouseEvents(false)
    hidePadCursor()
    if (clicked) refocus()
    busy = false
  }
}
