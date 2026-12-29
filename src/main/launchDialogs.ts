// Boîtes de dialogue qui bloquent un lancement.
//
// Pendant un lancement, le rideau reste « toujours au-dessus » (bouclier, voir setShield dans
// gameLauncher.ts) : tout ce qui s'ouvre est caché derrière l'écran de chargement. C'est voulu pour les
// launchers… mais pas pour une fenêtre qui ATTEND une réponse du joueur : « Choisir DirectX 11 / 12 »,
// « Une mise à jour est disponible », « Erreur : fichier manquant », réglages d'un vieux jeu Unity…
// Sans réponse, le jeu ne démarre jamais et on reste bloqué sur l'écran de chargement.
//
// Ici : quand une boîte de dialogue d'un programme du lancement apparaît et qu'elle POSE UNE QUESTION, elle
// est montrée dans le panneau de Gamer Room, au milieu de l'écran de chargement (même rendu que la fenêtre
// d'installation de Steam, voir launcherEmbed.ts), « toujours au-dessus ». On ne voit que la question, pas
// tout le launcher. Le panneau se ferme tout seul quand on y a répondu.
// Un simple message de Windows (« Erreur : fichier manquant… OK ») est même posé par Gamer Room lui-même (questionCard/).
// (Les fenêtres des MAGASINS, dessinées comme des pages web : launchQuestions.ts.)
//
// Pas les fenêtres qui n'attendent rien (« Compilation des shaders… » de The Witcher 3, une barre de
// chargement…) : elles passaient devant une fraction de seconde et cassaient l'écran de chargement. Une
// fenêtre ne passe devant que si :
//  - elle est encore là après DIALOG_MIN_AGE (une fenêtre qui s'ouvre et se ferme toute seule ne se voit pas) ;
//  - elle contient de quoi répondre (bouton, zone de texte, liste…) et pas de barre d'avancement
//    (voir wm.getDialogKind).
// Une fenêtre dessinée par le jeu lui-même (rien de reconnu) reste derrière : si elle bloque le lancement,
// le filet de sécurité le voit (6 s sans signe de vie → « Afficher le launcher » mis en avant).
//
// Le joueur ne veut pas répondre ? « Annuler » (B, Échap) : le jeu ne peut pas démarrer sans elle, le lancement est annulé.

import type { Game } from '@shared/types'
import { t } from '@shared/i18n'
import * as wm from './windowManager'
import { isDialogOfPanel, showWindowOnLoadingScreen } from './launcherEmbed'

/** Boîtes de dialogue qu'on a fait passer devant pendant ce lancement. */
const shown = new Set<wm.Hwnd>()
/** Quand chaque boîte de dialogue a été vue pour la première fois (voir DIALOG_MIN_AGE). */
const firstSeen = new Map<wm.Hwnd, number>()
/** Boîtes de dialogue laissées derrière parce qu'elles n'attendent rien (notées une fois dans les logs). */
const ignored = new Set<wm.Hwnd>()
/** Une boîte de dialogue doit être ouverte depuis au moins ce temps pour passer devant (ms). */
const DIALOG_MIN_AGE = 1_000

/** Cette fenêtre est-elle une boîte de dialogue qu'on a fait passer devant (et qui est encore ouverte) ? */
export function isShownDialog(hwnd: wm.Hwnd): boolean {
  return shown.has(hwnd) && wm.windowExists(hwnd)
}

/**
 * Cherche les NOUVELLES boîtes de dialogue (apparues depuis le lancement) d'un programme du lancement,
 * et les fait passer devant l'écran de chargement.
 *  - `windowsBefore` : fenêtres déjà ouvertes avant le clic sur « Jouer » (jamais concernées) ;
 *  - `launch.belongs` : ce programme fait-il partie du lancement (jeu, launcher, anti-triche…) ? `launch.isGame` : est-ce le jeu ?
 *  - `launch.game` : le jeu qui se lance (sa jaquette, si c'est Gamer Room qui pose la question). `launch.quit` : l'annuler.
 * Renvoie la boîte de dialogue mise devant (null s'il n'y en a pas de nouvelle) et si Windows a accepté de la
 * mettre « toujours au-dessus » (`onTop` : false = jeu lancé en administrateur, Windows refuse ; il faut
 * alors retirer le bouclier pour qu'elle soit visible).
 */
export function showNewDialogs(
  windowsBefore: Set<wm.Hwnd>,
  launch: { game: Game; belongs: (pid: number) => boolean; isGame: (pid: number) => boolean; quit: () => void }
): { dialog: wm.WindowInfo; onTop: boolean } | null {
  for (const dialog of wm.listDialogWindows()) {
    if (dialog.pid === process.pid || windowsBefore.has(dialog.hwnd) || shown.has(dialog.hwnd)) continue
    if (!launch.belongs(dialog.pid) || ignored.has(dialog.hwnd)) continue
    if (isDialogOfPanel(dialog.hwnd)) continue // (ouverte par celle que le joueur regarde : déjà posée par-dessus elle)
    const seenAt = firstSeen.get(dialog.hwnd)
    if (seenAt === undefined) {
      firstSeen.set(dialog.hwnd, Date.now())
      continue
    }
    if (Date.now() - seenAt < DIALOG_MIN_AGE) continue
    const kind = wm.getDialogKind(dialog.hwnd)
    if (kind !== 'question') {
      ignored.add(dialog.hwnd)
      console.log(
        `[launcher] Fenêtre "${dialog.title}" (pid ${dialog.pid}) laissée derrière l'écran de chargement : ` +
          (kind === 'progress' ? "barre d'avancement, elle n'attend rien" : 'aucun bouton reconnu')
      )
      continue
    }
    shown.add(dialog.hwnd)
    // Comme toute fenêtre d'un autre programme : dans le panneau de Gamer Room, au milieu de l'écran de
    // chargement (voir launcherEmbed.ts). Elle y reste « toujours au-dessus » jusqu'à ce qu'on y réponde.
    const onTop = showWindowOnLoadingScreen(dialog.hwnd, {
      question: true,
      store: dialog.title || t('Le jeu'),
      game: launch.game,
      belongs: (pid) => launch.belongs(pid),
      isGame: launch.isGame,
      onQuit: launch.quit
    })
    console.log(`[launcher] Boîte de dialogue qui attend le joueur : "${dialog.title}" (pid ${dialog.pid}) → panneau`)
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
  firstSeen.clear()
  ignored.clear()
}
