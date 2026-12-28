// Lancement d'un jeu + suivi de son exécution.
//
// Déroulé quand on lance un jeu :
//  0. si le jeu a un correctif Flawless Widescreen : on démarre FWS avec le correctif activé (flawless.ts) ;
//  1. on note les fenêtres déjà ouvertes (pour reconnaître la "nouvelle" fenêtre du jeu) ;
//  2. on démarre le .exe (le jeu, son relais, ou Steam). Pour un launcher dont on connaît le vrai jeu,
//     on lance DIRECTEMENT le vrai .exe (pas de clic sur "Jouer") ; si le jeu refuse de démarrer
//     sans son launcher, on ouvre le launcher et on s'en souvient (voir fallbackToLauncher) ;
//  3. le RIDEAU (curtain.ts) couvre l'écran avec l'écran de chargement, le hub se cache derrière ;
//  4. toutes les 0,5 s, on cherche :
//     - la fenêtre d'un launcher → elle reste DERRIÈRE le rideau, dans la barre des tâches : on peut
//       y aller pour cliquer sur "Jouer" (phase 'launcher', voir keepHubInFront) ;
//     - la fenêtre du VRAI jeu → plein écran sans bordure, puis le rideau se lève sur le jeu (revealGame) ;
//       au premier lancement, on retient quel .exe l'a ouverte (voir launchLearning.ts) ;
//  5. toutes les secondes, on vérifie si le jeu tourne encore ;
//     quand il est fermé, le rideau couvre l'écran, le hub revient dessous, puis il se lève (returnToHub).
//
// Fenêtres qui attendent le joueur (connexion, mise à jour, question…) : elles seraient cachées derrière
// l'écran de chargement, et le jeu ne démarrerait jamais. Trois parades :
//  - une boîte de dialogue d'un programme du lancement passe devant toute seule (showBlockingDialogs) ;
//  - Steam ouvert sans compte connecté : on affiche Steam (checkSteamLogin) ; mise à jour du jeu par Steam :
//    l'écran de chargement montre le pourcentage ;
//  - filet de sécurité : plus aucun signe de vie depuis 6 s → « Afficher le launcher » est mis en avant
//    (watchForBlockers).
//
// Comment on reconnaît la fenêtre du vrai jeu (du plus sûr au moins sûr) :
//  - elle appartient au vrai .exe du jeu (`realExePath`, connu à l'ajout ou appris) ;
//  - jeu Steam : elle appartient à un programme du dossier d'installation du jeu ;
//  - sinon : la plus grande fenêtre du processus lancé ou de ses enfants (comme avant).
//
// Le raccourci global (Ctrl+Alt+F4 par défaut) appelle killRunningGame().
//
// Une animation de lancement est choisie dans les Paramètres : à chaque passage (lancement, retour, reprise, fermeture), on
// la demande d'abord (film/filmCurtain.ts). Elle rend faux si elle ne peut pas se jouer : les fondus d'origine le font alors.

import { spawn, execFile, type ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname } from 'node:path'
import type { Game, RunningState } from '@shared/types'
import { t } from '@shared/i18n'
import { launchedByStore, shouldSkipLauncher, storeName } from '@shared/launch'
import { LAUNCH_TIMELINE, RESUME_TIMELINE } from '@shared/launchTimeline'
import * as wm from './windowManager'
import { ensureLaunchInfo, updateGame } from './library'
import { removeRunAsAdmin } from './compatFlags'
import { fixNameIfFromLauncher, forgetAntiCheatExe, isInside, learnFromGameWindow, samePath } from './launchLearning'
import { bringHubToFront, getHub, isHubFullscreen, showHubFullscreen } from './hub'
import { redrawn } from './hubZoom'
import { transferLava } from './lavaSync'
import { bringCurtainToFront, coverScreen, getCurtainWindow, liftCurtain, onBackdropFocused, setCurtainTopmost, syncBackdrop } from './curtain'
import { newPaintRequest } from './paintAck'
import { filmStyle } from './film/filmChoice'
import { filmArrive, filmCover, filmHome, filmLaunch, filmLeave, filmOpen, filmWatch, restHub } from './film/filmCurtain'
import {
  cancelPanelQuestion,
  closeLauncherPanel,
  closeLauncherPanelOn,
  isPanelOpen,
  isPanelWindow,
  showSummonedOnLoadingScreen,
  showWindowOnLoadingScreen
} from './launcherEmbed'
import { setGameTray } from './background'
import { prepareForGame } from './flawless'
import { BATTLE_NET_RETRY_DELAY, ensureBattleNetReady, isBattleNetLaunch } from './pcGames/battleNetLaunch'
import {
  isAntiCheatExe,
  isDownloaderOfStore,
  isInstallerExe,
  isKnownLauncherExe,
  isPublisherLauncherExe,
  isSteamClientExe,
  storeOfWindowExe
} from './knownLaunchers'
import { isShownDialog, releaseDialogs, resetDialogs, showNewDialogs } from './launchDialogs'
import { LaunchQuestions } from './launchQuestions'
import { LaunchActivity, StoreDownloadWatch } from './launchActivity'
import { getDownloadPercent as getSteamDownloadPercent } from './downloads/downloads'
import { activeAccountIdAsync } from './steamPlaytime'
import { isRiotLaunch, requestRiotLaunch } from './pcGames/riotLaunch'
import { isSteamRunning } from './steamLibrary'
import { prepareSteamLauncherSkip } from './steamLauncherSkip'
import { startCancelGuard, stopCancelGuard } from './cancelGuard'

// Réglages du suivi (en millisecondes)
const SEARCH_TIMEOUT = 30_000 // jeu "normal" : on cherche la fenêtre pendant 30 s max
const SEARCH_TIMEOUT_LONG = 5 * 60_000 // launcher ou Steam : 5 min (le temps de cliquer sur Jouer, des mises à jour…)
const WINDOW_SEARCH_INTERVAL = 500 // toutes les 0,5 s
const WINDOW_STABLE_DELAY = 5_000 // une fois en plein écran, on surveille encore 5 s
/**
 * Plein écran forcé : on ne touche à la fenêtre d'un jeu qu'une fois qu'elle n'a plus bougé (place, taille, style)
 * depuis ce temps. Beaucoup de jeux ouvrent d'abord une fenêtre provisoire, puis passent EUX-MÊMES en plein écran
 * une ou deux secondes après. Changer son style à ce moment-là fait planter certains jeux (Metro 2033 Redux :
 * erreur de metro.exe 10 à 20 s plus tard, à chaque lancement), et le joueur voyait la fenêtre grandir.
 */
const WINDOW_SETTLE_MS = 2_500
/** … mais jamais plus longtemps que ça (un jeu dont la fenêtre bouge sans arrêt) */
const WINDOW_SETTLE_MAX = 12_000
const PROCESS_CHECK_INTERVAL = 1_000 // on vérifie que le jeu tourne toutes les secondes
const MIN_LOADING_TIME = 1_500 // l'écran de chargement reste au moins 1,5 s (évite un clignotement)
const LAUNCHER_CLOSED_DELAY = 15 // launcher fermé sans lancer le jeu : on abandonne après 15 s
const FALLBACK_WINDOW = 30_000 // launcher sauté : si le jeu se ferme dans les 30 s sans fenêtre, on ouvre le launcher
const GONE_DELAY = 10 // jeu lancé directement : plus aucun de ses programmes depuis 10 s, sans fenêtre → il a planté

type Phase = NonNullable<RunningState['phase']>

/** Tout ce qu'on sait sur le jeu en cours. */
interface Session {
  game: Game
  /** On a lancé directement le vrai .exe, sans le launcher ? */
  skippedLauncher: boolean
  /** Pid du processus qu'on a lancé nous-mêmes. */
  rootPid: number
  /** Tous les pids "du lancement" qu'on a vus vivants (launcher, enfants…). */
  knownPids: Set<number>
  /** Les pids du vrai jeu (propriétaire de la fenêtre du jeu + ses enfants). */
  gamePids: Set<number>
  /**
   * Heure de démarrage de chaque programme noté dans knownPids / gamePids : elle dit si un numéro (pid) désigne
   * toujours LE MÊME programme. Windows redonne les numéros des programmes fermés (voir dropReusedPids).
   */
  pidBorn: Map<number, number | null>
  /** Le programme qu'on a lancé (rootPid) est fermé : son numéro ne sert plus à chercher ses enfants. */
  rootGone: boolean
  /** La fenêtre du jeu, une fois trouvée. */
  gameWindow: wm.Hwnd | null
  /** La dernière fenêtre de launcher mise au premier plan. */
  launcherWindow: wm.Hwnd | null
  /**
   * Fenêtre du lancement qui attend peut-être le joueur (voir showWaitingWindowSoon) : sa position et depuis
   * quand elle ne bouge plus. Et a-t-elle déjà été montrée (toute seule, ou par « Afficher le launcher ») ?
   */
  waitingCandidate: { key: string; since: number } | null
  launcherAutoShown: boolean
  /** A-t-on vu un VRAI launcher (pas un anti-triche) pendant ce lancement ? Sert à décider de le sauter. */
  skippableLauncherSeen: boolean
  /** « Quitter le jeu » a déjà été demandé et le jeu est resté ouvert (voir quitGameFromMenu). */
  quitRefused: boolean
  /** La fenêtre du jeu est-elle encore toute blanche ? (voir gameWindowStillBlank) */
  blank?: { pending: boolean; last: boolean | null; noted: boolean }
  /** « Quitter le jeu » : on a déjà noté que le jeu se ferme lentement (une seule ligne dans le journal) */
  slowQuitNoted?: boolean
  /** Dernière fois qu'on a vu une fenêtre de launcher ouverte (0 = jamais). */
  launcherSeenAt: number
  /** Fenêtres de launchers déjà remises derrière Gamer Room (une seule fois chacune, voir keepHubInFront). */
  pushedBack: Set<wm.Hwnd>
  /** Fenêtres présentes avant le lancement. */
  windowsBeforeLaunch: Set<wm.Hwnd>
  /** Boîtes de dialogue déjà affichées avant le lancement (jamais mises devant, voir launchDialogs.ts). */
  dialogsBeforeLaunch: Set<wm.Hwnd>
  /** Programmes qui tournaient déjà avant le lancement (ils ne sont pas un « signe de vie »). */
  processesBefore: Set<number>
  /** Signes de vie du lancement (filet de sécurité, voir launchActivity.ts). */
  activity: LaunchActivity
  /** Les petites fenêtres du magasin qui attendent le joueur : une question, un mot de passe (voir launchQuestions.ts). */
  questions: LaunchQuestions
  /** Le magasin a refusé de lancer le jeu, et le joueur a vu pourquoi */
  refusalShown: boolean
  /** Jeu Riot : la demande de lancement est encore en train d'être répétée (voir askRiot) */
  askingRiot: boolean
  /** Le lancement semble attendre le joueur (voir RunningState.waiting), et depuis quand. */
  waiting: RunningState['waiting']
  waitingSince: number
  /**
   * Jeu Epic / Battle.net / Riot : le magasin télécharge-t-il (mise à jour du jeu avant le lancement) ?
   * null pour les autres (Steam donne son pourcentage, voir getSteamDownloadPercent).
   */
  storeDownload: StoreDownloadWatch | null
  /** Jeu Steam : Steam était-il déjà ouvert au lancement ? Et dernière vérification du compte connecté. */
  steamWasRunning: boolean
  steamLoginCheckedAt: number
  /** La recherche de fenêtre est-elle terminée (trouvée et stable, ou délai dépassé) ? */
  searchDone: boolean
  startedAt: number
  phase: Phase
  /** Plein écran forcé : la fenêtre du jeu est encore en train de se poser (voir WINDOW_SETTLE_MS) : le rideau attend */
  windowSettling?: boolean
  /** Le rideau s'est-il déjà levé sur le jeu (voir revealGame) ? */
  gameRevealed: boolean
  /** Chemins des .exe déjà lus (lire le chemin d'un processus coûte un peu). */
  paths: Map<number, string | null>
  timers: NodeJS.Timeout[]
}

let session: Session | null = null
/** Préparation avant le jeu (Flawless Widescreen) : le jeu n'est pas encore lancé. */
let preparing: { cancelled: boolean } | null = null
/** « Afficher le launcher » cliqué pendant ce lancement : on ne cache plus les launchers (voir showLauncher). */
let launchersShownByUser = false
/** Le rideau est-il « toujours au-dessus » avec la main verrouillée (bouclier du lancement, voir setShield) ? */
let hubShielded = false
/** Un retour au hub est en cours (voir returnToHub). */
let returning = false
let notify: (state: RunningState) => void = () => {}

/** À appeler une fois au démarrage : on donne une fonction pour prévenir l'interface. */
export function initGameLauncher(onState: (state: RunningState) => void): void {
  notify = onState
  // Le jeu s'est réduit (Alt+Tab…) et Windows a donné la main au rideau resté derrière : on ouvre le hub.
  // (Pas si la fenêtre du jeu a disparu : le jeu se ferme, la fin de la partie arrive, voir endSession.)
  onBackdropFocused(() => {
    const s = session
    if (s?.gameWindow && wm.windowExists(s.gameWindow)) openHubDuringGame()
  })
}

export function isGameRunning(): boolean {
  return session !== null || preparing !== null
}

/** Ce programme fait-il partie du lancement en cours ? (pour splashGuard.ts : l'écran d'accueil d'un jeu) */
export function belongsToCurrentLaunch(pid: number): boolean {
  return session !== null && belongsToLaunch(session, pid)
}

/** Le jeu en cours, seulement quand on est vraiment « en jeu » (jeu trouvé), sinon null. Sert au menu en jeu. */
export function getPlayingGame(): { game: Game; gameWindow: wm.Hwnd | null; startedAt: number } | null {
  if (!session || session.phase !== 'playing') return null
  return { game: session.game, gameWindow: session.gameWindow, startedAt: session.startedAt }
}

/** Pid du jeu mis en pause par le menu en jeu (null = rien en pause). */
let pausedPid: number | null = null

/**
 * Met le jeu en pause (figé) ou le relance. Sert au menu en jeu : beaucoup de jeux lisent la manette même
 * quand ils n'ont pas la main, et Windows ne permet pas de les en empêcher. Figé, le jeu ne bouge plus
 * (comme une console en pause) et la manette ne pilote que le menu.
 * Jeux Riot (anticheat Vanguard) : jamais figés, par prudence.
 */
