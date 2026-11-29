// Écrans d'accueil (« splash ») des launchers : jamais devant le rideau.
//
// Certains launchers ouvrent d'abord un petit écran d'accueil « toujours au-dessus », puis leur vraie fenêtre.
// Ex. le Riot Client : fenêtre 1300×600 sans barre de titre pendant 2-3 s, puis la vraie (1552×872).
// « Toujours au-dessus » comme le rideau, mais plus récent : elle passait DEVANT le rideau (flash), pendant
// une installation comme pendant un lancement.
//
// Windows nous prévient au moment même où une fenêtre apparaît (wm.watchWindowsShown) : tant que le rideau
// couvre l'écran, un écran d'accueil d'un launcher connu est aussitôt remis derrière (il n'est plus
// « toujours au-dessus », tout en bas de la pile). Il se ferme tout seul quand la vraie fenêtre arrive.
// Le panneau (launcherEmbed.ts) ne montre jamais ces fenêtres-là non plus.

import * as wm from './windowManager'
import { isKnownLauncherExe } from './knownLaunchers'
import { isCurtainCovering } from './curtain'
import { isPanelWindow } from './launcherEmbed'

let started = false

/** À appeler une fois au démarrage. */
export function startSplashGuard(): void {
  if (started) return
  started = true
  try {
    wm.watchWindowsShown((hwnd) => {
      try {
        if (!isCurtainCovering() || isPanelWindow(hwnd) || !wm.isWindowShown(hwnd)) return
        const info = wm.getWindowInfo(hwnd)
        if (!wm.isSplashWindow(info) || !isKnownLauncherExe(wm.getProcessPath(info.pid))) return
        console.log(`[splash] Écran d'accueil "${info.title}" remis derrière le rideau`)
        wm.sendToBack(hwnd) // (tout en bas de la pile : Windows lui retire aussi « toujours au-dessus »)
      } catch (error) {
        console.error("[splash] Erreur sur un écran d'accueil", error)
      }
    })
  } catch (error) {
    console.error('[splash] Alerte « fenêtre apparue » indisponible', error)
  }
}
