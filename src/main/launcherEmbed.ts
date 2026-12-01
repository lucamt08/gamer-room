// Panneau « fenêtre dans Gamer Room » : la VRAIE fenêtre d'un autre programme est montrée au milieu d'un
// panneau de Gamer Room, au lieu de s'ouvrir n'importe où par-dessus. RÈGLE : toute fenêtre d'un autre
// programme que Gamer Room montre (ou qui demande quelque chose au joueur) passe par ici.
//
// Les cas :
//  - « Installer » un jeu (hub) : fenêtre d'installation du magasin, puis le CLUF… (openInstallPanel) ;
//  - « Installation… 42 % » (hub) : la page des téléchargements de Steam (openStorePagePanel) ;
//  - pendant un lancement (écran de chargement = rideau) : « Afficher le launcher », Steam sans compte connecté,
//    une question qui bloque le lancement (« Mise à jour disponible », « Accepter les conditions »…)
//    (showWindowOnLoadingScreen, appelé par gameLauncher.ts / launchDialogs.ts).
//
// Comment ça marche :
//  1. Le panneau est dessiné par l'interface qui l'accueille (hub : App.tsx, rideau : CurtainApp.tsx, même
//     composant LauncherPanel.tsx), qui nous envoie l'emplacement réservé à la fenêtre.
//  2. Toutes les 300 ms, on choisit la fenêtre à montrer et on la POSE au milieu de cet emplacement, juste
//     au-dessus de l'interface (sur le rideau du lancement, « toujours au-dessus » comme lui). Elle reste une
//     fenêtre normale de l'autre programme : surtout pas de SetParent (voir windowManager, section 9 bis :
//     Steam fermait alors Gamer Room).
//  3. Si le programme ouvre une nouvelle fenêtre (ex. le CLUF après « Installer »), c'est elle qui est montrée.
//  4. Ouverture « sous le rideau » (hub) : le rideau couvre l'écran pendant que le programme se met en place,
//     et ne se lève (fondu) qu'une fois la fenêtre posée et immobile : on ne voit rien bouger.
//  5. La fenêtre se ferme : on attend un peu une suivante, sinon le panneau se ferme.
//
// Fenêtre « TRADUITE » (`translate`, voir docs/decisions/0012-…) : avant de montrer la vraie fenêtre, Gamer Room
// essaie de la LIRE (windowReader.ts) en la laissant cachée derrière lui. S'il y trouve des boutons
// (« Installer », « Mettre à jour », « Oui »…), le panneau affiche ces boutons et le texte de la fenêtre dans le
// style de Gamer Room ; le bouton choisi est appuyé dans la fenêtre cachée (hiddenClick.ts). Si elle ne se lit
// pas (connexion, rien de lisible, trop de boutons) ou si le joueur demande « Afficher la fenêtre » : la vraie
// fenêtre dans le panneau, comme avant (showRealWindow).
//
// Sécurité : Gamer Room ne lit rien de ce qui est tapé dans la fenêtre (mot de passe…) ; une fenêtre de connexion
// n'est jamais traduite.

import { globalShortcut, screen, type BrowserWindow } from 'electron'
import type { Game, LauncherPanelState, PanelPadState, PanelSlot, TranslatedItem } from '@shared/types'
import { IPC } from '@shared/ipc'
import { storeName } from '@shared/launch'
import * as wm from './windowManager'
import { isKnownLauncherExe, isSteamClientExe, isWindowExeOfStore } from './knownLaunchers'
import { bringHubToFront, getHub, sendToHub } from './hub'
import { bringCurtainToFront, coverScreen, getCurtainWindow, liftCurtain, sendToCurtain, setCurtainTopmost } from './curtain'
import { MAX_TRANSLATED_BUTTONS, isCancelLabel, isInstallLabel, readWindow, type WindowReading } from './windowReader'
import { pressWindowButton } from './windowButtons'
import { clickBehind } from './hiddenClick'

const TICK = 300 // on regarde les fenêtres toutes les 300 ms
/**
 * Le rideau ne se lève qu'une fois la fenêtre en place ET plus rien qui bouge depuis ce temps : le programme
 * ouvre plusieurs fenêtres, se recentre, se redessine… en quelques secondes, et le joueur ne doit rien en voir.
 */
const SETTLE_MS = 800
/** Filet de sécurité : le rideau ne couvre jamais l'écran plus longtemps que ça (on voit alors le panneau). */
const MAX_COVERED_MS = 15_000
/**
 * Place maximale de la fenêtre dans le panneau, comme le cadre de LauncherPanel.tsx (.launcher-slot) :
 * 94 % de la largeur, la hauteur moins 210 px (pixels CSS) pour le titre, les boutons et l'aide de la manette.
 */
const SLOT_MAX_WIDTH = 0.94
const SLOT_HEADER_CSS = 210
/**
 * Panneau fermé : une fenêtre qui ne s'est pas fermée après ce temps est réduite. Epic ignore toute demande
 * de fermeture tant que sa boîte « Installer » est ouverte (même Échap) : il fallait cliquer sur « Annuler ».
 */
const CLOSE_CHECK_MS = 1_500

/** Ce qu'on demande au panneau. */
interface PanelRequest {
  /** Où le panneau s'affiche : dans le hub, ou sur l'écran de chargement (rideau) pendant un lancement */
  host: 'hub' | 'curtain'
  title: string
  /** Nom du programme (Steam, Epic Games…) */
  store: string
  /** Les fenêtres affichées qui peuvent être montrées */
  candidates: () => wm.WindowInfo[]
  /**
   * true : seulement les fenêtres apparues après l'ouverture du panneau (installation : jamais la bibliothèque
   * de Steam déjà ouverte). false : celles déjà là aussi (« Afficher le launcher », page des téléchargements).
   */
  onlyNewWindows: boolean
  /** À égalité (apparues en même temps) : la plus petite (fenêtre d'installation) ou la plus grande (le launcher) */
  prefer: 'small' | 'large'
  /** Fenêtre à montrer en premier (ex. la question qui bloque le lancement) */
  initial?: wm.Hwnd
  /** Hub : le rideau couvre l'écran (coverScreen), on le lève quand tout est en place */
  covered: boolean
  /** Installation de ce jeu : le panneau se ferme tout seul quand le téléchargement commence */
  installGameId?: string
  /** Le jeu concerné (jaquette sur le rideau) */
  game?: Game | null
  canClose: boolean
  canDetach: boolean
  /**
   * La fenêtre montrée se ferme (croix de Steam, question répondue) → le panneau se ferme tout de suite.
   * Sinon on attend une fenêtre suivante (installation : le CLUF après « Installer »).
   */
  closeWhenGone: boolean
  /**
   * Panneau fermé (Échap, B, « Fermer », ou tout seul quand le téléchargement démarre) : les fenêtres que le
   * programme a ouvertes PENDANT le panneau, et celle(s) montrée(s) dans le panneau, sont fermées (comme un
   * clic sur leur croix). Sinon, chaque « Installer » laissait des fenêtres en arrière-plan, qui
   * s'accumulaient. Steam, Epic, Battle.net, Riot se rangent alors près de l'horloge, SANS se quitter : un
   * téléchargement continue (vérifié avec Battle.net : Battle.net.exe et Agent.exe restent ouverts).
   * Jamais les autres fenêtres d'avant, jamais avec « Ouvrir à part », jamais pendant un lancement (le jeu a
   * besoin du launcher).
   */
  closeWindowsOnDismiss: boolean
  /** Temps laissé pour la première fenêtre, puis pour la suivante quand une fenêtre se ferme (ms) */
  waitFirst: number
  waitNext: number
  /**
   * Le rideau couvre l'écran AU MOINS ce temps (ms). Epic, Battle.net, Riot : leur fenêtre est souvent déjà
   * ouverte, et c'est elle qui va sur la page du jeu après le lien : sans ça, on la verrait changer de page.
   */
  minCoveredMs?: number
  /** Essayer d'abord de « traduire » la fenêtre en boutons de Gamer Room (voir en haut du fichier) */
  translate?: boolean
}