export function setGamePaused(paused: boolean): void {
  if (!paused) {
    if (pauseWatch) clearInterval(pauseWatch)
    pauseWatch = null
    if (pausedPid === null) return
    if (!wm.setProcessPaused(pausedPid, false)) console.warn(`[launcher] Impossible de relancer le jeu (pid ${pausedPid})`)
    else console.log('[launcher] Jeu relancé')
    pausedPid = null
    return
  }
  const s = session
  if (pausedPid !== null || !s?.gameWindow || s.game.source === 'riot') return
  const pid = wm.getWindowPid(s.gameWindow)
  if (!pid || !wm.setProcessPaused(pid, true)) return
  pausedPid = pid
  console.log(`[launcher] Jeu mis en pause (pid ${pid})`)
  watchPausedGame(s)
}

/** Garde-fou d'un jeu figé (voir watchPausedGame). */
let pauseWatch: NodeJS.Timeout | null = null
/** Écart entre deux coups d'œil du garde-fou (ms). Il réagit au 2e de suite : un passage d'une fenêtre à l'autre ne compte pas. */
const PAUSE_WATCH_EVERY = 300

/**
 * Garde-fou : un jeu figé doit TOUJOURS être sous une grande fenêtre de Gamer Room (hub, rideau, menu en jeu).
 * Figé, il ne peut plus rien faire, même pas ranger sa fenêtre : si elle est par-dessus tout (jeu en plein écran
 * exclusif, fenêtre « toujours au-dessus »), l'écran reste sur sa dernière image, Gamer Room est derrière, et même
 * le Gestionnaire des tâches ne passe pas devant. C'est arrivé avec Divinity: Original Sin 2 : il a fallu redémarrer
 * le PC (docs/fonctionnalites/bouton-xbox-ps-et-menu-en-jeu.md).
 * Donc : jeu figé vu deux fois de suite devant toutes nos fenêtres → il est relancé tout de suite. Une fois relancé,
 * il apprend qu'il n'a plus la main et range sa fenêtre ; s'il ne le fait pas, c'est le hub qui passe au-dessus
 * (voir raiseHubOverGame).
 */
function watchPausedGame(s: Session): void {
  let exposed = 0
  pauseWatch = setInterval(() => {
    const game = session === s ? s.gameWindow : null
    if (!game || !wm.windowExists(game)) return
    const shown = wm.isWindowVisible(game) && !wm.isMinimized(game)
    exposed = shown && !wm.hasOwnWindowAbove(game) ? exposed + 1 : 0
    if (exposed < 2) return
    console.warn('[launcher] Le jeu figé est devant toutes les fenêtres de Gamer Room : il est relancé')
    setGamePaused(false)
    const timer = setTimeout(() => {
      if (session === s && isHubOpenOverGame(s)) putHubAboveGame(s, true)
    }, HUB_RESCUE_DELAY)
    s.timers.push(timer)
  }, PAUSE_WATCH_EVERY)
}

/** Temps laissé au jeu pour passer derrière le hub avant qu'on le fige (voir openHubDuringGame) (ms). */
const BEHIND_HUB_MAX = 1_200
/** Temps laissé à un jeu qu'on vient de relancer pour ranger sa fenêtre, avant de passer le hub au-dessus (ms). */
const HUB_RESCUE_DELAY = 700

/** Le hub est-il ouvert pendant la partie (appui court), à l'écran et avec la main ? */
function isHubOpenOverGame(s: Session): boolean {
  const hub = getHub()
  return s.phase === 'playing' && !!hub && hub.isVisible() && hub.isFocused()
}

/**
 * La fenêtre du jeu est-elle affichée PAR-DESSUS le hub (sur le même écran) ? C'est le cas d'un jeu en plein écran
 * exclusif tant qu'il n'a pas réagi à la perte de la main : sa fenêtre est « toujours au-dessus ».
 */
function gameHidesHub(s: Session): boolean {
  const hub = getHub()
  if (!hub || !s.gameWindow || !wm.windowExists(s.gameWindow)) return false
  const hubHwnd = wm.hwndFromBuffer(hub.getNativeWindowHandle())
  const a = wm.getMonitorRectForWindow(s.gameWindow)
  const b = wm.getMonitorRectForWindow(hubHwnd)
  if (a && b && (a.left !== b.left || a.top !== b.top)) return false // (pas le même écran : il ne cache rien)
  return wm.isShownAbove(s.gameWindow, hubHwnd)
}

/**
 * Remet le hub devant le jeu qui le cache. Jeu qui a rangé sa fenêtre (plus « toujours au-dessus ») : elle est
 * retombée en haut des fenêtres normales, donc encore devant le hub ; le hub se range juste au-dessus d'elle.
 * Jeu encore « toujours au-dessus » : rien, sauf si `force` (dernier recours, voir raiseHubOverGame).
 */
function putHubAboveGame(s: Session, force = false): void {
  const hub = getHub()
  if (!hub || !s.gameWindow || !gameHidesHub(s)) return
  if (!wm.isTopmost(s.gameWindow)) wm.placeJustAbove(wm.hwndFromBuffer(hub.getNativeWindowHandle()), s.gameWindow)
  else if (force) raiseHubOverGame()
}

/**
 * Attend que le jeu soit passé derrière le hub (en l'y aidant dès qu'il a rangé sa fenêtre, voir putHubAboveGame).
 * false s'il est toujours devant après BEHIND_HUB_MAX.
 */
async function waitGameBehindHub(s: Session): Promise<boolean> {
  const start = Date.now()
  while (session === s && gameHidesHub(s)) {
    if (Date.now() - start > BEHIND_HUB_MAX) return false
    putHubAboveGame(s)
    await new Promise((resolve) => setTimeout(resolve, 30))
  }
  return true
}

/** Le hub mis « toujours au-dessus » parce que le jeu refusait de passer derrière lui (voir raiseHubOverGame). */
let raisedHub: wm.Hwnd | null = null

/**
 * Dernier recours : le jeu reste devant le hub (il ne range pas sa fenêtre « toujours au-dessus »). Le hub passe
 * lui-même « toujours au-dessus » : de deux fenêtres « toujours au-dessus », c'est la dernière montée qui est devant.
 * Windows l'accepte toujours (on ne bouge que NOTRE fenêtre). Défait par lowerRaisedHub (« Reprendre », fin de partie).
 */
function raiseHubOverGame(): void {
  const hub = getHub()
  if (!hub) return
  const hwnd = wm.hwndFromBuffer(hub.getNativeWindowHandle())
  console.warn('[launcher] Le jeu reste devant le hub : le hub passe « toujours au-dessus »')
  wm.setTopmost(hwnd, true)
  raisedHub = hwnd
}

function lowerRaisedHub(): void {
  if (raisedHub !== null && wm.windowExists(raisedHub)) wm.setTopmost(raisedHub, false)
  raisedHub = null
}

/**
 * Découpe une ligne d'arguments en liste, en respectant les guillemets.
 * Exemple : `-w 1920 "C:\Mon dossier\save"` → ['-w', '1920', 'C:\Mon dossier\save']
 */
export function parseArgs(line: string): string[] {
  const result: string[] = []
  const regex = /"([^"]*)"|(\S+)/g
  let match: RegExpExecArray | null
  while ((match = regex.exec(line)) !== null) {
    result.push(match[1] ?? match[2])
  }
  return result
}

/** Le jeu passe-t-il par un intermédiaire qui peut prendre du temps (launcher, Steam) ? */
function isSlowStart(game: Game): boolean {
  return game.launchKind === 'launcher' || launchedByStore(game)
}

/**
 * Durée (ms) de l'animation de lancement dans le hub, avant l'écran de chargement : la lave s'embrase, la jaquette
 * va à gauche puis s'envole, la lave se disperse jusqu'au noir absolu (voir shared/launchTimeline.ts). Le rideau
 * prend la suite sur ce noir : le passage ne se voit pas.
 */
const IGNITION_MS = LAUNCH_TIMELINE.IGNITION_MS
/** Pareil quand on appuie sur « Reprendre le jeu » (voir RESUME_TIMELINE). */
const RESUME_HANDOVER_MS = RESUME_TIMELINE.HANDOVER_MS

/** Prévient l'interface de l'état du lancement. */
function sendState(s: Session, extra: Partial<RunningState> = {}): void {
  notify({
    running: true,
    gameId: s.game.id,
    phase: s.phase,
    waiting: s.waiting,
    storeUpdating: s.storeDownload?.downloading || undefined,
    ...extra
  })
}

/**
 * Lance un jeu. Renvoie une promesse qui se résout dès que le processus a démarré.
 * Si le jeu a un correctif Flawless Widescreen, on démarre d'abord FWS avec le correctif activé
 * (voir flawless.ts) ; en cas de souci, le jeu se lance quand même, sans correctif.
 */
export async function launchGame(gameToLaunch: Game): Promise<void> {
  if (session || preparing) throw new Error(t('Un jeu est déjà en cours.'))
  // Un lancement annulé juste avant est encore surveillé (voir cancelGuard.ts) : on arrête, sinon ce nouveau
  // lancement serait fermé à son tour
  stopCancelGuard()
  const prep = { cancelled: false }
  preparing = prep
  const prepStart = Date.now()
  const windowsBefore = new Set(wm.listAllWindowHandles())
  let warning: string | null = null
  launchersShownByUser = false
  // Le rideau couvre l'écran avec l'écran de chargement (fondu), puis le hub se cache derrière lui.
  // Il reste devant tout pendant le lancement : aucun launcher ne doit apparaître (voir setShield)
  notify({ running: true, gameId: gameToLaunch.id, phase: 'starting', game: gameToLaunch })
  // Avant le rideau : l'animation de lancement se joue dans le hub (l'interface s'estompe, la lave prend les
  // couleurs de la jaquette et envahit l'écran, voir lava/). Sans cette pause, l'écran de chargement couvrait
  // tout en 0,2 s et on ne voyait rien.
  const hubShown = !!getHub()?.isVisible() && !getHub()?.isMinimized()
  /** Le hub joue l'animation d'origine, jusqu'au noir. (Une autre est choisie : il joue la sienne, ou rien s'il n'est pas prêt.) */
  const toBlack = hubShown && filmStyle() === null
  // La carte du jeu (image lourde) part tout de suite : le rideau la décode pendant que le hub joue son animation
  if (toBlack) void transferLava(getHub(), getCurtainWindow(), true)
  // RÈGLE : après CHAQUE attente, on regarde si le lancement a été annulé entre-temps (raccourci « fermer le jeu »,
  // bouton « Annuler »). Si oui on s'arrête là, sans plus toucher au hub ni au rideau : le retour au hub est déjà en
  // route (voir killRunningGame). Sinon ce lancement et ce retour se marchaient dessus : hub caché APRÈS être
  // revenu, bouclier laissé en place… on se retrouvait devant le bureau, Gamer Room invisible.
  // `preparing` reste en place jusqu'à ce que le programme soit démarré : « Annuler » n'est jamais perdu.
  try {
    const filmed = hubShown && (await filmLaunch(gameToLaunch.id, () => !prep.cancelled))
    if (prep.cancelled) return
    if (!filmed) {
      if (toBlack) await new Promise((resolve) => setTimeout(resolve, IGNITION_MS))
      if (prep.cancelled) return
      if (toBlack) await transferLava(getHub(), getCurtainWindow()) // la lave du rideau = celle du hub, au même point
      if (prep.cancelled) return
      await coverScreen({ mode: 'launch', game: gameToLaunch }, true, toBlack)
      if (prep.cancelled) return
    }
    // Panneau du launcher ouvert (installation d'un autre jeu) : sa fenêtre est « collée » dans le hub, elle
    // disparaîtrait avec lui. On la rend au launcher, rangée derrière (sous le rideau, rien ne se voit).
    closeLauncherPanel(true, false, false)
    getHub()?.hide()
    if (filmed) restHub()
    setShield(true)
    // Pendant la préparation (Flawless Widescreen, ouverture de Battle.net…), les launchers restent derrière
    const stopGuard = guardHubDuringPreparation()
    try {
      warning = await prepareForGame(
        gameToLaunch,
        // L'écran de chargement s'affiche déjà pendant la préparation de Flawless Widescreen
        () => notify({ running: true, gameId: gameToLaunch.id, phase: 'flawless' }),
        () => prep.cancelled
      )
      // Jeu Battle.net : Battle.net doit être ouvert pour que la commande lance vraiment le jeu
      if (!prep.cancelled) {
        await ensureBattleNetReady(
          gameToLaunch,
          () => notify({ running: true, gameId: gameToLaunch.id, phase: 'battlenet' }),
          () => prep.cancelled
        )
      }
    } finally {
      stopGuard()
    }
    if (prep.cancelled) {
      // « Annuler » cliqué pendant la préparation (le retour au hub est déjà lancé). Un magasin qu'on vient d'ouvrir
      // pour ce jeu (Battle.net) finit de démarrer : la garde tient le hub devant ses fenêtres. Sans elle, Battle.net
      // se posait par-dessus le hub et gardait la main (vu par le robot avec Hearthstone, 22/12/2026).
      startCancelGuard({
        game: gameToLaunch,
        launchTime: prepStart,
        knownPids: new Set(),
        windowsBeforeLaunch: windowsBefore,
        stillUpdating: () => false,
        afterKill: hubTakesBackFocus,
        hub: hubAlone,
        refocusHub: bringHubToFront
      })
      return
    }
    try {
      await startGame(gameToLaunch, () => prep.cancelled)
    } catch (error) {
      // Le jeu n'a pas pu démarrer : retour au hub (qui affichera l'erreur)
      void returnToHub({ running: false, gameId: null }, gameToLaunch)
      throw error
    }
  } finally {
    preparing = null
  }
  if (warning && session) sendState(session, { message: warning })
  if (session && isBattleNetLaunch(gameToLaunch)) scheduleBattleNetRetry(session)
  // Jeu Riot : Riot ne lance plus le jeu tout seul, on le lui demande (voir riotLaunch.ts)
  const s = session as Session | null
  if (s && isRiotLaunch(gameToLaunch)) askRiot(s)
}

function askRiot(s: Session): void {
  if (s.askingRiot) return
  s.askingRiot = true
  void requestRiotLaunch(s.game, () => session !== s || s.gameWindow !== null || gameProcessStarted(s, false)).finally(() => {
    s.askingRiot = false
  })
}

/**
 * Jeu Battle.net : si le jeu n'a toujours pas démarré 20 s après la commande de lancement
 * (Battle.net encore en train de se connecter…), on renvoie la commande une fois.
 */
