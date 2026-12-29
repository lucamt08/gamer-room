// Garde d'après annulation : un lancement annulé ne doit JAMAIS finir par ouvrir le jeu.
//
// Le problème : « Annuler » ferme les programmes du lancement qu'on connaît à ce moment-là. Mais le jeu peut
// démarrer APRÈS : Steam (ou Epic, Battle.net…) a déjà reçu l'ordre de le lancer et le fait quelques secondes
// plus tard ; un launcher ou un relais démarre le jeu juste au moment où on annule ; Steam finit une mise à
// jour puis lance le jeu. Le jeu apparaissait alors tout seul par-dessus le hub, sans écran de chargement,
// et Gamer Room ne le suivait plus (pas de « Reprendre », pas de menu en jeu).
//
// La parade, générale (rien de propre à un jeu ou à un magasin) : après une annulation, on continue de
// regarder les programmes pendant un moment. Tout programme DU JEU démarré depuis le lancement est fermé dès
// qu'il apparaît, et les fenêtres de launchers ouvertes par ce lancement sont fermées poliment.
//
// Le magasin, lui, n'est pas fermé, mais il ne doit pas non plus « sauter au visage » : Steam était fermé, on lance
// un jeu, on annule… et Steam, qui finissait de démarrer, ouvrait sa grande fenêtre puis ses « Offres spéciales »
// par-dessus le hub, quelques secondes après le retour. Pendant la garde, le hub reste donc « toujours au-dessus » :
// ces fenêtres s'ouvrent DERRIÈRE lui (on ne les voit jamais), et s'il perd la main à cause d'elles, il la reprend.
// Dès que le joueur va de lui-même dans un autre programme, le hub redevient une fenêtre normale.
//
// Ce qui n'est jamais fermé : les magasins (Steam, Epic… restent ouverts), les programmes vitaux de Windows,
// et tout ce qui tournait déjà avant le lancement.
//
// Durée : 60 s, prolongée tant que le magasin met le jeu à jour. Le joueur est revenu dans le hub pendant une mise à jour ? Le magasin
// la finit, puis lancerait le jeu tout seul : la garde l'attend, même des heures (elle regarde alors moins souvent, et ne tient plus
// le hub devant). Elle s'arrête quand on relance ce jeu (makeWayForLaunch), sinon elle fermerait le nouveau lancement. Si c'est un
// AUTRE qu'on lance, elle reste « de côté » : elle ne surveille plus que les programmes du premier.

import { execFile } from 'node:child_process'
import type { Game } from '@shared/types'
import { launchedByStore } from '@shared/launch'
import * as wm from './windowManager'
import { isInside, samePath } from './launchLearning'
import { isInstallerExe, isKnownLauncherExe, isPublisherLauncherExe, isSteamClientExe, storeOfWindowExe } from './knownLaunchers'

/** On regarde les programmes toutes les 150 ms : le jeu est fermé avant d'avoir eu le temps d'ouvrir sa fenêtre. */
const CHECK_INTERVAL = 150
/** Durée de la garde après l'annulation (ou après la fin du téléchargement d'une mise à jour). */
const GUARD_TIME = 60_000
/** Une mise à jour qui dure : passée la première minute, on ne regarde que tous les … ms. */
const CALM_INTERVAL = 500

/** Ce que la garde doit savoir du lancement annulé. */
export interface CancelledLaunch {
  game: Game
  /** Heure à partir de laquelle un programme peut faire partie du lancement (voir launchTime de gameLauncher.ts). */
  launchTime: number
  /** Les programmes du lancement déjà connus (celui qu'on a lancé, ses enfants…). */
  knownPids: Set<number>
  /** Les fenêtres ouvertes avant le lancement (jamais fermées). */
  windowsBeforeLaunch: Set<wm.Hwnd>
  /** Le magasin télécharge-t-il encore une mise à jour de ce jeu ? (la garde dure tant que oui) */
  stillUpdating: () => boolean
  /** Appelé quand la garde vient de fermer un programme du jeu (pour redonner la main au hub). */
  afterKill: () => void
  /**
   * Le hub, s'il est seul à l'écran (affiché, pas de partie ni de lancement en cours), sinon null. `busy` : un autre s'en occupe
   * en ce moment et règle « toujours au-dessus » (le panneau des fenêtres, launcherEmbed.ts ; un ordre à Steam, steamButton.ts).
   */
  hub: () => { hwnd: wm.Hwnd; busy: boolean } | null
  /** Redonne la main au hub (une fenêtre du magasin, ouverte derrière lui, vient de la prendre). */
  refocusHub: () => void
}