interface PanelSession extends PanelRequest {
  /** 'translated' : la fenêtre reste cachée, le panneau montre ses boutons ; 'embedded' : la vraie fenêtre */
  view: 'translated' | 'embedded'
  /** Ce qu'on a lu dans la fenêtre (null : pas encore lu, ou relecture après un appui) */
  reading: WindowReading | null
  readBusy: boolean
  /** Prochaine lecture (la fenêtre change : page suivante, bouton activé…) */
  nextReadAt: number
  /** Lectures ratées d'affilée (une seule est pardonnée : la fenêtre était peut-être en train de changer) */
  readFailures: number
  /** Un bouton est en train d'être appuyé */
  pressing: boolean
  /** Dernier appui : quand, et ce qu'on lisait juste avant (pour reconnaître une photo pas encore à jour) */
  pressedAt: number
  beforePress: string
  /** L'élément appuyé, en attendant la lecture qui montre son effet (null = aucun) */
  pendingIndex: number | null
  /** Le joueur a demandé « Afficher la fenêtre » : plus de traduction dans ce panneau */
  realRequested: boolean
  /** Fenêtres qu'on a essayé de rétrécir, et celles qui ont refusé (voir fitInPanel) */
  fitTries: Map<bigint, number>
  fitRefused: Set<bigint>
  host: 'hub' | 'curtain'
  hostWindow: BrowserWindow
  waitingSince: number
  waitLimit: number
  /** Fenêtres déjà affichées à l'ouverture (ignorées si onlyNewWindows) */
  before: Set<bigint>
  /** Quand chaque fenêtre est apparue (la plus récente est montrée) */
  firstSeen: Map<bigint, number>
  /** Les fenêtres apparues PENDANT le panneau (fermées avec lui, voir closeWindowsOnDismiss) */
  appeared: Set<bigint>
  /**
   * Les fenêtres montrées dans le panneau (fermées avec lui aussi). Epic, Battle.net, Riot : leur grande
   * fenêtre était souvent déjà ouverte (pas dans `appeared`), mais c'est bien elle qu'on a fait venir.
   */
  shown: Set<bigint>
  /** Emplacement réservé, en pixels réels de l'écran (null tant que l'interface ne l'a pas envoyé) */
  slot: wm.Rect | null
  /** La fenêtre montrée */
  current: wm.WindowInfo | null
  /** Où elle doit être à l'écran (pour la remettre en place si le programme la déplace) */
  expected: wm.Rect | null
  /** Quand la dernière fenêtre a été montrée (0 = jamais) : seule une fenêtre apparue APRÈS peut la remplacer */
  lastShownAt: number
  /** Dernier changement vu (fenêtre montrée, déplacée, autre fenêtre remise derrière) */
  lastChange: number
  /** Depuis quand le rideau couvre l'écran (filet de sécurité MAX_COVERED_MS) */
  coveredSince: number
  installStarted: boolean
  /** Hub : la fenêtre montrée est « toujours au-dessus » en ce moment (voir keepCurrentAboveHost) */
  topmost: bigint | null
  /** Écran de chargement : fenêtres derrière lesquelles le rideau a déjà été rangé (voir keepCurrentAboveCurtain) */
  retopped: Set<bigint>
  /** Écran de chargement : le rideau a-t-il été rangé sous la fenêtre ? Était-il « toujours au-dessus » avant ? */
  curtainLowered: boolean
  curtainWasTopmost: boolean
  /** Hub : le hub lui-même est « toujours au-dessus » en ce moment (voir keepHubAboveProgram) */
  hubTopmost: boolean
  /** Les processus du programme montré (ses fenêtres à la dernière vérification) */
  programPids: Set<number>
  /** Quand le joueur a cliqué dans le coin de la croix de la fenêtre montrée (0 = jamais), voir watchCrossClicks */
  crossClickAt: number
  /** Le bouton de la souris était enfoncé à la vérification précédente */
  mouseWasDown: boolean
  clickTimer: NodeJS.Timeout
  timer: NodeJS.Timeout
  onHostClose: () => void
}

let session: PanelSession | null = null
/** Chemin du .exe de chaque processus (lu une seule fois) */
const exeOf = new Map<number, string | null>()

// ---------------------------------------------------------------------------------------------------------
//  Les cas d'utilisation
// ---------------------------------------------------------------------------------------------------------

/**
 * Bouton « Installer » (avant d'ouvrir le lien d'installation) : le rideau couvre l'écran (« Ouverture de
 * Steam… »), puis le panneau guette la fenêtre d'installation du magasin.
 *  - Steam ouvre une PETITE fenêtre « Installer » à part (puis le CLUF) : on ne montre que les nouvelles
 *    fenêtres, la plus petite d'abord ; le panneau se ferme tout seul quand le téléchargement démarre.
 *  - Epic, Battle.net, Riot n'ont pas de fenêtre à part : c'est leur fenêtre principale (déjà ouverte, ou
 *    qui s'ouvre) qui va sur la page du jeu, avec son bouton « Installer ». On montre donc LEUR grande
 *    fenêtre, même si elle était déjà là, et seulement celles de CE magasin (jamais Steam ouvert à côté).
 *    Gamer Room ne voit pas leur téléchargement : le joueur ferme le panneau (Échap / B) une fois
 *    l'installation lancée ; leur fenêtre se ferme alors (ils restent près de l'horloge et le téléchargement
 *    continue, voir closeWindowsOnDismiss).
 */
export async function openInstallPanel(game: Game): Promise<void> {
  const store = storeName(game)
  const steam = store === 'Steam'
  console.log(`[launcher-panel] Installer "${game.name}" (${store})`)
  await coverScreen({ mode: 'launcher', game })
  // Epic, Battle.net, Riot : leur fenêtre a pu être RÉDUITE à la fermeture d'un panneau précédent (voir
  // minimizeIfStillOpen). Le lien la met sur la page du jeu… en restant réduite, et une fenêtre réduite n'a pas de
  // taille : Gamer Room ne la voyait pas et attendait sans fin. On la rouvre d'abord (sous le rideau, rien ne se voit).
  if (!steam) restoreMinimizedWindows((path) => isWindowExeOfStore(store, path))
  openPanel({
    translate: true,
    host: 'hub',
    title: `${store} · ${game.name}`,
    store,
    candidates: steam
      ? () => windowsOf(isKnownLauncherExe)
      : () => windowsOf((path) => isWindowExeOfStore(store, path)),
    onlyNewWindows: steam,
    prefer: steam ? 'small' : 'large',
    covered: true,
    installGameId: game.id,
    game,
    canClose: true,
    canDetach: true,
    closeWhenGone: false,
    closeWindowsOnDismiss: true,
    waitFirst: 45_000,
    // Fenêtre fermée (« Installer » cliqué, ou croix / Annuler) : on attend la suivante (le CLUF) sous le
    // rideau. Court : après la croix, rien ne vient. Une fenêtre en retard rouvre le panneau (watchLateWindow).
    waitNext: 2_000,
    minCoveredMs: steam ? 0 : 2_500
  })
}

/**
 * Bouton « Installation… 42 % » : la page des téléchargements de Steam, dans le panneau. `openLink` ouvre le
 * lien (steam://open/downloads) une fois le rideau en place.
 */
export async function openStorePagePanel(title: string, openLink: () => Promise<void>): Promise<void> {
  await coverScreen({ mode: 'launcher', game: null, text: 'Ouverture de Steam…' })
  openPanel({
    host: 'hub',
    title,
    store: 'Steam',
    candidates: () => windowsOf(isSteamClientExe),
    onlyNewWindows: false,
    prefer: 'large',
    covered: true,
    canClose: true,
    canDetach: true,
    closeWhenGone: true,
    closeWindowsOnDismiss: true,
    waitFirst: 30_000,
    waitNext: 3_000
  })
  await openLink()
}

/**
 * Pendant un lancement : montre une fenêtre sur l'écran de chargement (rideau), dans le panneau.
 *  - `question` : une boîte de dialogue qui attend une réponse (pas de « Fermer » : il faut y répondre ;
 *    le panneau se ferme quand elle se ferme) ;
 *  - sinon « Afficher le launcher » : le launcher, puis ses fenêtres suivantes (connexion…), « Fermer » ramène
 *    à l'écran de chargement.
 * `belongs` : les programmes du lancement (pour suivre les fenêtres suivantes du launcher).
 * Renvoie false si Windows refuse de mettre la fenêtre au-dessus de l'écran de chargement (programme lancé en
 * administrateur) : à l'appelant de faire autrement.
 */
export function showWindowOnLoadingScreen(
  target: wm.Hwnd,
  options: {
    question: boolean
    store: string
    belongs: (pid: number, path: string | null) => boolean
    /** Essayer d'abord de traduire la fenêtre en boutons (la vraie fenêtre reste cachée) */
    translate?: boolean
  }
): boolean {
  // (Ce réglage sert aussi de test : Windows le refuse pour un programme lancé en administrateur)
  if (!wm.setTopmost(target, true)) return false
  // Traduite : elle reste cachée sous l'écran de chargement (jamais « toujours au-dessus » de lui)
  if (options.translate) wm.setTopmost(target, false)
  const info = wm.getWindowInfo(target)
  console.log(
    `[launcher-panel] Fenêtre "${info.title}" ${options.translate ? 'à traduire' : 'montrée'} sur l'écran de chargement` +
      (options.question ? ' (question)' : '')
  )
  return openPanel({
    translate: options.translate,
    host: 'curtain',
    title: options.question ? `${options.store} attend ta réponse` : options.store,
    store: options.store,
    candidates: options.question
      ? () => (wm.isWindowShown(target) ? [wm.getWindowInfo(target)] : [])
      : () => wm.listAppWindows(true).filter((w) => w.pid !== process.pid && options.belongs(w.pid, pathOf(w.pid))),
    onlyNewWindows: false,
    prefer: 'large',
    initial: target,
    covered: false,
    canClose: !options.question,
    canDetach: false,
    // Question : répondue = fermée. Launcher : il peut enchaîner sur une autre fenêtre (connexion → bibliothèque)
    closeWhenGone: options.question,
    closeWindowsOnDismiss: false,
    waitFirst: 5_000,
    waitNext: options.question ? 300 : 3_000
  })
}