function scheduleBattleNetRetry(s: Session): void {
  // (Le joueur se connecte : la demande est refaite après, voir askStoreAgain)
  const useless = (): boolean => session !== s || !!s.gameWindow || gameProcessStarted(s) || s.questions.loggingIn
  const timer = setTimeout(async () => {
    if (useless()) return
    // (Il n'a peut-être rien entendu parce qu'il s'est figé en se fermant : il est d'abord redémarré)
    await ensureBattleNetReady(s.game, () => {}, () => session !== s)
    if (useless()) return
    console.log("[battle.net] Le jeu n'a pas démarré : on renvoie la commande de lancement")
    startProcess(s.game.exePath, s.game.args, s.game.workingDir).once('error', (error) =>
      console.warn('[battle.net] Nouvel envoi impossible', error.message)
    )
  }, BATTLE_NET_RETRY_DELAY)
  s.timers.push(timer)
}

/** Une fenêtre de launcher était-elle encore ouverte il y a moins de 3 s ? (voir startWindowSearch) */
function launcherOpen(s: Session): boolean {
  return s.launcherSeenAt > 0 && Date.now() - s.launcherSeenAt < 3_000
}

/**
 * Un programme du dossier du jeu tourne-t-il déjà (le jeu démarre, même sans fenêtre pour l'instant) ?
 * `includeLaunchers` = false : on ne compte pas les launchers connus (ex. le salon de League of Legends).
 */
function gameProcessStarted(s: Session, includeLaunchers = true): boolean {
  const folder = s.game.gameFolder
  if (!folder) return false
  for (const process of wm.snapshotProcesses().values()) {
    const path = pathOf(s, process.pid)
    if (path && isInside(path, folder) && (includeLaunchers || !isKnownLauncherExe(path))) return true
  }
  return false
}

/**
 * Démarre le jeu lui-même (après la préparation éventuelle de Flawless Widescreen).
 * `cancelled` : « Annuler » est-il arrivé pendant que le programme démarrait ? (quelques millisecondes, mais
 * l'annulation était alors perdue : ni préparation, ni partie en cours)
 */
function startGame(gameToLaunch: Game, cancelled: () => boolean = () => false): Promise<void> {
  return new Promise((resolve, reject) => {
    if (session) {
      reject(new Error(t('Un jeu est déjà en cours.')))
      return
    }
    if (!existsSync(gameToLaunch.exePath)) {
      reject(new Error(t('Fichier introuvable : {file}', { file: gameToLaunch.exePath })))
      return
    }

    // Jeux ajoutés avant la détection des launchers : on la fait maintenant.
    // Jeu Steam qui passe par le launcher de son éditeur : on prépare le lancement direct (steamLauncherSkip.ts)
    // Un anti-triche retenu par erreur comme vrai jeu (ARK → ShooterGame_BE.exe) est oublié d'abord.
    const game = prepareSteamLauncherSkip(forgetAntiCheatExe(ensureLaunchInfo(gameToLaunch)))

    // 1. Fenêtres (et programmes) déjà présents
    const windowsBeforeLaunch = new Set(wm.listAllWindowHandles())
    const dialogsBeforeLaunch = new Set(wm.listDialogWindows().map((w) => w.hwnd))
    resetDialogs()
    const processesBefore = new Set(wm.snapshotProcesses().keys())
    const steamWasRunning = game.launchKind === 'steam' && isSteamRunning()

    // 2. Démarrage du jeu : directement le vrai .exe si on saute le launcher (Cyberpunk), sinon le .exe ajouté.
    //    Jeu Steam : seulement si Steam est déjà ouvert (sinon le jeu tournerait sans Steam : pas de temps de jeu,
    //    de succès… et beaucoup de jeux Steam refusent de démarrer). Sinon on passe par Steam, comme avant.
    const skip =
      shouldSkipLauncher(game) && existsSync(game.realExePath!) && (game.launchKind !== 'steam' || isSteamRunning())
    // L'option « Exécuter en tant qu'administrateur » peut avoir été remise (par un launcher, un outil…) :
    // on la retire juste avant de lancer, sinon Windows refuse le lancement direct.
    if (skip && removeRunAsAdmin(game.realExePath)) {
      console.log('[launcher] Option administrateur retrouvée sur le jeu et retirée avant le lancement')
    }
    const child = skip ? startProcess(game.realExePath!, '', dirname(game.realExePath!)) : startProcess(game.exePath, game.args, game.workingDir)

    child.once('error', (error) => {
      // Le vrai .exe demande les droits administrateur (EACCES) : Windows refuse de le lancer
      // sans la fenêtre "Contrôle de compte d'utilisateur". On passe alors par le launcher, pour cette fois
      // seulement (si on retire l'option "Exécuter en tant qu'administrateur", le lancement direct remarchera).
      if (skip && (error as NodeJS.ErrnoException).code === 'EACCES') {
        console.warn(`[launcher] ${game.realExePath} demande les droits administrateur : on passe par le launcher`)
        startGame({ ...game, skipLauncher: false }, cancelled).then(resolve, reject)
        return
      }
      endSession(t('Erreur au lancement'))
      reject(new Error(t('Impossible de lancer le jeu : {error}', { error: error.message })))
    })

    child.once('spawn', () => {
      const pid = child.pid!
      console.log(
        `[launcher] "${game.name}" démarré (pid ${pid}, type : ${game.launchKind}${skip ? ', launcher sauté' : ''})`
      )

      // Annulé pendant que le programme démarrait : pas de partie. La garde d'après annulation le ferme, lui et
      // ce qu'il démarrerait encore (le retour au hub est déjà en route, voir killRunningGame).
      if (cancelled()) {
        startCancelGuard({
          game,
          launchTime: Date.now() - 10_000,
          knownPids: new Set([pid]),
          windowsBeforeLaunch,
          stillUpdating: () => getSteamDownloadPercent(game.id) !== undefined,
          afterKill: hubTakesBackFocus,
          hub: hubAlone,
          refocusHub: bringHubToFront
        })
        resolve()
        return
      }

      const s: Session = {
        skippedLauncher: skip,
        game,
        rootPid: pid,
        knownPids: new Set([pid]),
        gamePids: new Set(),
        pidBorn: new Map(),
        rootGone: false,
        gameWindow: null,
        launcherWindow: null,
        waitingCandidate: null,
        launcherAutoShown: false,
        skippableLauncherSeen: false,
        quitRefused: false,
        launcherSeenAt: 0,
        pushedBack: new Set(),
        windowsBeforeLaunch,
        dialogsBeforeLaunch,
        processesBefore,
        activity: new LaunchActivity(),
        questions: new LaunchQuestions(game, windowsBeforeLaunch, Date.now()),
        refusalShown: false,
        askingRiot: false,
        waiting: undefined,
        waitingSince: 0,
        storeDownload: newStoreDownloadWatch(game),
        steamWasRunning,
        steamLoginCheckedAt: 0,
        searchDone: false,
        startedAt: Date.now(),
        phase: 'starting',
        gameRevealed: false,
        paths: new Map(),
        timers: []
      }
      session = s

      // 3. Le hub reste affiché : l'interface montre l'écran de chargement
      sendState(s, { game })

      // Le jeu porte encore le nom de son launcher ("Longshot") : on cherche son vrai nom tout de suite
      fixNameIfFromLauncher(game.id).then((updated) => {
        if (updated && session === s) {
          s.game = updated
          sendState(s, { game: updated })
        }
      })

      // 4. Recherche des fenêtres (launcher puis jeu)
      startWindowSearch(s)
      // 5. Surveillance de la fin du jeu
      startProcessWatch(s)
      // Steam déjà ouvert mais personne n'est connecté : le jeu ne démarrera pas, on affiche Steam tout de suite
      if (steamWasRunning) void checkSteamLogin(s)
      resolve()
    })
  })
}

/**
 * Démarre un programme.
 * detached + unref : le jeu vit sa vie, même si le hub plante.
 */
function startProcess(exe: string, args: string, cwd: string): ChildProcess {
  const child = spawn(exe, parseArgs(args), {
    cwd: existsSync(cwd) ? cwd : undefined,
    detached: true,
    stdio: 'ignore'
  })
  child.once('spawn', () => child.unref())
  return child
}

/**
 * Le vrai .exe lancé directement s'est fermé tout de suite sans ouvrir de fenêtre :
 * ce jeu a besoin de son launcher. On ouvre le launcher, et on s'en souvient pour la prochaine fois.
 */
function fallbackToLauncher(s: Session): void {
  console.log(`[launcher] "${s.game.name}" refuse de démarrer sans son launcher : on ouvre le launcher`)
  s.skippedLauncher = false
  s.game = updateGame(s.game.id, { skipLauncher: false })
  const child = startProcess(s.game.exePath, s.game.args, s.game.workingDir)
  child.once('error', () => endSession(t("Impossible d'ouvrir le launcher")))
  child.once('spawn', () => {
    if (session !== s) return
    s.rootPid = child.pid!
    s.rootGone = false
    s.knownPids.add(child.pid!)
    s.phase = 'starting'
    sendState(s, { game: s.game, message: t('Ce jeu a besoin de son launcher : ouverture du launcher') })
  })
}

/** Chemin du .exe d'un processus (avec cache). */
function pathOf(s: Session, pid: number): string | null {
  if (!s.paths.has(pid)) s.paths.set(pid, wm.getProcessPath(pid))
  return s.paths.get(pid) ?? null
}

const area = (w: wm.WindowInfo): number => (w.rect.right - w.rect.left) * (w.rect.bottom - w.rect.top)

/** Une fenêtre qui couvre presque tout l'écran : c'est un jeu, pas un petit launcher. */
function coversScreen(w: wm.WindowInfo): boolean {
  const monitor = wm.getMonitorRectForWindow(w.hwnd)
  if (!monitor) return false
  return area(w) >= (monitor.right - monitor.left) * (monitor.bottom - monitor.top) * 0.7
}

/**
 * Regarde les fenêtres ouvertes et renvoie :
 *  - `game`     : la fenêtre du vrai jeu, ou null ;
 *  - `launcher` : la fenêtre d'un launcher (à mettre devant l'écran de chargement), ou null.
 */
function findWindows(s: Session): { game: wm.WindowInfo | null; launcher: wm.WindowInfo | null } {
  const g = s.game
  const windows = wm.listAppWindows().filter((w) => w.pid !== process.pid)
  const tree = wm.getProcessTree(s.rootPid, undefined, launchTime(s))
  const biggestFirst = (list: wm.WindowInfo[]): wm.WindowInfo[] => list.sort((a, b) => area(b) - area(a))

  // Jeu Steam, Epic, Battle.net ou Riot : dans le dossier du jeu, ces programmes sont des launchers, pas le jeu :
  //  - un launcher connu (voir knownLaunchers.ts), ex. le salon de League of Legends (LeagueClientUx.exe) ;
  //  - un programme dont le nom contient "launcher" (ex. le REDlauncher de The Witcher 3)… sauf s'il couvre l'écran ;
  //  - une fenêtre dont le TITRE contient "launcher" (ex. « LariLauncher », dessinée par un programme au nom
  //    quelconque) : un jeu ne s'appelle pas « … Launcher ».
  const inSteamFolder = (w: wm.WindowInfo): boolean => {
    const path = pathOf(s, w.pid)
    return launchedByStore(g) && !!path && !!g.gameFolder && isInside(path, g.gameFolder)
  }
  const isSteamLauncher = (w: wm.WindowInfo): boolean => {
    const path = pathOf(s, w.pid) ?? ''
    return inSteamFolder(w) && (isKnownLauncherExe(path) || (/launch/i.test(`${path} ${w.title}`) && !coversScreen(w)))
  }

  // Un lanceur d'anti-triche (fenêtre « BattlEye Launcher » d'ARK, EasyAntiCheat…) n'est JAMAIS le jeu, quel que
  // soit le jeu ou le magasin : il s'ouvre juste avant le vrai jeu. On le traite comme un launcher (il reste
  // derrière l'écran de chargement) et on attend la fenêtre du vrai jeu. Voir isAntiCheatExe (knownLaunchers.ts).
  const isAntiCheat = (w: wm.WindowInfo): boolean => isAntiCheatExe(pathOf(s, w.pid))
  // Un installateur (.NET, Visual C++… que Steam installe au premier lancement, souvent rangé dans le dossier
  // du jeu) n'est jamais le jeu non plus. S'il attend le joueur, le filet de sécurité le montre (watchForBlockers).
  const candidates = windows.filter((w) => !isAntiCheat(w) && !isInstallerExe(pathOf(s, w.pid)))

  // 1. Fenêtres du vrai jeu, reconnues par le chemin de leur .exe
  const isRealGame = (w: wm.WindowInfo): boolean =>
    samePath(pathOf(s, w.pid), g.realExePath) || (inSteamFolder(w) && !isSteamLauncher(w))
  let games = candidates.filter((w) => isRealGame(w) && wm.looksLikeMainWindow(w))

  // 2. Sinon, les fenêtres du processus lancé et de ses enfants
  if (games.length === 0 && !launchedByStore(g)) {
    const fromTree = candidates.filter((w) => tree.has(w.pid) && wm.looksLikeMainWindow(w))
    if (g.launchKind === 'launcher') {
      // Launcher : ses propres fenêtres ne sont pas le jeu… sauf si elles couvrent l'écran
      // (au cas où la détection s'est trompée et que ce "launcher" est le jeu lui-même)
      games = fromTree.filter((w) => !samePath(pathOf(s, w.pid), g.exePath) || coversScreen(w))
    } else {
      games = fromTree
    }

    // 3. Dernier recours (jeu ou relais) : une nouvelle fenêtre au premier plan
    if (games.length === 0 && g.launchKind !== 'launcher') {
      const foreground = wm.getForegroundWindow()
      const info = candidates.find((w) => w.hwnd === foreground)
      if (info && !s.windowsBeforeLaunch.has(info.hwnd) && wm.looksLikeMainWindow(info)) games = [info]
    }
  }

  // Fenêtre du jeu déjà trouvée : on la garde tant qu'elle est là. Sinon, une fenêtre technique de même
  // taille (ex. « D3DProxyWindow » de Densha Attack) pouvait la remplacer : « Reprendre » mettait alors
  // devant une fenêtre invisible, et le jeu ne recevait plus la manette.
  const game = games.find((w) => w.hwnd === s.gameWindow) ?? biggestFirst(games)[0] ?? null
  // Fenêtre de launcher : une fenêtre du processus lancé (ou de ses enfants) qui n'est pas le jeu,
  // ou le launcher de l'éditeur d'un jeu Steam
  // ou le launcher d'un éditeur apparu depuis le lancement (ex. REDlauncher de The Witcher 3, installé à part,
  // hors du dossier du jeu)
  const isPublisherLauncher = (w: wm.WindowInfo): boolean =>
    launchedByStore(g) && !s.windowsBeforeLaunch.has(w.hwnd) && isPublisherLauncherExe(pathOf(s, w.pid))
  // (et un anti-triche apparu depuis le lancement, où qu'il soit installé)
  const isNewAntiCheat = (w: wm.WindowInfo): boolean => !s.windowsBeforeLaunch.has(w.hwnd) && isAntiCheat(w)
  const launchers = windows.filter(
    (w) =>
      w !== game &&
      ((g.launchKind === 'launcher' && tree.has(w.pid)) || isSteamLauncher(w) || isPublisherLauncher(w) || isNewAntiCheat(w))
  )
  return { game, launcher: biggestFirst(launchers)[0] ?? null }
}

