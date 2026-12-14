// Barre des tâches de Windows cachée pendant qu'on utilise Gamer Room (façon console).
//
// Règle :
//  - Gamer Room est utilisée (hub affiché, ou une partie en cours) → barre des tâches cachée ;
//  - la SEULE façon de la faire revenir : la touche Windows (menu Démarrer, recherche, centre de
//    notifications…). Elle reste alors visible, même si on ouvre un autre programme depuis le menu Démarrer,
//    jusqu'à ce que Gamer Room reprenne la main (clic dessus, bouton de la manette…) ;
//  - Gamer Room fermée, ou seulement près de l'horloge → barre des tâches visible.
//
// Sécurité : une barre des tâches cachée le RESTE si Gamer Room plante (c'est Windows qui la garde ainsi).
// On la remontre donc au démarrage de l'appli (au cas où la fois d'avant a planté) et à sa fermeture,
// même sur une erreur (« exit » de Node). En dernier recours : redémarrer le PC la fait revenir.
//
// Le code Win32 (cacher / remontrer) est dans windowManager.ts (setTaskbarVisible).

import { app } from 'electron'
import { basename } from 'node:path'
import * as wm from './windowManager'
import { getHub, keepHubFullSize } from './hub'
import { isGameRunning } from './gameLauncher'
import { getCurtainWindow } from './curtain'

// Windows nous prévient tout de suite (wm.watchForegroundAndTaskbar) ; la vérification régulière n'est qu'un
// filet de sécurité (ex. le hub qui se cache ou réapparaît, sans changement de premier plan)
const TICK = 500

/**
 * Les programmes de Windows ouverts par la touche Windows : menu Démarrer, recherche, centre de
 * notifications / paramètres rapides (Windows 10 et 11).
 */
const WINDOWS_KEY_EXES = /^(startmenuexperiencehost|searchhost|searchapp|searchui|shellexperiencehost)\.exe$/i

/** La touche Windows a été utilisée : barre des tâches visible jusqu'au retour dans Gamer Room. */
let revealed = false
/** Chemin du .exe de chaque processus (lu une seule fois) */
const exeOf = new Map<number, string | null>()

/** Démarre le suivi (une fois, au démarrage de l'appli). */
export function startTaskbarControl(): void {
  // Un plantage la fois d'avant a pu la laisser cachée
  wm.setTaskbarVisible(true)

  const safeUpdate = (): void => {
    try {
      update()
    } catch (error) {
      console.error('[barre des tâches] Erreur', error)
    }
  }
  setInterval(safeUpdate, TICK)
  try {
    wm.watchForegroundAndTaskbar(safeUpdate)
  } catch (error) {
    console.error('[barre des tâches] Alerte de Windows indisponible (vérification régulière seulement)', error)
  }

  // Toujours la remontrer en partant
  app.on('will-quit', () => wm.setTaskbarVisible(true))
  process.on('exit', () => wm.setTaskbarVisible(true))
}

function update(): void {
  const foreground = wm.getForegroundWindow()
  if (foreground !== null) {
    const pid = wm.getWindowPid(foreground)
    if (pid === process.pid) {
      revealed = false // retour dans Gamer Room (hub, écran de chargement, menu en jeu)
    } else if (openedByWindowsKey(foreground, pid)) {
      revealed = true
    }
  }

  const hub = getHub()
  // (rideau à l'écran : entre la fin d'une partie et le retour du hub, ni partie ni hub pendant une demi-seconde,
  // et la barre des tâches sortait par-dessus « Retour à Gamer Room… »)
  const inUse = (hub !== null && hub.isVisible() && !hub.isMinimized()) || isGameRunning() || getCurtainWindow() !== null
  wm.setTaskbarVisible(!inUse || revealed)
  // Le hub couvre tout l'écran, même quand une autre fenêtre a la main (voir keepHubFullSize)
  keepHubFullSize()
}

/** La fenêtre au premier plan vient-elle de la touche Windows (menu Démarrer…) ou de la barre des tâches ? */
function openedByWindowsKey(hwnd: wm.Hwnd, pid: number): boolean {
  if (wm.isTaskbarWindow(hwnd)) return true
  if (!exeOf.has(pid)) {
    if (exeOf.size > 200) exeOf.clear() // (les numéros de processus finissent par être réutilisés)
    exeOf.set(pid, wm.getProcessPath(pid))
  }
  const path = exeOf.get(pid)
  return path !== null && path !== undefined && WINDOWS_KEY_EXES.test(basename(path))
}