/** Cette fenêtre est-elle celle montrée dans le panneau ? (gameLauncher.ts ne doit pas la remettre derrière) */
export function isPanelWindow(hwnd: wm.Hwnd | null): boolean {
  return !!hwnd && !!session?.current && BigInt(session.current.hwnd) === BigInt(hwnd)
}

/**
 * La fenêtre que la manette peut piloter (voir panelGamepad.ts) : celle montrée dans le panneau, une fois le
 * rideau levé, et seulement quand le joueur est dans Gamer Room (jamais s'il est allé dans un autre programme).
 */
export function getPanelTarget(): { hwnd: wm.Hwnd; canClose: boolean } | null {
  const s = session
  // (Fenêtre traduite : elle est cachée, c'est l'interface de Gamer Room qui écoute la manette)
  if (!s || !s.current || s.covered || s.view !== 'embedded' || !inGamerRoom(s)) return null
  return { hwnd: s.current.hwnd, canClose: s.canClose }
}

/** Envoie l'état de la manette du panneau à l'interface qui l'affiche (hub ou rideau). null = rien à afficher. */
export function sendPanelPadState(state: PanelPadState | null): void {
  const s = session
  if (!s) return
  if (s.host === 'hub') sendToHub(IPC.launcherPanelPad, state)
  else sendToCurtain(IPC.launcherPanelPad, state)
}

/** Un panneau est-il ouvert sur cet hôte ? */
export function isPanelOpen(host?: 'hub' | 'curtain'): boolean {
  return !!session && (!host || session.host === host)
}

/**
 * Avancement des téléchargements Steam (steamInstalls.ts). Le téléchargement du jeu qu'on installe a
 * commencé : dès qu'il n'y a plus de fenêtre à remplir (le CLUF peut encore être là), le panneau se ferme
 * et on retrouve l'étagère (« Installation… 42 % »).
 */
export function noteInstallProgress(progress: Record<string, number>): void {
  const s = session
  if (s?.installGameId && progress[s.installGameId] !== undefined && !s.installStarted) {
    s.installStarted = true
    console.log('[launcher-panel] Le téléchargement a commencé')
  }
}

// ---------------------------------------------------------------------------------------------------------
//  Le panneau
// ---------------------------------------------------------------------------------------------------------

let watchingWindowsGone = false

function openPanel(request: PanelRequest): boolean {
  // Windows nous prévient quand une fenêtre se ferme : la fenêtre du panneau fermée (croix) → on réagit
  // aussitôt, sans attendre la vérification suivante (pas de cadre vide à l'écran)
  if (!watchingWindowsGone) {
    watchingWindowsGone = true
    try {
      wm.watchWindowsGone((hwnd) => {
        const s = session
        if (s?.current && BigInt(s.current.hwnd) === hwnd) tick(s)
      })
    } catch (error) {
      console.error('[launcher-panel] Alerte « fenêtre fermée » indisponible', error)
    }
  }
  const hostWindow = request.host === 'hub' ? getHub() : getCurtainWindow()
  if (!hostWindow) {
    if (request.covered) void liftCurtain()
    return false
  }
  closeLauncherPanel(true, false, false) // un seul panneau à la fois

  const now = Date.now()
  const s: PanelSession = {
    ...request,
    view: request.translate ? 'translated' : 'embedded',
    reading: null,
    readBusy: false,
    nextReadAt: 0,
    readFailures: 0,
    pressing: false,
    pressedAt: 0,
    beforePress: '',
    pendingIndex: null,
    realRequested: false,
    fitTries: new Map(),
    fitRefused: new Set(),
    hostWindow,
    waitingSince: now,
    waitLimit: request.waitFirst,
    before: new Set(),
    firstSeen: new Map(),
    appeared: new Set(),
    shown: new Set(),
    slot: null,
    current: null,
    expected: null,
    lastShownAt: 0,
    lastChange: now,
    coveredSince: now,
    installStarted: false,
    topmost: null,
    retopped: new Set(),
    curtainLowered: false,
    curtainWasTopmost: false,
    hubTopmost: false,
    programPids: new Set(),
    crossClickAt: 0,
    mouseWasDown: false,
    clickTimer: setInterval(() => watchCrossClicks(s), CLICK_TICK),
    timer: setInterval(() => tick(s), TICK),
    // L'interface qui accueille le panneau se ferme : le panneau aussi (la fenêtre de l'autre programme ne craint rien)
    onHostClose: () => closeLauncherPanel(true, false)
  }
  for (const w of request.candidates()) {
    const h = BigInt(w.hwnd)
    if (request.onlyNewWindows) s.before.add(h)
    else s.firstSeen.set(h, now)
  }
  // La fenêtre demandée passe en premier (la plus « récente »)
  if (request.initial) s.firstSeen.set(BigInt(request.initial), now + 1)
  hostWindow.on('close', s.onHostClose)
  session = s
  console.log(`[launcher-panel] Panneau ouvert (${request.host}) : "${request.title}"`)
  sendState(s)
  return true
}

/**
 * Ferme le panneau. La fenêtre montrée est :
 *  - `behind` = true : rangée derrière Gamer Room (bouton Fermer) ;
 *  - `behind` = false : laissée devant, avec la main (bouton « Ouvrir à part »).
 * `refocusHost` : redonner la main à Gamer Room (pas quand son interface est en train de se fermer).
 * `liftCover` : lever le rideau s'il couvre encore l'écran (pas quand un jeu se lance : le rideau affiche
 * alors son écran de chargement).
 */
export function closeLauncherPanel(behind = true, refocusHost = behind, liftCover = true): void {
  const s = session
  if (!s) return
  session = null
  clearInterval(s.timer)
  clearInterval(s.clickTimer)
  updateEscapeShortcut(null)
  if (s.covered && liftCover) void liftCurtain()
  if (!s.hostWindow.isDestroyed()) s.hostWindow.removeListener('close', s.onHostClose)
  // Le hub n'est plus « toujours au-dessus » (il reste devant les fenêtres normales : rien ne passe devant lui)
  if (s.hubTopmost && !s.hostWindow.isDestroyed()) wm.setTopmost(hostHwnd(s), false)
  s.hubTopmost = false
  if (s.current) releaseWindow(s, s.current.hwnd, behind)
  // Écran de chargement : le rideau avait été rangé sous la fenêtre (voir keepCurrentAboveCurtain), il redevient
  // « toujours au-dessus » comme avant (bouclier du lancement : les launchers restent derrière lui)
  if (s.host === 'curtain' && s.curtainLowered && s.curtainWasTopmost) setCurtainTopmost(true)
  // Les fenêtres ouvertes pour l'occasion sont fermées (pas avec « Ouvrir à part » : `behind` = false)
  if (behind && s.closeWindowsOnDismiss) {
    for (const h of new Set([...s.appeared, ...s.shown])) {
      if (!wm.isWindowShown(h)) continue
      console.log(`[launcher-panel] Fenêtre du panneau fermée : "${wm.getWindowInfo(h).title}"`)
      wm.requestCloseWindow(h)
      setTimeout(() => minimizeIfStillOpen(h), CLOSE_CHECK_MS)
    }
  }
  console.log('[launcher-panel] Panneau fermé')
  if (refocusHost) {
    if (s.host === 'hub' && getHub()) bringHubToFront()
    if (s.host === 'curtain') bringCurtainToFront()
  }
  send(s, closedState())
}

/** Ferme le panneau s'il est sur cet hôte (ex. le lancement se termine : plus d'écran de chargement). */
export function closeLauncherPanelOn(host: 'hub' | 'curtain'): void {
  if (session?.host === host) closeLauncherPanel(true, false, false)
}

/** L'interface envoie l'emplacement réservé à la fenêtre (pixels CSS) : on le convertit en pixels réels de l'écran. */
export function setLauncherPanelSlot(slot: PanelSlot): void {
  const s = session
  if (!s || s.hostWindow.isDestroyed()) return
  try {
    // Pixels CSS → pixels « Electron » (zoom de la page) → pixels réels de l'écran (échelle de Windows, ex. 125 %)
    const zoom = s.hostWindow.webContents.getZoomFactor()
    const content = s.hostWindow.getContentBounds()
    const r = screen.dipToScreenRect(s.hostWindow, {
      x: content.x + slot.x * zoom,
      y: content.y + slot.y * zoom,
      width: slot.width * zoom,
      height: slot.height * zoom
    })
    s.slot = { left: r.x, top: r.y, right: r.x + r.width, bottom: r.y + r.height }
    if (s.current) place(s)
  } catch (error) {
    console.error("[launcher-panel] Erreur sur l'emplacement du panneau", error)
  }
}