/**
 * Une fenêtre ouverte par ce lancement que findWindows n'a pas reconnue comme le jeu (petite et sans barre de
 * titre, par exemple). Jamais un launcher connu, un anti-triche, un installateur ni un écran d'accueil. La plus
 * grande d'abord. Sert quand la recherche a dépassé son délai (voir startWindowSearch).
 */
function unrecognizedWindow(s: Session): wm.WindowInfo | null {
  const windows = wm.listAppWindows().filter((w) => {
    if (w.pid === process.pid || s.windowsBeforeLaunch.has(w.hwnd) || wm.isSplashWindow(w)) return false
    const path = pathOf(s, w.pid)
    return belongsToLaunch(s, w.pid) && !isKnownLauncherExe(path) && !isAntiCheatExe(path) && !isInstallerExe(path)
  })
  return windows.sort((a, b) => area(b) - area(a))[0] ?? null
}

/**
 * Pendant le lancement, Gamer Room reste la fenêtre visible : si un launcher passe au premier plan
 * (Riot Client, Battle.net, Epic, Steam, le launcher de l'éditeur, le salon de League of Legends…),
 * on remet Gamer Room devant. Le launcher reste ouvert derrière, dans la barre des tâches.
 *
 * Une seule fois par fenêtre : si le joueur va lui-même sur le launcher (barre des tâches) pour cliquer
 * sur « Jouer », on le laisse faire.
 *
 * Ce qui compte comme launcher : la fenêtre de launcher trouvée par findWindows, ou une fenêtre d'un
 * launcher connu (voir knownLaunchers.ts), où qu'il soit installé.
 */
/**
 * « Bouclier » du lancement : le rideau (écran de chargement) est « toujours au-dessus » des autres fenêtres
 * et personne d'autre ne peut prendre la main. Les fenêtres des launchers (Steam qui démarre, Battle.net,
 * le launcher de l'éditeur…) s'ouvrent DERRIÈRE lui : on ne les voit jamais, même une seconde.
 * Retiré : quand le jeu est prêt (revealGame), au retour au hub, ou avec « Afficher le launcher » (le
 * launcher passe alors devant le rideau, qui reste visible derrière lui).
 */
function setShield(on: boolean): void {
  hubShielded = on
  // Plus de bouclier : les boîtes de dialogue mises devant n'ont plus besoin d'être « toujours au-dessus »
  // (sinon elles resteraient par-dessus le jeu), et plus de panneau sur l'écran de chargement
  if (!on) {
    releaseDialogs()
    closeLauncherPanelOn('curtain')
  }
  const ok = setCurtainTopmost(on)
  // Les launchers ne peuvent plus prendre la main pendant le lancement : sinon la barre des tâches sortait
  // (Windows ne la cache que si la fenêtre qui a la main est en plein écran). Voir wm.lockForeground.
  const locked = wm.lockForeground(on)
  console.log(
    `[launcher] Bouclier du lancement ${on ? 'activé' : 'retiré'}${ok ? '' : ' (rideau pas affiché)'}` +
      (on && !locked ? ' (verrou de la main refusé)' : '')
  )
}

/**
 * Fin du bouclier SANS toucher au rideau, qui doit rester au-dessus jusqu'à son fondu (voir revealGame,
 * returnToHub) : seulement le verrou de la main et les boîtes de dialogue.
 */
function releaseShield(): void {
  if (!hubShielded) return
  hubShielded = false
  releaseDialogs()
  closeLauncherPanelOn('curtain')
  wm.lockForeground(false)
}

/**
 * Bouclier actif mais un launcher a quand même pris la main (Windows lève le verrou si on appuie sur Alt…) :
 * le rideau la reprend aussitôt et reverrouille.
 */
function retakeForegroundUnderShield(): void {
  bringCurtainToFront()
  wm.lockForeground(true)
}

/**
 * Bouton « Afficher le launcher » de l'écran de chargement : pour un launcher où il faut cliquer sur « Jouer ».
 * Le bouclier est retiré et le launcher passe devant (et il n'est plus remis derrière ensuite).
 */
export function showLauncher(): void {
  // Le joueur va voir le launcher : le message « le launcher attend peut-être quelque chose » ne sert plus
  if (session?.waiting === 'launcher') setWaiting(session, undefined)
  // Le joueur l'a ouvert lui-même : Gamer Room ne le rouvrira pas tout seul après (voir showWaitingWindowSoon)
  if (session) session.launcherAutoShown = true
  revealLauncher()
}

/**
 * Montre une fenêtre de launcher au joueur. `prefer` : type de launcher à montrer en priorité (ex. Steam,
 * pour s'y connecter).
 * Comme toute fenêtre d'un autre programme : dans le panneau de Gamer Room, au milieu de l'écran de
 * chargement (voir launcherEmbed.ts). Le bouclier reste en place ; « Fermer » ramène à l'écran de chargement.
 * Si Windows refuse (launcher lancé en administrateur) : comme avant, le bouclier est retiré et le launcher
 * passe devant (et n'est plus remis derrière pendant ce lancement).
 */
function revealLauncher(prefer?: (path: string | null) => boolean, window?: wm.Hwnd): void {
  const s = session
  // `window` : une fenêtre précise à montrer (voir showWaitingWindowSoon), sinon la meilleure (launcherTarget)
  const target = window && wm.windowExists(window) ? window : launcherTarget(s, prefer)
  if (!target) {
    console.log('[launcher] Afficher le launcher : aucun launcher trouvé')
    return
  }
  const store = storeLabelOfWindow(target)
  // Les fenêtres du launcher (et de ce qu'il ouvre ensuite : connexion…), jamais celles du JEU : sa première
  // fenêtre, apparue juste après « Jouer », était prise dans le panneau et rétrécie (Divinity: Original Sin 2)
  // (Le programme de la fenêtre demandée compte toujours, même rangé dans le dossier du jeu)
  const targetPid = wm.getWindowPid(target)
  const belongs = (pid: number, path: string | null): boolean =>
    pid === targetPid || (s ? belongsToLaunch(s, pid) && !isGameProcess(s, pid) : isKnownLauncherExe(path))
  if (showWindowOnLoadingScreen(target, { question: false, store, game: s?.game ?? null, belongs, onCancelled: launchEnder(s, target) })) {
    console.log(`[launcher] Afficher le launcher : ${store} dans le panneau de l'écran de chargement`)
    return
  }
  console.log('[launcher] Afficher le launcher : panneau refusé par Windows, le launcher passe devant')
  setShield(false)
  launchersShownByUser = true // on ne les remet plus derrière pendant ce lancement
  wm.bringToFront(target)
}

/** « Annuler » dans une question du magasin de ce jeu : il ne le lancera pas. Le lancement s'arrête aussi. */
function launchEnder(s: Session | null, window: wm.Hwnd): (() => void) | undefined {
  const own = s && launchedByStore(s.game) && storeOfWindowExe(pathOf(s, wm.getWindowPid(window))) === storeName(s.game)
  return own ? killRunningGame : undefined
}

/** Nom à afficher pour le programme d'une fenêtre : le magasin (« Steam », « Battle.net »…), sinon le titre de sa fenêtre. */
function storeLabelOfWindow(hwnd: wm.Hwnd): string {
  const pid = wm.getWindowPid(hwnd)
  const path = session ? pathOf(session, pid) : wm.getProcessPath(pid)
  return storeOfWindowExe(path) ?? (wm.getWindowInfo(hwnd).title || t('Le launcher'))
}

/** Jeu lancé par Epic, Battle.net ou Riot : on surveille si le magasin télécharge (voir StoreDownloadWatch). */
function newStoreDownloadWatch(game: Game): StoreDownloadWatch | null {
  return game.launchKind === 'store' ? new StoreDownloadWatch() : null
}

/**
 * La fenêtre à montrer quand le joueur doit aller sur le launcher, du plus sûr au moins sûr :
 *  1. une fenêtre du type demandé (`prefer`, ex. Steam) ;
 *  2. la fenêtre de launcher repérée pendant ce lancement ;
 *  3. une nouvelle fenêtre d'un programme du lancement (ex. installation de DirectX par Steam) ;
 *  4. la plus haute fenêtre d'un launcher connu (ex. connexion à Battle.net).
 * Et dans tous les cas : si ce programme affiche une BOÎTE DE MESSAGE, c'est elle qu'on montre (voir messageBoxOf).
 */
function launcherTarget(s: Session | null, prefer?: (path: string | null) => boolean): wm.Hwnd | null {
  const windows = wm.listAppWindows().filter((w) => w.pid !== process.pid)
  const path = (pid: number): string | null => (s ? pathOf(s, pid) : wm.getProcessPath(pid))
  const pick = (): wm.Hwnd | null => {
    const preferred = prefer && windows.find((w) => prefer(path(w.pid)))
    if (preferred) return preferred.hwnd
    if (s?.launcherWindow && wm.windowExists(s.launcherWindow)) return s.launcherWindow
    const fromLaunch = s && windows.find((w) => !s.windowsBeforeLaunch.has(w.hwnd) && belongsToLaunch(s, w.pid))
    if (fromLaunch) return fromLaunch.hwnd
    return windows.find((w) => isKnownLauncherExe(path(w.pid)))?.hwnd ?? null
  }
  const target = pick()
  return target ? (messageBoxOf(target, windows) ?? target) : null
}

/**
 * La boîte de message que le programme de cette fenêtre affiche en ce moment, s'il y en a une : une fenêtre du
 * même programme, plus petite, à barre de titre et de taille fixe (wm.isFixedDialog).
 *
 * C'est ELLE qui bloque le lancement, donc elle qu'il faut montrer. Vu avec Battle.net déconnecté (« Une connexion
 * à votre compte a eu lieu depuis un autre appareil », boutons « Se reconnecter » / « Rester déconnecté ») :
 * « Afficher le launcher » montrait la grande fenêtre de Battle.net, son bouton « Jouer » ne faisait rien, et la
 * boîte qui expliquait pourquoi restait cachée derrière l'écran de chargement. Elle était souvent ouverte AVANT le
 * lancement : c'est pour ça qu'on ne demande pas qu'elle soit nouvelle.
 */
function messageBoxOf(target: wm.Hwnd, windows: wm.WindowInfo[]): wm.Hwnd | null {
  if (wm.isFixedDialog(target)) return null // (c'est déjà elle)
  const pid = wm.getWindowPid(target)
  const area = (r: wm.Rect): number => (r.right - r.left) * (r.bottom - r.top)
  const size = area(wm.getWindowScreenRect(target))
  const box = windows.find((w) => w.pid === pid && w.hwnd !== target && wm.isFixedDialog(w.hwnd) && area(w.rect) < size)
  return box?.hwnd ?? null
}

/**
 * Ce programme fait-il partie du lancement ? Le programme lancé et ses enfants, le jeu, un programme du
 * dossier du jeu, ou un launcher connu (Steam, Epic, anti-triche… où qu'ils soient installés).
 */
function belongsToLaunch(s: Session, pid: number): boolean {
  if (s.knownPids.has(pid) || s.gamePids.has(pid)) return true
  const path = pathOf(s, pid)
  if (!path) return false
  const g = s.game
  return (
    isKnownLauncherExe(path) ||
    samePath(path, g.realExePath) ||
    samePath(path, g.exePath) ||
    (!!g.gameFolder && isInside(path, g.gameFolder))
  )
}

/**
 * Ce programme est-il le JEU (pas un launcher, pas un anti-triche) ? S'il tourne, le jeu est en train de
 * charger : le lancement n'est pas bloqué, même si sa fenêtre n'est pas encore là.
 */
function isGameProcess(s: Session, pid: number): boolean {
  const path = pathOf(s, pid)
  if (!path || isKnownLauncherExe(path) || isInstallerExe(path)) return false
  // Le programme de la fenêtre de launcher repérée (voir findWindows) n'est pas le jeu, même rangé dans son
  // dossier : sinon il comptait comme « le jeu charge » et le filet de sécurité ne se déclenchait jamais
  if (s.launcherWindow && wm.windowExists(s.launcherWindow) && wm.getWindowPid(s.launcherWindow) === pid) return false
  const g = s.game
  if (samePath(path, g.realExePath)) return true
  if (launchedByStore(g)) return !!g.gameFolder && isInside(path, g.gameFolder)
  // Launcher : ses enfants (sauf lui-même) ; jeu lancé directement : le jeu lui-même
  if (g.launchKind === 'launcher') return s.knownPids.has(pid) && !samePath(path, g.exePath)
  return s.knownPids.has(pid)
}

/** Change l'état « le lancement attend le joueur » et prévient l'interface. */
function setWaiting(s: Session, waiting: RunningState['waiting']): void {
  if (s.waiting === waiting) return
  s.waiting = waiting
  s.waitingSince = Date.now()
  sendState(s)
}

/**
 * Filet de sécurité (toutes les secondes, tant que le jeu n'est pas là) : une fenêtre attend-elle le joueur ?
 * On note les signes de vie du lancement : nouveaux programmes, nouvelles fenêtres, téléchargement Steam,
 * jeu qui charge. Plus rien depuis 6 s (voir launchActivity.ts) → l'écran de chargement le dit et met
 * « Afficher le launcher » en avant. Rien ne s'ouvre tout seul : une fausse alerte ne coûte qu'un message.
 * Jeu Steam : si personne n'est connecté à Steam, là on est sûr → Steam est affiché (voir checkSteamLogin).
 */