interface Guard {
  launch: CancelledLaunch
  startedAt: number
  checkedAt: number
  /** Un autre jeu a été lancé depuis (voir en haut du fichier). */
  aside: boolean
  /** Fin prévue (repoussée tant qu'une mise à jour se télécharge). */
  until: number
  /** Programmes déjà examinés qui ne sont pas « du jeu » (lire le chemin d'un programme coûte un peu). */
  ignored: Set<number>
  /** Programmes déjà fermés (on ne redemande pas leur fermeture à chaque passage). */
  killed: Set<number>
  /** Fenêtres déjà fermées poliment. */
  closed: Set<wm.Hwnd>
  /** Le hub, si c'est la garde qui l'a mis « toujours au-dessus » (à défaire à la fin). */
  topmostHub: wm.Hwnd | null
  /** Le joueur est allé dans un autre programme : on ne tient plus le hub au-dessus. */
  userLeft: boolean
  /** Fenêtres du magasin à qui le hub a déjà repris la main (une seule ligne dans le journal par fenêtre). */
  refocused: Set<wm.Hwnd>
  timer: NodeJS.Timeout
}

/** Une garde par jeu : celle du dernier lancement annulé, et celles d'avant dont le jeu se met encore à jour. */
const guards = new Map<string, Guard>()

/** Démarre la garde pour ce lancement annulé. */
export function startCancelGuard(launch: CancelledLaunch): void {
  makeWayForLaunch(launch.game)
  const g: Guard = {
    launch,
    startedAt: Date.now(),
    checkedAt: 0,
    aside: false,
    until: Date.now() + GUARD_TIME,
    ignored: new Set(),
    killed: new Set(),
    closed: new Set(),
    topmostHub: null,
    userLeft: false,
    refocused: new Set(),
    timer: setInterval(() => {
      try {
        check(g)
      } catch (error) {
        console.error("[launcher] Erreur pendant la garde d'après annulation", error)
      }
    }, CHECK_INTERVAL)
  }
  guards.set(launch.game.id, g)
  console.log(`[launcher] Garde d'après annulation démarrée pour "${launch.game.name}"`)
  check(g) // (tout de suite : un programme du jeu tourne peut-être déjà, sans fenêtre)
}

/** Ce jeu se lance : sa garde s'arrête, et celle d'un autre qui se met encore à jour lui laisse la place (voir en haut du fichier). */
export function makeWayForLaunch(game: Game): void {
  for (const [id, g] of [...guards]) {
    if (id === game.id || !g.launch.stillUpdating()) {
      stop(g)
      continue
    }
    g.aside = true
    releaseHub(g)
  }
}

function stop(g: Guard): void {
  clearInterval(g.timer)
  releaseHub(g)
  guards.delete(g.launch.game.id)
}

/** Le hub redevient une fenêtre normale (si c'est la garde qui l'avait mis « toujours au-dessus »). */
function releaseHub(g: Guard): void {
  if (g.topmostHub !== null && wm.windowExists(g.topmostHub)) wm.setTopmost(g.topmostHub, false)
  g.topmostHub = null
}

/** Cette fenêtre vient-elle du lancement annulé ? (un magasin ou un launcher, ouverte depuis le lancement) */
function isWindowOfLaunch(g: Guard, hwnd: wm.Hwnd): boolean {
  if (g.launch.windowsBeforeLaunch.has(hwnd)) return false
  const pid = wm.getWindowPid(hwnd)
  const path = wm.getProcessPath(pid)
  return !!path && (isSteamClientExe(path) || !!storeOfWindowExe(path) || isKnownLauncherExe(path) || isGameOfLaunch(g, pid, path))
}

/**
 * Tient le hub devant ce que le lancement annulé ouvre encore (voir en haut du fichier) : « toujours au-dessus »
 * tant qu'il est seul à l'écran, et la main reprise si une fenêtre du magasin la lui a prise.
 */
function keepHubInFront(g: Guard): void {
  const hub = g.launch.hub()
  if (!hub) return releaseHub(g) // (hub caché, autre partie… : plus rien à tenir)
  if (hub.busy) {
    g.topmostHub = null // (l'autre a pris le relais : c'est lui qui défera « toujours au-dessus »)
    return
  }
  if (g.userLeft) return
  const foreground = wm.getForegroundWindow()
  if (foreground !== null && foreground !== hub.hwnd && wm.getWindowPid(foreground) !== process.pid) {
    if (!isWindowOfLaunch(g, foreground)) {
      // Le joueur est passé dans un autre programme : on ne le gêne pas
      g.userLeft = true
      return releaseHub(g)
    }
    if (!g.refocused.has(foreground)) console.log(`[launcher] Lancement annulé : une fenêtre du magasin s'ouvre quand même, le hub reste devant`)
    g.refocused.add(foreground)
    if (g.topmostHub === null) {
      wm.setTopmost(hub.hwnd, true)
      g.topmostHub = hub.hwnd
    }
    g.launch.refocusHub()
    return
  }
  if (g.topmostHub === null) {
    wm.setTopmost(hub.hwnd, true)
    g.topmostHub = hub.hwnd
  }
}

