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
//
// Les NOTIFICATIONS des launchers aussi, pendant un lancement ou tant que le panneau est ouvert dans le hub : Steam
// qu'on vient de démarrer affichait la sienne (« Votre rétrospective est prête ! ») par-dessus Gamer Room.
// Pareil pour l'écran d'accueil du JEU qu'on lance (un programme du lancement en cours), s'il est petit.
//
// Seule exception : une liste ou un menu que le joueur ouvre dans la fenêtre du panneau (« Langue ▾ »…). Pour Windows, c'est
// aussi une petite fenêtre sans bords « toujours au-dessus » : panelPopups.ts la reconnaît, et elle reste devant.

import * as wm from './windowManager'
import { isKnownLauncherExe } from './knownLaunchers'
import { isCurtainCovering } from './curtain'
import { isHubPanelOpen, isPanelWindow, panelWindowRect, shownPanelWindow } from './launcherEmbed'
import { adoptPopup, startPanelPopups } from './panelPopups'
import { belongsToCurrentLaunch } from './gameLauncher'

let started = false

/** La fenêtre couvre-t-elle moins de 60 % de son écran ? (un écran d'accueil, pas un jeu en plein écran) */
function isSmall(info: wm.WindowInfo): boolean {
  const monitor = wm.getMonitorRectForWindow(info.hwnd)
  if (!monitor) return false
  const area = (info.rect.right - info.rect.left) * (info.rect.bottom - info.rect.top)
  return area < (monitor.right - monitor.left) * (monitor.bottom - monitor.top) * 0.6
}

/** Petite, « toujours au-dessus », dans le coin en bas à droite de l'écran : la place des notifications. */
function isInNotificationCorner(info: wm.WindowInfo): boolean {
  if (!wm.isTopmost(info.hwnd)) return false
  const monitor = wm.getMonitorRectForWindow(info.hwnd)
  if (!monitor) return false
  const { left, top, right, bottom } = info.rect
  const small = right - left < (monitor.right - monitor.left) * 0.3 && bottom - top < (monitor.bottom - monitor.top) * 0.25
  // (Elle arrive en glissant : au tout début, elle est encore sous le bas de l'écran)
  return small && right > monitor.right - 60 && top > monitor.top + (monitor.bottom - monitor.top) * 0.6
}

/**
 * Une notification de launcher : dans le coin de l'écran, et pas sur la fenêtre du panneau : là, une petite fenêtre du
 * launcher est un de ses menus (choix du disque de « Installer »…), dont le joueur a besoin.
 */
function isCornerNotification(info: wm.WindowInfo): boolean {
  const { left, top, right, bottom } = info.rect
  const panel = panelWindowRect()
  const onPanel = !!panel && left < panel.right && right > panel.left && top < panel.bottom && bottom > panel.top
  return isInNotificationCorner(info) && !onPanel
}

/** On regarde une petite fenêtre de launcher plusieurs fois (ms) : elle ne passe « au-dessus » qu'après être apparue */
const NOTIFICATION_LOOKS = [0, 60, 150, 300, 600, 1_200]

/** Un launcher ouvre une petite fenêtre pendant que Gamer Room montre le sien : si c'est une notification, derrière. */
function watchNotification(hwnd: wm.Hwnd): void {
  for (const delay of NOTIFICATION_LOOKS) {
    setTimeout(() => {
      try {
        if ((!isCurtainCovering() && !isHubPanelOpen()) || isPanelWindow(hwnd) || !wm.isWindowShown(hwnd)) return
        if (!isCornerNotification(wm.getWindowInfo(hwnd))) return
        console.log("[splash] Notification d'un launcher rangée derrière Gamer Room")
        wm.sendToBack(hwnd)
      } catch (error) {
        console.error('[splash] Erreur sur une notification', error)
      }
    }, delay)
  }
}

/** Une fenêtre vient d'apparaître : un écran d'accueil ou une notification passent derrière. */
function guard(hwnd: wm.Hwnd): void {
  const curtain = isCurtainCovering()
  if ((!curtain && !isHubPanelOpen()) || isPanelWindow(hwnd) || !wm.isWindowShown(hwnd)) return
  const info = wm.getWindowInfo(hwnd)
  const fromLauncher = isKnownLauncherExe(wm.getProcessPath(info.pid))
  if (fromLauncher) watchNotification(hwnd)
  if (!wm.isSplashWindow(info)) return
  // D'un launcher connu, ou d'un programme du lancement en cours (l'écran d'accueil du JEU lui-même). Pour
  // celui-ci, seulement s'il est petit : la vraie fenêtre d'un jeu en plein écran est souvent, elle aussi,
  // « toujours au-dessus » et sans bords, et elle ne doit pas être rangée derrière.
  if (!curtain || (!fromLauncher && !(belongsToCurrentLaunch(info.pid) && isSmall(info)))) return
  console.log(`[splash] Écran d'accueil "${info.title}" remis derrière le rideau`)
  wm.sendToBack(hwnd) // (tout en bas de la pile : Windows lui retire aussi « toujours au-dessus »)
}

/** À appeler une fois au démarrage. */
export function startSplashGuard(): void {
  if (started) return
  started = true
  startPanelPopups(shownPanelWindow, guard)
  try {
    wm.watchWindowsShown((hwnd) => {
      try {
        // (Dans le coin des notifications, même contre une grande fenêtre de launcher : traitée comme une notification)
        if (isInNotificationCorner(wm.getWindowInfo(hwnd)) || !adoptPopup(hwnd)) guard(hwnd)
      } catch (error) {
        console.error("[splash] Erreur sur un écran d'accueil", error)
      }
    })
  } catch (error) {
    console.error('[splash] Alerte « fenêtre apparue » indisponible', error)
  }
}