function watchForBlockers(s: Session, processes: Map<number, wm.ProcessInfo>): void {
  for (const pid of processes.keys()) {
    if (s.processesBefore.has(pid) || !belongsToLaunch(s, pid)) continue
    s.activity.note(`pid:${pid}`)
    if (isGameProcess(s, pid)) s.activity.touch() // le jeu charge
  }
  for (const w of wm.listAppWindows()) {
    if (w.pid !== process.pid && belongsToLaunch(s, w.pid)) s.activity.note(`win:${w.hwnd}`)
  }
  // Steam met le jeu à jour avant de le lancer : le lancement avance (et on attend, même longtemps)
  if (getSteamDownloadPercent(s.game.id) !== undefined) {
    s.activity.touch()
    s.launcherSeenAt = Date.now()
  }

  // Epic, Battle.net, Riot téléchargent (mise à jour du jeu) : le lancement avance aussi, même longtemps
  if (s.storeDownload) {
    const was = s.storeDownload.downloading
    const store = storeName(s.game)
    const now = s.storeDownload.check(
      processes.keys(),
      (pid) => isDownloaderOfStore(store, pathOf(s, pid)),
      (pid) => wm.getProcessWriteBytes(pid)
    )
    if (now) {
      s.activity.touch()
      s.launcherSeenAt = Date.now()
    }
    if (now !== was) {
      console.log(`[launcher] ${store} ${now ? 'télécharge (sûrement une mise à jour du jeu)' : 'ne télécharge plus'}`)
      sendState(s)
    }
  }

  // Un AUTRE programme demande le joueur (le launcher a ouvert une page dans le navigateur pour se connecter…) :
  // sa fenêtre est montrée dans le panneau de l'écran de chargement (voir summonedWindows.ts). Sans ça, elle
  // s'ouvrait derrière l'écran de chargement, et le joueur attendait sans rien voir.
  if (hubShielded && !s.gameWindow && !launchersShownByUser && !isPanelOpen('curtain')) {
    const store = s.game.launchKind === 'store' || s.game.launchKind === 'steam' ? storeName(s.game) : s.game.name
    if (showSummonedOnLoadingScreen({ since: s.startedAt, store, belongs: (pid) => belongsToLaunch(s, pid) })) {
      console.log("[launcher] Une fenêtre d'un autre programme demande le joueur : montrée sur l'écran de chargement")
      s.activity.touch()
    }
  }

  // Ça bouge de nouveau (le joueur a répondu, s'est connecté…) : plus de message
  if (s.waiting && s.activity.lastActivityAt > s.waitingSince) setWaiting(s, undefined)
  if (!s.activity.isStuck()) return

  // Jeu Steam bloqué : personne n'est connecté ? (pas dans les 20 premières secondes si Steam vient de
  // démarrer : il se connecte tout seul, ça prend un moment)
  const steamReady = s.steamWasRunning || Date.now() - s.startedAt > 20_000
  if (s.game.launchKind === 'steam' && steamReady && s.waiting !== 'login' && Date.now() - s.steamLoginCheckedAt > 5_000) {
    void checkSteamLogin(s)
  }

  if (s.waiting || launchersShownByUser || isPanelOpen('curtain') || !launcherTarget(s)) return
  console.log('[launcher] Plus aucun signe de vie depuis 6 s : le launcher attend sûrement le joueur')
  setWaiting(s, 'launcher')
}

/**
 * Combien de temps une fenêtre du lancement doit rester affichée, sans bouger, avant qu'on la montre au joueur.
 * Assez long pour qu'une fenêtre qui avance toute seule (écran « Préparation… » qui lance le jeu) ait disparu,
 * assez court pour que le joueur n'attende pas devant un écran de chargement figé.
 */
const WAITING_WINDOW_DELAY = 2_000

/**
 * RÈGLE GÉNÉRALE : pendant un lancement, une fenêtre d'un programme du lancement qui reste affichée et immobile
 * alors que le jeu n'apparaît pas attend sûrement le joueur. On la montre dans le panneau de l'écran de
 * chargement (voir revealLauncher), une seule fois par lancement, sans que le joueur ait à le demander.
 * Gamer Room ne sait pas LIRE les fenêtres : il se fie seulement à ces signes. Ça couvre, sans rien de propre à
 * un jeu : le launcher d'un éditeur où cliquer sur « Jouer » (Larian, CD Projekt…), un installateur que Steam
 * lance au premier démarrage (.NET, Visual C++), une fenêtre de connexion, un outil de configuration…
 * Ce qui n'est jamais montré ainsi (voir waitingWindow) : le jeu, un anti-triche (il avance tout seul), un écran
 * d'accueil, les fenêtres des magasins (Steam, Epic… : ils ont leurs propres règles, ex. checkSteamLogin).
 * Pas pour les jeux lancés par Epic / Battle.net / Riot (`launchKind: 'store'`) : leur launcher est souvent le
 * salon du jeu (League of Legends), où l'on attend une partie derrière l'écran de chargement.
 * Un launcher sauté ensuite (voir onGameWindowFound) : ça n'arrive qu'au PREMIER lancement.
 */
function showWaitingWindowSoon(s: Session): void {
  if (s.game.launchKind === 'store' || s.launcherAutoShown || s.gameWindow) return
  if (launchersShownByUser || isPanelOpen('curtain')) return
  const w = waitingWindow(s)
  if (!w) {
    s.waitingCandidate = null
    return
  }
  // La même fenêtre, au même endroit, à la même taille, depuis WAITING_WINDOW_DELAY
  const key = `${w.hwnd}:${w.rect.left},${w.rect.top},${w.rect.right},${w.rect.bottom}`
  if (s.waitingCandidate?.key !== key) {
    s.waitingCandidate = { key, since: Date.now() }
    return
  }
  if (Date.now() - s.waitingCandidate.since < WAITING_WINDOW_DELAY) return
  s.launcherAutoShown = true
  console.log(`[launcher] "${w.title}" attend sûrement le joueur (affichée, immobile, pas de jeu) : on la montre`)
  if (s.waiting === 'launcher') setWaiting(s, undefined)
  revealLauncher(undefined, w.hwnd)
}

/**
 * La fenêtre du lancement qui attend peut-être le joueur, ou null : apparue depuis le lancement, d'un programme
 * du lancement, pas du jeu, pas d'un anti-triche, pas d'un magasin, pas un écran d'accueil, pas minuscule.
 * La fenêtre de launcher repérée par findWindows passe en premier, sinon la plus grande.
 */
function waitingWindow(s: Session): wm.WindowInfo | null {
  const list = wm.listAppWindows().filter((w) => {
    if (w.pid === process.pid || s.windowsBeforeLaunch.has(w.hwnd) || !belongsToLaunch(s, w.pid)) return false
    const path = pathOf(s, w.pid)
    if (isGameProcess(s, w.pid) || isAntiCheatExe(path) || storeOfWindowExe(path) || wm.isSplashWindow(w)) return false
    return w.rect.right - w.rect.left >= 300 && w.rect.bottom - w.rect.top >= 200
  })
  return list.find((w) => w.hwnd === s.launcherWindow) ?? list.sort((a, b) => area(b) - area(a))[0] ?? null
}

/** Steam est ouvert mais personne n'y est connecté : le jeu ne démarrera pas. On affiche Steam. */
async function checkSteamLogin(s: Session): Promise<void> {
  s.steamLoginCheckedAt = Date.now()
  const account = await activeAccountIdAsync()
  if (session !== s || s.gameWindow || account || s.waiting === 'login' || !isSteamRunning()) return
  console.log("[launcher] Steam est ouvert mais personne n'est connecté : on affiche Steam")
  setWaiting(s, 'login')
  revealLauncher(isSteamClientExe)
}

/**
 * Le magasin attend le joueur : une petite question (« Ta manette n'est pas compatible… OK »), son mot de passe… Sa fenêtre est
 * cachée derrière l'écran de chargement, et sans réponse le jeu ne démarre jamais : elle est montrée ici (launchQuestions.ts dit
 * quand, launcherEmbed.ts comment : une question est posée par Gamer Room, un mot de passe se tape dans la vraie fenêtre).
 */
function showStoreNeeds(s: Session): void {
  const { questions } = s
  const open = isPanelOpen('curtain')
  if (questions.takeLogin()) askStoreAgain(s)
  // Connecté, et le jeu démarre : l'écran de chargement revient, à la place du magasin
  if (open && questions.loginShown && gameProcessStarted(s, false)) {
    questions.loginShown = false
    return closeLauncherPanelOn('curtain')
  }
  // Le magasin a refusé de lancer le jeu, et le joueur a lu pourquoi : il n'y a plus rien à attendre
  if (!open && s.refusalShown) return killRunningGame()
  const need = open && !questions.loggingIn ? null : questions.look((pid) => pathOf(s, pid))
  if (!need || open || !hubShielded || launchersShownByUser) return
  console.log(`[launcher] ${need.store} attend le joueur (${need.why}) : montré sur l'écran de chargement`)
  questions.noteShown(need)
  s.refusalShown = questions.steam?.failed === true
  s.activity.touch()
  setWaiting(s, need.why === 'login' ? 'login' : undefined)
  const pid = wm.getWindowPid(need.hwnd)
  showWindowOnLoadingScreen(need.hwnd, {
    question: need.why === 'question',
    login: need.why === 'login',
    store: need.store,
    game: s.game,
    belongs: (other) => other === pid || (belongsToLaunch(s, other) && !isGameProcess(s, other)),
    onCancelled: launchEnder(s, need.hwnd)
  })
}

/**
 * Le joueur vient de se connecter au magasin : la demande de lancement, faite avant, s'est souvent perdue. On la refait, sauf si
 * le magasin l'a bien reçue (Steam le dit dans son journal) ou si le jeu démarre déjà.
 */
function askStoreAgain(s: Session): void {
  s.activity.touch()
  if (s.questions.steam?.taken || gameProcessStarted(s, false)) return
  console.log('[launcher] Le joueur est connecté : on redemande le jeu au magasin')
  if (isRiotLaunch(s.game)) return askRiot(s)
  startProcess(s.game.exePath, s.game.args, s.game.workingDir).once('error', (error) => console.warn('[launcher] Nouvelle demande impossible', error.message))
  if (isBattleNetLaunch(s.game)) scheduleBattleNetRetry(s) // (il finit parfois de se connecter : elle se perd encore)
}

/**
 * Une boîte de dialogue d'un programme du lancement vient d'apparaître (« Choisir DirectX 11 / 12 »,
 * message d'erreur…) : elle passe devant l'écran de chargement (voir launchDialogs.ts).
 */
function showBlockingDialogs(s: Session): void {
  const shown = showNewDialogs(s.dialogsBeforeLaunch, (pid) => belongsToLaunch(s, pid), s.game)
  if (!shown) return
  s.activity.touch()
  // Windows refuse de la mettre « toujours au-dessus » (programme lancé en administrateur) : on retire le
  // bouclier pour qu'elle soit visible
  if (!shown.onTop && hubShielded) {
    setShield(false)
    launchersShownByUser = true
    wm.bringToFront(shown.dialog.hwnd)
  }
}

function keepHubInFront(s: Session, launcher: wm.WindowInfo | null): void {
  pushLauncherBehindHub(s.pushedBack, launcher?.hwnd ?? null, (pid) => pathOf(s, pid))
}

/**
 * Le cœur de keepHubInFront : si la fenêtre au premier plan est un launcher pas encore remis derrière
 * (`pushedBack`), Gamer Room repasse devant. `launcherWindow` = fenêtre de launcher déjà repérée (ou null).
 * Sert aussi avant le lancement, pendant qu'on attend que Battle.net soit prêt (voir launchGame).
 */
function pushLauncherBehindHub(
  pushedBack: Set<wm.Hwnd>,
  launcherWindow: wm.Hwnd | null,
  pathOfPid: (pid: number) => string | null
): void {
  if (launchersShownByUser) return // le joueur a demandé à voir le launcher : on le laisse faire
  const foreground = wm.getForegroundWindow()
  // (Bouclier actif : les launchers sont cachés, le joueur ne peut pas y être allé exprès → pas de « une seule fois »)
  if (!foreground || (!hubShielded && pushedBack.has(foreground))) return
  if (isShownDialog(foreground)) return // une question mise devant exprès (voir launchDialogs.ts) : le joueur y répond
  if (isPanelWindow(foreground)) return // la fenêtre du panneau (voir launcherEmbed.ts) : le joueur l'utilise
  const pid = wm.getWindowPid(foreground)
  if (pid === process.pid) return // c'est déjà Gamer Room
  const path = pathOfPid(pid)
  if (foreground !== launcherWindow && !isKnownLauncherExe(path)) return
  // Bouclier actif : le launcher est déjà caché derrière le hub, on reprend juste la main (sinon la barre des
  // tâches sort). Sinon, Gamer Room repasse devant.
  if (hubShielded) {
    if (!pushedBack.has(foreground)) console.log(`[launcher] Launcher au premier plan (${path ?? pid}) : Gamer Room reprend la main`)
    pushedBack.add(foreground)
    retakeForegroundUnderShield()
    return
  }
  pushedBack.add(foreground)
  console.log(`[launcher] Launcher au premier plan (${path ?? pid}) : l'écran de chargement repasse devant`)
  bringCurtainToFront()
}

/**
 * Pendant la préparation (avant que le jeu soit lancé) : toutes les 0,5 s, un launcher qui passe devant
 * est remis derrière Gamer Room. Ex. Battle.net fermé : on l'ouvre et on attend ~10 s qu'il soit prêt,
 * et sa fenêtre restait visible pendant tout ce temps. Renvoie la fonction qui arrête la surveillance.
 */
function guardHubDuringPreparation(): () => void {
  const pushedBack = new Set<wm.Hwnd>()
  const paths = new Map<number, string | null>()
  const pathOfPid = (pid: number): string | null => {
    if (!paths.has(pid)) paths.set(pid, wm.getProcessPath(pid))
    return paths.get(pid) ?? null
  }
  const timer = setInterval(() => {
    try {
      pushLauncherBehindHub(pushedBack, null, pathOfPid)
    } catch (error) {
      console.error('[launcher] Erreur pendant la surveillance des launchers', error)
    }
  }, WINDOW_SEARCH_INTERVAL)
  return () => clearInterval(timer)
}

/**
 * Le jeu est prêt : le rideau se lève (fondu) sur le jeu.
 *  1. le jeu prend la main (clavier, manette) ; le rideau, encore au-dessus de tout, le cache toujours ;
 *  2. le hub se cache (il ne prend rien à la carte graphique pendant la partie) ;
 *  3. fondu du rideau, qui reste ensuite en FOND juste derrière le jeu (si le jeu couvre l'écran) : si le jeu
 *     se ferme ou se réduit, on voit « Retour à Gamer Room… », jamais le bureau.
 * Que le jeu ait déjà eu la main ou pas (ARK la prend pendant son chargement), ça ne change rien : le hub
 * est caché, rien d'autre que le jeu n'est là quand le rideau se lève.
 */