/** Une vérification (toutes les 300 ms). */
function tick(s: PanelSession): void {
  if (session !== s) return
  try {
    if (s.hostWindow.isDestroyed() || !s.hostWindow.isVisible()) return closeLauncherPanel(true, false)
    // Les écrans d'accueil des launchers (Riot) ne sont jamais montrés : on attend leur vraie fenêtre
    // (sinon : panneau sur l'accueil, rideau levé, puis tout à refaire quand la vraie fenêtre la remplace)
    const windows = s.candidates().filter((w) => !isLauncherSplash(s, w))
    for (const w of windows) s.programPids.add(w.pid)
    rememberAppearances(s, windows)

    // 1. La fenêtre montrée s'est fermée ou CACHÉE (Steam cache « Installer » après le clic)
    if (s.current && !wm.isWindowShown(s.current.hwnd)) {
      console.log(`[launcher-panel] Fenêtre "${s.current.title}" fermée (ou cachée)`)
      // Fermée par SA croix (clic dans son coin en haut à droite juste avant) : le joueur annule. Même
      // fermeture que B / Échap, tout de suite, sans écran de chargement (rien d'autre ne viendra).
      const closedByCross = Date.now() - s.crossClickAt < CROSS_CLICK_MS
      if (s.closeWhenGone || closedByCross) {
        if (closedByCross) console.log('[launcher-panel] Fermée par sa croix : panneau fermé')
        s.current = null // (déjà fermée : rien à rendre)
        return closeLauncherPanel(true)
      }
      if (s.host === 'curtain' && wm.windowExists(s.current.hwnd)) wm.setTopmost(s.current.hwnd, false)
      s.current = null
      s.expected = null
      s.waitingSince = Date.now()
      s.waitLimit = s.waitNext
      sendState(s)
      // Hub : jamais de cadre vide pendant qu'on attend la suite (le CLUF, ou le début du téléchargement).
      // Le rideau couvre l'écran en fondu ; il se lève sur la fenêtre suivante, ou sur l'étagère.
      if (s.host === 'hub' && !s.covered) {
        s.covered = true
        s.coveredSince = Date.now()
        const text = s.installGameId ? 'Préparation du téléchargement…' : `Ouverture de ${s.store}…`
        void coverScreen({ mode: 'launcher', game: s.game ?? null, text })
      }
    }

    // 1 bis. Installation : téléchargement lancé et plus de fenêtre à remplir → retour à l'étagère
    if (s.installStarted && !s.current) {
      console.log('[launcher-panel] Téléchargement lancé : panneau fermé')
      return closeLauncherPanel(true)
    }

    // 2. Une fenêtre plus récente à montrer ? (ex. le CLUF après « Installer »)
    //    (Fenêtre traduite : pas besoin de l'emplacement du panneau, elle reste cachée)
    const next = pickWindow(s, windows)
    //    Chaque nouvelle fenêtre est traduite ou montrée telle quelle selon ce qu'elle est : la fenêtre de fichiers
    //    de Windows (« Parcourir ») est toujours montrée telle quelle, pour parcourir ses dossiers ; quand elle se
    //    ferme, la fenêtre d'avant (la boîte d'installation) est de nouveau traduite.
    const nextView = next ? viewFor(s, next.hwnd) : s.view
    const canShow = s.slot !== null || nextView === 'translated'
    if (next && canShow && BigInt(next.hwnd) !== (s.current ? BigInt(s.current.hwnd) : null)) {
      if (s.current) releaseWindow(s, s.current.hwnd, true)
      if (nextView !== s.view) {
        s.view = nextView
        // (De retour à une fenêtre traduite sur l'écran de chargement : le rideau, rangé sous la vraie fenêtre,
        // redevient « toujours au-dessus » comme avant)
        if (nextView === 'translated' && s.host === 'curtain' && s.curtainLowered) {
          if (s.curtainWasTopmost) setCurtainTopmost(true)
          s.curtainLowered = false
        }
      }
      if (s.host === 'curtain' && s.view === 'embedded') wm.setTopmost(next.hwnd, true) // (au-dessus de l'écran de chargement)
      console.log(`[launcher-panel] Fenêtre "${next.title}" ${s.view === 'embedded' ? 'montrée dans Gamer Room' : 'à traduire'}`)
      fitInPanel(s, next.hwnd)
      s.shown.add(BigInt(next.hwnd))
      s.current = next
      s.expected = null
      s.lastChange = Date.now()
      s.lastShownAt = Date.now()
      s.reading = null
      s.readFailures = 0
      s.nextReadAt = 0
      s.pendingIndex = null
      s.pressedAt = 0
      sendState(s) // (le panneau prend la taille de la fenêtre, puis renvoie son emplacement)
      if (s.view === 'embedded') place(s)
      else placeHidden(s)
    }

    // 3. Hub : les AUTRES fenêtres du programme restent derrière Gamer Room (sur le rideau, elles sont déjà
    //    derrière lui : il est « toujours au-dessus »)
    if (s.host === 'hub') keepOtherWindowsBehind(s, windows)

    // 4. La fenêtre montrée reste à sa place (certains programmes se recentrent tout seuls) et au-dessus
    if (s.current && s.expected) {
      const now = wm.getWindowScreenRect(s.current.hwnd)
      // Elle a changé de taille (Epic / Battle.net qui se ré-agrandissent tout seuls…) : elle doit toujours
      // tenir dans le panneau, et le panneau prend sa nouvelle taille
      const resized =
        now.right - now.left !== s.expected.right - s.expected.left ||
        now.bottom - now.top !== s.expected.bottom - s.expected.top
      if (resized) {
        if (s.view === 'embedded') fitInPanel(s, s.current.hwnd)
        sendState(s)
      }
      if (resized || now.left !== s.expected.left || now.top !== s.expected.top) {
        if (s.view === 'embedded') place(s)
        else placeHidden(s)
        s.lastChange = Date.now()
      }
    }
    keepHubAboveProgram(s)
    keepCurrentAboveHost(s)
    keepCurrentAboveCurtain(s)
    keepTranslatedHidden(s)
    updateEscapeShortcut(s)

    // 4 bis. Fenêtre traduite : on la (re)lit une fois immobile, puis régulièrement (elle change)
    if (
      s.view === 'translated' &&
      s.current &&
      !s.readBusy &&
      !s.pressing &&
      Date.now() >= s.nextReadAt &&
      Date.now() - s.lastChange >= SETTLE_MS
    ) {
      void readCurrent(s)
    }

    // 5. Tout est en place et ne bouge plus : le rideau se lève (fondu), on découvre le panneau prêt
    //    (fenêtre traduite : une fois lue)
    const coveredLongEnough = Date.now() - s.coveredSince >= (s.minCoveredMs ?? 0)
    const ready = s.view === 'embedded' || s.reading !== null
    if (s.covered && s.current && ready && coveredLongEnough && Date.now() - s.lastChange >= SETTLE_MS) {
      s.covered = false
      console.log('[launcher-panel] Fenêtre prête : le rideau se lève')
      void liftCurtain()
    } else if (s.covered && Date.now() - s.coveredSince > MAX_COVERED_MS) {
      s.covered = false // filet de sécurité : jamais d'écran de chargement à l'infini
      console.log(`[launcher-panel] Toujours rien de prêt après ${MAX_COVERED_MS / 1000} s : le rideau se lève quand même`)
      void liftCurtain()
    }

    // 6. Aucune fenêtre depuis trop longtemps : on referme le panneau
    if (!s.current && Date.now() - s.waitingSince > s.waitLimit) {
      console.log('[launcher-panel] Plus de fenêtre à montrer : panneau fermé')
      closeLauncherPanel(true)
      if (s.installGameId && !s.installStarted && s.lastShownAt) watchLateWindow(s)
    }
  } catch (error) {
    console.error('[launcher-panel] Erreur', error)
  }
}

/** On regarde le bouton de la souris toutes les CLICK_TICK ms (un clic dure bien plus longtemps) */
const CLICK_TICK = 16
/** La fenêtre se ferme moins de CROSS_CLICK_MS après un clic sur sa croix : c'est ce clic qui l'a fermée */
const CROSS_CLICK_MS = 1_500
/**
 * Le « coin de la croix » : en haut à droite de la fenêtre, CROSS_ZONE_WIDTH × CROSS_ZONE_HEIGHT pixels à
 * 100 % d'échelle (agrandi selon l'échelle de Windows). Croix de Steam, d'Epic, ou barre de titre Windows.
 */
const CROSS_ZONE_WIDTH = 64
const CROSS_ZONE_HEIGHT = 48

/**
 * Note les clics (vraie souris, ou A de la manette) dans le coin de la croix de la fenêtre montrée : si
 * elle se ferme juste après, c'est que le joueur l'a fermée exprès (voir tick, étape 1).
 */
