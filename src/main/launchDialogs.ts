// Boîtes de dialogue qui bloquent un lancement.
//
// Pendant un lancement, Gamer Room reste « toujours au-dessus » (bouclier, voir setHubShield dans
// gameLauncher.ts) : tout ce qui s'ouvre est caché derrière l'écran de chargement. C'est voulu pour les
// launchers… mais pas pour une fenêtre qui ATTEND une réponse du joueur : « Choisir DirectX 11 / 12 »,
// « Une mise à jour est disponible », « Erreur : fichier manquant », réglages d'un vieux jeu Unity…
// Sans réponse, le jeu ne démarre jamais et on reste bloqué sur l'écran de chargement.
//
// Ici : dès qu'une boîte de dialogue d'un programme du lancement apparaît, elle passe DEVANT l'écran de
// chargement (elle devient « toujours au-dessus », elle aussi). L'écran de chargement reste derrière :
// on ne voit que la question, pas tout le launcher.

import * as wm from './windowManager'

/** Boîtes de dialogue qu'on a fait passer devant pendant ce lancement. */
const shown = new Set<wm.Hwnd>()

/** Cette fenêtre est-elle une boîte de dialogue qu'on a fait passer devant (et qui est encore ouverte) ? */
export function isShownDialog(hwnd: wm.Hwnd): boolean {
  return shown.has(hwnd) && wm.windowExists(hwnd)
}

/**
 * Cherche les NOUVELLES boîtes de dialogue (apparues depuis le lancement) d'un programme du lancement,
 * et les fait passer devant l'écran de chargement.
 *  - `windowsBefore` : fenêtres déjà ouvertes avant le clic sur « Jouer » (jamais concernées) ;
 *  - `belongsToLaunch` : ce programme fait-il partie du lancement (jeu, launcher, anti-triche…) ?
 * Renvoie la boîte de dialogue mise devant (null s'il n'y en a pas de nouvelle) et si Windows a accepté de la
 * mettre « toujours au-dessus » (`onTop` : false = jeu lancé en administrateur, Windows refuse ; il faut
 * alors retirer le bouclier pour qu'elle soit visible).
 */
export function showNewDialogs(
  windowsBefore: Set<wm.Hwnd>,
  belongsToLaunch: (pid: number) => boolean
): { dialog: wm.WindowInfo; onTop: boolean } | null {
  for (const dialog of wm.listDialogWindows()) {
    if (dialog.pid === process.pid || windowsBefore.has(dialog.hwnd) || shown.has(dialog.hwnd)) continue
    if (!belongsToLaunch(dialog.pid)) continue
    shown.add(dialog.hwnd)
    const onTop = wm.setTopmost(dialog.hwnd, true)
    wm.bringToFront(dialog.hwnd)
    console.log(`[launcher] Boîte de dialogue qui attend le joueur : "${dialog.title}" (pid ${dialog.pid}) → devant`)
    return { dialog, onTop }
  }
  return null
}

/**
 * Fin du bouclier (le jeu est là, lancement annulé, launcher affiché) : les boîtes de dialogue encore ouvertes
 * ne sont plus « toujours au-dessus » (sinon elles resteraient par-dessus le jeu).
 * On s'en souvient quand même jusqu'au prochain lancement : elles ne sont pas remises devant une 2e fois.
 */
export function releaseDialogs(): void {
  for (const hwnd of shown) if (wm.windowExists(hwnd)) wm.setTopmost(hwnd, false)
}

/** Nouveau lancement : on oublie les boîtes de dialogue du lancement précédent. */
export function resetDialogs(): void {
  shown.clear()
}