async function revealGame(s: Session): Promise<void> {
  s.gameRevealed = true
  releaseShield()
  const game = s.gameWindow && wm.windowExists(s.gameWindow) ? s.gameWindow : null
  if (game) wm.bringToFront(game)
  getHub()?.hide()
  setGameTray(true)
  sendState(s)
  const info = game ? wm.getWindowInfo(game) : null
  const behind = info && coversScreen(info) ? game : null
  if (!(await filmOpen(behind))) await liftCurtain(behind)
}

/**
 * Retour au hub (fin de la partie, lancement annulé ou raté) :
 *  1. le rideau couvre l'écran (« Retour à Gamer Room… ») — déjà fait si on vient de « Quitter le jeu » ;
 *  2. derrière lui, le hub réapparaît et reprend la main (rien ne se voit : le rideau est au-dessus) ;
 *  3. on attend que le hub ait dessiné son nouvel état (paintAck.ts) ;
 *  4. le rideau se lève (fondu) sur le hub. Son écran « Retour à Gamer Room… » est identique à celui du
 *     rideau (voir App.tsx) : on ne voit rien changer, puis l'étagère apparaît.
 */
async function returnToHub(state: RunningState, game: Game | null): Promise<void> {
  if (returning) return
  returning = true
  try {
    releaseShield()
    const filmed = await filmHome(() => {
      bringHubToFront()
      notify(state)
    })
    if (filmed) return
    await coverScreen({ mode: 'return', game })
    await transferLava(getCurtainWindow(), getHub())
    bringHubToFront()
    const painted = newPaintRequest(1_000)
    notify({ ...state, paintId: painted.id, covered: true })
    await painted.done
    await liftCurtain()
    notify({ ...state, covered: false }) // (rideau levé : les cartes du hub reviennent, voir RunningState.covered)
  } finally {
    returning = false
  }
}

/** Ouverture du hub en cours pendant la partie (voir openHubDuringGame). */
let openingHub = false

/**
 * Bouton Xbox / PS (appui court) pendant la partie, ou jeu réduit : le hub s'ouvre avec « Reprendre le jeu ».
 * Même principe : le rideau couvre le jeu, le hub apparaît derrière et se dessine, le rideau se lève.
 */
export function openHubDuringGame(): void {
  const s = session
  if (!s || s.phase !== 'playing' || openingHub || returning) return
  const hub = getHub()
  if (hub?.isVisible() && hub.isFocused()) return // (le hub est déjà là)
  openingHub = true
  void (async () => {
    try {
      const filmed = await filmCover(s.game.id, 'cover', s.gameWindow)
      if (session !== s) return
      if (!filmed) {
        await coverScreen({ mode: 'return', game: s.game })
        if (session !== s) return
        await transferLava(getCurtainWindow(), getHub()) // le hub arrive avec la lave du rideau, puis elle se calme
      }
      const small = !!hub && !isHubFullscreen(hub)
      showHubFullscreen(true)
      // (il était dans une petite fenêtre : l'animation attend qu'il soit redessiné en grand)
      if (filmed && small && hub) await redrawn(hub, 1_000)
      // Le jeu est figé sous le rideau, avant le retour des cartes du carrousel : sinon il tourne à pleine vitesse
      // et la carte graphique, partagée, fait ramer le hub. Mais SEULEMENT une fois passé derrière le hub : un jeu
      // en plein écran exclusif a une fenêtre « toujours au-dessus », qu'il range lui-même en apprenant qu'il n'a
      // plus la main (le hub vient de la prendre). Figé avant, il ne la range jamais : sa dernière image reste
      // par-dessus tout, hub et Gestionnaire des tâches compris (voir watchPausedGame).
      const behind = await waitGameBehindHub(s)
      if (session !== s) return
      if (behind) setGamePaused(true)
      else {
        raiseHubOverGame() // (il ne se range pas : jamais figé, et c'est le hub qui passe au-dessus)
        if (filmed) setCurtainTopmost(true) // (…sauf du rideau, qui montre encore l'image)
      }
      if (!filmed || !(await filmArrive())) {
        if (session !== s) return
        const painted = newPaintRequest(1_000)
        sendState(s, { paintId: painted.id, covered: true })
        await painted.done
        await liftCurtain()
        if (session === s) sendState(s, { covered: false }) // (rideau levé : les cartes reviennent, voir RunningState.covered)
      }
      // Il reste figé tant que le hub est par-dessus : sinon certains jeux (ex. Densha Attack) reçoivent aussi les
      // boutons de la manette. Il repart avec « Reprendre le jeu » (voir resumeGame). Hub qui n'a pas pu prendre la
      // main : le jeu repart tout de suite (un jeu ne doit jamais rester figé sans raison).
      if (session === s && !getHub()?.isFocused()) setGamePaused(false)
    } finally {
      openingHub = false
    }
  })()
}

/** Met le jeu devant une fois l'écran de chargement resté affiché assez longtemps. */
function revealGameSoon(s: Session): void {
  const wait = Math.max(0, MIN_LOADING_TIME - (Date.now() - s.startedAt))
  const timer = setTimeout(() => revealGameWhenReady(s, Date.now()), wait)
  s.timers.push(timer)
}

/** Temps maximum où l'écran de chargement attend qu'un jeu occupé accepte le plein écran (voir revealGameWhenReady). */
const FULLSCREEN_WAIT_MAX = 15_000

/**
 * Met le jeu devant dès qu'il est prêt. Jeu en plein écran forcé qui n'a pas encore répondu (il charge,
 * ex. Resident Evil Requiem : 3-4 s) : l'écran de chargement reste devant en attendant, sinon on verrait
 * le jeu dans sa petite fenêtre. Au plus FULLSCREEN_WAIT_MAX, puis le jeu passe devant quand même.
 */
function revealGameWhenReady(s: Session, since: number): void {
  if (session !== s || s.gameRevealed) return
  // (fenêtre qui se pose encore : on verrait le jeu dans sa fenêtre provisoire, puis grandir)
  const gameBusy = !!s.gameWindow && (wm.isFullscreenInProgress(s.gameWindow) || !!s.windowSettling)
  if (gameBusy && Date.now() - since < FULLSCREEN_WAIT_MAX) {
    s.timers.push(setTimeout(() => revealGameWhenReady(s, since), 250))
    return
  }
  if (gameWindowStillBlank(s, since)) {
    s.timers.push(setTimeout(() => revealGameWhenReady(s, since), 150))
    return
  }
  void revealGame(s)
}

/**
 * Temps laissé à la première « photo » de la fenêtre du jeu pour répondre (voir gameWindowStillBlank). Un jeu
 * occupé à démarrer la fait attendre (Elden Ring : 2,6 s) : tant qu'il ne répond pas, il ne dessine rien non plus.
 */
const BLANK_FIRST_ANSWER = 4_000
/** Temps maximum où l'écran de chargement attend qu'un jeu dessine sa fenêtre toute blanche. */
const BLANK_WAIT_MAX = 8_000

/**
 * La fenêtre du jeu est-elle encore toute blanche (pas encore dessinée) ? Tant que oui, l'écran de chargement reste
 * devant : sinon on passait de l'écran de chargement à un grand écran BLANC pendant 3 à 4 s, puis au noir du jeu
 * (Elden Ring). Le jeu, lui, continue de démarrer derrière.
 *
 * La réponse vient d'une « photo » de la fenêtre, prise dans un autre fil (wm.isWindowBlankWhite) : cette fonction
 * ne bloque jamais. Elle rend la dernière réponse connue et redemande une photo s'il n'y en a pas en cours.
 * Pas de réponse au bout de BLANK_FIRST_ANSWER, ou toujours blanche après BLANK_WAIT_MAX : on montre le jeu quand
 * même (un jeu ne reste jamais caché à cause de cette vérification).
 * ⚠️ Ne pas raccourcir BLANK_FIRST_ANSWER « pour aller plus vite » : c'est justement la fenêtre toute blanche d'un
 * jeu occupé qui met longtemps à répondre (essayé avec 0,7 s : la réponse arrivait après, l'écran blanc se voyait).
 */
function gameWindowStillBlank(s: Session, since: number): boolean {
  const waited = Date.now() - since
  const game = s.gameWindow
  if (!game || !wm.windowExists(game) || waited > BLANK_WAIT_MAX) return false
  s.blank ??= { pending: false, last: null, noted: false }
  const blank = s.blank
  if (blank.last === false) {
    if (blank.noted) console.log(`[launcher] Le jeu a dessiné sa fenêtre après ${(waited / 1000).toFixed(1)} s`)
    return false // (dessinée : inutile de la reprendre en photo)
  }
  if (!blank.pending) {
    blank.pending = true
    wm.isWindowBlankWhite(game)
      .then((answer) => (blank.last = answer))
      .catch(() => (blank.last = null))
      .finally(() => (blank.pending = false))
  }
  if (blank.last === null) return waited < BLANK_FIRST_ANSWER // (pas encore de réponse : on attend un instant)
  if (blank.last && !blank.noted) {
    blank.noted = true
    console.log("[launcher] La fenêtre du jeu est encore toute blanche (pas dessinée) : l'écran de chargement reste")
  }
  return blank.last
}

/** Temps laissé au jeu pour se fermer après « Quitter le jeu », avant de penser qu'il pose une question. */
const QUIT_WAIT = 6_000
/** Temps laissé, au plus, à un jeu qui se ferme lentement (fenêtre encore là mais qui ne répond plus). */
const QUIT_WAIT_MAX = 45_000 // (Elden Ring met 20 s à se fermer, fenêtre figée tout ce temps)

/**
 * « Quitter le jeu » du menu en jeu. Comme une console : le rideau « Retour à Gamer Room… » couvre d'abord
 * l'écran (fondu), PUIS le jeu est fermé derrière (comme sa croix, WM_CLOSE) : on ne voit jamais le bureau.
 * La fin de la partie (endSession) ramène ensuite le hub sous le rideau, puis le lève.
 * Si le jeu est toujours là après QUIT_WAIT, il demande sûrement « Voulez-vous vraiment quitter ? » :
 * on le remet devant pour que le joueur réponde.
 * Si le joueur redemande « Quitter le jeu » après ça, c'est que le jeu ne veut pas se fermer (il ignore la
 * demande) : cette fois, on le ferme de force.
 * `onCovered` : le rideau cache tout, le menu en jeu (et sa photo du jeu) peut disparaître dessous.
 */
export function quitGameFromMenu(onCovered: () => void = () => {}): void {
  const s = session
  if (!s) return onCovered()
  const gameWindow = s.gameWindow
  if (!gameWindow || !wm.windowExists(gameWindow)) {
    onCovered()
    killRunningGame() // fenêtre du jeu inconnue : seule solution, la fermeture forcée
    return
  }
  if (s.quitRefused) {
    console.log('[launcher] « Quitter le jeu » redemandé : le jeu a ignoré la 1re demande, fermeture forcée')
    onCovered()
    killRunningGame()
    return
  }
  s.phase = 'closing'
  sendState(s)
  void (async () => {
    if (!(await filmCover(s.game.id, 'close', gameWindow))) await coverScreen({ mode: 'return', game: s.game })
    onCovered()
    if (session !== s) return
    const sent = wm.requestCloseWindow(gameWindow)
    console.log(`[launcher] Demande de fermeture envoyée au jeu : ${sent ? 'oui' : 'non'}`)
    const askedAt = Date.now()
    const ask = (): void => {
      if (session !== s || !wm.windowExists(gameWindow)) return
      // Le jeu est en train de se fermer, mais lentement (Elden Ring : 6 à 7 s) : sa fenêtre est encore là, sauf
      // qu'elle ne répond plus à Windows ou n'est plus affichée. Ce n'est pas une question : on attend encore.
      // (Avant : « Retour à Gamer Room… », puis écran noir une seconde, puis « Retour à Gamer Room… » à nouveau.)
      const closing = wm.isWindowHung(gameWindow) || !wm.isWindowVisible(gameWindow)
      if (closing && Date.now() - askedAt < QUIT_WAIT_MAX) {
        if (!s.slowQuitNoted) console.log('[launcher] Le jeu se ferme lentement (sa fenêtre ne répond plus) : on attend encore')
        s.slowQuitNoted = true
        s.timers.push(setTimeout(ask, 300))
        return
      }
      console.log("[launcher] Le jeu ne s'est pas fermé : il pose sûrement une question, on le remet devant")
      s.quitRefused = true
      s.phase = 'playing'
      void revealGame(s) // (le rideau se lève sur le jeu et sa question)
    }
    s.timers.push(setTimeout(ask, QUIT_WAIT))
  })()
}

/** La fenêtre du jeu vient d'être trouvée : on passe en phase "en jeu". */
function onGameWindowFound(s: Session, win: wm.WindowInfo): void {
  s.gameWindow = win.hwnd
  for (const pid of wm.getProcessTree(win.pid, undefined, launchTime(s))) s.gamePids.add(pid)

  // (Plein écran forcé : la fenêtre vient d'arriver, elle n'est sûrement pas encore posée, voir WINDOW_SETTLE_MS)
  s.windowSettling = !!s.game.forceFullscreen && !wm.isBorderlessFullscreen(win.hwnd)
  if (s.phase !== 'playing') {
    s.phase = 'playing'
    revealGameSoon(s)
    // (Pas de message « … lancé » : il s'affichait par-dessus l'écran de chargement, et le jeu se voit bien)
    sendState(s)

    // Jeu Steam qui est passé par le launcher de son éditeur (The Witcher 3 → REDlauncher) : on s'en souvient,
    // les prochaines fois on lancera directement le vrai jeu (voir shouldSkipLauncher). Pas si l'utilisateur a choisi.
    // (Jamais pour un anti-triche : sans lui, le jeu tournerait sans sa protection.)
    if (s.game.launchKind === 'steam' && s.skippableLauncherSeen && s.game.skipLauncher === undefined) {
      console.log(`[launcher] "${s.game.name}" ouvre un launcher : la prochaine fois, on lancera directement le jeu`)
      s.game = updateGame(s.game.id, { skipLauncher: true })
    }

    // Premier lancement : on retient le vrai .exe, et on corrige le nom / la jaquette si besoin
    learnFromGameWindow(s.game.id, pathOf(s, win.pid)).then((updated) => {
      if (updated && session === s) {
        s.game = updated
        sendState(s, { game: updated })
      }
    })
  }
}

/**
 * Cherche les fenêtres à intervalle régulier.
 *
 * Pourquoi continuer après avoir trouvé le jeu ? Parce que certains jeux :
 *  - affichent d'abord un splash, puis la vraie fenêtre ;
 *  - se redimensionnent eux-mêmes juste après le démarrage (et remettent leur bordure).
 * On attend donc que la même fenêtre reste en plein écran pendant 5 s.
 */