function watchCrossClicks(s: PanelSession): void {
  if (session !== s) return
  try {
    const down = wm.isLeftMouseDown()
    if (down && !s.mouseWasDown && s.current && wm.isWindowShown(s.current.hwnd)) {
      const cursor = wm.getCursorPos()
      const rect = wm.getWindowScreenRect(s.current.hwnd)
      const scale = screen.getDisplayNearestPoint(screen.screenToDipPoint(cursor)).scaleFactor || 1
      const inCorner =
        cursor.x < rect.right &&
        cursor.x >= rect.right - CROSS_ZONE_WIDTH * scale &&
        cursor.y >= rect.top &&
        cursor.y < rect.top + CROSS_ZONE_HEIGHT * scale
      if (inCorner) s.crossClickAt = Date.now()
    }
    s.mouseWasDown = down
  } catch (error) {
    console.error('[launcher-panel] Erreur en regardant les clics', error)
  }
}

/** Combien de temps une fenêtre « en retard » peut encore rouvrir le panneau d'installation */
const LATE_WINDOW_MS = 15_000

/**
 * Installation : le panneau s'est fermé faute de fenêtre suivante (croix, « Annuler »… ou un CLUF qui met du
 * temps à venir). Pendant LATE_WINDOW_MS, une NOUVELLE fenêtre du programme rouvre le panneau, sous le
 * rideau, comme la première fois. Arrêté par un autre panneau ou par le début du téléchargement.
 */
function watchLateWindow(old: PanelSession): void {
  const known = new Set(old.candidates().map((w) => BigInt(w.hwnd)))
  const until = Date.now() + LATE_WINDOW_MS
  const timer = setInterval(() => {
    try {
      if (session || Date.now() > until) return clearInterval(timer)
      // (Seulement une petite fenêtre, comme le CLUF : jamais la grande fenêtre du launcher qui se rouvre)
      const late = old
        .candidates()
        .find((w) => !known.has(BigInt(w.hwnd)) && !wm.isSplashWindow(w) && isSmallWindow(w))
      if (!late) return
      clearInterval(timer)
      console.log(`[launcher-panel] Fenêtre en retard : "${late.title}", panneau rouvert`)
      const request: PanelRequest = {
        translate: old.translate,
        host: old.host,
        title: old.title,
        store: old.store,
        candidates: old.candidates,
        onlyNewWindows: old.onlyNewWindows,
        prefer: old.prefer,
        initial: late.hwnd,
        covered: true,
        installGameId: old.installGameId,
        game: old.game,
        canClose: old.canClose,
        canDetach: old.canDetach,
        closeWhenGone: old.closeWhenGone,
        closeWindowsOnDismiss: old.closeWindowsOnDismiss,
        waitFirst: old.waitNext,
        waitNext: old.waitNext
      }
      void coverScreen({ mode: 'launcher', game: old.game ?? null }).then(() => {
        if (!session) openPanel(request)
      })
    } catch (error) {
      clearInterval(timer)
      console.error('[launcher-panel] Erreur en guettant une fenêtre en retard', error)
    }
  }, TICK)
}

/** La fenêtre prend-elle moins de la moitié de son écran ? */
function isSmallWindow(w: wm.WindowInfo): boolean {
  const monitor = wm.getMonitorRectForWindow(w.hwnd)
  if (!monitor) return false
  const area = (r: wm.Rect): number => (r.right - r.left) * (r.bottom - r.top)
  return area(w.rect) < area(monitor) / 2
}

/**
 * Note quand chaque fenêtre est apparue. Une fenêtre cachée puis réaffichée compte comme nouvelle
 * (elle est oubliée dès qu'elle n'est plus affichée).
 */
function rememberAppearances(s: PanelSession, windows: wm.WindowInfo[]): void {
  const visible = new Set(windows.map((w) => BigInt(w.hwnd)))
  for (const h of [...s.firstSeen.keys()]) if (!visible.has(h)) s.firstSeen.delete(h)
  for (const w of windows) {
    const h = BigInt(w.hwnd)
    if (s.firstSeen.has(h) || s.before.has(h)) continue
    s.firstSeen.set(h, Date.now())
    s.appeared.add(h)
    console.log(`[launcher-panel] Nouvelle fenêtre : "${w.title}"`)
  }
  // Une fenêtre « d'avant » qui a été cachée n'est plus « d'avant » : si elle revient, c'est pour nous
  for (const h of [...s.before]) if (!visible.has(h)) s.before.delete(h)
}

/**
 * Choisit la fenêtre à montrer :
 *  - la plus récente ; à égalité, la plus petite ou la plus grande (`prefer`). Steam ouvre « Installer » ET
 *    sa grande fenêtre au même moment : pour une installation, c'est la petite qu'on veut ;
 *  - une fois une fenêtre montrée, seule une fenêtre apparue APRÈS elle peut la remplacer (ex. le CLUF après
 *    « Installer »). La grande fenêtre de Steam, ouverte en même temps qu'« Installer », n'est jamais montrée.
 */
function pickWindow(s: PanelSession, windows: wm.WindowInfo[]): wm.WindowInfo | null {
  const area = (w: wm.WindowInfo): number => (w.rect.right - w.rect.left) * (w.rect.bottom - w.rect.top)
  const current = s.current ? BigInt(s.current.hwnd) : null
  let best: { w: wm.WindowInfo; seen: number } | null = null
  for (const w of windows) {
    const h = BigInt(w.hwnd)
    const seen = s.firstSeen.get(h)
    if (seen === undefined) continue // (fenêtre « d'avant », ignorée)
    // (Plus rien de montré, ex. la fenêtre de fichiers vient de se fermer : une fenêtre déjà montrée et toujours
    // là, comme la boîte d'installation qui l'avait ouverte, peut revenir)
    const comesBack = current === null && s.shown.has(h)
    if (s.lastShownAt && seen <= s.lastShownAt && h !== current && !comesBack) continue
    const better =
      !best ||
      seen > best.seen ||
      (seen === best.seen && (s.prefer === 'small' ? area(w) < area(best.w) : area(w) > area(best.w)))
    if (better) best = { w, seen }
  }
  return best?.w ?? null
}

/**
 * Hub : les autres fenêtres du programme (pas celle du panneau) ne doivent jamais passer devant Gamer Room.
 * Ex. Steam : « Installer » remet aussi sa grande fenêtre par-dessus Gamer Room ; elle cachait le panneau et
 * faisait sortir la barre des tâches. Windows donne les fenêtres de la plus haute à la plus basse : celles
 * listées AVANT le hub sont devant lui.
 */
function keepOtherWindowsBehind(s: PanelSession, windows: wm.WindowInfo[]): void {
  const host = BigInt(hostHwnd(s))
  const order = wm.listAllWindowHandles().map((h) => BigInt(h))
  const hostIndex = order.indexOf(host)
  if (hostIndex < 0) return
  const current = s.current ? BigInt(s.current.hwnd) : null
  let pushed = false
  for (const w of windows) {
    const h = BigInt(w.hwnd)
    if (h === current) continue
    const index = order.indexOf(h)
    if (index < 0 || index > hostIndex) continue // déjà derrière Gamer Room
    console.log(`[launcher-panel] Fenêtre "${w.title}" passée devant Gamer Room : remise derrière`)
    wm.sendToBack(w.hwnd)
    pushed = true
    s.lastChange = Date.now()
  }
  // Elle avait pris la main (barre des tâches visible) : Gamer Room la reprend
  // (Ou une autre fenêtre du programme a pris la main en restant cachée derrière le hub « toujours
  // au-dessus », voir keepHubAboveProgram : le clavier et la manette iraient dans une fenêtre invisible)
  const foreground = wm.getForegroundWindow()
  const otherWindowHasFocus =
    foreground !== null && windows.some((w) => BigInt(w.hwnd) === BigInt(foreground) && BigInt(w.hwnd) !== current)
  if ((pushed || otherWindowHasFocus) && foreground !== null && BigInt(foreground) !== host && BigInt(foreground) !== current) {
    bringHubToFront()
  }
}

/**
 * Hub : un clic sur le fond du panneau donnait la main à Gamer Room, qui passait DEVANT la fenêtre montrée
 * (cadre vide). La fenêtre montrée est donc « toujours au-dessus » tant qu'on est dans Gamer Room ou dans
 * elle ; si le joueur va dans un autre programme, elle redevient normale (on ne la lui met pas sous le nez).
 * Pas pendant que le rideau couvre l'écran : elle passerait par-dessus lui et on la verrait se mettre en place.
 * (Sur l'écran de chargement, elle l'est déjà : voir showWindowOnLoadingScreen.)
 */
