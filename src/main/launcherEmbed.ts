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
//  6. Le programme montré APPELLE la fenêtre d'un autre programme (Epic ouvre une page de connexion dans le
//     navigateur) : le panneau l'EMPRUNTE (summonedWindows.ts), la montre, puis la remet où elle était, sans jamais
//     la fermer. Retour au launcher : tout seul quand il reprend la main ou ouvre une fenêtre, ou avec B / Échap.
//  7. Le launcher se ferme pour se METTRE À JOUR et redémarre : le panneau attend sa nouvelle fenêtre.
//
// Sécurité : Gamer Room ne lit rien de ce qui est tapé dans la fenêtre (mot de passe…) ; elle change
// seulement sa place.

import { globalShortcut, nativeImage, screen, type BrowserWindow } from 'electron'
import type { Game, LauncherPanelState, PanelPadState, PanelSlot, PanelSnapshot } from '@shared/types'
import { IPC } from '@shared/ipc'
import { storeName } from '@shared/launch'
import { t } from '@shared/i18n'
import * as wm from './windowManager'
import {
  isAntiCheatExe,
  isInstallerExe,
  isKnownLauncherExe,
  isPublisherLauncherExe,
  isSteamClientExe,
  isWindowExeOfStore
} from './knownLaunchers'
import { bringHubToFront, getHub, sendToHub } from './hub'
import { bringCurtainToFront, getCurtainWindow, sendToCurtain, setCurtainTopmost } from './curtain'
import { findEpicCancelButton } from './epicCancelButton'
import { findEpicInstallBox, isEpicPageFree } from './epicInstallBox'
import {
  coverPanelWindow,
  hidePanelMask,
  maskFrameTop,
  maskHole,
  maskTitleBar,
  raiseUnderMask,
  showPanelMask,
  showPanelMaskCovering,
  uncoverPanelWindow,
  type MaskTarget
} from './panelMask'
import { hidePadCursor, showPadCursor } from './padCursor'
import { destroyPanelKeyboard } from './panelKeyboard'
import {
  expectSummon,
  findSummonedWindow,
  flashedSince,
  forgetFlash,
  noteLeavingGesture,
  refreshDefaultBrowser,
  snapshotTitles,
  watchSwitchKeys
} from './summonedWindows'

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
 * 94 % de la largeur, la hauteur moins 300 px (pixels CSS) pour la bande du haut (masque), les gros boutons
 * et l’aide de la manette.
 */
const SLOT_MAX_WIDTH = 0.94
const SLOT_HEADER_CSS = 300
/**
 * Panneau fermé : une fenêtre qui ne s'est pas fermée après ce temps est réduite. Epic ignore toute demande
 * de fermeture tant que sa boîte « Installer » est ouverte (même Échap) : il fallait cliquer sur « Annuler ».
 */
const CLOSE_CHECK_MS = 1_500
/**
 * Fenêtre montrée qui se cache juste après l'arrivée d'une AUTRE fenêtre du programme (depuis moins que ce temps) :
 * le programme la remplace, le panneau la suit au lieu de se fermer. Ex. Steam rangé près de l'horloge à qui l'on
 * demande une page du magasin : il montre une 1re fenêtre, puis la remplace par celle de la page.
 */
const HANDOFF_MS = 5_000
/**
 * Epic : après un clic sur « Annuler » (voir cancelEpicDialogs), temps laissé à Epic pour fermer sa boîte avant
 * de regarder s'il en reste une, puis de ranger sa fenêtre derrière Gamer Room et de la fermer.
 */
const EPIC_CANCEL_MS = 500
/** Epic : la souris reste ce temps sur « Annuler » avant le clic, et le bouton reste enfoncé ce temps (ms) */
const EPIC_HOVER_MS = 100
const EPIC_PRESS_MS = 60
/** Epic : temps laissé à sa fenêtre pour se remettre à sa taille quand elle prend la main (ms) */
const EPIC_FOCUS_MS = 400

/** Ce qu'on demande au panneau. */
interface PanelRequest {
  /**
   * Ne jamais emprunter la fenêtre d'un autre programme (summonedWindows.ts) : le panneau sait déjà quelle fenêtre il
   * attend (navigateur démarré par Gamer Room pour Spotify, webPlayers.ts). Sinon la fenêtre qui prenait la main à
   * ce moment-là (une autre appli du joueur, même Claude) était prise pour la page attendue.
   */
  noSummons?: boolean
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
  /**
   * Hub : la fenêtre n'est pas encore montrée. Elle se prépare CACHÉE derrière le hub (« toujours au-dessus »),
   * pendant que le panneau, déjà ouvert, affiche son attente. Elle apparaît en fondu quand tout est en place
   * (revealWindow). Avant, c'était le rideau de lave qui couvrait l'écran (docs/decisions/0016-…).
   */
  covered: boolean
  /** Installation de ce jeu : le panneau se ferme tout seul quand le téléchargement commence */
  installGameId?: string
  /**
   * Le magasin était FERMÉ au clic (aucun de ses programmes ne tournait) : il démarre, et ouvre en chemin des
   * fenêtres de passage (sa mise à jour, « Connexion… », sa grande fenêtre) avant la bonne. Le panneau attend
   * qu'il ait fini (plus de nouvelle fenêtre pendant STARTUP_SETTLE_MS) avant d'en montrer une : avant, le joueur
   * voyait plusieurs fenêtres de tailles différentes défiler dans le panneau (Steam fermé, « Installer »).
   */
  storeStarting?: boolean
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
  /**
   * Une fenêtre plus petite du même programme, ouverte après celle montrée, est une boîte de dialogue : elle se
   * pose par-dessus au lieu de la remplacer (applis du menu Musique, voir isDialogOfCurrent).
   */
  dialogsOverCurrent?: boolean
  /** Temps laissé pour la première fenêtre, puis pour la suivante quand une fenêtre se ferme (ms) */
  waitFirst: number
  waitNext: number
  /**
   * Le rideau couvre l'écran AU MOINS ce temps (ms). Epic, Battle.net, Riot : leur fenêtre est souvent déjà
   * ouverte, et c'est elle qui va sur la page du jeu après le lien : sans ça, on la verrait changer de page.
   */
  minCoveredMs?: number
}