function startWindowSearch(s: Session): void {
  const timeout = isSlowStart(s.game) ? SEARCH_TIMEOUT_LONG : SEARCH_TIMEOUT
  let stableSince = 0
  // La fenêtre du jeu « se pose » : sa forme (place, taille, style), depuis quand elle n'a plus changé, et depuis
  // quand on la regarde (voir WINDOW_SETTLE_MS)
  let shape = ''
  let shapeSince = 0
  let watchedSince = 0

  const timer = setInterval(() => {
    if (session !== s) return clearInterval(timer)

    try {
      const found = findWindows(s)

      // Un launcher est ouvert (ex. le salon de League of Legends, où l'on attend une partie) :
      // on continue d'attendre le jeu tant qu'il reste ouvert (le délai repart de zéro). Pareil tant que le joueur répond à
      // une question, se connecte… (panneau de l'écran de chargement)
      if (!found.game && (found.launcher || isPanelOpen('curtain'))) s.launcherSeenAt = Date.now()

      // Fenêtre de launcher : on la retient (l'écran de chargement indique qu'il faut peut-être y cliquer sur « Jouer »)
      if (!found.game && found.launcher && found.launcher.hwnd !== s.launcherWindow) {
        // Anti-triche (« BattlEye Launcher »…) : il démarre le jeu tout seul, rien à cliquer dessus. On ne propose
        // pas « Afficher le launcher », et ce n'est pas un launcher à sauter la prochaine fois (voir onGameWindowFound).
        const antiCheat = isAntiCheatExe(pathOf(s, found.launcher.pid))
        console.log(`[launcher] Fenêtre de ${antiCheat ? 'l\'anti-triche' : 'launcher'} : "${found.launcher.title}"`)
        s.launcherWindow = found.launcher.hwnd
        if (!antiCheat) s.skippableLauncherSeen = true
        if (s.phase === 'starting' && !antiCheat) {
          s.phase = 'launcher'
          sendState(s)
        }
      }
      if (!found.game) showWaitingWindowSoon(s)

      // Une boîte de dialogue attend le joueur : elle passe devant l'écran de chargement
      if (!found.game) showBlockingDialogs(s)
      // Le magasin pose une question, ou demande de se connecter
      if (!found.game) showStoreNeeds(s)
      if (session !== s) return // (lancement arrêté : il a refusé de lancer le jeu)
      // Un launcher passe devant Gamer Room : on le remet derrière (il reste dans la barre des tâches)
      if (!found.game) keepHubInFront(s, found.launcher)

      if (found.game) {
        const { hwnd, pid, title } = found.game
        s.knownPids.add(pid)
        if (hwnd !== s.gameWindow) {
          console.log(`[launcher] Fenêtre du jeu trouvée : "${title}" pid ${pid}`)
          onGameWindowFound(s, found.game)
          stableSince = 0
          shape = ''
          watchedSince = Date.now()
        }

        if (!s.game.forceFullscreen) {
          // Pas de plein écran forcé : il suffisait de trouver la fenêtre pour cacher le hub
          s.searchDone = true
          clearInterval(timer)
          return
        }
        // Le jeu pose-t-il encore sa fenêtre ? (elle a bougé il y a moins de WINDOW_SETTLE_MS)
        const now = Date.now()
        const current = wm.windowShape(hwnd)
        if (current !== shape) {
          shape = current
          shapeSince = now
        }
        const settling = now - shapeSince < WINDOW_SETTLE_MS && now - watchedSince < WINDOW_SETTLE_MAX
        s.windowSettling = settling && !wm.isBorderlessFullscreen(hwnd)
        if (wm.isFullscreenInProgress(hwnd)) {
          // Le jeu n'a pas encore répondu (il charge) : on attend, sans bloquer Gamer Room (voir makeBorderlessFullscreen)
          stableSince = 0
        } else if (s.windowSettling) {
          // On le laisse finir : s'il passe en plein écran tout seul, on n'aura rien à lui faire
          stableSince = 0
        } else if (!wm.isBorderlessFullscreen(hwnd)) {
          const askedAt = Date.now()
          void wm.makeBorderlessFullscreen(hwnd).then((ok) => {
            const wait = Date.now() - askedAt
            console.log(
              `[launcher] Plein écran sans bordure ${ok ? 'appliqué' : 'refusé'}` +
                (wait >= 500 ? ` (le jeu a mis ${(wait / 1000).toFixed(1)} s à répondre)` : '')
            )
          })
          stableSince = 0
        } else if (stableSince === 0) {
          stableSince = Date.now()
        } else if (Date.now() - stableSince >= WINDOW_STABLE_DELAY) {
          console.log('[launcher] Fenêtre stable, fin de la surveillance du plein écran')
          s.searchDone = true
          clearInterval(timer)
          return
        }
      }

      if (!s.searchDone && Date.now() - Math.max(s.startedAt, s.launcherSeenAt) > timeout) {
        s.searchDone = true // (la fin de partie peut maintenant être décidée par startProcessWatch)
        if (s.gameWindow) return clearInterval(timer)
        console.warn(`[launcher] Aucune fenêtre de jeu trouvée après ${timeout / 1000} s`)
        // RÈGLE : le rideau ne se lève JAMAIS sur « rien ». Avant, il se levait toujours ici : si le jeu avait planté
        // sans ouvrir de fenêtre, le hub étant caché, on voyait le bureau pendant plus d'une seconde.
        //  - une fenêtre ouverte par ce lancement est là (le jeu, sûrement, mais pas reconnu) : c'est elle le jeu ;
        //  - aucune fenêtre : l'écran de chargement reste, la recherche continue, et B peut annuler (voir
        //    CurtainApp.tsx). Si plus aucun programme du lancement ne tourne, startProcessWatch ramène au hub.
        const unknown = unrecognizedWindow(s)
        if (unknown && s.phase !== 'playing') {
          console.log(`[launcher] Fenêtre non reconnue prise pour le jeu : "${unknown.title}" pid ${unknown.pid}`)
          s.phase = 'playing'
          s.gameWindow = unknown.hwnd
          s.gamePids.add(unknown.pid)
          void revealGame(s)
          return clearInterval(timer)
        }
        console.log("[launcher] Aucune fenêtre à montrer : l'écran de chargement reste (B pour annuler)")
        setWaiting(s, 'slow')
      }
    } catch (error) {
      console.error('[launcher] Erreur pendant la recherche de fenêtre', error)
    }
  }, WINDOW_SEARCH_INTERVAL)

  s.timers.push(timer)
}

/**
 * Windows REDONNE les numéros (pid) des programmes fermés. Un programme sans rapport qui reçoit le numéro d'un
 * ancien programme du jeu faisait croire que le jeu tournait encore : après « Quitter le jeu », « Retour à Gamer
 * Room… » restait affiché sans fin (Zelda, 19/12/2026 : un Chrome avait repris le numéro d'un programme du jeu).
 * On note donc l'heure de démarrage de chaque programme suivi : même numéro mais autre heure = autre programme,
 * on l'oublie. À appeler AVANT de chercher les nouveaux enfants (sinon ceux de l'intrus seraient pris pour le jeu).
 */
function dropReusedPids(s: Session, processes: Map<number, wm.ProcessInfo>): void {
  for (const pid of new Set([...s.knownPids, ...s.gamePids])) {
    if (!processes.has(pid)) continue // (fermé : voir dropClosedPids)
    const born = wm.getProcessStartTime(pid)
    const known = s.pidBorn.get(pid)
    if (known === undefined) s.pidBorn.set(pid, born)
    else if (known !== null && born !== null && Math.abs(born - known) > 1) {
      console.log(`[launcher] Le numéro ${pid} d'un programme du jeu a été repris par un autre programme (${processes.get(pid)?.exeName}) : on l'oublie`)
      forgetPid(s, pid)
    }
  }
}

/**
 * Oublie les programmes suivis qui sont fermés : leur numéro pourra resservir à n'importe quel programme. À appeler
 * APRÈS avoir cherché les nouveaux enfants : ceux d'un programme qui vient de se fermer gardent son numéro comme
 * « parent », c'est le dernier moment pour les trouver.
 */
function dropClosedPids(s: Session, processes: Map<number, wm.ProcessInfo>): void {
  for (const pid of new Set([...s.knownPids, ...s.gamePids])) if (!processes.has(pid)) forgetPid(s, pid)
}

function forgetPid(s: Session, pid: number): void {
  s.knownPids.delete(pid)
  s.gamePids.delete(pid)
  s.pidBorn.delete(pid)
  s.paths.delete(pid)
  if (pid === s.rootPid) s.rootGone = true
}

/** Un programme du jeu montre-t-il une fenêtre (une autre que celle qu'on suivait : question, nouvelle fenêtre du jeu…) ? */
function gameShowsWindow(s: Session): boolean {
  const ours = (pid: number): boolean => s.gamePids.has(pid) || (!isSlowStart(s.game) && s.knownPids.has(pid))
  return wm.listAppWindows(true).some((w) => w.pid !== process.pid && ours(w.pid))
}

/**
 * Fenêtre du jeu fermée, mais un de ses programmes tourne encore SANS rien montrer (envoi d'un rapport d'erreur,
 * service en arrière-plan…) : on ne l'attend pas plus longtemps que ça avant de revenir au hub. Sans limite,
 * « Retour à Gamer Room… » pouvait rester affiché indéfiniment. Plus court après « Quitter le jeu » (le joueur l'a
 * demandé) que pour un jeu qui ferme sa fenêtre tout seul (il en rouvre parfois une autre : changement de mode
 * d'affichage, redémarrage). Encore plus long si la fenêtre s'est fermée dans les premières secondes du jeu (elle
 * était encore surveillée, `searchDone` faux) : c'est là qu'un jeu change le plus souvent de fenêtre. Avant, on
 * attendait dans ce cas la fin de la recherche, soit 5 minutes pour un jeu de magasin.
 * Ces programmes ne sont PAS fermés de force : on arrête seulement de les attendre.
 */
const LEFTOVER_WAIT_AFTER_QUIT = 3_000
const LEFTOVER_WAIT = 15_000
const LEFTOVER_WAIT_EARLY = 30_000

/**
 * Vérifie chaque seconde si le jeu tourne encore.
 *  - Fenêtre du jeu trouvée : le jeu est "fermé" quand sa fenêtre et ses processus ont disparu
 *    (un launcher resté ouvert, ou Steam, ne compte pas).
 *  - Pas encore de fenêtre : on attend la fin de la recherche, sauf si un launcher a été fermé
 *    sans lancer le jeu (rien ne tourne depuis 15 s).
 * On attend 2 vérifications "mortes" d'affilée pour éviter les faux positifs.
 */
function startProcessWatch(s: Session): void {
  let deadChecks = 0
  let closingChecks = 0
  /** Depuis quand la fenêtre du jeu est fermée alors qu'un de ses programmes tourne encore sans rien montrer (0 = non). */
  let leftoverSince = 0

  const timer = setInterval(() => {
    if (session !== s) return clearInterval(timer)

    const processes = wm.snapshotProcesses()
    dropReusedPids(s, processes)
    // On ajoute les nouveaux descendants du processus lancé, et ceux du jeu. (Programme lancé déjà fermé : son numéro
    // a pu être redonné, on ne cherche plus « ses » enfants ; ceux qu'il avait sont suivis, et leurs enfants avec.)
    if (!launchedByStore(s.game)) {
      const roots = s.rootGone ? new Set(s.knownPids) : new Set([s.rootPid, ...s.knownPids])
      for (const root of roots) for (const pid of wm.getProcessTree(root, processes, launchTime(s))) s.knownPids.add(pid)
    }
    for (const pid of [...s.gamePids]) for (const child of wm.getProcessTree(pid, processes, launchTime(s))) s.gamePids.add(child)
    dropClosedPids(s, processes)

    // Le jeu n'est pas encore là : une fenêtre attend-elle le joueur ? (filet de sécurité)
    if (!s.gameWindow && s.phase !== 'playing') {
      try {
        watchForBlockers(s, processes)
      } catch (error) {
        console.error('[launcher] Erreur pendant le filet de sécurité', error)
      }
    } else if (s.waiting) {
      s.waiting = undefined
    }

    let alive: boolean
    if (s.gameWindow) {
      const gameAlive = wm.windowExists(s.gameWindow) || [...s.gamePids].some((pid) => processes.has(pid))
      // Jeu "normal" ou relais : on garde l'ancienne règle (tous les processus du lancement comptent)
      const launchAlive = !isSlowStart(s.game) && [...s.knownPids].some((pid) => processes.has(pid))
      alive = gameAlive || launchAlive
    } else if (launchedByStore(s.game)) {
      // Jeu lancé par un magasin, pas encore de fenêtre : le programme qu'on a lancé (Steam, Riot Client…) peut
      // rester ouvert sans le jeu. On regarde donc plutôt si le launcher du jeu (ex. le salon de League of Legends)
      // est encore ouvert, ou si un programme du dossier du jeu tourne.
      alive = launcherOpen(s) || gameProcessStarted(s)
    } else {
      // (ou un programme du dossier du jeu : le .exe lancé s'est fermé pour se faire relancer par son magasin)
      alive = [...s.knownPids].some((pid) => processes.has(pid)) || gameProcessStarted(s)
    }

    // Fenêtre du jeu fermée, programmes du jeu encore là mais qui ne montrent rien : attente limitée (LEFTOVER_WAIT).
    // Le compte part de la fermeture de la fenêtre ; seule la limite change (voir LEFTOVER_WAIT_EARLY).
    const windowGone = !!s.gameWindow && !wm.windowExists(s.gameWindow)
    if (alive && windowGone && !gameShowsWindow(s)) {
      leftoverSince ||= Date.now()
      const waited = Date.now() - leftoverSince
      const limit = s.phase === 'closing' ? LEFTOVER_WAIT_AFTER_QUIT : s.searchDone ? LEFTOVER_WAIT : LEFTOVER_WAIT_EARLY
      if (waited >= limit) {
        const left = [...new Set([...s.gamePids, ...s.knownPids])].filter((pid) => processes.has(pid))
        console.log(
          `[launcher] Fenêtre du jeu fermée depuis ${Math.round(waited / 1000)} s, programmes encore ouverts en arrière-plan : ` +
            `${left.map((pid) => `${processes.get(pid)?.exeName} (${pid})`).join(', ') || 'aucun'} : on ne les attend plus`
        )
        alive = false
        deadChecks = Math.max(deadChecks, 1) // (la partie se termine à cette vérification, voir plus bas)
      }
    } else {
      leftoverSince = 0
    }

    deadChecks = alive ? 0 : deadChecks + 1

    // Le rideau derrière le jeu : remis en marche dès que la fenêtre du jeu a disparu, sans attendre que ses
    // programmes soient fermés (sinon il restait figé quelques secondes, voir syncBackdrop)
    if (s.gameRevealed) syncBackdrop()
    if (s.gameRevealed) filmWatch(alive) // (animation choisie dans les Paramètres : la même chose, à sa façon)

    // « Quitter le jeu » demandé mais le jeu semble encore là : on note pourquoi, toutes les 5 s (pour les logs)
    if (s.phase === 'closing' && alive && ++closingChecks % 5 === 0) {
      const pids = [...s.gamePids].filter((pid) => processes.has(pid))
      console.log(
        `[launcher] Fermeture en attente : fenêtre du jeu ${s.gameWindow && wm.windowExists(s.gameWindow) ? 'encore là' : 'fermée'}` +
          `, programmes du jeu encore ouverts : ${pids.map((pid) => `${pathOf(s, pid) ?? '?'} (${pid})`).join(', ') || 'aucun'}`
      )
    }

    // Launcher sauté, mais le jeu s'est fermé en moins de 30 s sans fenêtre : on repasse par le launcher
    if (s.skippedLauncher && !s.gameWindow && deadChecks >= 3 && Date.now() - s.startedAt < FALLBACK_WINDOW) {
      deadChecks = 0
      fallbackToLauncher(s)
      return
    }

    // Launcher fermé sans lancer le jeu (launcher de l'éditeur, ou salon d'un jeu de magasin comme League of Legends)
    const hadLauncher = s.game.launchKind === 'launcher' || (launchedByStore(s.game) && s.launcherWindow !== null)
    const launcherGaveUp = hadLauncher && !s.gameWindow && deadChecks >= LAUNCHER_CLOSED_DELAY
    // Jeu lancé directement (ou par un relais) qui a planté avant d'ouvrir sa fenêtre : plus aucun de ses
    // programmes depuis GONE_DELAY et plus aucun signe de vie du lancement. Avant, l'écran de chargement restait
    // figé jusqu'à la fin de la recherche (30 s).
    const crashed = !hadLauncher && !launchedByStore(s.game) && !s.gameWindow && deadChecks >= GONE_DELAY && s.activity.isStuck()
    if ((deadChecks >= 2 && (s.searchDone || s.gameWindow)) || launcherGaveUp || crashed) {
      console.log(`[launcher] "${s.game.name}" fermé${crashed ? ' (sans avoir ouvert de fenêtre)' : ''}`)
      const noWindow = !s.gameWindow && !launcherGaveUp
      endSession(launcherGaveUp ? t('Launcher fermé sans lancer le jeu') : noWindow ? t("Le jeu s'est fermé sans ouvrir de fenêtre") : undefined)
    }
  }, PROCESS_CHECK_INTERVAL)

  s.timers.push(timer)
}