function keepCurrentAboveHost(s: PanelSession): void {
  if (s.host !== 'hub') return
  const current = s.current && s.view === 'embedded' ? BigInt(s.current.hwnd) : null
  const wanted = current !== null && !s.covered && inGamerRoom(s) ? current : null
  if (wanted === s.topmost) return
  if (s.topmost !== null && wm.windowExists(s.topmost)) wm.setTopmost(s.topmost, false)
  if (wanted !== null) wm.setTopmost(wanted, true)
  s.topmost = wanted
}

/**
 * Écran de chargement : la fenêtre montrée doit être DEVANT le rideau (sinon cadre vide).
 * Ancienne méthode : mettre la fenêtre « toujours au-dessus », par-dessus le rideau qui l'est aussi. Mais
 * certains programmes retirent eux-mêmes ce réglage à leur fenêtre, en boucle pendant leur chargement (ex. le
 * launcher Larian de Divinity: Original Sin 2, pendant ~6 s) : une course perdue d'avance, cadre vide.
 * Méthode actuelle, comme le hub quand le joueur va dans un autre programme : c'est le RIDEAU (notre fenêtre)
 * qui se range juste derrière la fenêtre montrée. Windows accepte toujours qu'on déplace nos propres fenêtres,
 * et ce que l'autre programme fait de son côté ne change plus rien. Le rideau n'est plus « toujours au-dessus »
 * pendant ce temps (il le redevient à la fermeture du panneau, voir closeLauncherPanel). Les autres programmes
 * ne peuvent toujours pas passer devant : le bouclier du lancement les empêche de prendre la main.
 * Vérifié à chaque instant : si le rideau est repassé devant (il reprend la main sous le bouclier…), on le
 * range de nouveau derrière.
 */
function keepCurrentAboveCurtain(s: PanelSession): void {
  if (s.host !== 'curtain' || s.view !== 'embedded' || !s.current || !wm.windowExists(s.current.hwnd)) return
  const curtain = hostHwnd(s)
  if (!s.curtainLowered) {
    s.curtainLowered = true
    s.curtainWasTopmost = wm.isTopmost(curtain)
  }
  // Windows donne les fenêtres de la plus haute à la plus basse : la fenêtre montrée doit être listée AVANT le rideau
  const order = wm.listAllWindowHandles().map((h) => BigInt(h))
  const currentIndex = order.indexOf(BigInt(s.current.hwnd))
  const curtainIndex = order.indexOf(BigInt(curtain))
  if (currentIndex >= 0 && curtainIndex >= 0 && currentIndex < curtainIndex) return
  // (Certains programmes repassent sans arrêt derrière : on ne le note qu'une fois par fenêtre)
  if (!s.retopped.has(BigInt(s.current.hwnd))) {
    s.retopped.add(BigInt(s.current.hwnd))
    console.log(`[launcher-panel] Rideau rangé juste derrière "${s.current.title}"`)
  }
  // (Rangé derrière une fenêtre « toujours au-dessus », le rideau le redevient aussi : sans importance, il est
  // juste derrière elle. Derrière une fenêtre normale, il redevient normal.)
  if (!wm.isTopmost(s.current.hwnd)) wm.setTopmost(curtain, false)
  wm.placeBehind(curtain, s.current.hwnd)
}

/**
 * Hub : pendant le panneau, le hub est lui aussi « toujours au-dessus » (la fenêtre montrée reste au-dessus
 * de lui). Pourquoi : quand on ferme la fenêtre de Steam par SA croix, Windows donne la main à sa grande
 * fenêtre, qui passait devant Gamer Room le temps qu'on la remette derrière (petit flash). Une fenêtre normale
 * ne peut pas passer devant une fenêtre « toujours au-dessus » : elle prend la main, mais reste cachée derrière.
 *  - Pas quand le joueur est allé dans un autre programme (le hub se range juste derrière lui) ;
 *  - le rideau, lui, passe toujours devant (il est remis « toujours au-dessus » après) ;
 *  - à la fermeture du panneau, le hub redevient normal en restant devant les fenêtres normales.
 */
function keepHubAboveProgram(s: PanelSession): void {
  if (s.host !== 'hub') return
  const foreground = wm.getForegroundWindow()
  const pid = foreground !== null ? wm.getWindowPid(foreground) : 0
  // (Pas de fenêtre au premier plan, ex. juste après une fermeture : on ne change rien)
  if (foreground === null) return
  const wanted = pid === process.pid || s.programPids.has(pid)
  if (wanted === s.hubTopmost) return
  // Le rideau couvre l'écran : le hub ne doit surtout pas passer devant lui (on attend qu'il se lève)
  if (wanted && s.covered) return
  const hub = hostHwnd(s)
  if (wanted) {
    wm.setTopmost(hub, true)
    // (Le hub vient de passer tout en haut : la fenêtre montrée repasse au-dessus de lui)
    if (s.topmost !== null && wm.windowExists(s.topmost)) wm.setTopmost(s.topmost, true)
  } else {
    // Autre programme : le hub se range juste derrière lui (et perd « toujours au-dessus »)
    wm.placeBehind(hub, foreground)
  }
  s.hubTopmost = wanted
}

/** Le joueur est-il dans Gamer Room (son interface, ou la fenêtre montrée dans le panneau) ? */
function inGamerRoom(s: PanelSession): boolean {
  const foreground = wm.getForegroundWindow()
  if (foreground === null) return false
  return wm.getWindowPid(foreground) === process.pid || (!!s.current && BigInt(foreground) === BigInt(s.current.hwnd))
}

/**
 * Échap ferme le panneau… mais quand on vient de cliquer dans la fenêtre de Steam, c'est Steam qui reçoit
 * les touches, pas Gamer Room : il fallait d'abord cliquer à côté. Tant que le panneau est ouvert et que le
 * joueur est dans Gamer Room (ou dans la fenêtre du panneau), Gamer Room prend Échap pour lui, où que soit
 * la main. Jamais quand il est allé dans un autre programme (on ne lui vole pas sa touche).
 */
let escapeRegistered = false
function updateEscapeShortcut(s: PanelSession | null): void {
  const wanted = !!s && s.canClose && !s.covered && inGamerRoom(s)
  if (wanted === escapeRegistered) return
  if (wanted) escapeRegistered = globalShortcut.register('Escape', () => closeLauncherPanel())
  else {
    globalShortcut.unregister('Escape')
    escapeRegistered = false
  }
}

/**
 * La fenêtre doit tenir dans le panneau. Steam ouvre de petites fenêtres, mais Epic, Battle.net, le Riot
 * Client sont grands, souvent agrandis (maximisés) : ils débordaient du panneau, voire couvraient tout
 * l'écran. Une fenêtre agrandie est remise en taille normale, puis rétrécie si elle est encore trop grande.
 * (Un programme peut refuser d'être plus petit que sa taille minimum : elle dépasse alors un peu.)
 * Une fenêtre qui refuse (elle reprend sa taille tout de suite, ex. la connexion de Battle.net) n'est essayée que
 * MAX_FIT_TRIES fois : sinon on recommençait toutes les 300 ms, la fenêtre « bougeait » sans arrêt et n'était
 * jamais lue. (Plusieurs essais : Epic se ré-agrandit parfois tout seul, il faut pouvoir le rétrécir de nouveau.)
 */
const MAX_FIT_TRIES = 3

function fitInPanel(s: PanelSession, hwnd: wm.Hwnd): void {
  const max = maxWindowSize(s)
  if (!max || s.fitRefused.has(BigInt(hwnd))) return
  if (wm.isMaximized(hwnd)) {
    console.log('[launcher-panel] Fenêtre agrandie : remise en taille normale')
    wm.restoreWithoutFocus(hwnd)
  }
  const r = wm.getWindowScreenRect(hwnd)
  const width = r.right - r.left
  const height = r.bottom - r.top
  if (width <= max.width && height <= max.height) return
  const tries = s.fitTries.get(BigInt(hwnd)) ?? 0
  if (tries >= MAX_FIT_TRIES) {
    console.log(`[launcher-panel] La fenêtre refuse d'être plus petite (${width}×${height}) : laissée à sa taille`)
    s.fitRefused.add(BigInt(hwnd))
    return
  }
  s.fitTries.set(BigInt(hwnd), tries + 1)
  console.log(`[launcher-panel] Fenêtre trop grande (${width}×${height}) : réduite pour tenir dans le panneau`)
  wm.resizeWindow(hwnd, Math.min(width, max.width), Math.min(height, max.height))
}

/** La plus grande taille possible pour la fenêtre (pixels réels de l'écran), voir SLOT_MAX_WIDTH. */
function maxWindowSize(s: PanelSession): { width: number; height: number } | null {
  if (s.hostWindow.isDestroyed()) return null
  try {
    const zoom = s.hostWindow.webContents.getZoomFactor()
    const content = s.hostWindow.getContentBounds()
    const r = screen.dipToScreenRect(s.hostWindow, {
      x: content.x,
      y: content.y,
      width: Math.round(content.width * SLOT_MAX_WIDTH),
      height: Math.round(content.height - SLOT_HEADER_CSS * zoom)
    })
    return r.width > 0 && r.height > 0 ? { width: r.width, height: r.height } : null
  } catch {
    return null
  }
}