/** Ce programme est-il le jeu annulé (ou un de ses programmes) ? Jamais un magasin ni un launcher connu. */
function isGameOfLaunch(g: Guard, pid: number, path: string | null): boolean {
  const { game, knownPids } = g.launch
  if (!path || isSteamClientExe(path) || storeOfWindowExe(path)) return false
  if (samePath(path, game.realExePath)) return true
  if (game.gameFolder && isInside(path, game.gameFolder) && !isInstallerExe(path)) return true
  // Jeu lancé directement, launcher ou relais : le programme lancé et toute sa « famille »
  return !launchedByStore(game) && knownPids.has(pid)
}

function check(g: Guard): void {
  if (guards.get(g.launch.game.id) !== g) return
  const now = Date.now()
  const updating = g.launch.stillUpdating()
  if (updating) g.until = now + GUARD_TIME
  if (now > g.until) {
    console.log(`[launcher] Garde d'après annulation terminée pour "${g.launch.game.name}"`)
    return stop(g)
  }
  const calm = updating && now - g.startedAt > GUARD_TIME
  if (calm && now - g.checkedAt < CALM_INTERVAL) return
  g.checkedAt = now

  if (calm) {
    releaseHub(g)
    g.userLeft = false // (à la fin de la mise à jour, le hub se tient de nouveau devant ce que le magasin ouvre… s'il est à l'écran)
  } else if (![...guards.values()].some((other) => other !== g && other.topmostHub !== null)) keepHubInFront(g)

  const { game, launchTime, knownPids, windowsBeforeLaunch } = g.launch
  const processes = wm.snapshotProcesses()
  // La « famille » du programme lancé grandit peut-être encore (un relais qui démarre le jeu en se fermant)
  if (!launchedByStore(game)) {
    for (const root of [...knownPids]) for (const pid of wm.getProcessTree(root, processes, launchTime)) knownPids.add(pid)
  }

  let stolen = false
  for (const [pid, info] of processes) {
    if (g.ignored.has(pid) || g.killed.has(pid) || pid === process.pid) continue
    const start = wm.getProcessStartTime(pid)
    const old = start !== null && start < launchTime
    const path = old ? null : wm.getProcessPath(pid)
    // Tournait avant le lancement, vital pour Windows, ou pas du jeu : on n'y touche pas (et on ne le relit plus)
    if (old || wm.isProtectedProcess(info.exeName) || !isGameOfLaunch(g, pid, path)) {
      g.ignored.add(pid)
      continue
    }
    g.killed.add(pid)
    console.log(`[launcher] Lancement annulé : "${info.exeName}" (pid ${pid}) a démarré quand même, on le ferme`)
    stolen = true
    // Sa fenêtre est peut-être déjà là (un écran d'accueil s'affiche dès le démarrage) : cachée d'abord, puis le
    // programme fermé SUR-LE-CHAMP. La commande taskkill, elle, met 0,3 s à démarrer : la fenêtre du jeu restait
    // une demi-seconde par-dessus le hub (vu avec Elden Ring et son anti-triche). Elle ne sert plus que de secours.
    for (const hwnd of wm.listAllWindowHandles()) if (wm.getWindowPid(hwnd) === pid) wm.hideWindow(hwnd)
    if (wm.terminateProcess(pid)) continue
    if (wm.getProcessStartTime(pid) === null) continue // (déjà fermé entre-temps : rien à faire)
    execFile('taskkill', ['/PID', String(pid), '/F'], (error) => {
      // (Programme déjà fermé entre-temps : c'est ce qu'on voulait, pas une erreur à noter)
      if (error && wm.getProcessStartTime(pid) !== null) console.warn(`[launcher] taskkill ${pid} :`, error.message)
    })
  }
  // Le programme fermé avait pris la main : Windows ne la rend à personne tout seul (clavier dans le vide)
  if (stolen) g.launch.afterKill()

  // Fenêtres de launchers ouvertes par ce lancement (launcher de l'éditeur démarré par Steam…) : fermées poliment.
  // (Pas une garde « de côté » : ce sont peut-être celles de l'autre jeu)
  if (g.aside) return
  for (const w of wm.listAppWindows()) {
    if (w.pid === process.pid || windowsBeforeLaunch.has(w.hwnd) || g.closed.has(w.hwnd) || g.killed.has(w.pid)) continue
    const path = wm.getProcessPath(w.pid)
    if (!path || isSteamClientExe(path) || storeOfWindowExe(path)) continue
    const start = wm.getProcessStartTime(w.pid)
    if (start !== null && start < launchTime) continue
    const fromLaunch = isPublisherLauncherExe(path) || (isKnownLauncherExe(path) && !!game.gameFolder && isInside(path, game.gameFolder))
    if (!fromLaunch) continue
    g.closed.add(w.hwnd)
    console.log(`[launcher] Lancement annulé : fenêtre "${w.title}" ouverte quand même, on la ferme`)
    wm.requestCloseWindow(w.hwnd)
  }
}