/**
 * « Reprendre le jeu » : le hub a été ouvert pendant la partie (appui court sur le bouton Xbox / PS).
 * Hub à l'écran : il joue sa courte animation (les cartes repartent, la lave prend la couleur de la jaquette puis
 * se disperse, tout finit en NOIR absolu,
 * voir RESUME_TIMELINE). Le rideau apparaît sur ce même noir (son mode 'resume' = noir simple, voir CurtainApp.tsx),
 * puis le jeu passe devant (voir revealGame).
 * Pas de copie de la lave du hub vers le rideau (lavaSync.ts) : elle ratait souvent, la lave « se téléportait »
 * (docs/decisions/0015-…).
 */
export function resumeGame(): void {
  const s = session
  if (!s || s.phase !== 'playing') return
  const hub = getHub()
  const fromHub = !!hub?.isVisible() && hub.isFocused()
  void (async () => {
    const toBlack = fromHub && filmStyle() === null // (le hub joue l'animation d'origine, jusqu'au noir)
    const filmed = fromHub && (await filmLeave(s.game.id, () => session === s))
    if (toBlack) await new Promise((resolve) => setTimeout(resolve, RESUME_HANDOVER_MS))
    if (session !== s) return
    setGamePaused(false) // le jeu avait été figé pendant que le carrousel était par-dessus
    lowerRaisedHub()
    if (filmed) await waitGameBack(s)
    else await coverScreen({ mode: 'resume', game: s.game }, false, toBlack)
    if (session !== s) return
    // Jeu en plein écran fenêtré forcé : il a pu reprendre sa taille en se réduisant, on le remet
    if (s.gameWindow && s.game.forceFullscreen && !wm.isBorderlessFullscreen(s.gameWindow)) {
      await wm.makeBorderlessFullscreen(s.gameWindow)
    }
    if (session === s) await revealGame(s)
  })()
}

/** Temps laissé, au plus, à un jeu qui s'était réduit pour se rouvrir avant que le rideau s'ouvre sur lui (ms). */
const RESTORE_MAX = 1_500
/** Windows rouvre une fenêtre réduite avec sa propre animation (elle grandit) : le rideau reste ce temps devant elle (ms). */
const RESTORE_HOLD = 260

/** « Reprendre », sous le rideau : le jeu reprend la main, et sa place s'il s'était réduit. (Le rideau va s'ouvrir sur lui.) */
async function waitGameBack(s: Session): Promise<void> {
  const game = s.gameWindow
  if (!game || !wm.windowExists(game)) return
  const wasSmall = wm.isMinimized(game)
  wm.bringToFront(game)
  if (!wasSmall) return
  const start = Date.now()
  while (session === s && wm.isMinimized(game) && Date.now() - start < RESTORE_MAX) await new Promise((resolve) => setTimeout(resolve, 30))
  await new Promise((resolve) => setTimeout(resolve, RESTORE_HOLD))
}

/** Termine la session : arrête les minuteurs et revient au hub sous le rideau (voir returnToHub). */
function endSession(message?: string): void {
  setGamePaused(false) // (sécurité : un jeu ne doit jamais rester figé)
  lowerRaisedHub()
  const game = session?.game ?? null
  if (session) {
    session.timers.forEach((t) => clearInterval(t))
    session = null
  }
  setGameTray(false)
  void returnToHub({ running: false, gameId: null, message }, game)
}

/**
 * Force la fermeture du jeu en cours (raccourci global, ou bouton "Annuler" de l'écran de chargement).
 * On utilise `taskkill /F` (/F = forcer) sur chaque programme du jeu, un par un.
 * Pour un jeu Steam, on ne ferme jamais Steam lui-même : seulement le jeu.
 *
 * Sécurité (un « vieux » programme avait été pris pour un enfant du jeu et l'Explorateur Windows fermé,
 * à cause des numéros de programme que Windows réutilise, voir getProcessTree) :
 *  - plus de `taskkill /T` : il cherche lui-même les enfants par numéro, sans vérifier les heures de démarrage.
 *    On ferme seulement la liste qu'on a vérifiée nous-mêmes (recalculée juste avant) ;
 *  - on ne ferme jamais un programme démarré avant le lancement du jeu ;
 *  - on ne ferme jamais les programmes vitaux de Windows ni Steam (wm.isProtectedProcess).
 */
export function killRunningGame(): void {
  setGamePaused(false) // un jeu figé par le menu en jeu est relancé avant d'être fermé
  // Annulé avant que le jeu soit démarré (animation du hub, Flawless Widescreen, Battle.net…) : il ne sera pas
  // lancé (voir launchGame, qui regarde `cancelled` après chaque attente)
  if (preparing) {
    if (preparing.cancelled) return // (déjà annulé : le retour au hub est en route)
    preparing.cancelled = true
    void returnToHub({ running: false, gameId: null, message: t('Lancement annulé') }, null)
    return
  }
  const s = session
  if (!s || forceClosing === s) return // (déjà demandé : le rideau est en train de couvrir l'écran)
  if (!s.gameRevealed) return forceClose(s) // (écran de chargement : le rideau couvre déjà l'écran)
  // Le jeu est à l'écran : le rideau couvre D'ABORD l'écran, PUIS le jeu est fermé derrière lui (comme « Quitter le
  // jeu »). Avant, le jeu était fermé tout de suite : le rideau, en fond derrière lui, repartait de transparent pour
  // son fondu, et la fenêtre du jeu ayant disparu entre-temps, on voyait le bureau un quart de seconde.
  forceClosing = s
  const close = (): void => {
    forceClosing = null
    if (session === s) forceClose(s)
  }
  void filmCover(s.game.id, 'close', s.gameWindow)
    .then((filmed) => (filmed ? undefined : coverScreen({ mode: 'return', game: s.game })))
    .then(close, close)
}

/** Fermeture forcée en cours (le rideau couvre l'écran avant, voir killRunningGame). */
let forceClosing: Session | null = null

/** Ferme de force les programmes du jeu, puis termine la partie (voir killRunningGame pour les règles de sécurité). */
function forceClose(s: Session): void {
  console.log(`[launcher] Fermeture forcée de "${s.game.name}"`)
  // Une question du magasin attendait le joueur : elle est annulée aussi (sinon elle resterait ouverte, cachée)
  cancelPanelQuestion()
  s.questions.closeAsked()
  const processes = wm.snapshotProcesses()
  const roots = launchedByStore(s.game) ? s.gamePids : new Set([...s.knownPids, ...s.gamePids])
  // On ajoute les enfants apparus depuis la dernière vérification (même règles que getProcessTree)
  const targets = new Set<number>()
  for (const pid of roots) for (const child of wm.getProcessTree(pid, processes, launchTime(s))) targets.add(child)

  for (const pid of targets) {
    const info = processes.get(pid)
    if (!info || pid === process.pid) continue
    if (wm.isProtectedProcess(info.exeName)) {
      console.warn(`[launcher] ${info.exeName} (pid ${pid}) est protégé : on ne le ferme pas`)
      continue
    }
    const start = wm.getProcessStartTime(pid)
    if (start !== null && start < launchTime(s)) {
      console.warn(`[launcher] ${info.exeName} (pid ${pid}) tournait avant le jeu : on ne le ferme pas`)
      continue
    }
    execFile('taskkill', ['/PID', String(pid), '/F'], (error) => {
      // (Programme déjà fermé entre-temps : c'est ce qu'on voulait, pas une erreur à noter)
      if (error && wm.getProcessStartTime(pid) !== null) console.warn(`[launcher] taskkill ${pid} :`, error.message)
    })
  }
  closeLaunchWindows(s)
  // Le jeu peut encore démarrer APRÈS l'annulation (Steam a déjà reçu l'ordre, un launcher le démarre à l'instant,
  // une mise à jour se termine…) : on continue de surveiller un moment (voir cancelGuard.ts)
  startCancelGuard({
    game: s.game,
    launchTime: launchTime(s),
    knownPids: new Set([...s.knownPids, ...s.gamePids]),
    windowsBeforeLaunch: s.windowsBeforeLaunch,
    stillUpdating: updateStillRunning(s),
    afterKill: hubTakesBackFocus,
    hub: hubAlone,
    refocusHub: bringHubToFront
  })
  endSession(s.gameRevealed ? t('Jeu fermé de force') : t('Lancement annulé'))
}

/**
 * La garde d'après annulation vient de fermer un programme du jeu qui avait pris la main : Windows ne la rend à
 * personne (le clavier ne répondait plus dans le hub tant qu'on n'avait pas cliqué). Le hub la reprend, s'il est
 * bien à l'écran et qu'aucune autre partie n'a commencé. Seulement si PLUS PERSONNE n'a la main : le joueur est
 * peut-être passé dans un autre programme entre-temps, on ne la lui reprend pas.
 */
/** Pour la garde d'après annulation : le hub, s'il est seul à l'écran (ni partie ni lancement en cours). */
function hubAlone(): { hwnd: wm.Hwnd; panelOpen: boolean } | null {
  const hub = getHub()
  if (session || preparing || returning || !hub || !hub.isVisible() || hub.isMinimized()) return null
  return { hwnd: wm.hwndFromBuffer(hub.getNativeWindowHandle()), panelOpen: isPanelOpen() }
}

function hubTakesBackFocus(): void {
  setTimeout(() => {
    const hub = getHub()
    if (session || preparing || !hub || !hub.isVisible() || hub.isMinimized() || hub.isFocused()) return
    if (wm.getForegroundWindow() === null) bringHubToFront()
  }, 150)
}

/**
 * Pour la garde d'après annulation : le magasin télécharge-t-il encore une mise à jour de ce jeu ? Steam donne son
 * pourcentage ; pour Epic, Battle.net et Riot, on regarde (une fois par seconde) si leur programme de
 * téléchargement écrit encore beaucoup (voir StoreDownloadWatch).
 */
function updateStillRunning(s: Session): () => boolean {
  let checkedAt = 0
  let downloading = false
  return () => {
    if (getSteamDownloadPercent(s.game.id) !== undefined) return true
    if (!s.storeDownload) return false
    if (Date.now() - checkedAt >= 1_000) {
      checkedAt = Date.now()
      const store = storeName(s.game)
      downloading = s.storeDownload.check(
        wm.snapshotProcesses().keys(),
        (pid) => isDownloaderOfStore(store, pathOf(s, pid)),
        (pid) => wm.getProcessWriteBytes(pid)
      )
    }
    return downloading
  }
}

/**
 * Lancement annulé (ou jeu fermé de force) : les fenêtres ouvertes PENDANT ce lancement par ses programmes
 * (launcher d'un éditeur, installateur…) sont fermées poliment, comme un clic sur leur croix. Sinon elles
 * restaient ouvertes derrière Gamer Room (ex. le launcher Larian, lancé par Steam : pas un « enfant » de Gamer
 * Room, il n'était pas fermé avec le jeu).
 * Jamais : les fenêtres d'avant le lancement, celles des magasins (Steam, Epic… restent ouverts), Gamer Room.
 */
function closeLaunchWindows(s: Session): void {
  for (const w of wm.listAppWindows()) {
    if (w.pid === process.pid || s.windowsBeforeLaunch.has(w.hwnd) || !belongsToLaunch(s, w.pid)) continue
    const path = pathOf(s, w.pid)
    if (storeOfWindowExe(path) || isSteamClientExe(path)) continue
    const start = wm.getProcessStartTime(w.pid)
    if (start !== null && start < launchTime(s)) continue // (programme qui tournait déjà avant le jeu)
    console.log(`[launcher] Fenêtre "${w.title}" fermée avec le lancement`)
    wm.requestCloseWindow(w.hwnd)
  }
}

/**
 * Heure à partir de laquelle un programme peut faire partie du jeu : le lancement, moins 10 s de marge
 * (le .exe démarre juste avant qu'on note l'heure du lancement).
 */
function launchTime(s: Session): number {
  return s.startedAt - 10_000
}