/** Pose la fenêtre au milieu de l'emplacement réservé et retient où elle est à l'écran. */
function place(s: PanelSession): void {
  if (!s.current || !s.slot) return
  const rect = wm.getWindowScreenRect(s.current.hwnd)
  const width = rect.right - rect.left
  const height = rect.bottom - rect.top
  const left = Math.round((s.slot.left + s.slot.right - width) / 2)
  const top = Math.round((s.slot.top + s.slot.bottom - height) / 2)
  wm.moveWindowOnTop(s.current.hwnd, left, top)
  s.expected = wm.getWindowScreenRect(s.current.hwnd)
}

// ---------------------------------------------------------------------------------------------------------
//  Fenêtre « traduite » en boutons de Gamer Room (voir en haut du fichier)
// ---------------------------------------------------------------------------------------------------------

/** Relecture d'une fenêtre traduite (elle change : page suivante, bouton activé…) */
const READ_REFRESH = 2_500
/** Après un appui, la fenêtre change : on la relit vite (une fois immobile, voir SETTLE_MS) */
const READ_AFTER_PRESS = 600
/** Une fenêtre qui vient d'apparaître peut être encore vide : on attend jusqu'à ce temps qu'elle soit dessinée */
const FIRST_READ_PATIENCE = 8_000
/** Après un appui, on attend au plus ce temps que la photo montre un changement (voir readCurrent) */
const PRESS_REDRAW_WAIT = 2_500
/** « Annuler » pendant une installation : le panneau se ferme après ce temps (le clic doit d'abord arriver) */
const CANCEL_CLOSE_DELAY = 400
/** « Installer » chez Epic, Battle.net, Riot : le panneau se ferme après ce temps (le launcher lance le téléchargement) */
const INSTALL_CLOSE_DELAY = 1_500

/**
 * Fenêtre traduite : elle reste CACHÉE derrière Gamer Room, mais sur l'écran (sinon on ne pourrait pas cliquer
 * dedans) : au milieu de l'écran de Gamer Room, sans changer sa place dans la pile des fenêtres.
 */
function placeHidden(s: PanelSession): void {
  if (!s.current || s.hostWindow.isDestroyed()) return
  try {
    const host = screen.dipToScreenRect(s.hostWindow, s.hostWindow.getContentBounds())
    const rect = wm.getWindowScreenRect(s.current.hwnd)
    const width = rect.right - rect.left
    const height = rect.bottom - rect.top
    const left = Math.round(host.x + (host.width - width) / 2)
    const top = Math.round(host.y + (host.height - height) / 2)
    if (rect.left !== left || rect.top !== top) {
      wm.setWindowRect(s.current.hwnd, { left, top, right: left + width, bottom: top + height })
    }
    s.expected = wm.getWindowScreenRect(s.current.hwnd)
  } catch (error) {
    console.error('[launcher-panel] Erreur en rangeant la fenêtre traduite', error)
  }
}

/**
 * Fenêtre traduite : jamais devant Gamer Room. Si elle redevient « toujours au-dessus » ou prend la main (Steam
 * remet sa fenêtre devant), elle repasse derrière et Gamer Room reprend la main (sinon la manette et le clavier
 * iraient dans une fenêtre que le joueur ne voit pas).
 */
function keepTranslatedHidden(s: PanelSession): void {
  if (s.view !== 'translated' || !s.current || s.pressing || !wm.windowExists(s.current.hwnd)) return
  if (wm.isTopmost(s.current.hwnd)) wm.setTopmost(s.current.hwnd, false)
  const foreground = wm.getForegroundWindow()
  if (foreground !== null && BigInt(foreground) === BigInt(s.current.hwnd)) refocusHost(s)
}

/** Redonne la main à l'interface de Gamer Room qui accueille le panneau. */
function refocusHost(s: PanelSession): void {
  if (s.host === 'hub') bringHubToFront()
  else bringCurtainToFront()
}

/** Pourquoi une lecture ne peut pas être traduite (null = elle peut l'être). */
function untranslatable(reading: WindowReading | null): string | null {
  if (!reading) return 'fenêtre illisible'
  if (reading.needsTyping) return 'il faut se connecter'
  if (reading.buttons.length === 0) return 'aucun bouton lu'
  if (reading.buttons.length > MAX_TRANSLATED_BUTTONS) return `trop de boutons (${reading.buttons.length})`
  return null
}

/** Lit la fenêtre traduite ; si elle ne se traduit pas, la vraie fenêtre est montrée (showRealWindow). */
async function readCurrent(s: PanelSession): Promise<void> {
  const hwnd = s.current?.hwnd
  if (!hwnd) return
  s.readBusy = true
  try {
    const reading = await readWindow(hwnd)
    if (session !== s || s.view !== 'translated' || !s.current || BigInt(s.current.hwnd) !== BigInt(hwnd)) return
    const why = untranslatable(reading)
    // Fenêtre qui vient d'apparaître, encore vide ou en train de charger sa page : le programme ne l'a pas finie
    // (Steam met ≈ 1-2 s à la dessiner, Epic charge la page du jeu). On réessaie un moment avant d'abandonner (le
    // rideau du hub reste en place pendant ce temps).
    const notReadyYet = why === 'fenêtre illisible' || why === 'aucun bouton lu'
    if (notReadyYet && !s.reading && Date.now() - s.lastShownAt < FIRST_READ_PATIENCE) {
      s.nextReadAt = Date.now() + 400
      return
    }
    if (why) {
      // Déjà traduite, et une lecture rate : la fenêtre était peut-être en train de changer, on réessaie une fois
      if (s.reading && why !== 'il faut se connecter' && ++s.readFailures < 2) {
        s.nextReadAt = Date.now() + READ_AFTER_PRESS
        return
      }
      // (Pour comprendre après coup ce qui a été lu)
      if (reading) {
        const read = translatedItems(reading).map((i) => (i.kind === 'text' ? i.text : `[${i.label}]`))
        console.log(`[launcher-panel] Lu : ${read.slice(0, 8).join(' | ') || '(rien)'}`)
      }
      showRealWindow(why)
      return
    }
    s.readFailures = 0
    // Juste après un appui, une photo identique à celle d'avant n'est sans doute pas encore à jour (le programme
    // n'a pas fini de se redessiner) : on réessaie un peu avant de l'afficher (« Lecture… » en attendant)
    if (s.pressedAt && Date.now() - s.pressedAt < PRESS_REDRAW_WAIT && JSON.stringify(translatedItems(reading!)) === s.beforePress) {
      s.nextReadAt = Date.now() + 400
      return
    }
    s.pressedAt = 0
    const wasPending = s.pendingIndex !== null
    s.pendingIndex = null
    // (Ce que le joueur voit : textes, boutons, et lequel est en couleur, ex. le disque choisi)
    const shown = (r: WindowReading): string => JSON.stringify(translatedItems(r))
    const before = s.reading ? shown(s.reading) : ''
    s.reading = reading
    if (wasPending) sendState(s) // (l'élément appuyé ne clignote plus, même si rien n'a changé)
    if (shown(reading!) !== before) {
      const kinds = { action: 'bouton', choice: 'choix', checkbox: 'case' }
      console.log(
        `[launcher-panel] Fenêtre traduite : ${reading!.buttons
          .map((b) => `${kinds[b.kind]} « ${b.label} »${b.on ? ' (activé)' : ''}`)
          .join(', ')}`
      )
      sendState(s)
    }
    s.nextReadAt = Date.now() + READ_REFRESH
  } catch (error) {
    console.error('[launcher-panel] Erreur en lisant la fenêtre', error)
    if (session === s) showRealWindow('erreur de lecture')
  } finally {
    s.readBusy = false
  }
}

/**
 * Une fenêtre qui arrive dans le panneau : traduite, ou montrée telle quelle ? Telle quelle si le panneau ne traduit
 * pas, si le joueur a demandé « Afficher la fenêtre », ou pour la fenêtre de fichiers de Windows.
 */
function viewFor(s: PanelSession, hwnd: wm.Hwnd): PanelSession['view'] {
  if (!s.translate || s.realRequested) return 'embedded'
  if (wm.isFileDialog(hwnd)) return 'embedded'
  return 'translated'
}

/**
 * Montre la VRAIE fenêtre dans le panneau, comme avant (la traduction a raté, ou le joueur l'a demandé avec
 * « Afficher la fenêtre »). Valable jusqu'à la fermeture du panneau.
 */