interface PanelSession extends PanelRequest {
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
  /** Quand la dernière NOUVELLE fenêtre du programme est apparue (voir storeStarting) */
  lastAppearance: number
  /** La place de chaque fenêtre à son arrivée, avant que le panneau la rétrécisse (voir isDialogSized) */
  firstRects: Map<bigint, wm.Rect>
  /** Installation : une fenêtre d'un AUTRE programme que le magasin est apparue (launcher d'éditeur, voir isHelperWindow) */
  helperSeen: boolean
  /** Depuis quand le rideau couvre l'écran (filet de sécurité MAX_COVERED_MS) */
  coveredSince: number
  /** La fenêtre est en train de se cacher (fondu) : on ne change pas de fenêtre avant qu'elle le soit */
  recovering: boolean
  /** La fenêtre est en train d'apparaître (fondu, voir revealWindow) */
  revealing: boolean
  /** Hub : la vitrine est affichée (la première fenêtre a été prête au moins une fois, voir LauncherPanelState.ready) */
  ready: boolean
  /** Photo de la fenêtre montrée par la vitrine (à sa naissance et à sa fermeture), voir snapshotOf */
  snapshot: PanelSnapshot | null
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
  /** Les .exe de ces programmes (chemins en minuscules), pour reconnaître le launcher qui redémarre */
  programExes: Set<string>
  /** Quand le panneau s'est ouvert */
  openedAt: number
  /** Fenêtres APPELÉES par le programme montré, en ce moment dans le panneau (voir summonedWindows.ts) */
  summoned: Set<bigint>
  /** La place d'origine de chaque fenêtre empruntée (rendue quand elle quitte le panneau) */
  placements: Map<bigint, wm.SavedPlacement>
  /** La fenêtre du launcher montrée juste avant une fenêtre appelée : on y revient (null = aucune) */
  beforeSummon: bigint | null
  /** Fenêtres appelées dont le joueur est revenu : pas reprises tant qu'elles ont encore la main */
  dismissed: Set<bigint>
  /** Les clignotements d'avant cette heure ne comptent plus */
  flashesAfter: number
  /** Toutes les fenêtres empruntées depuis l'ouverture (jamais fermées par le panneau) */
  borrowed: Set<bigint>
  /** Le joueur était-il dans Gamer Room à la vérification précédente ? (sinon il est parti : on n'emprunte rien) */
  wasInside: boolean
  /** La dernière fenêtre du launcher qui s'est fermée toute seule : son programme, et quand */
  gone: { pid: number; exe: string; at: number } | null
  /** Le launcher redémarre (mise à jour) : on attend sa nouvelle fenêtre. Heure du début (0 = non) */
  restartingSince: number
  /** Dernière fois qu'on a regardé les programmes qui tournent (pas à chaque vérification : c'est coûteux) */
  processesCheckedAt: number
  /** Quand le joueur a cliqué dans le coin de la croix de la fenêtre montrée (0 = jamais), voir watchCrossClicks */
  crossClickAt: number
  /**
   * Epic : sa boîte « Installer », dessinée dans sa grande fenêtre (voir watchEpicBox). Le masque ne montre qu'elle.
   * `area` et `cancel` : pixels réels, depuis le coin de la fenêtre. `since` : depuis quand elle n'a pas bougé.
   */
  box: { hwnd: bigint; area: wm.Rect; cancel: { x: number; y: number } | null; since: number } | null
  /** Epic : quand sa boîte a disparu (réponse du joueur) ; 0 = pas encore vue, ou toujours là */
  boxGoneAt: number
  /** Epic : une photo est en cours */
  boxBusy: boolean
  /** Epic : sa fenêtre a été rétrécie autour de sa boîte (voir shrinkAroundBox) ; sa taille d'avant, à lui rendre */
  shrunk: { hwnd: bigint; width: number; height: number; at: number } | null
  /** Epic : sa boîte ne tenait pas dans la fenêtre rétrécie : on ne réessaie pas */
  noShrink: boolean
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
  openingInstall = true
  try {
    // Le panneau d'avant est encore en train de fermer la fenêtre d'Epic (clics sur « Annuler », voir
    // closeLauncherPanel) : on attend qu'il ait fini. Sinon il annulait la NOUVELLE boîte
    // « Installer » (page d'Epic sans l'installation), et rangeait derrière Gamer Room, puis fermait, la
    // fenêtre que le nouveau panneau montrait (chargement à l'infini).
    if (epicCleanup) {
      console.log("[launcher-panel] On attend que la fenêtre d'Epic du panneau d'avant soit rangée")
      await epicCleanup
    }
  } finally {
    openingInstall = false
  }
  // Epic, Battle.net, Riot : leur grande fenêtre a pu être réduite (voir minimizeIfStillOpen). Réduite, elle
  // n'est plus dans la liste des fenêtres, et le lien d'installation ne la rouvre pas toujours : le panneau
  // l'attendait sans fin. On la rouvre (derrière le hub) : APRÈS l'ouverture du panneau, qui met le hub « toujours
  // au-dessus ». Rouverte avant, elle se voyait un dixième de seconde par-dessus le hub (vu avec Epic).
  // Le magasin est-il fermé ? Il va démarrer, avec ses fenêtres de passage (voir storeStarting)
  const storeStarting = ![...wm.snapshotProcesses().values()].some((p) => isWindowExeOfStore(store, p.exeName))
  if (storeStarting) console.log(`[launcher-panel] ${store} est fermé : on attendra qu'il ait fini de démarrer`)
  openPanel({
    host: 'hub',
    title: `${store} · ${game.name}`,
    store,
    storeStarting,
    candidates: steam ? () => windowsOf(isKnownLauncherExe) : installWindowsOf(store),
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
  if (!steam) restoreMinimizedWindows(store)
}

/**
 * Bouton « Installation… 42 % » : la page des téléchargements de Steam, dans le panneau. `openLink` ouvre le
 * lien (steam://open/downloads) une fois le rideau en place.
 */
export async function openStorePagePanel(title: string, openLink: () => Promise<void>): Promise<void> {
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
 * Menu « Musique et vocal » : la fenêtre d'une appli (Spotify, Deezer, Discord…) dans le panneau du hub.
 * Aussi la page du Microsoft Store pour installer une appli qui manque.
 * `isOwnWindow` reconnaît ses fenêtres (à leur .exe, et à leur titre si besoin), `start` l'ouvre (ou remontre
 * sa fenêtre cachée près de l'horloge) une fois le panneau prêt. Fermer le panneau ferme sa fenêtre (comme sa croix) :
 * les applis qui vivent près de l'horloge (Discord, Spotify) y retournent, l'appel et la musique continuent.
 */
export async function openAppPanel(
  title: string,
  /** `pid` : le programme de la fenêtre (navigateur démarré par Gamer Room, webPlayers.ts) */
  isOwnWindow: (path: string | null, windowTitle: string, pid: number) => boolean,
  start: () => Promise<void>,
  /**
   * `staysOpen` : la fenêtre fermée, le panneau attend la suivante (essais du robot : launcher qui redémarre).
   * `keepWindow` : fermer le panneau RANGE la fenêtre derrière le hub au lieu de la fermer (Spotify ouvert pour jouer
   * une playlist : fermée, l'appli s'arrêterait peut-être, et la musique avec, selon son réglage).
   * `onlyNewWindows` : seulement les fenêtres qui s'ouvrent APRÈS. `noSummons` : voir PanelRequest.
   */
  options: { staysOpen?: boolean; keepWindow?: boolean; onlyNewWindows?: boolean; noSummons?: boolean } = {}
): Promise<void> {
  openPanel({
    host: 'hub',
    title,
    store: title,
    candidates: () =>
      wm.listAppWindows(true).filter((w) => w.pid !== process.pid && isOwnWindow(pathOf(w.pid), w.title, w.pid)),
    onlyNewWindows: options.onlyNewWindows === true,
    noSummons: options.noSummons,
    prefer: 'large',
    covered: true,
    canClose: true,
    canDetach: true,
    closeWhenGone: !options.staysOpen,
    // Panneau fermé = fenêtre de l'appli fermée aussi (rien ne reste derrière Gamer Room). Les applis qui
    // vivent près de l'horloge (Discord, Spotify selon son réglage) y retournent : appel et musique continuent.
    closeWindowsOnDismiss: !options.keepWindow,
    dialogsOverCurrent: true,
    waitFirst: 30_000,
    waitNext: 3_000
  })
  await start()
}

/**
 * Une page que Gamer Room ouvre dans le NAVIGATEUR du joueur (connexion à Spotify…), montrée dans le panneau du
 * hub. Le panneau n'a pas de fenêtre à lui : celle du navigateur qui s'ouvre (ou change de page) est EMPRUNTÉE
 * (summonedWindows.ts, comme « Mes mails »), puis remise à sa place à la fermeture, JAMAIS fermée. Le navigateur
 * du joueur est souvent déjà connecté : un clic sur « Accepter » suffit.
 */
export function openBrowserPagePanel(title: string, openLink: () => void): void {
  openPanel({
    host: 'hub',
    title,
    store: title,
    candidates: () => [],
    onlyNewWindows: true,
    prefer: 'large',
    covered: true,
    canClose: true,
    canDetach: false,
    closeWhenGone: true,
    closeWindowsOnDismiss: false,
    waitFirst: 30_000,
    waitNext: 3_000
  })
  // La fenêtre qui va s'ouvrir est voulue : même si elle ne fait que clignoter, le panneau la prend
  expectSummon(20_000)
  openLink()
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
  options: { question: boolean; store: string; belongs: (pid: number, path: string | null) => boolean }
): boolean {
  if (!wm.setTopmost(target, true)) return false
  const info = wm.getWindowInfo(target)
  console.log(`[launcher-panel] Fenêtre "${info.title}" montrée sur l'écran de chargement${options.question ? ' (question)' : ''}`)
  return openPanel({
    host: 'curtain',
    title: options.question ? t('{store} attend ta réponse', { store: options.store }) : options.store,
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

/** Les clignotements d'avant cette heure ont déjà été traités par un panneau (voir showSummonedOnLoadingScreen) */
let flashesHandledAt = 0
/**
 * Les titres des fenêtres pendant le lancement en cours (`since` = son début), pour voir une page arriver dans un
 * navigateur déjà ouvert (signe 3 de summonedWindows.ts).
 */
let launchTitles: { since: number; titles: Map<bigint, string> } | null = null

/**
 * Pendant un lancement, écran de chargement SANS panneau : la fenêtre d'un autre programme demande-t-elle le joueur
 * (elle clignote dans la barre des tâches : une page que le launcher a ouverte dans le navigateur pour se connecter…) ?
 * Si oui, elle est empruntée et montrée dans le panneau de l'écran de chargement ; B / Échap ramènent au chargement.
 * Pendant un lancement, Gamer Room verrouille la main : sans ça, la page s'ouvrait DERRIÈRE l'écran de chargement et
 * le joueur attendait sans rien voir. `belongs` : les programmes du lancement (ils ont leurs propres règles).
 * Renvoie true si une fenêtre a été montrée.
 */
export function showSummonedOnLoadingScreen(options: {
  since: number
  store: string
  belongs: (pid: number, path: string | null) => boolean
}): boolean {
  if (session) return false
  // Nouveau lancement, ou le joueur revient juste d'une page (son titre a changé pendant qu'il la regardait) :
  // on reprend les titres, rien n'est « nouveau » pour l'instant
  if (launchTitles?.since !== options.since || Date.now() < flashesHandledAt) {
    void refreshDefaultBrowser()
    launchTitles = { since: options.since, titles: snapshotTitles() }
    if (Date.now() < flashesHandledAt) return false
  }
  const found = findSummonedWindow({
    since: options.since,
    titlesBefore: launchTitles.titles,
    flashesAfter: Math.max(options.since, flashesHandledAt),
    skip: (h) => {
      const pid = wm.getWindowPid(h)
      return options.belongs(pid, pathOf(pid))
    },
    pathOf: (pid) => pathOf(pid),
    foreground: false
  })
  if (!found || !wm.setTopmost(found.hwnd, true)) return false
  const opened = openPanel({
    host: 'curtain',
    title: options.store,
    store: options.store,
    candidates: () => wm.listAppWindows(true).filter((w) => w.pid !== process.pid && options.belongs(w.pid, pathOf(w.pid))),
    // (Seulement les fenêtres du launcher qui arrivent APRÈS : celles d'avant restent derrière l'écran de chargement)
    onlyNewWindows: true,
    prefer: 'large',
    initial: found.hwnd,
    covered: false,
    canClose: true,
    canDetach: false,
    closeWhenGone: false,
    closeWindowsOnDismiss: false,
    waitFirst: 5_000,
    waitNext: 3_000
  })
  if (!opened || !session || !summon(session, found.hwnd, found.why === 'page' ? 'page' : 'lancement')) {
    wm.setTopmost(found.hwnd, false)
    closeLauncherPanel(true, false, false)
    return false
  }
  return true
}

/** Un panneau est-il ouvert dans le hub ? (les notifications des magasins restent alors derrière, voir splashGuard.ts) */
export function isHubPanelOpen(): boolean {
  return session?.host === 'hub'
}

/** Où est la fenêtre du panneau (pixels réels de l'écran), ou null */
export function panelWindowRect(): wm.Rect | null {
  const current = session?.current
  return current && wm.windowExists(current.hwnd) ? wm.getWindowScreenRect(current.hwnd) : null
}

/** Cette fenêtre est-elle celle montrée dans le panneau ? (gameLauncher.ts ne doit pas la remettre derrière) */
export function isPanelWindow(hwnd: wm.Hwnd | null): boolean {
  return !!hwnd && !!session?.current && BigInt(session.current.hwnd) === BigInt(hwnd)
}

/**
 * La fenêtre que la manette peut piloter (voir panelGamepad.ts) : celle montrée dans le panneau, une fois le
 * rideau levé, et seulement quand le joueur est dans Gamer Room (jamais s'il est allé dans un autre programme).
 */
export function getPanelTarget(): { hwnd: wm.Hwnd; canClose: boolean; summoned: boolean; borrowed: boolean; store: string } | null {
  const s = session
  if (!s || !s.current || s.covered || !inGamerRoom(s)) return null
  const h = BigInt(s.current.hwnd)
  // (`borrowed` reste vrai pendant le fondu du retour au launcher, quand la fenêtre n'est déjà plus « appelée »)
  return { hwnd: s.current.hwnd, canClose: s.canClose, summoned: s.summoned.has(h), borrowed: s.borrowed.has(h), store: s.store }
}

/** Envoie l'état de la manette du panneau à l'interface qui l'affiche (hub ou rideau). null = rien à afficher. */
export function sendPanelPadState(state: PanelPadState | null): void {
  const s = session
  if (!s) return
  if (s.host === 'hub') sendToHub(IPC.launcherPanelPad, state)
  else sendToCurtain(IPC.launcherPanelPad, state)
}

/**
 * Pour le robot testeur (testBridge.ts) : où en est le panneau. `montree` : une fenêtre d'un autre programme
 * est à l'écran, dans le panneau (pas en train de se préparer derrière). `vitrine` : le joueur voit le panneau
 * (sinon seul le bouton cliqué « respire ») ; `photo` : la vitrine montre la photo de la fenêtre `hwnd`.
 * `fenetres` : toutes les fenêtres du programme que le panneau connaît, montrées ou non (celles qui se préparent
 * cachées derrière le hub comprises), pour voir ce qu'un magasin ouvre en démarrant. Le titre d'une fenêtre
 * EMPRUNTÉE (navigateur…) n'est jamais donné : il peut dire quelque chose de privé. `partie` : la seule partie de la
 * fenêtre que le joueur voit (la boîte « Installer » d'Epic), sinon null ; `annuler` : le milieu de son « Annuler ».
 */
export function describePanel(): {
  titre: string
  magasin: string
  hote: 'hub' | 'curtain'
  montree: boolean
  vitrine: boolean
  photo: boolean
  hwnd: string | null
  fenetre: string | null
  place: number[] | null
  partie: number[] | null
  annuler: number[] | null
  appelee: boolean
  redemarre: boolean
  fenetres: { hwnd: string; titre: string; taille: number[] }[]
} | null {
  const s = session
  if (!s) return null
  const rect = s.current && wm.windowExists(s.current.hwnd) ? wm.getWindowScreenRect(s.current.hwnd) : null
  const borrowed = (hwnd: wm.Hwnd): boolean => s.borrowed.has(BigInt(hwnd))
  let windows: { hwnd: string; titre: string; taille: number[] }[] = []
  try {
    windows = s.candidates().map((w) => ({
      hwnd: String(w.hwnd),
      titre: borrowed(w.hwnd) ? '(fenêtre empruntée)' : w.title, // pas-a-traduire
      taille: [w.rect.right - w.rect.left, w.rect.bottom - w.rect.top]
    }))
  } catch {
    // (fenêtre fermée pendant la lecture : la prochaine fois)
  }
  return {
    titre: s.title,
    magasin: s.store,
    hote: s.host,
    montree: !!s.current && !s.covered,
    vitrine: s.ready,
    photo: !!s.snapshot,
    hwnd: s.current ? String(s.current.hwnd) : null,
    fenetre: s.current ? (borrowed(s.current.hwnd) ? '(fenêtre empruntée)' : s.current.title) : null, // pas-a-traduire
    place: rect ? [rect.left, rect.top, rect.right, rect.bottom] : null,
    partie: rect && s.current && s.box?.hwnd === BigInt(s.current.hwnd)
      ? [rect.left + s.box.area.left, rect.top + s.box.area.top, rect.left + s.box.area.right, rect.top + s.box.area.bottom]
      : null,
    annuler: rect && s.box?.cancel ? [rect.left + s.box.cancel.x, rect.top + s.box.cancel.y] : null,
    appelee: !!s.current && s.summoned.has(BigInt(s.current.hwnd)),
    redemarre: s.restartingSince !== 0,
    fenetres: windows
  }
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
  if (!hostWindow) return false
  closeLauncherPanel(true, false, false) // un seul panneau à la fois

  const now = Date.now()
  const s: PanelSession = {
    ...request,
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
    lastAppearance: now,
    firstRects: new Map(),
    coveredSince: now,
    recovering: false,
    revealing: false,
    helperSeen: false,
    ready: !request.covered,
    snapshot: null,
    installStarted: false,
    topmost: null,
    retopped: new Set(),
    curtainLowered: false,
    curtainWasTopmost: false,
    hubTopmost: false,
    programPids: new Set(),
    programExes: new Set(),
    openedAt: now,
    summoned: new Set(),
    placements: new Map(),
    beforeSummon: null,
    dismissed: new Set(),
    flashesAfter: now,
    borrowed: new Set(),
    wasInside: true,
    gone: null,
    restartingSince: 0,
    processesCheckedAt: 0,
    crossClickAt: 0,
    box: null,
    boxGoneAt: 0,
    boxBusy: false,
    shrunk: null,
    noShrink: false,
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
  void refreshDefaultBrowser() // (pour reconnaître une page que le launcher ouvrirait dans le navigateur)
  // Hub : « toujours au-dessus » tout de suite. Les fenêtres du launcher s'ouvrent et se préparent DERRIÈRE
  // lui, sans jamais passer devant (le panneau affiche son attente), puis apparaissent en fondu (revealWindow)
  keepHubAboveProgram(s)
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
  // Hub : la vitrine va se rétracter dans son bouton. Elle reçoit d'abord la PHOTO de la fenêtre, et la fenêtre ne
  // s'en va qu'une fois la photo affichée dessous : on voit Steam se rétracter, pas un cadre vide et sombre.
  const shown = s.host === 'hub' && behind && !s.covered && !s.revealing && !!s.current && wm.isWindowShown(s.current.hwnd)
  // (Boîte d'Epic annulée : elle n'est déjà plus à l'écran, on garde la photo prise à l'ouverture)
  const boxAnswered = s.boxGoneAt !== 0 && !!s.box
  const photo = !shown ? null : boxAnswered ? s.snapshot : snapshotOf(s, s.current!.hwnd)
  if (photo) {
    s.snapshot = photo
    // (Montrée comme « cachée » : la vitrine remet sa bande de titre. Mais pour la suite, la fenêtre est toujours
    // là, devant : finishClose doit pouvoir cliquer sur « Annuler » d'Epic, voir canCancelEpic)
    s.covered = true
    sendState(s)
    s.covered = false
    setTimeout(() => finishClose(s, behind, refocusHost, true), PHOTO_PAINT_MS)
  } else finishClose(s, behind, refocusHost, false)
}

/** Temps laissé au hub pour afficher la photo de la fenêtre avant qu'elle s'en aille (ms) */
const PHOTO_PAINT_MS = 90

/** La suite de closeLauncherPanel : on range les fenêtres et le panneau disparaît. */
function finishClose(s: PanelSession, behind: boolean, refocusHost: boolean, photo: boolean): void {
  flashesHandledAt = Date.now() + AFTER_LEAVING_MS
  destroyPanelKeyboard() // (le clavier virtuel de la manette, s'il était ouvert)
  for (const h of s.borrowed) forgetFlash(h)
  hidePanelMask(photo)
  if (!s.hostWindow.isDestroyed()) s.hostWindow.removeListener('close', s.onHostClose)
  // Le hub n'est plus « toujours au-dessus » (il reste devant les fenêtres normales : rien ne passe devant lui)
  if (s.hubTopmost && !s.hostWindow.isDestroyed()) wm.setTopmost(hostHwnd(s), false)
  s.hubTopmost = false
  // Epic avec sa boîte « Installer » ouverte refuse de se fermer : on clique d'abord sur son « Annuler », EN
  // CACHETTE (voir cancelEpicDialogs). Sa fenêtre est rangée et fermée ensuite.
  const epic = behind && s.closeWindowsOnDismiss && canCancelEpic(s) && !!findEpicCancel(s.current!.hwnd)
  const pending: (() => void)[] = []
  const later = (action: () => void): void => {
    if (epic) pending.push(action)
    else action()
  }
  if (epic) {
    epicCleanup = cancelEpicDialogs(s.current!.hwnd)
      .then(() => {
        for (const action of pending) action()
        // (Le clic a donné la main à Epic : Gamer Room la reprend)
        if (refocusHost && s.host === 'hub' && getHub() && !session) bringHubToFront()
      })
      .catch((error) => console.error("[launcher-panel] Erreur en rangeant la fenêtre d'Epic", error))
      .finally(() => {
        epicCleanup = null
      })
  }
  if (s.current) {
    const hwnd = s.current.hwnd
    later(() => releaseWindow(s, hwnd, behind))
  }
  // Écran de chargement : le rideau avait été rangé sous la fenêtre (voir keepCurrentAboveCurtain), il redevient
  // « toujours au-dessus » comme avant (bouclier du lancement : les launchers restent derrière lui)
  if (s.host === 'curtain' && s.curtainLowered && s.curtainWasTopmost) setCurtainTopmost(true)
  // Les fenêtres ouvertes pour l'occasion sont fermées (pas avec « Ouvrir à part » : `behind` = false)
  if (behind && s.closeWindowsOnDismiss) {
    for (const h of new Set([...s.appeared, ...s.shown])) {
      if (s.borrowed.has(h)) continue // (empruntée : rendue plus bas, jamais fermée)
      later(() => {
        if (!wm.isWindowShown(h)) return
        // (Un installateur continue tout seul, derrière Gamer Room : le fermer annulerait l'installation)
        if (isInstallerWindow(h)) {
          console.log(`[launcher-panel] Installateur laissé ouvert (derrière) : "${wm.getWindowInfo(h).title}"`)
          if (s.current && BigInt(s.current.hwnd) !== h) wm.sendToBack(h)
          return
        }
        console.log(`[launcher-panel] Fenêtre du panneau fermée : "${wm.getWindowInfo(h).title}"`)
        wm.requestCloseWindow(h)
        setTimeout(() => minimizeIfStillOpen(h), CLOSE_CHECK_MS)
      })
    }
  }
  // Les fenêtres empruntées (navigateur du joueur…) retrouvent leur place, derrière Gamer Room
  for (const h of [...s.placements.keys()]) {
    if (s.current && BigInt(s.current.hwnd) === h) continue // (celle montrée : rendue juste au-dessus)
    releaseWindow(s, h, true)
  }
  console.log('[launcher-panel] Panneau fermé')
  // (Un autre panneau a pu s'ouvrir sur le même écran pendant l'affichage de la photo : on n'y touche pas)
  if (session && session.host === s.host) return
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
    const own = s.candidates().filter((w) => !isLauncherSplash(s, w))
    for (const w of own) {
      s.programPids.add(w.pid)
      const path = pathOf(w.pid)
      if (path) s.programExes.add(path.toLowerCase())
    }
    // 0. Le programme montré a-t-il APPELÉ la fenêtre d'un autre programme (page de connexion dans le navigateur…) ?
    //    Elle est empruntée et compte comme une de ses fenêtres. Et le retour, quand le launcher reprend la main.
    if (!s.noSummons) watchSummons(s, own)
    const windows = withSummoned(s, own)
    rememberAppearances(s, windows)

    // 0 bis. La fenêtre appelée s'est fermée (ou a été réduite) : retour au launcher
    if (s.current && s.summoned.has(BigInt(s.current.hwnd)) && (!wm.isWindowShown(s.current.hwnd) || wm.isMinimized(s.current.hwnd))) {
      console.log("[launcher-panel] La fenêtre appelée s'est fermée : retour au launcher")
      leaveSummoned(s, null, false)
    }

    // 1. La fenêtre montrée s'est fermée ou CACHÉE (Steam cache « Installer » après le clic)
    if (s.current && !wm.isWindowShown(s.current.hwnd)) {
      console.log(`[launcher-panel] Fenêtre "${s.current.title}" fermée (ou cachée)`)
      // Fermée par SA croix (clic dans son coin en haut à droite juste avant) : le joueur annule. Même
      // fermeture que B / Échap, tout de suite, sans écran de chargement (rien d'autre ne viendra).
      const closedByCross = Date.now() - s.crossClickAt < CROSS_CLICK_MS
      // Une autre fenêtre du programme vient d'arriver : elle remplace celle-ci (voir HANDOFF_MS), on l'attend
      const shownHwnd = BigInt(s.current.hwnd)
      const replaced = windows.some(
        (w) => BigInt(w.hwnd) !== shownHwnd && Date.now() - (s.firstSeen.get(BigInt(w.hwnd)) ?? 0) < HANDOFF_MS
      )
      if (replaced && s.closeWhenGone && !closedByCross) {
        console.log('[launcher-panel] Une nouvelle fenêtre la remplace : le panneau la suit')
      }
      if ((s.closeWhenGone && !replaced) || closedByCross) {
        if (closedByCross) console.log('[launcher-panel] Fermée par sa croix : panneau fermé')
        s.current = null // (déjà fermée : rien à rendre)
        return closeLauncherPanel(true)
      }
      if (s.host === 'curtain' && wm.windowExists(s.current.hwnd)) wm.setTopmost(s.current.hwnd, false)
      // (Son programme : s'il s'arrête lui aussi, le launcher redémarre sûrement, voir storeIsRestarting)
      s.gone = { pid: s.current.pid, exe: (pathOf(s.current.pid) ?? '').toLowerCase(), at: Date.now() }
      s.current = null
      s.expected = null
      s.waitingSince = Date.now()
      // (La GRANDE fenêtre d'un launcher qui se ferme toute seule, ce n'est pas normal : il redémarre peut-être pour
      //  se mettre à jour. On lui laisse le temps de s'arrêter, voir storeIsRestarting.)
      s.waitLimit = s.prefer === 'large' ? Math.max(s.waitNext, MAIN_WINDOW_GONE_MS) : s.waitNext
      sendState(s)
      // Hub : jamais de cadre vide pendant qu'on attend la suite (le CLUF, ou le début du téléchargement).
      // Le rideau couvre l'écran en fondu ; il se lève sur la fenêtre suivante, ou sur l'étagère.
      recover(s)
    }

    // 1 bis. Installation : téléchargement lancé et plus de fenêtre à remplir → retour à l'étagère
    // (Epic garde sa grande fenêtre : c'est sa boîte « Installer » qui a disparu)
    if (s.installStarted && (!s.current || (s.boxGoneAt && !s.box))) {
      console.log('[launcher-panel] Téléchargement lancé : panneau fermé')
      return closeLauncherPanel(true)
    }

    // 2. Une fenêtre plus récente à montrer ? (ex. le CLUF après « Installer »)
    const next = pickWindow(s, windows)
    const changing = !!next && BigInt(next.hwnd) !== (s.current ? BigInt(s.current.hwnd) : null)
    // Un AUTRE programme prend le relais (Epic → Ubisoft Connect, qui ouvre son écran de chargement, puis sa
    // fenêtre, puis « Installation de For Honor ») : le rideau redescend d'abord, et ne se relève que sur la
    // dernière fenêtre, une fois tout calme. Le joueur ne voit pas les fenêtres intermédiaires défiler.
    if (changing && s.current && !s.covered && !sameProgram(s.current, next!)) {
      console.log(`[launcher-panel] Fenêtre ${labelOf(s, next!)} (autre programme) prend le relais : rideau baissé pendant le changement`)
      recover(s)
    }
    if (next && changing && s.slot && !s.recovering) {
      if (s.current) releaseWindow(s, s.current.hwnd, true)
      if (s.host === 'curtain') wm.setTopmost(next.hwnd, true) // (au-dessus de l'écran de chargement)
      console.log(`[launcher-panel] Fenêtre ${labelOf(s, next)} montrée dans Gamer Room`)
      s.gone = null
      if (s.restartingSince) s.restartingSince = 0
      fitInPanel(s, next.hwnd)
      s.shown.add(BigInt(next.hwnd))
      s.current = next
      s.expected = null
      s.lastChange = Date.now()
      s.lastShownAt = Date.now()
      sendState(s) // (le panneau prend la taille de la fenêtre, puis renvoie son emplacement)
      place(s)
    }

    // 3. Hub : les AUTRES fenêtres du programme restent derrière Gamer Room (sur le rideau, elles sont déjà
    //    derrière lui : il est « toujours au-dessus »)
    if (s.host === 'hub') keepOtherWindowsBehind(s, windows)
    // 3 bis. Ses boîtes de dialogue : au milieu de la fenêtre montrée, par-dessus elle
    keepDialogsOnCurrent(s, windows)

    // 4. La fenêtre montrée reste à sa place (certains programmes se recentrent tout seuls) et au-dessus
    if (s.current && s.expected) {
      const now = wm.getWindowScreenRect(s.current.hwnd)
      // Elle a changé de taille (Epic / Battle.net qui se ré-agrandissent tout seuls…) : elle doit toujours
      // tenir dans le panneau, et le panneau prend sa nouvelle taille
      const resized =
        now.right - now.left !== s.expected.right - s.expected.left ||
        now.bottom - now.top !== s.expected.bottom - s.expected.top
      if (resized) {
        fitInPanel(s, s.current.hwnd)
        sendState(s)
      }
      if (resized || now.left !== s.expected.left || now.top !== s.expected.top) {
        place(s)
        s.lastChange = Date.now()
      }
    }
    keepHubAboveProgram(s)
    keepCurrentAboveHost(s)
    keepCurrentAboveCurtain(s)
    watchEpicBox(s, windows)
    dressWindow(s) // (après : le masque se range juste au-dessus de la fenêtre, là où elle est maintenant)
    updateEscapeShortcut(s)

    // 5. Tout est en place et ne bouge plus : le rideau se lève (fondu), on découvre le panneau prêt
    //    (Magasin qui démarre, voir storeStarting : c'est peut-être une fenêtre de passage, voir quietNeeded.
    //    Seulement pour la PREMIÈRE apparition : ensuite le magasin est démarré.)
    const coveredLongEnough = Date.now() - s.coveredSince >= (s.minCoveredMs ?? 0)
    const quiet = quietNeeded(s)
    if (
      s.covered &&
      !s.recovering &&
      !s.revealing &&
      s.current &&
      coveredLongEnough &&
      Date.now() - quiet.since >= quiet.ms &&
      isWorthShowing(s, s.current)
    ) {
      console.log('[launcher-panel] Fenêtre prête : elle apparaît')
      void revealWindow(s)
    } else if (s.covered && !s.revealing && s.current && Date.now() - s.coveredSince > maxCoveredTime(s)) {
      // filet de sécurité : jamais d'attente à l'infini
      console.log(`[launcher-panel] Toujours rien de prêt après ${maxCoveredTime(s) / 1000} s : elle apparaît quand même`)
      void revealWindow(s)
    }

    // 6. Aucune fenêtre depuis trop longtemps : on referme le panneau… sauf si le launcher redémarre (mise à jour)
    if (!s.current && storeIsRestarting(s)) s.waitingSince = Date.now()
    if (!s.current && Date.now() - s.waitingSince > s.waitLimit) {
      console.log('[launcher-panel] Plus de fenêtre à montrer : panneau fermé')
      closeLauncherPanel(true)
      if (s.installGameId && !s.installStarted && s.lastShownAt) watchLateWindow(s)
    }
  } catch (error) {
    console.error('[launcher-panel] Erreur', error)
  }
}

/**
 * Hub : le rideau redescend (fondu) pendant qu'on attend la fenêtre suivante, ou qu'un autre programme prend
 * le relais. On ne change de fenêtre qu'une fois l'écran couvert (`recovering`), sinon le changement se verrait
 * pendant le fondu.
 */
function recover(s: PanelSession): void {
  if (s.host !== 'hub' || s.covered) return
  s.covered = true
  s.coveredSince = Date.now()
  s.recovering = true
  s.snapshot = null // (la photo de la fenêtre d'avant n'a plus rien à faire là)
  const shown = s.current
  sendState(s) // (le panneau remontre son attente, sous la fenêtre)
  void (async () => {
    // Le masque recouvre d'abord la fenêtre (fondu), puis elle passe derrière le hub : rien ne disparaît d'un coup
    if (shown && wm.isWindowShown(shown.hwnd)) {
      await coverPanelWindow()
      if (session === s && wm.windowExists(shown.hwnd)) wm.setTopmost(shown.hwnd, false)
      if (s.topmost === BigInt(shown.hwnd)) s.topmost = null
    }
    hidePanelMask()
    s.recovering = false
  })()
}

/**
 * Hub : la fenêtre, prête et cachée derrière le hub, apparaît dans le panneau, sans rien de brusque :
 *  1. le masque se pose par-dessus le panneau, son milieu PLEIN, de la couleur du cadre vide (fondu) ;
 *  2. la fenêtre passe devant le hub, juste SOUS le masque (encore invisible) ;
 *  3. le milieu du masque s'efface en fondu : la fenêtre apparaît.
 */
async function revealWindow(s: PanelSession): Promise<void> {
  if (!s.current || s.revealing) return
  s.revealing = true
  try {
    const target = s.current
    // Première fenêtre : la vitrine naît du bouton cliqué (elle était invisible jusqu'ici), puis la fenêtre y apparaît
    if (!s.ready) {
      // Elle en naît avec la PHOTO de la fenêtre dedans : on voit déjà Steam pendant qu'elle grandit
      s.snapshot = snapshotOf(s, target.hwnd)
      s.ready = true
      sendState(s)
      await wait(CARD_GROW_MS)
      if (session !== s || s.current !== target) return
      if (s.snapshot) {
        // La vraie fenêtre se pose pile sur sa photo : rien ne change à l'écran. Le masque d'abord (sa bande
        // remplace celle de la vitrine, au même endroit), puis la fenêtre passe devant le hub, sous lui.
        showPanelMask(maskTargetOf(s, target), hostHwnd(s))
        await wait(MASK_APPEAR_MS)
        if (session !== s || s.current !== target || !wm.isWindowShown(target.hwnd)) return
        raiseUnderMask(target.hwnd)
        s.topmost = wm.isTopmost(target.hwnd) ? BigInt(target.hwnd) : null
        s.covered = false
        sendState(s)
        return
      }
    }
    await showPanelMaskCovering(maskTargetOf(s, target), hostHwnd(s))
    if (session !== s || s.current !== target || !wm.isWindowShown(target.hwnd)) return
    raiseUnderMask(target.hwnd)
    s.topmost = wm.isTopmost(target.hwnd) ? BigInt(target.hwnd) : null
    s.covered = false
    sendState(s)
    await uncoverPanelWindow()
  } catch (error) {
    console.error("[launcher-panel] Erreur pendant l'apparition de la fenêtre", error)
    s.covered = false
  } finally {
    s.revealing = false
  }
}

/** Temps pour que la vitrine finisse de naître de son bouton (morph.ts) avant d'y faire apparaître la fenêtre (ms) */
const CARD_GROW_MS = 420
/** Fondu d'apparition du masque (PanelMask.tsx), avec un peu de marge (ms) */
const MASK_APPEAR_MS = 240

/**
 * Photo du contenu de la fenêtre (sous sa barre de titre : là où on la voit dans le trou du masque), à afficher
 * dans la vitrine. Windows demande à la fenêtre de se dessiner dans l'image (wm.captureWindow) : ça marche même
 * cachée derrière le hub. null si la photo est impossible (la vitrine montre alors son cadre vide).
 */
function snapshotOf(s: PanelSession, hwnd: wm.Hwnd): PanelSnapshot | null {
  try {
    const rect = wm.getWindowScreenRect(hwnd)
    const hole = maskHole(hwnd, boxAreaOf(s, hwnd))
    const image = wm.captureWindow(hwnd)
    if (!image) return null
    // (Les pixels arrivent sans transparence remplie : on les rend tous opaques)
    for (let i = 3; i < image.pixels.length; i += 4) image.pixels[i] = 255
    const crop = { x: hole.left - rect.left, y: hole.top - rect.top, width: hole.right - hole.left, height: hole.bottom - hole.top }
    if (crop.x < 0 || crop.y < 0 || crop.width <= 0 || crop.height <= 0) return null
    if (crop.x + crop.width > image.width || crop.y + crop.height > image.height) return null
    const photo = nativeImage.createFromBitmap(image.pixels, { width: image.width, height: image.height }).crop(crop)
    if (photo.isEmpty() || looksBlank(image, crop)) return null
    return { url: `data:image/jpeg;base64,${photo.toJPEG(92).toString('base64')}`, ...crop }
  } catch (error) {
    console.warn('[launcher-panel] Photo de la fenêtre impossible', error)
    return null
  }
}

/** Photo toute d'une couleur (fenêtre qui ne sait pas se dessiner dans une image : tout noir) ? */
function looksBlank(image: { width: number; pixels: Buffer }, crop: { x: number; y: number; width: number; height: number }): boolean {
  const at = (x: number, y: number): number => image.pixels.readUInt32LE(((crop.y + y) * image.width + crop.x + x) * 4)
  const first = at(0, 0)
  for (let y = 0; y < crop.height; y += 17) {
    for (let x = 0; x < crop.width; x += 13) if (at(x, y) !== first) return false
  }
  return true
}

/** Les deux fenêtres sont-elles du même programme (même .exe) ? */
function sameProgram(a: wm.WindowInfo, b: wm.WindowInfo): boolean {
  if (a.pid === b.pid) return true
  const pathA = pathOf(a.pid)
  return !!pathA && pathA.toLowerCase() === (pathOf(b.pid) ?? '').toLowerCase()
}

/**
 * Installation : cette fenêtre est-elle celle d'un programme appelé par le magasin (Ubisoft Connect…, voir
 * installWindowsOf), et pas du magasin lui-même ?
 */
function isHelperWindow(s: PanelSession, w: wm.WindowInfo): boolean {
  return !!s.installGameId && !isWindowExeOfStore(s.store, pathOf(w.pid))
}

/**
 * Le titre de la fenêtre contient-il le nom du jeu ? (« Installation de For Honor en cours » pour For Honor.)
 * On compare sans majuscules, accents, ™, ponctuation ni espaces : « FOR HONOR™ » = « For Honor ».
 */
function titleNamesGame(s: PanelSession, w: wm.WindowInfo): boolean {
  const simple = (text: string): string =>
    text
      .normalize('NFD')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
  const game = simple(s.game?.name ?? '')
  return game.length >= 3 && simple(w.title).includes(game)
}

/**
 * La fenêtre vaut-elle la peine d'être montrée (le rideau se lève dessus) ?
 *  - Epic, pour une installation : seulement avec sa boîte « Installer » (repérée sur une photo, voir
 *    epicCancelButton.ts). Sans elle, c'est sa page qui se charge… ou un jeu qu'Epic confie au launcher de
 *    son éditeur (For Honor → Ubisoft Connect) : le joueur ne doit pas voir Epic passer.
 *  - Le launcher d'un éditeur (Ubisoft Connect) : seulement sa fenêtre qui porte le NOM DU JEU. Avant elle,
 *    il montre son écran de chargement puis sa fenêtre principale (la même taille et le même genre de fenêtre
 *    que la bonne : seul le titre les distingue, et ça marche dans toutes les langues).
 * Les autres cas (Steam, Battle.net, Riot, jeux Epic normaux) ne changent pas : aucune attente en plus.
 * Filet de sécurité : le rideau se lève quand même au bout de MAX_COVERED_MS (HELPER_MAX_COVERED_MS).
 */
function isWorthShowing(s: PanelSession, w: wm.WindowInfo): boolean {
  if (s.summoned.has(BigInt(w.hwnd))) return true // (appelée par le launcher : le joueur doit la voir)
  if (isHelperWindow(s, w)) return titleNamesGame(s, w)
  // Steam (installation par une PETITE fenêtre à part, `prefer: 'small'`) : sa grande fenêtre n'est pas celle qu'on
  // attend. Steam fermé au clic l'ouvre en démarrant, parfois quelques secondes avant « Installer » : elle était
  // montrée, puis remplacée par la petite (deux fenêtres de tailles différentes à la suite). Elle n'est montrée que
  // si rien d'autre ne vient (Steam y affiche une erreur, sa page…).
  if (s.installGameId && s.prefer === 'small' && !isDialogSized(s, w)) return Date.now() - s.lastChange >= BIG_WINDOW_WAIT_MS
  // Un écran d'accueil (Riot : 1300 × 600, sans barre de titre, 2 à 3 s, puis sa vraie fenêtre d'une autre taille) :
  // il n'est montré que s'il reste. (Les « toujours au-dessus » sont déjà écartés, voir isLauncherSplash.)
  if (s.installGameId && s.prefer === 'large' && s.store !== 'Epic Games' && wm.isFramelessWindow(w)) {
    return Date.now() - Math.max(s.lastChange, s.lastAppearance) >= FRAMELESS_WAIT_MS
  }
  if (!s.installGameId || s.store !== 'Epic Games') return true
  // Sa boîte « Installer » est là, et ne bouge plus (elle s'ouvre avec une petite animation) : montrée tout de suite
  if (s.box) return Date.now() - s.box.since >= BOX_STILL_MS
  // Elle vient de disparaître (le joueur a répondu) : le téléchargement va commencer, ou une autre boîte arriver.
  // Sa grande fenêtre n'est montrée que si rien ne vient (Epic y affiche peut-être autre chose).
  if (s.boxGoneAt) return Date.now() - s.boxGoneAt >= BOX_GONE_WAIT_MS
  if (findEpicCancel(w.hwnd)) return true
  // Pas de boîte « Installer », mais Epic attend le JOUEUR (se connecter, accepter quelque chose, une erreur…) :
  // sa fenêtre ne bouge plus et aucun autre programme n'a pris le relais. On la montre, au lieu de la laisser
  // cachée derrière le hub jusqu'au filet de sécurité (15 s : le joueur allait la chercher derrière).
  // (Gamer Room ne lit pas le contenu de la fenêtre : seulement ces signes, comme pour les lancements bloqués)
  const wait = s.storeStarting && !s.ready ? WAITS_FOR_PLAYER_STARTING_MS : WAITS_FOR_PLAYER_MS
  return !s.helperSeen && Date.now() - s.lastChange >= wait
}

/** Fenêtre du magasin immobile depuis ce temps, sans boîte « Installer » : elle attend le joueur (ms) */
const WAITS_FOR_PLAYER_MS = 4_000
/** Pareil quand Epic était fermé : il lui faut plus de temps pour démarrer et ouvrir sa boîte */
const WAITS_FOR_PLAYER_STARTING_MS = 9_000
/** Un écran d'accueil n'est montré qu'immobile depuis ce temps (ms) : c'était la vraie fenêtre, après tout */
const FRAMELESS_WAIT_MS = 6_000
/** La boîte « Installer » d'Epic est montrée une fois immobile depuis ce temps (ms) */
const BOX_STILL_MS = 250
/** Epic : la boîte a disparu, et rien ne vient depuis ce temps : sa grande fenêtre est montrée (ms) */
const BOX_GONE_WAIT_MS = 6_000
/** Epic : la boîte a disparu, on laisse ce temps à la boîte suivante avant de fermer le panneau (ms) */
const BOX_NEXT_WAIT_MS = 1_800

/** Installation par une petite fenêtre : la GRANDE fenêtre du magasin n'est montrée qu'immobile depuis ce temps (ms) */
const BIG_WINDOW_WAIT_MS = 8_000

/**
 * La fenêtre a-t-elle la taille d'une boîte (moins de 900 × 800 points à 100 %) ? « Installer » de Steam : 540 × 480 ;
 * sa grande fenêtre : 1280 × 800 au moins. Mesurée à son ARRIVÉE (le panneau la rétrécit ensuite pour qu'elle tienne :
 * sur un petit écran, la grande fenêtre rétrécie aurait eu la taille d'une boîte). Pas « moins de la moitié de
 * l'écran » (isSmallWindow) : la grande fenêtre de Steam en fait 49 % sur un écran 1080p.
 */
function isDialogSized(s: PanelSession, w: wm.WindowInfo): boolean {
  return isDialogRect(s.firstRects.get(BigInt(w.hwnd)) ?? w.rect)
}

function isDialogRect(rect: wm.Rect): boolean {
  const scale = screen.getDisplayNearestPoint(screen.screenToDipPoint({ x: rect.left, y: rect.top })).scaleFactor || 1
  return (rect.right - rect.left) / scale < 900 && (rect.bottom - rect.top) / scale < 800
}

/**
 * Depuis quand rien ne doit avoir bougé pour montrer la fenêtre (`since` : dernier changement vu, `ms` : durée).
 *
 * Le magasin était fermé au clic (voir storeStarting) : il ouvre des fenêtres de passage (« Mise à jour »,
 * « Se connecter… »). Elles durent moins de STARTUP_SETTLE_MS : on attend ce temps-là… sauf si la fenêtre est déjà
 * CELLE QU'ON ATTEND (isAwaited), montrée presque tout de suite. Avant, on attendait 4 s dans tous les cas : « Installer »
 * de Steam était prêt au bout de 3 s et montré au bout de 7.
 */
function quietNeeded(s: PanelSession): { since: number; ms: number } {
  // Epic : sa boîte « Installer » est repérée, c'est elle qui compte (voir watchEpicBox)
  if (s.box && s.current && boxAreaOf(s, s.current.hwnd)) return { since: s.box.since, ms: BOX_STILL_MS }
  if (!s.storeStarting || s.ready || !s.current) return { since: s.lastChange, ms: SETTLE_MS }
  // (Petite fenêtre : celles qui arrivent après elle ne la remplacent plus, voir pickWindow. Elles ne comptent pas.)
  if (isAwaited(s, s.current)) {
    return s.prefer === 'small'
      ? { since: s.lastChange, ms: SETTLE_MS }
      : { since: Math.max(s.lastChange, s.lastAppearance), ms: MAIN_WINDOW_SETTLE_MS }
  }
  return { since: Math.max(s.lastChange, s.lastAppearance), ms: STARTUP_SETTLE_MS }
}

/**
 * Un magasin qui démarre : est-ce déjà la fenêtre qu'on attend, ou une fenêtre de passage ?
 *  - Steam (petite fenêtre à part) : une boîte dont le titre ne parle pas de Steam (« Installer »). Ses fenêtres de
 *    passage s'appellent toutes « Steam », ou « Se connecter à Steam », dans toutes les langues ;
 *  - les autres (leur grande fenêtre) : une grande fenêtre avec un cadre. Leurs fenêtres de passage sont petites
 *    (« Identifiant Battle.net ») ou des écrans d'accueil sans cadre (Riot). Epic : voir isWorthShowing.
 */
function isAwaited(s: PanelSession, w: wm.WindowInfo): boolean {
  if (s.prefer === 'small') return isDialogSized(s, w) && !w.title.toLowerCase().includes(s.store.toLowerCase())
  return !isDialogSized(s, w) && !wm.isFramelessWindow(w)
}

/** Magasin fermé au clic : une fenêtre qui est peut-être « de passage » n'est montrée qu'après ce calme (ms) */
const STARTUP_SETTLE_MS = 4_000
/** Magasin fermé au clic : sa grande fenêtre vient de s'ouvrir, elle charge encore sa page (ms) */
const MAIN_WINDOW_SETTLE_MS = 1_200

/** Un launcher d'éditeur qui démarre peut être long (Ubisoft Connect : ~10 s) : filet de sécurité plus long */
const HELPER_MAX_COVERED_MS = 30_000
/** Un magasin qui démarre (et se met peut-être à jour) aussi */
const STARTUP_MAX_COVERED_MS = 40_000
function maxCoveredTime(s: PanelSession): number {
  if (s.current && isHelperWindow(s, s.current)) return HELPER_MAX_COVERED_MS
  return s.storeStarting && !s.ready ? STARTUP_MAX_COVERED_MS : MAX_COVERED_MS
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
    // Le joueur change de programme exprès (Alt+Tab, touche Windows, clic sur un autre écran) : la fenêtre qui
    // prend la main ensuite n'a pas été « appelée » par le launcher (voir summonedWindows.ts)
    watchSwitchKeys()
    if (down && !s.mouseWasDown && !s.hostWindow.isDestroyed()) {
      const cursor = wm.getCursorPos()
      const screenRect = wm.getMonitorRectForWindow(hostHwnd(s))
      const onHostScreen =
        !screenRect || (cursor.x >= screenRect.left && cursor.x < screenRect.right && cursor.y >= screenRect.top && cursor.y < screenRect.bottom)
      if (!onHostScreen) noteLeavingGesture()
    }
    if (down && !s.mouseWasDown && s.current && wm.isWindowShown(s.current.hwnd)) {
      const cursor = wm.getCursorPos()
      const rect = wm.getWindowScreenRect(s.current.hwnd)
      const scale = screen.getDisplayNearestPoint(screen.screenToDipPoint(cursor)).scaleFactor || 1
      const box = boxAreaOf(s, s.current.hwnd) ? s.box : null
      if (box) {
        // La boîte d'Epic : sa croix ou son « Annuler » (le joueur annule), ou « Installer ». On regarde vite si elle
        // disparaît, pour ne pas laisser voir la bibliothèque d'Epic à sa place
        if (isBoxCancelClick(box, { x: cursor.x - rect.left, y: cursor.y - rect.top }, scale)) s.crossClickAt = Date.now()
        for (const delay of BOX_LOOKS_AFTER_CLICK) setTimeout(() => session === s && watchEpicBox(s), delay)
        s.mouseWasDown = down
        return
      }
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

// ---------------------------------------------------------------------------------------------------------
//  La boîte « Installer » d'Epic
// ---------------------------------------------------------------------------------------------------------

/** Après un clic dans la boîte d'Epic, on la regarde à ces moments-là (ms), en plus de la vérification normale */
const BOX_LOOKS_AFTER_CLICK = [80, 160, 240, 330, 430, 550, 700, 900, 1_100]

/** La partie de cette fenêtre à montrer (la boîte « Installer » d'Epic), ou null pour toute la fenêtre. */
function boxAreaOf(s: PanelSession, hwnd: wm.Hwnd): wm.Rect | null {
  return s.box && s.box.hwnd === BigInt(hwnd) ? s.box.area : null
}

/**
 * Epic : cherche sa boîte « Installer » sur une photo de sa grande fenêtre (epicInstallBox.ts). Tant qu'elle est là,
 * le masque ne montre qu'elle : le joueur ne voit pas la bibliothèque d'Epic derrière. Quand elle disparaît :
 *  - après un clic sur sa croix ou « Annuler » : le panneau se ferme, comme avec Steam ;
 *  - sinon (« Installer ») : le cadre se referme. Si une autre boîte vient, c'est elle qu'on montre ; si la page d'Epic
 *    est libre (plus rien d'ouvert par-dessus), l'installation est lancée : le panneau se ferme.
 * La photo est prise dans un autre fil : Epic qui démarre met parfois longtemps à répondre.
 */
function watchEpicBox(s: PanelSession, windows: wm.WindowInfo[] = []): void {
  if (!s.installGameId || s.store !== 'Epic Games' || s.host !== 'hub' || s.boxBusy || s.recovering) return
  const w = s.current
  if (!w || !isWindowExeOfStore(s.store, pathOf(w.pid)) || !wm.isWindowShown(w.hwnd)) {
    s.box = null
    return
  }
  if (s.box && s.box.hwnd !== BigInt(w.hwnd)) s.box = null
  // « Parcourir » : le choix du dossier est ouvert par-dessus, la boîte est toujours dessous
  if (windows.some((other) => isDialogOfCurrent(s, other))) return
  s.boxBusy = true
  void (async () => {
    try {
      let look = await lookForEpicBox(w.hwnd)
      // Plus là ? Une deuxième photo avant d'y croire (la première a pu tomber pendant qu'Epic se redessinait)
      if (!look.box && s.box) look = await lookForEpicBox(w.hwnd)
      if (session !== s || s.current !== w) return
      const { box } = look
      if (box) {
        const before = s.box?.area
        const moved =
          !before || before.left !== box.area.left || before.top !== box.area.top || before.right !== box.area.right || before.bottom !== box.area.bottom
        if (!before) {
          console.log(`[launcher-panel] Epic : boîte « Installer » repérée (${box.area.right - box.area.left}×${box.area.bottom - box.area.top}), on ne montre qu'elle`)
        }
        s.box = { hwnd: BigInt(w.hwnd), ...box, since: moved ? Date.now() : s.box!.since }
        s.boxGoneAt = 0
        if (shrinkAroundBox(s, w)) return
        if (moved) dressWindow(s)
        return
      }
      if (!s.box) {
        // La fenêtre rétrécie ne montre plus la boîte : sa taille lui est rendue (réponse donnée, ou boîte trop grande)
        if (s.shrunk && s.covered && !s.revealing && Date.now() - s.shrunk.at >= SHRINK_TRY_MS) {
          if (!s.boxGoneAt) s.noShrink = true
          giveSizeBack(s, w.hwnd)
          s.lastChange = Date.now()
          return
        }
        if (s.boxGoneAt && s.covered && look.free && Date.now() - s.boxGoneAt >= BOX_NEXT_WAIT_MS) {
          console.log('[launcher-panel] Epic : installation lancée, plus rien à répondre : panneau fermé')
          closeLauncherPanel(true)
        }
        return
      }
      // Pas encore montrée au joueur (une boîte d'avant, qu'Epic remplace par celle de ce jeu) : on continue d'attendre
      if (s.covered) {
        s.box = null
        return
      }
      s.boxGoneAt = Date.now()
      if (Date.now() - s.crossClickAt < CROSS_CLICK_MS) {
        console.log('[launcher-panel] Epic : boîte « Installer » annulée, panneau fermé')
        s.crossClickAt = 0
        closeLauncherPanel(true)
        return
      }
      console.log('[launcher-panel] Epic : la boîte « Installer » a disparu, on attend la suite')
      recover(s) // (le masque se referme d'abord avec le trou de la boîte, puis on oublie la boîte)
      s.box = null
    } catch (error) {
      console.error("[launcher-panel] Erreur en cherchant la boîte d'Epic", error)
    } finally {
      s.boxBusy = false
    }
  })()
}

/** Place laissée autour de la boîte d'Epic dans sa fenêtre rétrécie (pixels « à 100 % ») : sa barre de titre en haut */
const SHRINK_SIDE = 34
const SHRINK_TOP = 60
/** Fenêtre rétrécie : la boîte doit y réapparaître avant ce temps (ms) */
const SHRINK_TRY_MS = 1_300

/**
 * Epic : tant que rien n'est montré, sa grande fenêtre est rétrécie autour de sa boîte « Installer » (Epic la garde au
 * milieu). Le panneau a ainsi la taille de la boîte, comme pour Steam, au lieu d'un grand cadre sombre avec une petite
 * boîte au milieu. Sa taille lui est rendue en quittant le panneau (releaseWindow). Renvoie true si elle vient de changer.
 */
function shrinkAroundBox(s: PanelSession, w: wm.WindowInfo): boolean {
  if (!s.box || !s.covered || s.revealing || s.shrunk || s.noShrink) return false
  const rect = wm.getWindowScreenRect(w.hwnd)
  const scale = screen.getDisplayNearestPoint(screen.screenToDipPoint({ x: rect.left, y: rect.top })).scaleFactor || 1
  const { area } = s.box
  const width = area.right - area.left + Math.round(2 * SHRINK_SIDE * scale)
  const height = area.bottom - area.top + Math.round(2 * SHRINK_TOP * scale)
  if (width >= rect.right - rect.left || height >= rect.bottom - rect.top) return false
  s.shrunk = { hwnd: BigInt(w.hwnd), width: rect.right - rect.left, height: rect.bottom - rect.top, at: Date.now() }
  wm.resizeWindow(w.hwnd, width, height)
  s.box = null // (à retrouver dans la fenêtre rétrécie, où Epic la remet au milieu)
  s.lastChange = Date.now()
  for (const delay of BOX_LOOKS_AFTER_CLICK) setTimeout(() => session === s && watchEpicBox(s), delay)
  return true
}

/** Epic : sa fenêtre retrouve la taille qu'elle avait avant d'être rétrécie autour de sa boîte. */
function giveSizeBack(s: PanelSession, hwnd: wm.Hwnd): void {
  const before = s.shrunk
  if (!before || before.hwnd !== BigInt(hwnd)) return
  s.shrunk = null
  if (wm.windowExists(hwnd)) wm.resizeWindow(hwnd, before.width, before.height)
}

/** Une photo de la fenêtre d'Epic : sa boîte « Installer » (ou null), et si sa page est libre (voir isEpicPageFree). */
async function lookForEpicBox(
  hwnd: wm.Hwnd
): Promise<{ box: { area: wm.Rect; cancel: { x: number; y: number } | null } | null; free: boolean }> {
  const image = await wm.captureWindowInBackground(hwnd)
  if (!image || !wm.windowExists(hwnd)) return { box: null, free: false }
  const rect = wm.getWindowScreenRect(hwnd)
  const scale = screen.getDisplayNearestPoint(screen.screenToDipPoint({ x: rect.left, y: rect.top })).scaleFactor || 1
  const box = findEpicInstallBox(image, scale)
  return {
    box: box && { area: { left: box.left, top: box.top, right: box.right, bottom: box.bottom }, cancel: box.cancel },
    free: !box && isEpicPageFree(image, scale)
  }
}

/** Ce clic (depuis le coin de la fenêtre) est-il sur la croix de la boîte, ou sur son « Annuler » ? */
function isBoxCancelClick(box: NonNullable<PanelSession['box']>, at: { x: number; y: number }, scale: number): boolean {
  const { area, cancel } = box
  const onCross = at.x >= area.right - CROSS_ZONE_WIDTH * scale && at.x < area.right && at.y >= area.top && at.y < area.top + CROSS_ZONE_WIDTH * scale
  const onCancel = !!cancel && Math.abs(at.x - cancel.x) <= 50 * scale && Math.abs(at.y - cancel.y) <= 22 * scale
  return onCross || onCancel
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
      openPanel(request)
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
    s.lastAppearance = Date.now()
    if (!s.firstRects.has(h)) s.firstRects.set(h, w.rect)
    s.appeared.add(h)
    if (isHelperWindow(s, w)) s.helperSeen = true
    const look = `${w.rect.right - w.rect.left}×${w.rect.bottom - w.rect.top}${wm.isFramelessWindow(w) ? ', sans cadre' : ''}` // pas-a-traduire
    console.log(`[launcher-panel] Nouvelle fenêtre : "${w.title}" (${look})`)
  }
  // Une fenêtre « d'avant » qui a été cachée n'est plus « d'avant » : si elle revient, c'est pour nous
  for (const h of [...s.before]) if (!visible.has(h)) s.before.delete(h)
}

/**
 * Choisit la fenêtre à montrer :
 *  - la plus récente ; à égalité, la plus petite ou la plus grande (`prefer`). Steam ouvre « Installer » ET
 *    sa grande fenêtre au même moment : pour une installation, c'est la petite qu'on veut ;
 *  - une fois une fenêtre montrée, seule une fenêtre apparue APRÈS elle peut la remplacer (ex. le CLUF après
 *    « Installer »). La grande fenêtre de Steam, ouverte en même temps qu'« Installer », n'est jamais montrée ;
 *  - avant tout : la fenêtre d'un launcher d'éditeur qui porte le nom du jeu (« Installation de For Honor en
 *    cours », voir isWorthShowing). Ubisoft Connect l'ouvre parfois au même instant que sa grande fenêtre
 *    principale, qui était choisie (la plus grande) ; et elle ne doit pas être remplacée ensuite.
 */
/** Deux fenêtres apparues à moins de SAME_TIME_MS d'écart sont venues « en même temps » (voir pickWindow) */
const SAME_TIME_MS = 1_500

function pickWindow(s: PanelSession, windows: wm.WindowInfo[]): wm.WindowInfo | null {
  const area = (w: wm.WindowInfo): number => (w.rect.right - w.rect.left) * (w.rect.bottom - w.rect.top)
  const namesGame = (w: wm.WindowInfo): boolean => isHelperWindow(s, w) && titleNamesGame(s, w)
  const current = s.current ? BigInt(s.current.hwnd) : null
  // La fenêtre demandée (le launcher qui attend le joueur, une question) passe AVANT TOUT tant que rien n'a été
  // montré. Sans ça, une fenêtre plus grande du même lancement, déjà ouverte, lui était préférée (« en même temps »,
  // donc la plus grande) : la grande fenêtre de Steam, qui venait de démarrer, s'affichait dans le panneau avec le
  // launcher de Larian posé dessus. Une fois la fenêtre demandée montrée, celles qui étaient déjà là ne peuvent
  // plus la remplacer (elles ne sont pas « apparues après »).
  if (!s.lastShownAt && s.initial) {
    const asked = windows.find((w) => BigInt(w.hwnd) === BigInt(s.initial!))
    if (asked) return asked
  }
  // Steam (installation par une petite fenêtre) : une fois sa petite fenêtre prise, sa GRANDE fenêtre ne la remplace
  // plus jamais, même arrivée après elle (Steam fermé au clic : il ouvre sa grande fenêtre en démarrant, parfois
  // quelques secondes après « Installer »). Voir aussi isWorthShowing.
  const smallInstall = !!s.installGameId && s.prefer === 'small'
  const dialogTaken = smallInstall && [...s.shown].some((h) => {
    const rect = s.firstRects.get(h)
    return !!rect && isDialogRect(rect)
  })
  let best: { w: wm.WindowInfo; seen: number; game: boolean } | null = null
  for (const w of windows) {
    const h = BigInt(w.hwnd)
    const seen = s.firstSeen.get(h)
    if (seen === undefined) continue // (fenêtre « d'avant », ignorée)
    if (dialogTaken && h !== current && !isDialogSized(s, w)) continue
    // Boîte de dialogue de la fenêtre montrée (« Connectez-vous » d'Apple Music…) : elle ne la remplace pas, elle
    // s'affiche par-dessus, au milieu (keepDialogsOnCurrent)
    if (s.current && h !== current && isDialogOfCurrent(s, w)) continue
    if (s.lastShownAt && seen <= s.lastShownAt && h !== current) continue
    const game = namesGame(w)
    // (« En même temps » : à moins de SAME_TIME_MS. Steam ouvre « Installer » puis sa grande fenêtre un peu après,
    // parfois à la vérification suivante : la grande, « plus récente », était montrée à la place d'« Installer »)
    const sameTime = !!best && Math.abs(seen - best.seen) <= SAME_TIME_MS
    const better =
      !best ||
      (game && !best.game) ||
      (game === best.game &&
        (sameTime
          ? s.prefer === 'small' ? area(w) < area(best.w) : area(w) > area(best.w)
          : seen > best.seen))
    if (better) best = { w, seen, game }
  }
  return best?.w ?? null
}

/**
 * Cette fenêtre est-elle une boîte de dialogue de la fenêtre montrée ?
 *  - toujours : une fenêtre qu'elle « possède » (Windows la garde au-dessus d'elle) ;
 *  - applis du menu Musique (`dialogsOverCurrent`) : aussi une fenêtre PLUS PETITE du même programme, ouverte
 *    après elle, pendant qu'elle est toujours là. Apple Music ouvre « Connectez-vous » comme une fenêtre à part
 *    entière (même titre « Apple Music », sans propriétaire).
 */
function isDialogOfCurrent(s: PanelSession, w: wm.WindowInfo): boolean {
  if (!s.current || BigInt(w.hwnd) === BigInt(s.current.hwnd)) return false
  if (wm.isOwnedBy(w.hwnd, s.current.hwnd)) return true
  if (!s.dialogsOverCurrent || w.pid !== s.current.pid || !wm.isWindowShown(s.current.hwnd)) return false
  const area = (r: wm.Rect): number => (r.right - r.left) * (r.bottom - r.top)
  const seen = s.firstSeen.get(BigInt(w.hwnd)) ?? 0
  return seen > s.lastShownAt && area(wm.getWindowScreenRect(w.hwnd)) < area(wm.getWindowScreenRect(s.current.hwnd))
}

/** Boîtes de dialogue déjà centrées (on ne les recentre qu'une fois : le joueur peut ensuite les déplacer) */
const centeredDialogs = new Set<bigint>()

/**
 * Boîtes de dialogue de la fenêtre montrée (fenêtres qu'elle « possède », ex. « Connectez-vous à votre compte
 * Apple » d'Apple Music) : avant, le panneau les prenait pour la nouvelle fenêtre à montrer. Le panneau rétrécissait
 * à leur taille, et la grande fenêtre restait à moitié visible à côté, de travers. Maintenant la fenêtre montrée
 * reste dans le panneau, et sa boîte de dialogue se pose au milieu d'elle, par-dessus (comme dans Windows).
 */
function keepDialogsOnCurrent(s: PanelSession, windows: wm.WindowInfo[]): void {
  if (!s.current || s.covered) return
  const owner = s.current.hwnd
  const ownerRect = wm.getWindowScreenRect(owner)
  /** Pile des fenêtres (de la plus haute à la plus basse), lue seulement s'il y a une boîte de dialogue */
  let order: bigint[] | undefined
  for (const w of windows) {
    if (BigInt(w.hwnd) === BigInt(owner) || !isDialogOfCurrent(s, w)) continue
    const h = BigInt(w.hwnd)
    if (!centeredDialogs.has(h)) {
      if (centeredDialogs.size > 200) centeredDialogs.clear()
      centeredDialogs.add(h)
      const rect = wm.getWindowScreenRect(w.hwnd)
      const left = Math.round((ownerRect.left + ownerRect.right - (rect.right - rect.left)) / 2)
      const top = Math.round((ownerRect.top + ownerRect.bottom - (rect.bottom - rect.top)) / 2)
      console.log(`[launcher-panel] Boîte de dialogue "${w.title}" posée sur la fenêtre montrée`)
      wm.moveWindowOnTop(w.hwnd, left, top)
      s.lastChange = Date.now()
    }
    // Toujours au-dessus de la fenêtre montrée (et donc du hub et du cadre) tant qu'elle l'est. Une fenêtre à part
    // entière (pas « possédée ») repasse sous elle si on clique dans la fenêtre montrée : on la remonte.
    if (s.topmost !== null) {
      order ??= wm.listAllWindowHandles().map((x) => BigInt(x))
      const below = order.indexOf(h) > order.indexOf(BigInt(owner))
      if (below || !wm.isTopmost(w.hwnd)) wm.setTopmost(w.hwnd, true)
    }
  }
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
    if (s.current && isDialogOfCurrent(s, w)) continue // (ses boîtes de dialogue : keepDialogsOnCurrent)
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
  const current = s.current ? BigInt(s.current.hwnd) : null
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
  if (s.host !== 'curtain' || !s.current || !wm.windowExists(s.current.hwnd)) return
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
  // (Pas de fenêtre au premier plan, ex. juste après une fermeture : on ne change rien… sauf tant que la première
  //  fenêtre se prépare : le hub doit être au-dessus AVANT qu'elle arrive. La main est justement « à personne »
  //  à l'instant où le magasin la prend, et sa fenêtre se voyait alors nue jusqu'à la vérification suivante.)
  if (foreground === null) {
    if (s.covered && !s.ready && !s.hubTopmost) {
      wm.setTopmost(hostHwnd(s), true)
      s.hubTopmost = true
    }
    return
  }
  // Gamer Room garde le dessus aussi :
  //  - tant que la première fenêtre se prépare (cachée derrière le hub) : en l'ouvrant, Windows donne d'abord la
  //    main à un programme intermédiaire (explorer.exe pour une appli du menu Démarrer), puis à la nouvelle
  //    fenêtre. Le hub se rangeait derrière lui, et on voyait la fenêtre nue (Apple Music) AVANT le cadre ;
  //  - quand la fenêtre au premier plan est une de celles que le panneau attend (programme pas encore connu).
  const wanted =
    pid === process.pid ||
    s.programPids.has(pid) ||
    (s.covered && !s.ready) ||
    s.summoned.has(BigInt(foreground)) ||
    s.candidates().some((w) => BigInt(w.hwnd) === BigInt(foreground))
  if (wanted === s.hubTopmost) return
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
  const wanted = !!s && s.canClose && inGamerRoom(s)
  if (wanted === escapeRegistered) return
  if (wanted) escapeRegistered = globalShortcut.register('Escape', () => dismissLauncherPanel())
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
 */
function fitInPanel(s: PanelSession, hwnd: wm.Hwnd): void {
  const max = maxWindowSize(s)
  if (!max) return
  if (wm.isMaximized(hwnd)) {
    console.log('[launcher-panel] Fenêtre agrandie : remise en taille normale')
    wm.restoreWithoutFocus(hwnd)
  }
  const r = wm.getWindowScreenRect(hwnd)
  const width = r.right - r.left
  const height = r.bottom - r.top
  if (width <= max.width && height <= max.height) return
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
  dressWindow(s)
}

/**
 * Le masque habille la fenêtre montrée (bande du haut à la place de sa barre de titre, coins arrondis, voir
 * panelMask.ts), ou disparaît quand il n'y en a pas.
 */
function dressWindow(s: PanelSession): void {
  if (s.revealing || s.recovering) return // (revealWindow et recover s'en occupent)
  if (s.current && s.expected && !s.covered) showPanelMask(maskTargetOf(s, s.current))
  else hidePanelMask()
}

function maskTargetOf(s: PanelSession, w: wm.WindowInfo): MaskTarget {
  return { hwnd: w.hwnd, title: s.title, exePath: pathOf(w.pid), canClose: s.canClose, area: boxAreaOf(s, w.hwnd) }
}

/** La fenêtre quitte le panneau : plus « toujours au-dessus » (rideau), rangée derrière ou laissée devant. */
function releaseWindow(s: PanelSession, hwnd: wm.Hwnd, behind: boolean): void {
  const h = BigInt(hwnd)
  if (s.topmost === h) s.topmost = null
  const saved = s.placements.get(h)
  s.placements.delete(h)
  s.summoned.delete(h)
  if (!wm.isWindowShown(hwnd)) return giveSizeBack(s, hwnd)
  wm.setTopmost(hwnd, false) // (plus « toujours au-dessus » : ni sur le rideau, ni sur le hub)
  if (behind) wm.sendToBack(hwnd)
  giveSizeBack(s, hwnd) // (Epic, rétrécie autour de sa boîte : une fois derrière, ça ne se voit pas)
  if (!behind) wm.bringToFront(hwnd)
  // Fenêtre empruntée : une fois derrière Gamer Room, elle retrouve la place et la taille que le joueur lui avait
  // données (« Ouvrir à part » : elle reste devant, telle quelle)
  if (saved && behind) {
    console.log(`[launcher-panel] Fenêtre empruntée rendue (${exeLabel(wm.getWindowPid(hwnd))}), à sa place d'avant`)
    wm.restoreWindowPlacement(hwnd, saved)
  }
}

// ---------------------------------------------------------------------------------------------------------
//  Fenêtres appelées par le programme montré (voir summonedWindows.ts)
// ---------------------------------------------------------------------------------------------------------

/** Nom du .exe d'un programme, pour le journal (jamais le titre d'une fenêtre empruntée : c'est l'onglet du joueur) */
function exeLabel(pid: number): string {
  const path = pathOf(pid)
  return path ? path.slice(Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/')) + 1) : `programme ${pid}`
}

function labelOf(s: PanelSession, w: wm.WindowInfo): string {
  return s.borrowed.has(BigInt(w.hwnd)) ? `empruntée à ${exeLabel(w.pid)}` : `"${w.title}"`
}

/**
 * Regarde si le programme montré vient d'appeler la fenêtre d'un autre programme (elle est alors empruntée), et
 * si, pendant qu'on en montre une, le launcher a repris la main ou demande l'attention (on y revient).
 */
function watchSummons(s: PanelSession, own: wm.WindowInfo[]): void {
  const ownSet = new Set(own.map((w) => BigInt(w.hwnd)))
  const foreground = wm.getForegroundWindow()
  const fg = foreground !== null ? BigInt(foreground) : null
  // (Une fenêtre dont le joueur est revenu peut être rappelée plus tard, une fois qu'elle a perdu la main)
  for (const h of [...s.dismissed]) if (h !== fg) s.dismissed.delete(h)

  const current = s.current ? BigInt(s.current.hwnd) : null
  // Le joueur est « dans Gamer Room » : la main est à Gamer Room, à une fenêtre du programme montré, ou à personne
  const wasInside = s.wasInside
  s.wasInside =
    fg === null || fg === current || ownSet.has(fg) || s.summoned.has(fg) || wm.getWindowPid(foreground!) === process.pid
  if (current !== null && s.summoned.has(current)) {
    const back =
      own.find((w) => BigInt(w.hwnd) === fg) ?? own.find((w) => flashedSince(w.hwnd, Math.max(s.lastShownAt, s.flashesAfter)))
    if (back) {
      console.log(`[launcher-panel] ${s.store} a repris la main ("${back.title}") : retour à sa fenêtre`)
      leaveSummoned(s, back.hwnd, false)
    }
    return
  }
  // (Pas pendant un fondu, ni si le joueur est parti dans un autre programme : on ne lui prend pas ses fenêtres)
  if (s.recovering || s.revealing || !wasInside) return
  const found = findSummonedWindow({
    since: s.openedAt,
    flashesAfter: s.flashesAfter,
    skip: (h) => ownSet.has(h) || s.summoned.has(h) || s.dismissed.has(h),
    pathOf: (pid) => pathOf(pid),
    foreground: true
  })
  if (found && summon(s, found.hwnd, found.why)) s.wasInside = true
}

/** Après le retour d'une fenêtre appelée, ses clignotements ne comptent pas pendant ce temps (ms) */
const AFTER_LEAVING_MS = 2_500

/** Emprunte une fenêtre appelée : sa place est retenue, et elle compte comme la fenêtre la plus récente du panneau. */
function summon(s: PanelSession, hwnd: wm.Hwnd, why: 'main' | 'clignote' | 'attendue' | 'page' | 'lancement'): boolean {
  const h = BigInt(hwnd)
  const saved = wm.saveWindowPlacement(hwnd)
  if (!saved) return false
  if (!s.placements.has(h)) s.placements.set(h, saved)
  if (saved.minimized) wm.restoreWithoutFocus(hwnd)
  forgetFlash(hwnd) // (le joueur va la voir : un clignotement plus tard sera un NOUVEL appel)
  s.summoned.add(h)
  s.borrowed.add(h)
  s.firstSeen.set(h, Date.now())
  if (s.current && !s.summoned.has(BigInt(s.current.hwnd))) s.beforeSummon = BigInt(s.current.hwnd)
  s.lastChange = Date.now()
  const reason =
    why === 'main' ? 'elle a pris la main' // pas-a-traduire
    : why === 'clignote' ? "elle demande l'attention" // pas-a-traduire
    : why === 'attendue' ? 'page ouverte par Gamer Room' // pas-a-traduire
    : why === 'page' ? 'une page est arrivée dans le navigateur' // pas-a-traduire
    : 'pendant le lancement' // pas-a-traduire
  console.log(`[launcher-panel] Fenêtre de ${exeLabel(wm.getWindowPid(hwnd))} appelée par ${s.store} (${reason}) : empruntée pour le panneau`)
  return true
}

/** Les fenêtres du programme, plus les fenêtres empruntées encore affichées. */
function withSummoned(s: PanelSession, own: wm.WindowInfo[]): wm.WindowInfo[] {
  if (s.summoned.size === 0) return own
  const list = [...own]
  const current = s.current ? BigInt(s.current.hwnd) : null
  for (const h of [...s.summoned]) {
    if (own.some((w) => BigInt(w.hwnd) === h)) continue // (déjà dans la liste)
    if (!wm.isWindowShown(h) || wm.isMinimized(h)) {
      // (Fermée ou réduite par le joueur. Celle montrée : voir tick, étape 0 bis)
      if (h !== current) {
        s.summoned.delete(h)
        s.placements.delete(h)
      }
      continue
    }
    list.push(wm.getWindowInfo(h))
  }
  return list
}

/**
 * On quitte la fenêtre appelée qui est montrée. `backTo` : la fenêtre du launcher à remontrer (sinon celle d'avant).
 * `byPlayer` : le joueur l'a demandé (B, Échap, « Fermer ») ; s'il n'y a pas de launcher à remontrer, le panneau se ferme.
 */
function leaveSummoned(s: PanelSession, backTo: wm.Hwnd | null, byPlayer: boolean): void {
  const cur = s.current
  if (!cur) return
  const h = BigInt(cur.hwnd)
  s.summoned.delete(h)
  s.dismissed.add(h)
  // Une fenêtre qu'on range « demande » parfois encore l'attention un instant : ces clignotements-là ne sont pas
  // un nouvel appel (sinon elle revenait toute seule, juste après Échap)
  forgetFlash(cur.hwnd)
  s.flashesAfter = Date.now() + AFTER_LEAVING_MS
  const target = backTo !== null ? BigInt(backTo) : s.beforeSummon
  s.beforeSummon = null
  const targetShown = target !== null && wm.isWindowShown(target) && !wm.isMinimized(target)
  // « La plus récente » : c'est elle que pickWindow choisit, et le changement se fait en fondu (tick, étape 2)
  if (targetShown) s.firstSeen.set(target, Date.now())
  const stillShown = wm.isWindowShown(cur.hwnd) && !wm.isMinimized(cur.hwnd)
  // La fenêtre appelée a la main : Gamer Room la reprend (sinon il croirait que le joueur est parti dans le navigateur)
  const foreground = wm.getForegroundWindow()
  if (foreground !== null && BigInt(foreground) === h) {
    if (s.host === 'hub') bringHubToFront()
    else bringCurtainToFront()
  }
  if (stillShown && targetShown) return
  if (byPlayer && !targetShown) return closeLauncherPanel()
  // Plus de fenêtre appelée (fermée), ou pas de launcher à remontrer : on attend la suite
  if (stillShown) {
    void coverThenRelease(s, cur.hwnd)
  } else {
    s.placements.delete(h)
  }
  s.current = null
  s.expected = null
  s.waitingSince = Date.now()
  s.waitLimit = Math.max(s.waitNext, 3_000)
  sendState(s)
  if (!stillShown) recover(s)
}

/** Le masque recouvre la fenêtre (fondu), puis elle est rendue : rien ne disparaît d'un coup. */
async function coverThenRelease(s: PanelSession, hwnd: wm.Hwnd): Promise<void> {
  if (s.host === 'hub' && !s.covered) {
    s.covered = true
    s.coveredSince = Date.now()
    s.recovering = true
    sendState(s)
    await coverPanelWindow()
    hidePanelMask()
    s.recovering = false
  }
  releaseWindow(s, hwnd, true)
}

/** Voir setDismissGuard */
let dismissGuard: (() => boolean) | null = null

/**
 * Donne une fonction appelée AVANT de fermer : si elle renvoie vrai, elle a « consommé » la fermeture (elle a annulé
 * une question affichée sous la fenêtre, panelGamepad.ts) et le panneau reste ouvert.
 */
export function setDismissGuard(guard: () => boolean): void {
  dismissGuard = guard
}

/**
 * Le joueur ferme (B, Échap, « Fermer », clic à côté). Devant une fenêtre APPELÉE, on revient d'abord à la fenêtre
 * du launcher qui l'a appelée (elle est rendue, pas fermée) ; sinon le panneau se ferme.
 */
export function dismissLauncherPanel(): void {
  const s = session
  if (!s) return
  // Une question de Gamer Room est affichée (« Où sont tes mails ? ») : Échap l'annule, le panneau reste
  if (dismissGuard?.()) return
  if (s.current && s.summoned.has(BigInt(s.current.hwnd))) {
    console.log('[launcher-panel] Le joueur quitte la fenêtre appelée')
    return leaveSummoned(s, null, true)
  }
  closeLauncherPanel()
}

/** La grande fenêtre du launcher s'est fermée toute seule : temps laissé avant de fermer le panneau (ms) */
const MAIN_WINDOW_GONE_MS = 6_000
/** Combien de temps on attend au plus la nouvelle fenêtre d'un launcher qui redémarre (ms) */
const RESTART_MAX_MS = 5 * 60_000

/**
 * Le launcher est-il en train de REDÉMARRER (il se met à jour) ? Sa fenêtre vient de se fermer toute seule, son
 * programme s'est ARRÊTÉ, et un programme du même launcher tourne : le même .exe relancé, ou (hub) un programme qu'il
 * a démarré depuis l'ouverture du panneau (son outil de mise à jour).
 * Le panneau reste alors ouvert (« … redémarre ») jusqu'à sa nouvelle fenêtre, au lieu de se fermer au bout de 2 s
 * en laissant le joueur sans nouvelles. Rien de propre à un launcher : seulement ces signes.
 * Pas quand la fenêtre se ferme simplement (« Annuler », croix, « Installer » de Steam) : son programme continue.
 */
function storeIsRestarting(s: PanelSession): boolean {
  const gone = s.gone
  if (!gone || s.closeWhenGone || s.installStarted) return false
  const now = Date.now()
  if (now - gone.at > RESTART_MAX_MS) return false
  if (now - s.processesCheckedAt < 700) return s.restartingSince !== 0
  s.processesCheckedAt = now
  const processes = wm.snapshotProcesses()
  // Son programme tourne toujours : il a juste fermé sa fenêtre (« Annuler », « Installer » de Steam…)
  const stillRunning = processes.has(gone.pid) && (pathOfFresh(gone.pid) ?? '').toLowerCase() === gone.exe
  let restarting = false
  if (!stillRunning) {
    // Le même .exe relancé (nouveau numéro de programme) ?
    restarting = [...processes.keys()].some(
      (pid) => pid !== gone.pid && pid !== process.pid && !s.programPids.has(pid) && s.programExes.has((pathOfFresh(pid) ?? '').toLowerCase())
    )
    // Hub : ou un programme qu'il a démarré depuis l'ouverture du panneau (son outil de mise à jour) ? Pas pendant
    // un lancement : le programme démarré par le launcher, c'est le JEU.
    if (!restarting && s.host === 'hub') {
      for (const root of s.programPids) {
        const family = wm.getProcessTree(root, processes, s.openedAt)
        family.delete(root)
        if ([...family].some((pid) => !s.programPids.has(pid))) restarting = true
      }
    }
  }
  if (restarting && !s.restartingSince) {
    s.restartingSince = now
    console.log(`[launcher-panel] ${s.store} redémarre (mise à jour ?) : le panneau attend sa nouvelle fenêtre`)
    sendState(s)
  } else if (!restarting && s.restartingSince) {
    s.restartingSince = 0
    console.log(`[launcher-panel] ${s.store} ne redémarre plus`)
    sendState(s)
  }
  return restarting
}

/** Chemin du .exe d'un programme, relu à chaque fois (pathOf le garde en mémoire : faux si le numéro a été réutilisé). */
function pathOfFresh(pid: number): string | null {
  const path = wm.getProcessPath(pid)
  exeOf.set(pid, path)
  return path
}

/** « Installer » vient d'être cliqué : le rideau se met en place, le panneau va s'ouvrir */
let openingInstall = false
/** Epic : le panneau fermé est en train de cliquer sur « Annuler » puis de fermer sa fenêtre (null = fini) */
let epicCleanup: Promise<void> | null = null

/**
 * La fenêtre ne s'est pas fermée (Epic avec sa boîte « Installer » ouverte, si le clic sur « Annuler » n'a
 * pas marché) : réduite, derrière Gamer Room (rien ne se voit). Le launcher reste ouvert ; on la retrouve en
 * le rouvrant. Pas si un panneau s'ouvre ou est ouvert (« Installer » recliqué entre-temps) : il a sûrement
 * besoin d'elle (avant, elle était réduite juste sous le nouveau panneau, qui l'attendait alors sans fin).
 */
function minimizeIfStillOpen(hwnd: bigint): void {
  try {
    if (!wm.isWindowShown(hwnd) || wm.isMinimized(hwnd) || session || openingInstall) return
    console.log(`[launcher-panel] "${wm.getWindowInfo(hwnd).title}" refuse de se fermer : fenêtre réduite`)
    wm.minimizeWithoutFocus(hwnd)
  } catch (error) {
    console.error('[launcher-panel] Erreur en réduisant une fenêtre', error)
  }
}

/**
 * Epic : clique sur « Annuler » de sa boîte « Choisir l'emplacement de l'installation », si elle est dans la
 * fenêtre montrée. Tant qu'elle est ouverte, Epic ignore la fermeture et même Échap, et on ne peut pas lire
 * ses boutons : on les repère sur une photo de la fenêtre (voir epicCancelButton.ts), puis on clique comme
 * avec la souris. Seulement si la fenêtre est bien visible, devant Gamer Room (« toujours au-dessus », voir
 * keepCurrentAboveHost) : le clic ne peut tomber que sur elle.
 *
 * Epic EMPILE ses boîtes « Installer » : une boîte d'avant (« Installer » cliqué pour un autre jeu, panneau
 * fermé sans réponse) réapparaît quand on annule celle du dessus. Après chaque clic, on regarde de nouveau
 * et on annule la suivante, jusqu'à MAX_EPIC_DIALOGS fois. Renvoie le nombre de clics.
 *
 * Il arrive que « Annuler » n'obéisse pas du tout (vu chez Isaac, Epic en attente de sa propre mise à jour : 30
 * clics normaux à la souris, panneau ouvert, sans effet). On s'arrête donc après EPIC_USELESS_CLICKS clics qui
 * n'ont RIEN changé à l'image : avant, les 10 clics duraient 8 s, pendant lesquelles le clavier était à la
 * fenêtre invisible d'Epic (les touches du joueur n'arrivaient plus au hub).
 */
const MAX_EPIC_DIALOGS = 10
const EPIC_USELESS_CLICKS = 2
async function cancelEpicDialogs(hwnd: wm.Hwnd): Promise<number> {
  let clicks = 0
  let lastLook = ''
  let useless = 0
  // Le joueur ne doit RIEN voir (comme avec Steam) : la fenêtre d'Epic devient invisible (elle reçoit
  // toujours les clics, voir wm.setWindowInvisible), la souris aussi le temps d'aller cliquer (curseur
  // transparent, comme à la manette), et elle revient ensuite où elle était. Sinon on voyait la souris aller
  // cliquer, puis la page d'Epic derrière la boîte.
  // Le joueur doit pouvoir se servir de la souris le reste du temps (ça peut durer plusieurs secondes avec des
  // boîtes empilées) : avant, elle restait invisible du début à la fin, et la fenêtre invisible d'Epic,
  // devant tout, attrapait ses clics. Entre deux clics, la souris revient donc, et les clics passent à
  // travers la fenêtre d'Epic.
  const invisible = wm.setWindowInvisible(hwnd)
  invisible.clickThrough(true)
  // Remise tout devant APRÈS être devenue invisible : sans ça, Windows ne lui donnait pas les clics (vérifié :
  // c'est ce déplacement qui lui fait prendre en compte sa transparence)
  wm.setTopmost(hwnd, true)
  try {
    // Epic doit avoir la main AVANT le clic : sinon il « mange » le premier clic (il ne sert qu'à lui donner
    // la main), et en prenant la main il se remet à SA taille (le panneau l'avait rétréci) : « Annuler »
    // n'était plus au même endroit, et les clics suivants tombaient à côté. On attend qu'il soit en place.
    wm.bringToFront(hwnd)
    await wait(EPIC_FOCUS_MS)
    while (clicks < MAX_EPIC_DIALOGS && wm.isWindowShown(hwnd)) {
      const point = findEpicCancel(hwnd)
      if (!point) break
      // La même image qu'avant le clic précédent : il n'a rien fait (ou une boîte identique était dessous)
      if (clicks > 0 && point.look === lastLook) useless++
      else useless = 0
      if (useless >= EPIC_USELESS_CLICKS) {
        console.log(`[launcher-panel] Epic : « Annuler » n'obéit pas (${clicks} clics sans effet), on n'insiste pas`)
        break
      }
      lastLook = point.look
      console.log('[launcher-panel] Epic : clic sur « Annuler » de sa boîte « Installer » (en cachette)')
      // Comme une vraie main : la souris arrive sur le bouton, puis on l'enfonce, puis on le relâche. Epic
      // ignore un clic « téléporté » (souris posée et bouton cliqué au même instant), et les clics envoyés
      // par message (PostMessage) : il lui faut la vraie souris.
      await clickInvisibly(hwnd, invisible, point)
      clicks++
      await wait(EPIC_CANCEL_MS) // (la boîte se ferme : on regarde ensuite s'il en reste une)
    }
  } catch (error) {
    console.error('[launcher-panel] Erreur en cliquant sur « Annuler » d\'Epic', error)
  } finally {
    // (Rangée derrière Gamer Room d'abord : elle peut redevenir visible sans qu'on la voie)
    if (wm.windowExists(hwnd)) {
      wm.setTopmost(hwnd, false)
      wm.sendToBack(hwnd)
    }
    invisible.restore()
  }
  return clicks
}

/**
 * Un clic sur ce point de la fenêtre invisible d'Epic, avec la souris cachée seulement pendant le clic : elle
 * revient ensuite là où le joueur l'avait, et les clics repassent à travers la fenêtre d'Epic.
 */
async function clickInvisibly(
  hwnd: wm.Hwnd,
  invisible: { clickThrough: (on: boolean) => void },
  point: { x: number; y: number }
): Promise<void> {
  const cursor = wm.getCursorPos()
  showPadCursor('invisible')
  invisible.clickThrough(false)
  wm.setTopmost(hwnd, true) // (pour que Windows prenne en compte le changement, voir cancelEpicDialogs)
  try {
    wm.setCursorPos(point.x, point.y)
    await wait(EPIC_HOVER_MS)
    wm.mouseButton('left', true)
    await wait(EPIC_PRESS_MS)
    wm.mouseButton('left', false)
  } finally {
    invisible.clickThrough(true)
    wm.setCursorPos(cursor.x, cursor.y)
    hidePadCursor()
  }
}

/**
 * Où cliquer sur « Annuler » d'Epic (pixels de l'écran), ou null s'il n'y a pas de boîte « Installer ». On
 * photographie la fenêtre elle-même (wm.captureWindow) : ça marche même quand elle est invisible.
 */
function findEpicCancel(hwnd: wm.Hwnd): { x: number; y: number; look: string } | null {
  const rect = wm.getWindowScreenRect(hwnd)
  const image = wm.captureWindow(hwnd)
  if (!image) return null
  const scale = screen.getDisplayNearestPoint(screen.screenToDipPoint({ x: rect.left, y: rect.top })).scaleFactor || 1
  const point = findEpicCancelButton(image, scale)
  if (!point) return null
  // « L'allure » de la boîte : un résumé de l'image au-dessus des boutons (titre, dossier d'installation). Deux
  // photos de la même boîte donnent le même résumé ; la boîte d'un autre jeu, un autre.
  let look = 0
  const rows = Math.max(0, Math.min(image.height, Math.round(point.y - 20 * scale)))
  for (let y = 0; y < rows; y += 4) {
    for (let x = 0; x < image.width; x += 4) {
      const i = (y * image.width + x) * 4
      look = (Math.imul(look, 31) + image.pixels[i] + image.pixels[i + 1] * 3 + image.pixels[i + 2] * 7) | 0
    }
  }
  return { x: rect.left + point.x, y: rect.top + point.y, look: `${image.width}x${image.height}:${look}` }
}

/** Peut-on cliquer dans la fenêtre d'Epic montrée (visible, devant Gamer Room) ? */
function canCancelEpic(s: PanelSession): boolean {
  // (Une fenêtre d'EPIC : pas celle d'Ubisoft Connect qu'il a pu ouvrir, voir installWindowsOf)
  return (
    s.store === 'Epic Games' &&
    !!s.current &&
    !s.covered &&
    s.topmost === BigInt(s.current.hwnd) &&
    isWindowExeOfStore(s.store, pathOf(s.current.pid))
  )
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Rouvre (sans leur donner la main) les fenêtres réduites des programmes de ce magasin. */
function restoreMinimizedWindows(store: string): void {
  for (const w of wm.listMinimizedAppWindows()) {
    if (w.pid === process.pid || !isWindowExeOfStore(store, pathOf(w.pid))) continue
    console.log(`[launcher-panel] Fenêtre réduite de ${store} rouverte : "${wm.getWindowInfo(w.hwnd).title}"`)
    wm.restoreWithoutFocus(w.hwnd)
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

/** Les fenêtres affichées des programmes dont le .exe correspond (jamais celles de Gamer Room). */
/**
 * Installation par Epic, Battle.net, Riot : les fenêtres à montrer dans le panneau.
 *  - celles du magasin (sa grande fenêtre, déjà ouverte ou non) ;
 *  - et les NOUVELLES fenêtres des programmes qu'il appelle pour l'installation. Ex. For Honor acheté sur
 *    Epic : c'est Ubisoft Connect qui s'ouvre pour le télécharger (et son installateur s'il n'est pas
 *    encore sur le PC). Sans ça, sa fenêtre s'ouvrait « à l'ancienne », par-dessus ou derrière Gamer Room.
 *    Règle générale (pas de liste de jeux) : un launcher d'éditeur connu (Ubisoft Connect, EA app…, voir
 *    knownLaunchers.ts), ou un programme démarré par le magasin depuis le clic sur « Installer ».
 * Les fenêtres d'un launcher d'éditeur DÉJÀ ouvertes comptent aussi (Ubisoft resté ouvert, avec sa boîte
 * « Installation de For Honor en cours » d'un essai précédent) : avant, elles étaient ignorées, donc ni
 * montrées ni rangées derrière Gamer Room (elles restaient par-dessus le panneau). Ce n'est pas gênant pour
 * une fenêtre d'Ubisoft ouverte pour autre chose : seule celle qui porte le nom du jeu est montrée (voir
 * isWorthShowing / pickWindow), les autres sont rangées derrière Gamer Room.
 */
function installWindowsOf(store: string): () => wm.WindowInfo[] {
  const startedAt = Date.now()
  /** Programme (pid) appelé pour l'installation ? Décidé une fois par programme. */
  const helpers = new Map<number, boolean>()
  const isHelper = (pid: number, path: string | null): boolean => {
    let helper = helpers.get(pid)
    if (helper === undefined) {
      helper = !isAntiCheatExe(path) && (isPublisherLauncherExe(path) || startedByStore(store, pid, startedAt))
      helpers.set(pid, helper)
      if (helper) console.log(`[launcher-panel] Programme appelé par ${store} pour l'installation : ${path ?? pid}`)
    }
    return helper
  }
  return () =>
    wm.listAppWindows(true).filter((w) => {
      if (w.pid === process.pid) return false
      const path = pathOf(w.pid)
      if (isWindowExeOfStore(store, path)) return true
      return isHelper(w.pid, path)
    })
}

/** Ce programme a-t-il été démarré (directement ou non) par un programme de ce magasin, depuis `since` ? */
function startedByStore(store: string, pid: number, since: number): boolean {
  const processes = wm.snapshotProcesses()
  for (const p of processes.values()) {
    if (!isWindowExeOfStore(store, p.exeName)) continue
    if (wm.getProcessTree(p.pid, processes, since).has(pid)) return true
  }
  return false
}

/** Un installateur (ex. celui d'Ubisoft Connect) : le fermer annulerait son installation. */
function isInstallerWindow(hwnd: bigint): boolean {
  return isInstallerExe(pathOf(wm.getWindowPid(hwnd)))
}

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
  send(s, {
    open: true,
    title: s.title,
    store: s.store,
    canClose: s.canClose,
    canDetach: s.canDetach,
    phase: s.current ? 'embedded' : 'waiting',
    width: rect ? rect.right - rect.left : 0,
    height: rect ? rect.bottom - rect.top : 0,
    frameTop: s.current ? maskFrameTop(s.current.hwnd) : 0,
    titleBar: s.current ? maskTitleBar(s.current.hwnd) : 0,
    shown: !!s.current && !s.covered,
    ready: s.ready,
    snapshot: s.snapshot,
    summoned: !!s.current && s.summoned.has(BigInt(s.current.hwnd)),
    restarting: s.restartingSince !== 0
  })
}

function closedState(): LauncherPanelState {
  return { open: false, title: '', store: '', canClose: true, canDetach: false, phase: 'waiting', width: 0, height: 0, frameTop: 0, titleBar: 0, shown: false, ready: false, snapshot: null, summoned: false, restarting: false }
}