export function showRealWindow(reason: string, byPlayer = false): void {
  const s = session
  if (!s || s.view === 'embedded') return
  console.log(`[launcher-panel] Pas de traduction (${reason}) : la vraie fenêtre est montrée`)
  if (byPlayer) s.realRequested = true // (le joueur veut les vraies fenêtres : plus de traduction dans ce panneau)
  s.view = 'embedded'
  s.reading = null
  s.pendingIndex = null
  if (s.current && wm.windowExists(s.current.hwnd)) {
    if (s.host === 'curtain') {
      wm.setTopmost(s.current.hwnd, true) // (au-dessus de l'écran de chargement)
      // Une question doit avoir la main pour qu'on y réponde au clavier
      if (!s.canClose) wm.bringToFront(s.current.hwnd)
    }
    fitInPanel(s, s.current.hwnd)
    s.expected = null
    s.lastChange = Date.now()
  }
  sendState(s) // (l'interface affiche le cadre, puis renvoie son emplacement : la fenêtre y est posée)
  if (s.slot) place(s)
}

/**
 * Le joueur choisit un bouton de la fenêtre traduite (son numéro dans la liste affichée). Bouton d'une boîte de
 * dialogue Windows : appuyé directement. Sinon : un vrai clic, à travers Gamer Room (hiddenClick.ts). Si le clic
 * est impossible, la vraie fenêtre est montrée (le joueur clique lui-même).
 */
export async function chooseTranslatedButton(index: number): Promise<void> {
  const s = session
  const button = s?.reading?.buttons[index]
  if (!s || !button || !s.current || s.view !== 'translated' || s.pressing) return
  const hwnd = s.current.hwnd
  s.pressing = true
  s.pendingIndex = index
  s.beforePress = JSON.stringify(translatedItems(s.reading!))
  sendState(s)
  console.log(`[launcher-panel] Bouton traduit « ${button.label} » choisi`)
  let ok = false
  try {
    if (button.key) {
      // (Une boîte de dialogue doit avoir la main, sinon elle ignore parfois l'appui ; cachée, rien ne se voit)
      wm.bringToFront(hwnd)
      ok = (await pressWindowButton(hwnd, button.key)) === 'pressed'
      refocusHost(s)
    } else {
      const rect = wm.getWindowScreenRect(hwnd)
      const x = rect.left + (button.rect.left + button.rect.right) / 2
      const y = rect.top + (button.rect.top + button.rect.bottom) / 2
      ok = await clickBehind(s.hostWindow, hwnd, x, y, () => refocusHost(s))
    }
  } catch (error) {
    console.error('[launcher-panel] Erreur en appuyant sur le bouton', error)
  } finally {
    s.pressing = false
  }
  if (session !== s) return
  if (!ok) return showRealWindow('appui impossible')
  // Installation : « Annuler » = le joueur ne veut plus installer. Le panneau se ferme et ses fenêtres aussi (comme
  // Échap). Sinon Epic revenait sur sa bibliothèque, qui était traduite n'importe comment. (Petite attente : le
  // programme doit d'abord recevoir le clic.)
  if (s.installGameId && isCancelLabel(button.label)) {
    console.log('[launcher-panel] « Annuler » pendant une installation : panneau et fenêtres fermés')
    setTimeout(() => {
      if (session === s) closeLauncherPanel()
    }, CANCEL_CLOSE_DELAY)
    return
  }
  // Epic, Battle.net, Riot : « Installer » lance le téléchargement, puis le launcher revient sur sa bibliothèque.
  // Gamer Room ne voit pas leur téléchargement (Steam, lui, ferme le panneau quand le sien démarre) : on ferme le
  // panneau un peu après, comme le joueur l'aurait fait.
  if (s.installGameId && s.store !== 'Steam' && isInstallLabel(button.label)) {
    console.log(`[launcher-panel] « ${button.label} » chez ${s.store} : installation lancée, panneau fermé`)
    setTimeout(() => {
      if (session === s) closeLauncherPanel()
    }, INSTALL_CLOSE_DELAY)
    return
  }
  // La fenêtre va changer (case cochée, page suivante, fermeture…) : la carte reste affichée, l'élément appuyé
  // clignote (`pendingIndex`) jusqu'à la nouvelle lecture
  s.pressedAt = Date.now()
  s.lastChange = Date.now()
  s.nextReadAt = Date.now() + READ_AFTER_PRESS
  sendState(s)
}

/** La fenêtre quitte le panneau : plus « toujours au-dessus » (rideau), rangée derrière ou laissée devant. */
function releaseWindow(s: PanelSession, hwnd: wm.Hwnd, behind: boolean): void {
  if (s.topmost === BigInt(hwnd)) s.topmost = null
  if (!wm.isWindowShown(hwnd)) return
  wm.setTopmost(hwnd, false) // (plus « toujours au-dessus » : ni sur le rideau, ni sur le hub)
  if (behind) wm.sendToBack(hwnd)
  else wm.bringToFront(hwnd)
}

/**
 * La fenêtre ne s'est pas fermée (Epic avec sa boîte « Installer » ouverte) : réduite, derrière Gamer Room
 * (rien ne se voit). Le launcher reste ouvert ; on la retrouve en le rouvrant. Pas si elle est de nouveau
 * dans un panneau (« Installer » recliqué entre-temps).
 */
function minimizeIfStillOpen(hwnd: bigint): void {
  try {
    if (!wm.isWindowShown(hwnd) || wm.isMinimized(hwnd) || isPanelWindow(hwnd)) return
    console.log(`[launcher-panel] "${wm.getWindowInfo(hwnd).title}" refuse de se fermer : fenêtre réduite`)
    wm.minimizeWithoutFocus(hwnd)
  } catch (error) {
    console.error('[launcher-panel] Erreur en réduisant une fenêtre', error)
  }
}

/**
 * Écran d'accueil d'un launcher (voir wm.isSplashWindow) ? Jamais celles que Gamer Room a mises lui-même
 * « toujours au-dessus » : la fenêtre du panneau, celle qu'on a demandé de montrer, celles déjà montrées.
 */
function isLauncherSplash(s: PanelSession, w: wm.WindowInfo): boolean {
  const h = BigInt(w.hwnd)
  if (s.shown.has(h) || h === s.topmost || (s.initial && h === BigInt(s.initial))) return false
  return wm.isSplashWindow(w)
}

/** Rouvre (sans leur donner la main) les fenêtres réduites des programmes dont le .exe correspond. */
function restoreMinimizedWindows(matches: (path: string | null) => boolean): void {
  for (const hwnd of wm.listAllWindowHandles()) {
    if (!wm.isWindowShown(hwnd) || !wm.isMinimized(hwnd)) continue
    const pid = wm.getWindowPid(hwnd)
    if (pid === process.pid || !matches(pathOf(pid))) continue
    console.log(`[launcher-panel] Fenêtre réduite "${wm.getWindowInfo(hwnd).title}" rouverte`)
    wm.restoreWithoutFocus(hwnd)
  }
}

/** Les fenêtres affichées des programmes dont le .exe correspond (jamais celles de Gamer Room). */
function windowsOf(matches: (path: string | null) => boolean): wm.WindowInfo[] {
  return wm.listAppWindows(true).filter((w) => w.pid !== process.pid && matches(pathOf(w.pid)))
}

function pathOf(pid: number): string | null {
  if (!exeOf.has(pid)) {
    if (exeOf.size > 500) exeOf.clear() // (les numéros de processus finissent par être réutilisés)
    exeOf.set(pid, wm.getProcessPath(pid))
  }
  return exeOf.get(pid) ?? null
}

function hostHwnd(s: PanelSession): wm.Hwnd {
  return wm.hwndFromBuffer(s.hostWindow.getNativeWindowHandle())
}

function send(s: PanelSession, state: LauncherPanelState): void {
  if (s.host === 'hub') sendToHub(IPC.launcherPanelState, state)
  else sendToCurtain(IPC.launcherPanelState, state)
}

function sendState(s: PanelSession): void {
  const rect = s.current ? wm.getWindowScreenRect(s.current.hwnd) : null
  const translated = s.view === 'translated' && s.reading !== null
  send(s, {
    open: true,
    title: s.title,
    store: s.store,
    canClose: s.canClose,
    // (« Ouvrir à part » : seulement pour la vraie fenêtre)
    canDetach: s.canDetach && s.view === 'embedded',
    phase: !s.current ? 'waiting' : s.view === 'embedded' ? 'embedded' : translated ? 'translated' : 'reading',
    items: translated ? translatedItems(s.reading!) : undefined,
    pending: translated ? (s.pendingIndex ?? undefined) : undefined,
    width: rect ? rect.right - rect.left : 0,
    height: rect ? rect.bottom - rect.top : 0
  })
}

/** Ce que l'interface affiche d'une fenêtre traduite (textes et éléments cliquables, dans l'ordre de la fenêtre). */
function translatedItems(reading: WindowReading): TranslatedItem[] {
  return reading.items.map((item) => {
    if (item.kind === 'text') return { kind: 'text', text: item.text }
    const b = reading.buttons[item.index]
    return { kind: b.kind, label: b.label, on: b.on, index: item.index }
  })
}

function closedState(): LauncherPanelState {
  return { open: false, title: '', store: '', canClose: true, canDetach: false, phase: 'waiting', width: 0, height: 0 }
}
