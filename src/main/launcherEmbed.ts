// Panneau « fenêtre dans Gamer Room » : la VRAIE fenêtre d'un autre programme est montrée au milieu d'un
// panneau de Gamer Room, au lieu de s'ouvrir n'importe où par-dessus. RÈGLE : toute fenêtre d'un autre
// programme que Gamer Room montre (ou qui demande quelque chose au joueur) passe par ici.
//
// Les cas :
//  - « Installer » un jeu (hub) : la CARTE de Gamer Room d'abord (installCard/), et la fenêtre du magasin reste cachée tant
//    que tout se passe comme prévu. Sinon, sa vraie fenêtre d'installation, puis le CLUF… (openInstallPanel) ;
//  - « Installation 42 % » (hub) : la page des téléchargements de Steam (openStorePagePanel) ;
//  - pendant un lancement (écran de chargement = rideau) : « Afficher le launcher », Steam sans compte connecté,
//    une question qui bloque le lancement (« Mise à jour disponible », « Accepter les conditions »…)
//    (showWindowOnLoadingScreen, appelé par gameLauncher.ts / launchDialogs.ts) ;
//  - dans tous ces cas, une PETITE question (« Ta manette n'est pas compatible… OK ») est posée par Gamer Room lui-même, et sa
//    fenêtre reste cachée (questionCard/). Un mot de passe, un contrat, tout le reste : la vraie fenêtre.
//
// Comment ça marche :
//  1. Le panneau est dessiné par l'interface qui l'accueille (hub : App.tsx, rideau : CurtainApp.tsx, même
//     composant LauncherPanel.tsx), qui nous envoie l'emplacement réservé à la fenêtre.
//  2. Toutes les 300 ms, on choisit la fenêtre à montrer et on la POSE au milieu de cet emplacement, juste
//     au-dessus de l'interface. Elle reste une fenêtre normale de l'autre programme : surtout pas de SetParent (voir
//     windowManager, section 9 bis : Steam fermait alors Gamer Room).
//  3. Si le programme ouvre une nouvelle fenêtre (ex. le CLUF après « Installer »), c'est elle qui est montrée.
//  4. La fenêtre se prépare CACHÉE derrière le hub ou l'écran de chargement (« toujours au-dessus »). Une fois posée et
//     immobile, on la photographie : le panneau apparaît avec cette photo, à sa taille finale, en passant de flou à net, puis
//     la vraie fenêtre se pose pile dessus (revealWindow). Pour partir, l'inverse (slipBehind) : sa photo dessous, elle
//     passe derrière, et le panneau s'efface. Le joueur ne voit jamais une fenêtre bouger ni changer de taille.
//  5. La fenêtre se ferme : on attend un peu une suivante, sinon le panneau se ferme. Le joueur l'a fermée lui-même (sa
//     croix, ou « Annuler » : clickedButton.ts) : rien ne va suivre, le panneau se ferme tout de suite.
//  6. Le programme montré APPELLE la fenêtre d'un autre programme (Epic ouvre une page de connexion dans le
//     navigateur) : le panneau l'EMPRUNTE (summonedWindows.ts), la montre, puis la remet où elle était, sans jamais
//     la fermer. Retour au launcher : tout seul quand il reprend la main ou ouvre une fenêtre, ou avec B / Échap.
//  7. Le launcher se ferme pour se METTRE À JOUR et redémarre : le panneau attend sa nouvelle fenêtre.
//  8. Le magasin était FERMÉ au clic sur « Installer » : il démarre, avec des fenêtres de passage (« Connexion… »). Le panneau
//     dit qu'il démarre, attend la bonne fenêtre, et la lui redemande si elle ne vient pas (storeStart.ts).
//
// Sécurité : Gamer Room ne lit rien de ce qui est tapé dans la fenêtre (mot de passe…) ; elle change
// seulement sa place.

import { globalShortcut, screen, type BrowserWindow } from 'electron'
import type { Game, LauncherPanelState, PanelFrame, PanelPadState, PanelSlot, PanelSnapshot } from '@shared/types'
import type { Downloads } from '@shared/downloads'
import type { InstallChoice } from '@shared/install'
import type { QuestionAnswer } from '@shared/question'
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
  isWindowExeOfStore,
  storeOfWindowExe
} from './knownLaunchers'
import { FreezeWatch, stopFrozenStore } from './frozenStore'
import { isLoginTitle } from './loginTitles'
import { loginWait, senseLogin, type LoginSign } from './loginWindow'
import { isReadingButtons, whenButtonsRest } from './windowButtons'
import { isReading, keepReader, whenReaderRests } from './windowReader'
import { bringHubToFront, getHub, keepBehindHubAwake, sendToHub } from './hub'
import { bringCurtainToFront, getCurtainWindow, sendToCurtain, setCurtainTopmost } from './curtain'
import { BUTTONS_HEIGHT, LOOK_HEIGHT, LOOK_WIDTH, isGreyButton } from './clickedButton'
import { findEpicCancelButton } from './epicCancelButton'
import { findEpicInstallBox, isBoxStillThere, isEpicPageFree } from './epicInstallBox'
import { LostRequestWatch, StoreLife, isStoreStarting, type StoreRequest } from './storeStart'
import { noteInstallAsked } from './downloads/downloads'
import { StoreCard, type StoreCardHost } from './installCard/storeCard'
import { hasInstallCard, noteMisread } from './installCard/storeRules'
import { QuestionAsk } from './questionCard/questionAsk'
import type { BoxKind } from './windowReader/windowNodes'
import { activeAccountIdAsync } from './steamPlaytime'
import { newPaintRequest } from './paintAck'
import {
  hidePanelMask,
  isMeasured,
  keepMaskAbove,
  maskFrame,
  maskHole,
  maskIcon,
  posePanelMask,
  preparePanelMask,
  raiseUnderMask,
  restPanelMask,
  showPanelMask,
  uncoverPanelWindow,
  type MaskTarget
} from './panelMask'
import { FolderAsk } from './folderWindow'
import { hidePadCursor, showPadCursor } from './padCursor'
import { destroyPanelKeyboard } from './panelKeyboard'
import { isPanelPopup, openPanelList } from './panelPopups'
import { isPadConnected, readMergedPad } from './gamepads'
import {
  expectSummon,
  findSummonedWindow,
  flashedSince,
  forgetFlash,
  leftOnPurpose,
  noteLeavingGesture,
  refreshDefaultBrowser,
  snapshotTitles,
  watchSwitchKeys
} from './summonedWindows'

const TICK = 300 // on regarde les fenêtres toutes les 300 ms
/**
 * La fenêtre n'est montrée qu'une fois en place ET plus rien qui bouge depuis ce temps : le programme
 * ouvre plusieurs fenêtres, se recentre, se redessine… en quelques secondes, et le joueur ne doit rien en voir.
 */
const SETTLE_MS = 800
/** Filet de sécurité : une fenêtre qui n'est toujours pas prête est montrée quand même au bout de ce temps. */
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
/** Epic : le joueur a cliqué lui-même sur « Annuler » : temps laissé à Epic pour fermer sa boîte avant qu'on s'en mêle (ms) */
const EPIC_OWN_CLICK_MS = 1_500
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
  /** Installation de ce jeu : le panneau se ferme tout seul quand le téléchargement commence */
  installGameId?: string
  /**
   * Le magasin était FERMÉ au clic (ou à peine ouvert, voir isStoreStarting) : il démarre, et ouvre en chemin des
   * fenêtres de passage (sa mise à jour, « Connexion… », sa grande fenêtre) avant la bonne. Le panneau attend
   * qu'il ait fini (plus de nouvelle fenêtre pendant STARTUP_SETTLE_MS) avant d'en montrer une : avant, le joueur
   * voyait plusieurs fenêtres de tailles différentes défiler dans le panneau (Steam fermé, « Installer »).
   */
  storeStarting?: boolean
  /** De quoi redemander sa fenêtre au magasin, si elle ne vient pas (voir storeStart.ts) */
  storeRequest?: StoreRequest
  /** Refait la demande d'installation, telle quelle (magasin qu'il a fallu redémarrer, joueur qui vient de se connecter) */
  ask?: () => Promise<void>
  /** Installation : la carte de Gamer Room, à la place de la fenêtre du magasin (installCard/storeCard.ts) */
  makeCard?: (host: StoreCardHost) => StoreCard
  /**
   * Ses petites questions sont posées par Gamer Room, et sa fenêtre reste cachée (questionCard/). Pas pour ce que le joueur a
   * demandé à VOIR (les téléchargements de Steam, Spotify, une page du navigateur…).
   */
  asksQuestions?: boolean
  /** Écran de chargement : le joueur a répondu « Annuler » à une question du magasin (le lancement s'arrête aussi) */
  onCancelled?: () => void
  /**
   * Écran de chargement, une fenêtre sans laquelle le jeu ne peut pas continuer (ses réglages, un choix à faire…) : la quitter,
   * c'est ne plus lancer le jeu. « Fermer » devient « Annuler », et fait ça.
   */
  onQuit?: () => void
  /** Écran de chargement : ce programme est-il le JEU ? Ses fenêtres ne sont jamais empruntées (voir watchSummons) */
  isGame?: (pid: number) => boolean
  /** Cette fenêtre prend le clavier dès qu'elle apparaît (une question qui bloque le lancement) */
  focusWhenShown?: boolean
  /** Ce magasin a déjà reçu la même demande, annulée à l'instant : il l'exécutera peut-être deux fois (voir closeTwin) */
  askedBefore?: boolean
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
  /** Numéro de cette ouverture (LauncherPanelState.id) */
  id: number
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
  /** Sa barre de titre est mesurée : le masque et le cadre sont justes (étape 4 bis de tick) */
  measured: boolean
  /** Quand la dernière fenêtre a été montrée (0 = jamais) : seule une fenêtre apparue APRÈS peut la remplacer */
  lastShownAt: number
  /** Pareil, pour la dernière que le joueur a VRAIMENT vue (une fenêtre de passage reste cachée, puis se ferme) */
  lastSeenAt: number
  /** Installation : la fenêtre qu'on attend du magasin (isAwaited) est venue… et le joueur l'a vue */
  awaitedTaken: boolean
  awaitedShown: boolean
  /** Redemande la fenêtre au magasin si elle ne vient pas (null : rien à redemander) */
  lostRequest: LostRequestWatch | null
  /** Magasin qui démarre : s'est-il arrêté en route ? */
  storeLife: StoreLife
  /** Guette un magasin figé, tant que rien ne vient de lui (frozenStore.ts) */
  freeze: FreezeWatch
  /** Il a fallu le redémarrer (une fois au plus, voir restartStore) ; et il était figé : le joueur le lit pendant qu'il attend */
  restarted: boolean
  wasFrozen: boolean
  /** Battle.net a demandé de se connecter, et depuis quand sa grande fenêtre est là, après (0 : pas encore). Voir askAfterLogin */
  loginSeen: boolean
  homeSince: number
  /** La carte s'est retirée pour la vraie fenêtre du magasin : on l'attend peut-être encore (sendState) */
  cardLeft: boolean
  /** La même fenêtre ouverte deux fois par le magasin, parce qu'on lui a redemandé (voir closeTwin) : jamais montrées */
  twins: Set<bigint>
  /**
   * La carte « Installer » de Gamer Room (null : pas de carte, ou retirée pour de bon). `cardAside` : elle laisse la place à
   * une fenêtre qui attend le joueur (« Se connecter »…), et reviendra après (voir putCardAside).
   */
  card: StoreCard | null
  cardAside: boolean
  /** La carte s'est retirée pour CETTE fenêtre : elle passe avant toutes les autres (voir dropCard) */
  cardWindow: bigint | null
  /** La fenêtre pour laquelle elle s'est écartée : elle est montrée sans attendre encore (isDue) */
  waitedBehindCard: bigint | null
  /**
   * Le programme montré demande un DOSSIER : sa fenêtre de Windows est cachée, le joueur choisit dans Gamer Room
   * (folderWindow.ts, components/FolderCard.tsx). null : rien à choisir. `realFolders` : celles qu'on lui laisse voir.
   */
  folder: FolderAsk | null
  realFolders: Set<bigint>
  /**
   * Ce que veut la fenêtre choisie, encore cachée (questionCard/questionAsk.ts) : une petite question est posée par Gamer Room à
   * sa place. null : rien à lire. `realQuestions` : les fenêtres qu'on ne lit plus, c'est la vraie que le joueur doit voir.
   */
  question: QuestionAsk | null
  realQuestions: Set<bigint>
  /** Sa question est à l'écran (la dernière fois qu'on l'a dit à l'interface) */
  asking: boolean
  /** La carte « Installer » va se retirer devant cette fenêtre : elle est lue d'abord, la carte reste en attendant */
  leaving: { why: string; hwnd: bigint | null } | null
  /** Le joueur vient de répondre à une question, et la carte « Installer » est revenue (0 : non) */
  answeredAt: number
  /** Le champ « mot de passe » de la fenêtre choisie : vu depuis quand (0 : pas là), et la dernière fois qu'on a regardé */
  login: { hwnd: bigint; sign: LoginSign | null; since: number; lookedAt: number } | null
  /** Pendant la première attente, le joueur est parti exprès dans un autre programme (voir keepHubAboveProgram) */
  away: boolean
  /** Le joueur a fermé le panneau lui-même (« Annuler », Échap, B) : ce qui arrive encore du magasin n'est plus pour lui */
  cancelled: boolean
  /** L'interface sait que le panneau est fermé : on ne lui envoie plus jamais son état (voir sendState) */
  closed: boolean
  /** Dernier changement vu (fenêtre montrée, déplacée, autre fenêtre remise derrière) */
  lastChange: number
  /** Quand la dernière NOUVELLE fenêtre du programme est apparue (voir storeStarting) */
  lastAppearance: number
  /** La place de chaque fenêtre à son arrivée, avant que le panneau la rétrécisse (voir isDialogSized) */
  firstRects: Map<bigint, wm.Rect>
  /** Installation : une fenêtre d'un AUTRE programme que le magasin est apparue (launcher d'éditeur, voir isHelperWindow) */
  helperSeen: boolean
  /**
   * La fenêtre n'est pas encore (ou plus) montrée : elle est CACHÉE derrière le hub ou l'écran de chargement
   * (« toujours au-dessus »), depuis `coveredSince` (filet de sécurité : MAX_COVERED_MS). Elle n'apparaît que quand
   * tout est en place (revealWindow).
   */
  covered: boolean
  coveredSince: number
  /** La fenêtre est en train de partir (leaveFrame, closeLauncherPanel) : rien ne change avant qu'elle soit cachée */
  recovering: boolean
  /** La fenêtre est en train d'apparaître (voir revealWindow) */
  revealing: boolean
  /** Le panneau est à l'écran (la première fenêtre a été prête au moins une fois, voir LauncherPanelState.ready) */
  ready: boolean
  /** Le cadre se voit-il, et son numéro (LauncherPanelState.framed et view, voir dropFrame) */
  framed: boolean
  view: number
  /** Taille de la fenêtre, cadre autour… à la dernière mesure (gardés pendant que la fenêtre s'en va) */
  look: { width: number; height: number; frame: PanelFrame; hole: LauncherPanelState['hole']; icon: string | null; summoned: boolean } | null
  /** Photo de la fenêtre dessinée dans le cadre, sous elle (voir snapshotOf) */
  snapshot: PanelSnapshot | null
  /** Le cadre dessine l'ombre de la fenêtre, qui n'est pas (ou plus) devant lui (LauncherPanelState.shadow) */
  shadow: boolean
  /** Le dernier affichage à confirmer par l'interface (voir sendStatePainted) */
  paintId?: number
  installStarted: boolean
  /** Le jeu arrive pour de bon (plus de 0 %) : le joueur n'a plus rien à faire dans la grande fenêtre de Battle.net ou de Riot */
  arriving: boolean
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
  /** Il est parti exprès dans un autre programme (Alt+Tab…), et n'est pas encore revenu (voir watchSummons) */
  leftAway: boolean
  /** La dernière fenêtre du launcher qui s'est fermée toute seule : son programme, et quand */
  gone: { pid: number; exe: string; at: number } | null
  /** Le launcher redémarre (mise à jour) : on attend sa nouvelle fenêtre. Heure du début (0 = non) */
  restartingSince: number
  /** Dernière fois qu'on a regardé les programmes qui tournent (pas à chaque vérification : c'est coûteux) */
  processesCheckedAt: number
  /** Quand le joueur a cliqué dans le coin de la croix de la fenêtre montrée (0 = jamais), voir watchCrossClicks */
  crossClickAt: number
  /** Steam : quand il a cliqué sur un bouton GRIS de la fenêtre montrée, comme « Annuler » (0 = jamais), voir isCancelButtonAt */
  cancelClickAt: number
  /**
   * Epic : sa boîte « Installer », dessinée dans sa grande fenêtre (voir watchEpicBox). Le masque ne montre qu'elle.
   * `area` et `cancel` : pixels réels, depuis le coin de la fenêtre. `since` : depuis quand elle n'a pas bougé.
   */
  box: { hwnd: bigint; area: wm.Rect; cancel: { x: number; y: number } | null; since: number } | null
  /** Epic : quand sa boîte a disparu (réponse du joueur) ; 0 = pas encore vue, ou toujours là */
  boxGoneAt: number
  /** Epic : le joueur appuie sur « Annuler » ou la croix de sa boîte (bouton de la souris pas encore relâché) */
  boxCancelHeld: boolean
  /** Epic : une photo est en cours */
  boxBusy: boolean
  /** Epic : sa fenêtre a été rétrécie autour de sa boîte (voir shrinkAroundBox) ; sa taille d'avant, à lui rendre */
  shrunk: { hwnd: bigint; width: number; height: number; at: number } | null
  /** Epic : sa boîte ne tenait pas dans la fenêtre rétrécie : on ne réessaie pas */
  noShrink: boolean
  /** Fenêtres réduites pour tenir dans le panneau (fitInPanel) : leur place et leur taille d'avant, à leur rendre */
  fitted: Map<bigint, { before: wm.Rect; width: number; height: number }>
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
 * Bouton « Installer » (avant d'ouvrir le lien d'installation) : la carte de Gamer Room s'ouvre tout de suite (« Steam prépare
 * l'installation… »), et le panneau guette, cachée derrière le hub, la fenêtre où est la boîte du magasin. Laquelle :
 *  - Steam ouvre une PETITE fenêtre « Installer » à part (puis le CLUF) : on ne prend que les nouvelles
 *    fenêtres, la plus petite d'abord ;
 *  - Epic, Battle.net, Riot : leur fenêtre principale (déjà ouverte, ou qui s'ouvre) va sur la page du jeu. On prend donc
 *    LEUR grande fenêtre, même si elle était déjà là, et seulement celles de CE magasin (jamais Steam ouvert à côté).
 * Le téléchargement démarre (downloads/) : le panneau se ferme tout seul. Fermé avant par le joueur (Échap / B), la fenêtre du
 * magasin se ferme aussi (il reste près de l'horloge, et un téléchargement déjà lancé continue, voir closeWindowsOnDismiss).
 * `ask` fait la demande au magasin (ouvre son lien d'installation), une fois le panneau prêt à voir ses fenêtres.
 */
export async function openInstallPanel(game: Game, ask: () => Promise<void>): Promise<void> {
  const store = storeName(game)
  const steam = store === 'Steam'
  // Recliqué pendant que ça s'ouvre (le joueur ne voyait rien venir) : c'est déjà en cours, on ne recommence pas de zéro
  if (openingInstall === game.id || (session?.installGameId === game.id && !session.ready)) return
  console.log(`[launcher-panel] Installer "${game.name}" (${store})`)
  noteInstallAsked(game.id, false)
  openingInstall = game.id
  try {
    // Le panneau d'avant est encore en train de fermer la fenêtre d'Epic (clics sur « Annuler », voir
    // closeLauncherPanel) : on attend qu'il ait fini. Sinon il annulait la NOUVELLE boîte
    // « Installer » (page d'Epic sans l'installation), et rangeait derrière Gamer Room, puis fermait, la
    // fenêtre que le nouveau panneau montrait (chargement à l'infini).
    await closing // (il est même encore en train de s'effacer)
    for (const cleanup of [...storeCleanups]) {
      // (Carte annulée avant l'arrivée de la boîte : un AUTRE magasin n'a rien à attendre ; le même, juste un instant)
      if (cleanup.hurry && cleanup.store !== store) continue
      console.log("[launcher-panel] On attend que la fenêtre du magasin du panneau d'avant soit rangée")
      cleanup.hurry?.()
      await cleanup.done
    }
  } finally {
    openingInstall = null
  }
  // Epic, Battle.net, Riot : leur grande fenêtre a pu être réduite (voir minimizeIfStillOpen). Réduite, elle
  // n'est plus dans la liste des fenêtres, et le lien d'installation ne la rouvre pas toujours : le panneau
  // l'attendait sans fin. On la rouvre (derrière le hub) : APRÈS l'ouverture du panneau, qui met le hub « toujours
  // au-dessus ». Rouverte avant, elle se voyait un dixième de seconde par-dessus le hub (vu avec Epic).
  // Le magasin est-il fermé ? Il va démarrer, avec ses fenêtres de passage (voir storeStarting)
  const storeStarting = isStoreStarting(store)
  if (storeStarting) console.log(`[launcher-panel] ${store} est fermé (ou démarre) : on attendra qu'il ait fini de démarrer`)
  openPanel({
    host: 'hub',
    title: `${store} · ${game.name}`,
    store,
    storeStarting,
    // (Steam seulement : le seul qui peut ouvrir sa boîte là où on ne la voit pas, et le seul dont on sait s'il est prêt)
    storeRequest: steam ? { ask, canAnswer: async () => (await activeAccountIdAsync()) !== null } : undefined,
    ask,
    askedBefore: storeStarting && cancelledAsk?.gameId === game.id && Date.now() - cancelledAsk.at < STARTING_FIRST_MS,
    makeCard: hasInstallCard(store, game) ? (host) => new StoreCard(store, game, host) : undefined,
    asksQuestions: true,
    candidates: steam ? () => windowsOf(isKnownLauncherExe) : installWindowsOf(store),
    onlyNewWindows: steam,
    prefer: steam ? 'small' : 'large',
    installGameId: game.id,
    game,
    canClose: true,
    canDetach: true,
    closeWhenGone: false,
    closeWindowsOnDismiss: true,
    // (Déjà ouvert, il ne lui faut que quelques secondes : au-delà de 20, rien ne viendra. Steam : voir lostRequest)
    waitFirst: steam || storeStarting ? STARTING_WAIT_MS : 20_000,
    // Fenêtre fermée (« Installer » cliqué, ou croix / Annuler) : on attend la suivante (le CLUF) sous le
    // rideau. Court : après la croix, rien ne vient. Une fenêtre en retard rouvre le panneau (watchLateWindow).
    waitNext: 2_000,
    minCoveredMs: steam ? 0 : 2_500
  })
  if (!steam) restoreMinimizedWindows(store)
  await ask()
}

/** Un magasin qui démarre : on attend sa première fenêtre ce temps (ms) */
const STARTING_WAIT_MS = 45_000

/**
 * Une page de Steam (ses téléchargements : bouton « Installation 42 % » ; la fiche d'un jeu…), dans le panneau. `openLink`
 * ouvre le lien une fois le panneau en place.
 */
export async function openStorePagePanel(title: string, openLink: () => Promise<void>): Promise<void> {
  openPanel({
    host: 'hub',
    title,
    store: 'Steam',
    candidates: () => windowsOf(isSteamClientExe),
    onlyNewWindows: false,
    prefer: 'large',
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
 *  - `question` : une boîte de dialogue qui attend une réponse, sans laquelle le jeu ne démarrera pas. Le panneau se ferme
 *    quand elle se ferme ; ne pas y répondre (« Annuler », Échap, B), c'est `onQuit` : ne plus lancer le jeu. (Avant, B était
 *    seulement envoyé à la fenêtre : si elle l'ignorait, comme les réglages d'Attack on Titan 2, on ne pouvait plus sortir) ;
 *  - `login` : une petite fenêtre du magasin où se connecter. Le joueur connecté, elle s'en va : retour à l'écran de chargement
 *    (pas de grande fenêtre du magasin à sa place) ;
 *  - sinon « Afficher le launcher » : le launcher, puis ses fenêtres suivantes (connexion…), « Fermer » ramène
 *    à l'écran de chargement.
 * Une petite question est posée par Gamer Room, à la place de la fenêtre (questionCard/), dans les deux cas.
 * `belongs` : les programmes du lancement (pour suivre les fenêtres suivantes du launcher). `game` : le jeu (sa jaquette).
 * `isGame` : ce programme est-il le jeu lui-même ? `onCancelled` : le joueur a répondu « Annuler » à la question du magasin.
 * Renvoie false si Windows refuse de mettre la fenêtre au-dessus de l'écran de chargement (programme lancé en
 * administrateur) : à l'appelant de faire autrement.
 */
export function showWindowOnLoadingScreen(
  target: wm.Hwnd,
  options: {
    question: boolean
    login?: boolean
    store: string
    game: Game | null
    belongs: (pid: number, path: string | null) => boolean
    isGame: (pid: number) => boolean
    onCancelled?: () => void
    onQuit?: () => void
  }
): boolean {
  // (Elle reste derrière l'écran de chargement jusqu'à ce qu'elle soit prête, voir revealWindow : ici, on demande
  //  seulement à Windows s'il nous laisse la déplacer. Avant, elle se voyait un instant là où elle était)
  if (!wm.setTopmost(target, false)) return false
  const info = wm.getWindowInfo(target)
  const smallLogin = options.login === true && isDialogRect(info.rect)
  const mayFollow = (w: wm.WindowInfo): boolean =>
    w.pid !== process.pid && options.belongs(w.pid, pathOf(w.pid)) && (!smallLogin || w.hwnd === target || isDialogRect(w.rect))
  console.log(`[launcher-panel] Fenêtre "${info.title}" montrée sur l'écran de chargement${options.question ? ' (question)' : ''}`)
  return openPanel({
    host: 'curtain',
    title: options.question ? t('{store} attend ta réponse', { store: options.store }) : options.store,
    store: options.store,
    // (Une question : elle seulement, et les boîtes de dialogue qu'elle ouvre, posées par-dessus elle)
    candidates: options.question
      ? () => (wm.isWindowShown(target) ? [wm.getWindowInfo(target), ...wm.listDialogWindows().filter((w) => wm.isOwnedBy(w.hwnd, target))] : [])
      : () => wm.listAppWindows(true).filter(mayFollow),
    onlyNewWindows: false,
    prefer: 'large',
    initial: target,
    game: options.game,
    asksQuestions: true,
    onCancelled: options.onCancelled,
    onQuit: options.onQuit,
    isGame: options.isGame,
    focusWhenShown: options.question,
    canClose: !options.question || !!options.onQuit,
    canDetach: false,
    // Question : répondue = fermée. Launcher : il peut enchaîner sur une autre fenêtre (connexion → bibliothèque)
    closeWhenGone: options.question || smallLogin,
    closeWindowsOnDismiss: false,
    waitFirst: 5_000,
    waitNext: options.question ? 300 : smallLogin ? 1_200 : 3_000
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
  isGame: (pid: number) => boolean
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
  if (!found || !wm.setTopmost(found.hwnd, false)) return false
  const opened = openPanel({
    host: 'curtain',
    title: options.store,
    store: options.store,
    // (Jamais celles du JEU : s'il démarre pendant que le joueur se connecte, sa fenêtre n'a rien à faire dans le panneau)
    candidates: () =>
      wm.listAppWindows(true).filter((w) => w.pid !== process.pid && options.belongs(w.pid, pathOf(w.pid)) && !options.isGame(w.pid)),
    isGame: options.isGame,
    // (Seulement les fenêtres du launcher qui arrivent APRÈS : celles d'avant restent derrière l'écran de chargement)
    onlyNewWindows: true,
    prefer: 'large',
    initial: found.hwnd,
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

/**
 * Cette fenêtre est-elle celle montrée dans le panneau ? (gameLauncher.ts ne doit pas la remettre derrière. Une carte de Gamer
 * Room à sa place : elle est cachée, et ne doit surtout pas garder le clavier.)
 */
export function isPanelWindow(hwnd: wm.Hwnd | null): boolean {
  return !!hwnd && !!session?.current && !ourCardShown(session) && BigInt(session.current.hwnd) === BigInt(hwnd)
}

/** La fenêtre que le joueur a sous les yeux dans le panneau, ou null (pas encore prête, en train de partir…). */
export function shownPanelWindow(): wm.Hwnd | null {
  return session?.current && !session.covered && !session.recovering ? session.current.hwnd : null
}

/** Cette boîte de dialogue est-elle ouverte par la fenêtre du panneau ? (posée par-dessus elle, voir keepDialogsOnCurrent) */
export function isDialogOfPanel(hwnd: wm.Hwnd): boolean {
  return !!session?.current && wm.isOwnedBy(hwnd, session.current.hwnd)
}

/**
 * La fenêtre que la manette peut piloter (voir panelGamepad.ts) : celle montrée dans le panneau, une fois le
 * rideau levé, et seulement quand le joueur est dans Gamer Room (jamais s'il est allé dans un autre programme).
 */
export function getPanelTarget(): { hwnd: wm.Hwnd; canClose: boolean; quits: boolean; summoned: boolean; borrowed: boolean; store: string } | null {
  const s = session
  if (!s || !s.current || s.covered || !inGamerRoom(s)) return null
  const h = BigInt(s.current.hwnd)
  // (`borrowed` reste vrai pendant qu'elle s'efface pour rendre la place au launcher, déjà plus « appelée »)
  return { hwnd: s.current.hwnd, canClose: s.canClose, quits: quits(s), summoned: s.summoned.has(h), borrowed: s.borrowed.has(h), store: s.store }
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
 * `demarre` : le magasin était fermé au clic, et sa bonne fenêtre n'a pas encore été montrée ; `redemandes` : combien de
 * fois elle lui a été redemandée (storeStart.ts). `carte` : la carte « Installer » de Gamer Room est à l'écran, à la place de la
 * fenêtre du magasin ; `lue` : sa boîte, cachée derrière, est comprise. `dossier` : le programme demande un dossier, choisi
 * dans Gamer Room (folderWindow.ts : 'open', 'answering'…). `question` : une question du programme, posée par Gamer Room (jamais
 * son texte : seulement combien de choix, de cases et de boutons).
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
  demarre: boolean
  redemandes: number
  carte: {
    etat: string
    lue: boolean
    endroits: string[]
    choisi: string | null
    dossier: string | null
    options: string[]
    change: string[]
    refuse: string | null
  } | null
  dossier: string | null
  question: { etat: string; choix: number; cases: number; boutons: number } | null
  fenetres: { hwnd: string; titre: string; taille: number[] }[]
} | null {
  const s = session
  if (!s) return null
  const asked = questionShown(s) ? s.question!.view! : null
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
    demarre: stillStarting(s),
    redemandes: s.lostRequest?.times ?? 0,
    carte: cardShown(s)
      ? {
          etat: s.card!.view.status,
          lue: s.card!.understood,
          endroits: s.card!.view.places.map((p) => p.id),
          choisi: s.card!.view.place,
          dossier: s.card!.view.folder,
          options: s.card!.view.options.map((o) => `${o.id}=${o.checked}`),
          change: s.card!.view.changing,
          refuse: s.card!.view.refused
        }
      : null,
    dossier: s.folder?.status ?? null,
    question: asked && { etat: asked.status, choix: asked.choices.length, cases: asked.checks.length, boutons: asked.buttons.length },
    fenetres: windows
  }
}

/** Un panneau est-il ouvert sur cet hôte ? */
export function isPanelOpen(host?: 'hub' | 'curtain'): boolean {
  return !!session && (!host || session.host === host)
}

/**
 * Les téléchargements en cours (downloads/downloads.ts). Celui du jeu qu'on installe a commencé : dès qu'il n'y a plus de
 * fenêtre à remplir (le CLUF peut encore être là), le panneau se ferme et on retrouve l'étagère (« Installation 42 % »).
 */
export function noteDownloads(downloads: Downloads): void {
  const s = session
  const download = s?.installGameId ? downloads[s.installGameId] : undefined
  if (!s || !download || download.state === 'preparing') return
  if (!s.installStarted) {
    s.installStarted = true
    console.log('[launcher-panel] Le téléchargement a commencé')
  }
  if (download.percent) s.arriving = true
}

// ---------------------------------------------------------------------------------------------------------
//  Le panneau
// ---------------------------------------------------------------------------------------------------------

let watchingWindowsGone = false
/** Combien de panneaux ont été ouverts (le numéro du dernier) */
let panelCount = 0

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
  const { storeRequest } = request
  const s: PanelSession = {
    ...request,
    id: ++panelCount,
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
    measured: true,
    lastShownAt: 0,
    lastSeenAt: 0,
    awaitedTaken: false,
    awaitedShown: false,
    lostRequest: storeRequest ? new LostRequestWatch(request.store, { ...storeRequest, ask: () => askStoreAgain(s, storeRequest.ask) }) : null,
    storeLife: new StoreLife(request.store),
    freeze: new FreezeWatch(request.store),
    restarted: false,
    wasFrozen: false,
    loginSeen: false,
    homeSince: 0,
    cardLeft: false,
    twins: new Set(),
    card: null,
    cardAside: false,
    cardWindow: null,
    waitedBehindCard: null,
    folder: null,
    realFolders: new Set(),
    question: null,
    realQuestions: new Set(),
    asking: false,
    leaving: null,
    answeredAt: 0,
    login: null,
    away: false,
    cancelled: false,
    closed: false,
    lastChange: now,
    lastAppearance: now,
    firstRects: new Map(),
    covered: true,
    coveredSince: now,
    recovering: false,
    revealing: false,
    helperSeen: false,
    ready: false,
    framed: false,
    view: 1,
    look: null,
    snapshot: null,
    shadow: false,
    installStarted: false,
    arriving: false,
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
    leftAway: false,
    gone: null,
    restartingSince: 0,
    processesCheckedAt: 0,
    crossClickAt: 0,
    cancelClickAt: 0,
    box: null,
    boxGoneAt: 0,
    boxCancelHeld: false,
    boxBusy: false,
    shrunk: null,
    fitted: new Map(),
    noShrink: false,
    mouseWasDown: false,
    clickTimer: setInterval(() => watchCrossClicks(s), CLICK_TICK),
    timer: setInterval(() => tick(s), TICK),
    // L'interface qui accueille le panneau se ferme : le panneau aussi (la fenêtre de l'autre programme ne craint rien)
    onHostClose: () => closeLauncherPanel(true, false)
  }
  // (Panneau d'avant annulé trop vite, chez le même magasin : ses fenêtres en retard sont arrivées entre-temps. Ce panneau-ci
  //  s'en charge : elles seront fermées avec lui)
  const beforeLate = lateStores.get(request.store)
  for (const w of request.candidates()) {
    const h = BigInt(w.hwnd)
    if (request.onlyNewWindows && (!beforeLate || beforeLate.has(h))) s.before.add(h)
    else {
      s.firstSeen.set(h, now)
      if (beforeLate) s.appeared.add(h)
    }
  }
  // La fenêtre demandée passe en premier (la plus « récente »)
  if (request.initial) s.firstSeen.set(BigInt(request.initial), now + 1)
  hostWindow.on('close', s.onHostClose)
  session = s
  s.card = request.makeCard?.(cardHostOf(s)) ?? null
  if (s.initial && !s.card) askAbout(s, BigInt(s.initial)) // (lue tout de suite : le joueur l'attend)
  void refreshDefaultBrowser() // (pour reconnaître une page que le launcher ouvrirait dans le navigateur)
  // Hub : « toujours au-dessus » tout de suite. Les fenêtres du launcher s'ouvrent et se préparent DERRIÈRE
  // lui, sans jamais passer devant (le bouton cliqué montre qu'on attend), puis apparaissent une fois prêtes (revealWindow)
  keepHubAboveProgram(s)
  lockForCard(s)
  wakeHidden(s)
  void preparePanelMask() // (la première fois, il met un instant à se charger)
  readMergedPad() // (une manette est-elle branchée ? La légende sous le cadre en dépend, dès qu'il apparaît)
  // Écran de chargement : la fenêtre a sa taille définitive AVANT que le cadre apparaisse (il ne change plus ensuite)
  if (s.host === 'curtain' && s.initial) fitInPanel(s, s.initial)
  console.log(`[launcher-panel] Panneau ouvert (${request.host}) : "${request.title}"`)
  sendState(s)
  return true
}

/** Le panneau qui se ferme est encore en train de ranger sa fenêtre derrière le hub (null = fini) */
let closing: Promise<void> | null = null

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
  if (!s) {
    // (Un jeu se lance juste après la fermeture d'un panneau : le hub n'a plus à rester « toujours au-dessus »)
    if (!refocusHost) endHubOnTop?.()
    return
  }
  session = null
  clearInterval(s.timer)
  clearInterval(s.clickTimer)
  updateEscapeShortcut(null)
  if (ourCardShown(s)) unlockAfterCard(s)
  // (Le programme attend un dossier, ou une réponse : c'est annulé d'abord. Bloqué, il refuserait de fermer sa fenêtre. Sur
  //  l'écran de chargement, la question reste : le jeu arrive, ou le lancement est annulé, voir cancelPanelQuestion)
  // (Et une fenêtre n'est jamais fermée pendant qu'on la lit : son programme pourrait se figer, voir windowReader/index.ts)
  const cancels = [
    s.folder && s.folder.status !== 'done' ? s.folder.close() : null,
    behind && s.host === 'hub' && questionShown(s) ? s.question!.cancel() : null,
    behind && s.closeWindowsOnDismiss && (isReading() || isReadingButtons()) ? Promise.all([whenReaderRests(), whenButtonsRest()]) : null
  ].filter((cancel) => cancel !== null)
  const asksGone = cancels.length > 0 ? Promise.all(cancels).then(() => undefined) : null
  s.question?.stop()
  const cancelEpic = canCancelEpic(s)
  const hwnd = behind && refocusHost && !s.covered ? s.current?.hwnd : undefined
  const inFront = hwnd !== undefined && !s.hostWindow.isDestroyed() && wm.isShownAbove(hwnd, hostHwnd(s))
  if (!inFront) return finishClose(s, behind, refocusHost, cancelEpic, asksGone)
  // La fenêtre est devant : sa photo du moment prend d'abord sa place, et elle passe derrière, sans que rien ne se voie.
  // PUIS tout s'efface. Avant, elle était rangée et fermée sous les yeux du joueur : Epic repassait un instant devant,
  // en grand. (`recovering` : le cadre s'efface tel qu'il est. Sans ça, la légende d'une page empruntée changeait, et tout
  // se décalait)
  s.recovering = true
  closing = slipBehind(s, hwnd)
    .catch((error) => console.error('[launcher-panel] Erreur en rangeant la fenêtre', error))
    .then(() => finishClose(s, behind, refocusHost, cancelEpic, asksGone))
    .catch((error) => console.error('[launcher-panel] Erreur en fermant le panneau', error))
    .finally(() => {
      closing = null
    })
}

/**
 * La suite de closeLauncherPanel : le panneau s'efface, et les fenêtres sont rangées, puis fermées, derrière le hub.
 * `cancelEpic` : la fenêtre d'Epic était montrée, on peut cliquer sur son « Annuler » (voir canCancelEpic).
 * `asksGone` : ce qu'il demandait (un dossier, une réponse) est en train d'être annulé (null : il n'attendait rien).
 */
function finishClose(s: PanelSession, behind: boolean, refocusHost: boolean, cancelEpic: boolean, asksGone: Promise<void> | null): void {
  flashesHandledAt = Date.now() + AFTER_LEAVING_MS
  destroyPanelKeyboard() // (le clavier virtuel de la manette, s'il était ouvert)
  for (const h of s.borrowed) forgetFlash(h)
  // (Le panneau dessous dessine le même cadre, c'est lui qui s'efface. « Ouvrir à part » : la fenêtre reste, le masque
  //  s'efface en douceur et elle retrouve sa barre de titre)
  hidePanelMask(behind)
  if (!session) restPanelMask() // (sauf si un autre panneau s'est ouvert entre-temps)
  if (!s.hostWindow.isDestroyed()) s.hostWindow.removeListener('close', s.onHostClose)
  // Un autre panneau a pu s'ouvrir sur le même écran entre-temps : l'interface et le hub sont à lui, on n'y touche pas
  const replaced = !!session && session.host === s.host
  s.closed = true
  if (!replaced) {
    // Le panneau s'efface tout de suite, et la manette et le clavier reviennent au hub
    send(s, closedState(s.id))
    // (Pas si le hub vient de se cacher : un jeu se lance)
    if (refocusHost && s.host === 'hub' && !s.hostWindow.isDestroyed() && s.hostWindow.isVisible()) bringHubToFront()
  }
  // « Ouvrir à part » : le hub laisse la fenêtre passer devant lui
  if (!behind) letHubGo(s)
  // Epic avec sa boîte « Installer » ouverte refuse de se fermer : on clique d'abord sur son « Annuler », EN
  // CACHETTE (voir cancelEpicDialogs). Sa fenêtre est rangée et fermée ensuite.
  // Le joueur a cliqué lui-même sur « Annuler » (voir watchCrossClicks) : on laisse d'abord Epic lui obéir, SANS toucher à sa
  // fenêtre (changée de taille trop tôt, son bouton ne serait plus sous le clic).
  const clicked = s.boxGoneAt !== 0
  const epic = behind && s.closeWindowsOnDismiss && cancelEpic && (clicked || !!findEpicCancel(s.current!.hwnd))
  // Carte « Installer » de Gamer Room annulée : la boîte du magasin, cachée derrière le hub, est annulée aussi. D'abord :
  // sa fenêtre refuse parfois de se fermer tant que sa boîte est ouverte
  const cardCancel = behind ? (s.card?.cancel(stillStarting(s)) ?? null) : null
  const pending: (() => void)[] = []
  const later = (action: () => void): void => {
    if (epic || cardCancel || asksGone) pending.push(action)
    else action()
  }
  if (s.current) {
    const hwnd = s.current.hwnd
    later(() => releaseWindow(s, hwnd, behind))
  }
  if (s.host === 'curtain' && !replaced && !s.hostWindow.isDestroyed()) wm.keepAwakeBehind(hostHwnd(s), false)
  // Écran de chargement : le rideau avait été rangé sous la fenêtre (voir keepCurrentAboveCurtain), il redevient
  // « toujours au-dessus » comme avant (bouclier du lancement : les launchers restent derrière lui)
  raiseCurtain(s)
  // Les fenêtres ouvertes pour l'occasion sont fermées (pas avec « Ouvrir à part » : `behind` = false)
  const asked: bigint[] = []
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
        asked.push(h)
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
  if (refocusHost && s.host === 'curtain' && !replaced) bringCurtainToFront()
  // En DERNIER : le hub cesse d'être « toujours au-dessus » (voir keepHubOnTopUntilGone)
  let cancelling = !!cardCancel
  const last = (): void => {
    if (behind && refocusHost && s.host === 'hub') keepHubOnTopUntilGone(s, asked, () => cancelling, !!cardCancel)
    else letHubGo(s)
  }
  if (cardCancel) {
    const card = s.card
    trackCleanup({
      store: s.store,
      hurry: () => card?.stopWaiting(),
      done: Promise.all([cardCancel, asksGone])
        .then(() => {
          for (const action of pending) action()
        })
        .catch((error) => console.error('[launcher-panel] Erreur en rangeant la fenêtre du magasin', error))
        .finally(() => {
          cancelling = false
        })
    })
    // (Tout de suite : la boîte du magasin peut mettre un moment à venir, et le joueur a le droit d'aller ailleurs)
    return last()
  }
  if (!epic && !asksGone) return last()
  trackCleanup({
    store: s.store,
    done: Promise.resolve(asksGone)
      .then(() => (epic ? cancelEpicDialogs(s.current!.hwnd, clicked) : undefined))
      .then(() => {
        for (const action of pending) action()
        // (Le clic a donné la main à Epic : Gamer Room la reprend)
        if (refocusHost && s.host === 'hub' && getHub() && !session) bringHubToFront()
      })
      .catch((error) => console.error('[launcher-panel] Erreur en rangeant la fenêtre du programme', error))
      .finally(last)
  })
}

/** Panneau fermé : le hub reste « toujours au-dessus » entre ces deux durées (ms), le temps que les fenêtres se ferment */
const ON_TOP_MIN_MS = 300
const ON_TOP_MAX_MS = 2_000
/**
 * Annulé pendant que le magasin démarre : ses fenêtres vont encore arriver. On guette la première pendant ce temps, puis
 * jusqu'à ce calme après la dernière (ms). Chacune est refermée, CLOSE_TRIES fois au plus (Steam remontre parfois la sienne).
 */
const STARTING_FIRST_MS = 25_000
const STARTING_CALM_MS = 8_000
const CLOSE_TRIES = 4
/** Pareil quand la carte « Installer » a été annulée avant que la fenêtre du magasin arrive (il tournait déjà) */
const LATE_CALM_MS = 2_000
/** Magasins dont on referme les fenêtres en retard (closeLateWindows), et celles qui étaient déjà là avant : pas touchées */
const lateStores = new Map<string, Set<bigint>>()

/**
 * Annulé veut dire annulé. Le joueur a fermé le panneau pendant « Steam démarre… », ou juste avant que la fenêtre du magasin
 * arrive : les fenêtres qui viennent encore (« Installer » comprise) sont refermées au fur et à mesure, cachées derrière le hub ;
 * le magasin finit de démarrer, près de l'horloge. Renvoie « est-ce fini ? ».
 *  - `windows` : les fenêtres fermées avec le panneau (celles-ci s'y ajoutent) ;
 *  - `busy` : sa boîte est en train d'être annulée (elle n'est peut-être pas encore arrivée).
 * S'arrête si le joueur va dans un autre programme, ou installe déjà autre chose chez ce magasin (voir openPanel).
 */
function closeLateWindows(s: PanelSession, windows: bigint[], busy: () => boolean): () => boolean {
  const startedAt = Date.now()
  const starting = stillStarting(s)
  const calm = starting ? STARTING_CALM_MS : LATE_CALM_MS
  let quietAt = startedAt + (starting && s.appeared.size === 0 ? STARTING_FIRST_MS : calm)
  /** Combien de fois on a demandé à chaque fenêtre de se fermer, et quand */
  const closed = new Map<bigint, { times: number; at: number }>()
  let over = false
  const stop = (): void => {
    clearInterval(timer)
    over = true
    if (lateStores.get(s.store) === s.before) lateStores.delete(s.store)
  }
  const look = (): void => {
    if (session?.store === s.store || s.hostWindow.isDestroyed()) return stop()
    const foreground = wm.getForegroundWindow()
    const pid = foreground === null ? process.pid : wm.getWindowPid(foreground)
    const inGamerRoom = pid === process.pid || s.programPids.has(pid) || session?.programPids.has(pid)
    if (!inGamerRoom && !isWindowExeOfStore(s.store, pathOf(pid))) return stop()
    if (busy()) {
      quietAt = Math.max(quietAt, Date.now() + LATE_CALM_MS)
      // (Epic refuse de se fermer tant que sa boîte est ouverte : on attend qu'elle soit annulée. Steam qui démarre : sa petite
      //  fenêtre, c'est sa boîte ; la fermer suffit)
      if (!starting || s.prefer !== 'small') return
    } else if (Date.now() > quietAt) return stop()
    if (isReading()) return // (jamais fermée pendant qu'on la lit : windowReader/index.ts)
    for (const w of s.candidates()) {
      const h = BigInt(w.hwnd)
      if (s.before.has(h) || s.borrowed.has(h) || !isWindowExeOfStore(s.store, pathOf(w.pid))) continue
      if (s.firstSeen.get(h) === s.openedAt && !windows.includes(h)) continue // (Epic : le joueur l'avait déjà ouverte avant)
      const last = closed.get(h) ?? { times: 0, at: windows.includes(h) ? startedAt : 0 }
      if (last.times >= CLOSE_TRIES || Date.now() - last.at < CLOSE_CHECK_MS) continue
      console.log(`[launcher-panel] Annulé avant que ${s.store} soit prêt : fenêtre "${w.title}" fermée`)
      closed.set(h, { times: last.times + 1, at: Date.now() })
      if (!windows.includes(h)) windows.push(h)
      quietAt = Date.now() + calm
      wm.requestCloseWindow(h)
      if (isAwaited(s, w)) s.card?.stopWaiting() // (c'était sa boîte : plus rien à attendre)
    }
  }
  const timer = setInterval(() => {
    try {
      look()
    } catch (error) {
      console.error('[launcher-panel] Erreur en fermant une fenêtre en retard', error)
      stop()
    }
  }, TICK)
  lateStores.set(s.store, s.before)
  return () => over
}

/** Pour l'arrêter avant (un jeu se lance) ; null = pas en cours */
let endHubOnTop: (() => void) | null = null

/**
 * Panneau fermé : le hub reste « toujours au-dessus » jusqu'à ce que ces fenêtres soient vraiment parties. Une fenêtre à
 * qui on demande de se fermer repasse parfois devant juste avant (Epic, en grand, un sixième de seconde ; Windows la
 * remettait aussi devant le hub à l'instant où il lâchait sa place) : derrière lui, ça ne se voit pas. Si le programme
 * reprend la main, le hub la reprend. Le joueur passe dans un autre programme : on le laisse tout de suite tranquille.
 *
 * `busy` : la boîte du magasin est en train d'être annulée (elle n'est peut-être pas encore arrivée) : pas fini.
 * `byCard` : la carte « Installer » a été annulée. Très vite, parfois : la fenêtre du magasin arrive alors APRÈS.
 */
function keepHubOnTopUntilGone(s: PanelSession, windows: bigint[], busy: () => boolean = () => false, byCard = false): void {
  endHubOnTop?.()
  let waitedUntil = Date.now()
  const moreToCome = s.cancelled && s.closeWindowsOnDismiss && (byCard || stillStarting(s))
  const allClosed = moreToCome ? closeLateWindows(s, windows, busy) : () => true
  let refocused = 0
  const end = (): void => {
    clearInterval(timer)
    if (endHubOnTop === end) endHubOnTop = null
    letHubGo(s)
  }
  const check = (): void => {
    // (Un autre panneau s'est ouvert, ou le hub se cache : plus rien à tenir)
    if (session || s.hostWindow.isDestroyed() || !s.hostWindow.isVisible()) return end()
    const waiting = busy() || !allClosed()
    if (waiting) waitedUntil = Date.now()
    const foreground = wm.getForegroundWindow()
    const pid = foreground === null ? 0 : wm.getWindowPid(foreground)
    if (foreground !== null && pid !== process.pid) {
      const ofProgram =
        s.programPids.has(pid) || windows.includes(BigInt(foreground)) || (waiting && isWindowExeOfStore(s.store, pathOf(pid)))
      if (!ofProgram) {
        if (s.hubTopmost) wm.stepBehind(hostHwnd(s), foreground)
        s.hubTopmost = false
        return end()
      }
      if (refocused++ < 5) bringHubToFront()
    }
    if (waiting) return
    const age = Date.now() - waitedUntil
    const open = windows.some((h) => wm.isWindowShown(h) && !wm.isMinimized(h))
    if (age > ON_TOP_MAX_MS || (age > ON_TOP_MIN_MS && !open)) end()
  }
  const timer = setInterval(() => {
    try {
      check()
    } catch (error) {
      console.error('[launcher-panel] Erreur en gardant le hub devant', error)
      end()
    }
  }, 60)
  endHubOnTop = end
}

/** Le hub redevient une fenêtre normale (sauf si un autre panneau s'en sert déjà), et les fenêtres montrées aussi. */
function letHubGo(s: PanelSession): void {
  for (const h of s.shown) if (!session?.shown.has(h)) wm.restoreWindowAnimations(h)
  if (s.host !== 'hub' || session?.host === 'hub') return
  if (s.hubTopmost && !s.hostWindow.isDestroyed()) wm.setTopmost(hostHwnd(s), false)
  s.hubTopmost = false
  keepBehindHubAwake(false)
}

/** Ferme le panneau s'il est sur cet hôte (ex. le lancement se termine : plus d'écran de chargement). */
export function closeLauncherPanelOn(host: 'hub' | 'curtain'): void {
  if (session?.host === host) closeLauncherPanel(true, false, false)
}

/**
 * Cette fenêtre est celle du JEU : le panneau n'y touche plus. Il l'a peut-être prise juste avant qu'on la reconnaisse
 * (« Afficher le launcher » appuyé pendant qu'elle s'ouvrait) : il l'aurait rétrécie pour la faire tenir dans son cadre.
 */
export function leaveToGame(hwnd: wm.Hwnd): void {
  if (session?.host !== 'curtain' || !session.candidates().some((w) => BigInt(w.hwnd) === BigInt(hwnd))) return
  console.log('[launcher-panel] Cette fenêtre est celle du jeu : le panneau la lui rend')
  closeLauncherPanel(true, false, false)
}

/** L'interface envoie l'emplacement réservé à la fenêtre (pixels CSS) : on le convertit en pixels réels de l'écran. */
export function setLauncherPanelSlot(slot: PanelSlot): void {
  const s = session
  if (!s || s.hostWindow.isDestroyed()) return
  try {
    // Pixels CSS → pixels réels de l'écran : zoom de la page × échelle de Windows (ex. 125 %), depuis le coin de la page
    const scale = screen.getDisplayMatching(s.hostWindow.getBounds()).scaleFactor * s.hostWindow.webContents.getZoomFactor()
    const page = wm.getClientScreenRect(hostHwnd(s))
    s.slot = {
      left: page.left + Math.round(slot.x * scale),
      top: page.top + Math.round(slot.y * scale),
      right: page.left + Math.round((slot.x + slot.width) * scale),
      bottom: page.top + Math.round((slot.y + slot.height) * scale)
    }
    if (s.current) place(s)
    else if (s.host === 'curtain') tick(s) // (sa fenêtre est déjà là : dans son cadre tout de suite)
  } catch (error) {
    console.error("[launcher-panel] Erreur sur l'emplacement du panneau", error)
  }
}

/** Une vérification (toutes les 300 ms). */
function tick(s: PanelSession): void {
  if (session !== s) return
  try {
    if (s.hostWindow.isDestroyed() || !s.hostWindow.isVisible()) return closeLauncherPanel(true, false)
    keepReader()
    // Les écrans d'accueil des launchers (Riot) ne sont jamais montrés : on attend leur vraie fenêtre
    // (sinon : panneau sur l'accueil, rideau levé, puis tout à refaire quand la vraie fenêtre la remplace)
    // (Ni la fenêtre « Choisir un dossier » : la carte « Installer » la remplit elle-même, sinon Gamer Room la remplace)
    // (Ni un menu que le joueur vient d'ouvrir dans la fenêtre : ce n'en est qu'un morceau)
    const own = s.candidates().filter((w) => !isLauncherSplash(s, w) && !isFolderChoice(s, w.hwnd) && !isPanelPopup(w.hwnd))
    for (const w of own) {
      s.programPids.add(w.pid)
      const path = pathOf(w.pid)
      if (path) s.programExes.add(path.toLowerCase())
    }
    lookForFolder(s)
    // 0. Le programme montré a-t-il APPELÉ la fenêtre d'un autre programme (page de connexion dans le navigateur…) ?
    //    Elle est empruntée et compte comme une de ses fenêtres. Et le retour, quand le launcher reprend la main.
    //    (Pas quand sa boîte « Installer » est lue : il n'a besoin de rien d'autre, et une fenêtre qui prend la main à ce
    //    moment-là n'a rien à voir avec lui. Pareil pendant qu'il attend un dossier)
    if (!s.noSummons && !(cardShown(s) && s.card!.understood) && !s.folder) watchSummons(s, own)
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
      // Pareil avec son bouton « Annuler »
      const cancelled = Date.now() - s.cancelClickAt < CROSS_CLICK_MS
      // Une autre fenêtre du programme vient d'arriver : elle remplace celle-ci (voir HANDOFF_MS), on l'attend
      const shownHwnd = BigInt(s.current.hwnd)
      const replaced = windows.some(
        (w) => BigInt(w.hwnd) !== shownHwnd && Date.now() - (s.firstSeen.get(BigInt(w.hwnd)) ?? 0) < HANDOFF_MS
      )
      if (replaced && s.closeWhenGone && !closedByCross) {
        console.log('[launcher-panel] Une nouvelle fenêtre la remplace : le panneau la suit')
      }
      if (((s.closeWhenGone || cancelled) && !replaced) || closedByCross) {
        if (closedByCross) console.log('[launcher-panel] Fermée par sa croix : panneau fermé')
        else if (cancelled) console.log('[launcher-panel] Fermée par son bouton « Annuler » : panneau fermé')
        s.current = null // (déjà fermée : rien à rendre)
        s.cancelled = closedByCross
        closeLauncherPanel(true)
        // (Si on s'est trompé de bouton, et qu'une fenêtre suit quand même : le panneau se rouvre avec elle)
        if (cancelled && !s.installStarted) watchLateWindow(s)
        return
      }
      if (s.host === 'curtain' && wm.windowExists(s.current.hwnd)) wm.setTopmost(s.current.hwnd, false)
      raiseCurtain(s)
      // (Son programme : s'il s'arrête lui aussi, le launcher redémarre sûrement, voir storeIsRestarting)
      s.gone = { pid: s.current.pid, exe: (pathOf(s.current.pid) ?? '').toLowerCase(), at: Date.now() }
      const passing = stillStarting(s)
      if (passing) forgetPassing(s, s.current.hwnd)
      s.current = null
      s.expected = null
      s.waitingSince = Date.now()
      // Magasin qui démarre : ce n'était qu'une fenêtre de PASSAGE (« Connexion… »), la bonne n'est pas encore venue. On
      // l'attend autant que la première. (Avant, le panneau se fermait 2 s après, sans rien montrer, et fermait même la
      // grande fenêtre de Steam en plein démarrage.)
      // (Pareil si on vient de la fermer pour redemander la bonne, voir askStoreAgain.)
      // (La GRANDE fenêtre d'un launcher qui se ferme toute seule, ce n'est pas normal : il redémarre peut-être pour
      //  se mettre à jour. On lui laisse le temps de s'arrêter, voir storeIsRestarting.)
      const first = passing || isAskingAgain(s)
      s.waitLimit = first ? s.waitFirst : s.prefer === 'large' ? Math.max(s.waitNext, MAIN_WINDOW_GONE_MS) : s.waitNext
      bringCardBack(s) // (c'était la fenêtre qui attendait le joueur, « Se connecter »… : la carte « Installer » reprend sa place)
      // Jamais de cadre vide pendant qu'on attend la suite (le CLUF, ou le début du téléchargement) : il s'efface
      leaveFrame(s)
    }

    // 1 bis. Installation : téléchargement lancé et plus de fenêtre à remplir → retour à l'étagère
    // (Epic garde sa grande fenêtre : c'est sa boîte « Installer » qui a disparu. Steam aussi, quand sa boîte était dedans.
    // Battle.net et Riot aussi, et on ne voit pas leurs boîtes : on attend que le jeu arrive vraiment.)
    const bigWindow = s.current && s.prefer === 'small' && !isDialogSized(s, s.current)
    const arriving = s.arriving && s.prefer === 'large' && !s.box
    if (s.installStarted && (!s.current || (s.boxGoneAt && !s.box) || bigWindow || arriving || cardShown(s))) {
      console.log('[launcher-panel] Téléchargement lancé : panneau fermé')
      return closeLauncherPanel(true)
    }

    // 2. Une fenêtre plus récente à montrer ? (ex. le CLUF après « Installer »)
    closeTwin(s, windows)
    const next = pickWindow(s, windows)
    const changing = !!next && BigInt(next.hwnd) !== (s.current ? BigInt(s.current.hwnd) : null)
    // Une autre fenêtre prend le relais (le contrat après « Installer » ; Epic → Ubisoft Connect, qui ouvre son
    // écran de chargement, puis sa fenêtre, puis « Installation de For Honor »…). Celle d'avant s'efface d'abord, et
    // la suivante n'apparaît qu'une fois tout calme : le joueur ne voit pas les fenêtres intermédiaires défiler, ni
    // le cadre changer de taille.
    if (changing && s.current && !s.covered) {
      console.log(`[launcher-panel] Fenêtre ${labelOf(s, next!)} prend le relais : celle d'avant s'efface`)
      leaveFrame(s)
    }
    if (next && changing && s.slot && !s.recovering) {
      if (s.current) {
        releaseWindow(s, s.current.hwnd, true)
        dropFrame(s) // (un cadre ne sert qu'à une fenêtre)
        if (BigInt(next.hwnd) !== s.cardWindow) bringCardBack(s)
      }
      // (Quand elle se cachera ou se fermera : d'un coup, sans que Windows la fasse rétrécir. Rendu par letHubGo)
      wm.disableWindowAnimations(next.hwnd)
      console.log(`[launcher-panel] Fenêtre ${labelOf(s, next)} montrée dans Gamer Room`)
      s.gone = null
      if (s.restartingSince) s.restartingSince = 0
      fitInPanel(s, next.hwnd)
      s.shown.add(BigInt(next.hwnd))
      s.current = next
      wakeHidden(s)
      s.expected = null
      s.lastChange = Date.now()
      s.lastShownAt = Date.now()
      sendState(s) // (le panneau prend la taille de la fenêtre, puis renvoie son emplacement)
      place(s)
    }

    // 2 bis. Installation : la demande est-elle restée sans réponse ? On la refait (storeStart.ts)… jusqu'à ce que la bonne
    //        fenêtre vienne, et jamais pendant que le joueur en regarde une (« Se connecter »…), ni juste après
    //        qu'une est partie (il vient peut-être d'y cliquer sur « Installer », la suite arrive)
    //        (Magasin qui démarre : pas avant sa première fenêtre, il n'entendrait pas. Et pas tant que le joueur est dans un
    //        autre programme : les fenêtres du magasin sont peut-être devant lui)
    if (s.current && isAwaited(s, s.current)) s.awaitedTaken = true
    if (s.card?.understood) s.awaitedTaken = s.awaitedShown = true // (sa boîte est lue : le magasin a démarré, et bien reçu la demande)
    //        (Ni pendant qu'il pose une question : il attend la réponse, voir followQuestion)
    const listening = (!stillStarting(s) || s.appeared.size > 0 || Date.now() - s.openedAt > STORE_SILENT_MS) && !questionShown(s)
    if (s.lostRequest && !s.awaitedTaken && !s.installStarted && s.covered && !s.revealing && !s.away && listening) {
      if (!storeSeenBesideHub(s, own)) s.lostRequest.check(Math.max(s.lastAppearance, s.coveredSince, s.gone?.at ?? 0))
    }

    wakeHidden(s)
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
    // 4 bis. Programme trop occupé pour dire où finit sa barre de titre (un magasin qui démarre) : son cadre est faux, elle
    //        reste cachée (étape 5). Dès qu'il répond, on donne le bon cadre au panneau
    const measured = !s.current || isMeasured(s.current.hwnd)
    if (s.current && measured !== s.measured) {
      if (measured) sendState(s)
      else if (s.covered) console.log(`[launcher-panel] ${labelOf(s, s.current)} ne répond pas encore : on attend pour la montrer`)
      s.lastChange = Date.now()
    }
    s.measured = measured
    keepHubAboveProgram(s)
    keepCurrentAboveHost(s)
    keepCurrentAboveCurtain(s)
    watchEpicBox(s, windows)
    dressWindow(s) // (après : le masque se range juste au-dessus de la fenêtre, là où elle est maintenant)
    watchLogin(s)
    followQuestion(s)
    if (session !== s) return // (la question a eu sa réponse : panneau fermé)
    if (s.asking !== questionShown(s)) sendState(s)
    updateEscapeShortcut(s)

    // 5. Tout est en place et ne bouge plus : le rideau se lève (fondu), on découvre le panneau prêt
    //    (Magasin qui démarre, voir storeStarting : c'est peut-être une fenêtre de passage, voir quietNeeded.
    //    Seulement pour la PREMIÈRE apparition : ensuite le magasin est démarré.)
    const coveredLongEnough = Date.now() - s.coveredSince >= (s.minCoveredMs ?? 0) || isDue(s)
    const quiet = quietNeeded(s)
    const folderChosen = !!s.folder && followFolder(s, s.folder)
    const windowReady =
      s.covered &&
      !s.recovering &&
      !s.revealing &&
      !!s.current &&
      !s.away && // (le joueur est dans un autre programme : elle apparaîtra à son retour)
      s.question?.state !== 'thinking' && // (on finit de la lire : ce n'est peut-être qu'une petite question)
      measured &&
      (s.folder // (elle attend un dossier, choisi dans Gamer Room : le joueur l'a déjà vue, elle revient dès que c'est fait)
        ? folderChosen
        : coveredLongEnough && Date.now() - quiet.since >= quiet.ms && isWorthShowing(s, s.current))
    // filet de sécurité : jamais d'attente à l'infini
    const tooLong = s.covered && !s.revealing && !!s.current && !s.away && !s.folder && Date.now() - s.coveredSince > maxCoveredTime(s)
    if (s.card) followCard(s, windowReady || tooLong)
    if (cardShown(s) || questionShown(s)) {
      // (Une carte de Gamer Room est à l'écran : la fenêtre du magasin reste cachée derrière lui)
    } else if (windowReady) {
      console.log('[launcher-panel] Fenêtre prête : elle apparaît')
      void revealWindow(s)
    } else if (tooLong) {
      console.log(`[launcher-panel] Toujours rien de prêt après ${maxCoveredTime(s) / 1000} s : elle apparaît quand même`)
      void revealWindow(s)
    }

    // 5 bis. Le magasin n'ouvrira rien tout seul (figé, ou fermé au moment où on lui demandait) : on s'en occupe
    askAfterLogin(s, own)
    const deaf = whyDeaf(s)
    if (deaf) void restartStore(s, deaf)

    // 6. Aucune fenêtre depuis trop longtemps : on referme le panneau… sauf si le launcher redémarre (mise à jour)
    if (!s.current && storeIsRestarting(s)) s.waitingSince = Date.now()
    // (Plus tôt si le magasin s'est arrêté pendant son démarrage, ou s'il n'a rien ouvert malgré plusieurs demandes)
    const hopeless = !s.current && ((stillStarting(s) && s.storeLife.stoppedFor(STORE_STOPPED_MS)) || (!s.awaitedTaken && !!s.lostRequest?.hopeless))
    // (Le joueur a répondu à une question du magasin, et sa boîte « Installer » n'est toujours pas là : il ne l'ouvrira plus)
    const refused = cardShown(s) && s.answeredAt !== 0 && s.card!.lostFor >= ANSWERED_WAIT_MS && Date.now() - s.answeredAt >= ANSWERED_WAIT_MS
    if (refused || (!s.current && (hopeless || Date.now() - s.waitingSince > s.waitLimit))) {
      console.log('[launcher-panel] Plus de fenêtre à montrer : panneau fermé')
      // (Le joueur n'a RIEN vu venir : il faut le lui dire. Avant, le panneau se refermait sans un mot.
      //  Pas si elle s'est ouverte à côté, dans la fenêtre du magasin : il l'a vue)
      if (!refused && s.installGameId && (!s.lastSeenAt || (cardShown(s) && !s.card?.isPressed)) && !s.installStarted && !storeSeenBesideHub(s, own)) {
        sendToHub(IPC.socialNotice, t('{store} n’a pas ouvert sa fenêtre d’installation. Réessaie dans un instant.', { store: s.store }))
      }
      closeLauncherPanel(true)
      if (s.installGameId && !s.installStarted) watchLateWindow(s)
    }
  } catch (error) {
    console.error('[launcher-panel] Erreur', error)
  }
}

/**
 * Le cadre à l'écran a fini de servir : il s'efface tel quel (l'interface le garde le temps de son départ), et un nouveau,
 * invisible, attend la fenêtre suivante. Un cadre ne change donc pas de taille sous les yeux du joueur.
 */
function dropFrame(s: PanelSession): void {
  if (!s.framed && !s.snapshot) return // (jamais vu)
  s.framed = false
  s.snapshot = null
  s.shadow = false
  s.view++
}

/**
 * La fenêtre montrée s'en va (fermée, ou une autre va la remplacer) : son cadre s'efface, le panneau attend la suite.
 * Elle passe d'abord derrière sans que ça se voie (slipBehind). On ne change de fenêtre qu'après
 * (`recovering`). `then` : une fois la fenêtre cachée (la rendre, si elle était empruntée).
 */
function leaveFrame(s: PanelSession, then?: () => void): void {
  const shown = s.current && wm.isWindowShown(s.current.hwnd) ? s.current.hwnd : null
  if (s.covered) {
    then?.()
    hidePanelMask(true)
    dropFrame(s)
    sendState(s)
    return
  }
  s.covered = true
  s.coveredSince = Date.now()
  s.recovering = true
  const finish = (): void => {
    then?.()
    dropFrame(s)
    s.recovering = false
    if (session === s) sendState(s)
  }
  if (!shown) {
    // Déjà partie : sa photo est restée dessous, le cadre s'efface avec elle
    hidePanelMask(true)
    return finish()
  }
  slipBehind(s, shown)
    .catch((error) => console.error('[launcher-panel] Erreur en rangeant la fenêtre', error))
    .finally(finish)
}

/**
 * La fenêtre montrée passe derrière le hub (ou l'écran de chargement) SANS QUE RIEN NE CHANGE à l'écran :
 *  1. sa photo du moment est dessinée dans le cadre, juste dessous, avec l'ombre que Windows met sous elle ;
 *  2. elle passe derrière le hub, qui reste « toujours au-dessus » : on voit sa photo, pile au même endroit ;
 *  3. le masque s'en va : le panneau dessine le même cadre.
 * Le panneau (ou seulement son cadre) peut alors s'effacer en douceur.
 */
async function slipBehind(s: PanelSession, hwnd: wm.Hwnd): Promise<void> {
  await putPhotoUnder(s, hwnd)
  raiseCurtain(s)
  if (wm.windowExists(hwnd)) {
    wm.setTopmost(hwnd, false)
    wm.sendToBack(hwnd)
  }
  if (s.topmost === BigInt(hwnd)) s.topmost = null
  // (Un programme occupé obéit un peu plus tard : le masque reste sur sa barre de titre en attendant)
  const until = Date.now() + LEAVING_BEHIND_MS
  while (Date.now() < until && wm.isShownAbove(hwnd, hostHwnd(s))) await wait(15)
  hidePanelMask(true)
}

/**
 * La fenêtre va partir : sa photo du moment et son ombre sont dessinées dans le cadre, juste dessous (rien ne change à
 * l'écran).
 */
async function putPhotoUnder(s: PanelSession, hwnd: wm.Hwnd): Promise<void> {
  // Boîte d'Epic qui vient de disparaître : on garde sa photo d'avant, et on n'attend rien (sa bibliothèque se voit à sa place)
  const boxGone = s.boxGoneAt !== 0 && !!s.box
  const photo = boxGone ? null : await snapshotOf(s, hwnd, LEAVING_PHOTO_MS)
  // (Un autre panneau s'est ouvert entre-temps : l'interface est à lui)
  if (session && session !== s && session.host === s.host) return
  if (photo) s.snapshot = photo
  s.shadow = wm.hasWindowShadow(hwnd)
  if (boxGone) sendState(s)
  else if (photo || s.shadow) await sendStatePainted(s, LEAVING_PAINT_MS)
}

/**
 * Un clic dans la fenêtre montrée (« Installer », « OK », sa croix…) : elle va peut-être se fermer. Sa photo est refaite
 * tout de suite et dessinée dessous : si elle disparaît, son cadre s'efface avec l'image qu'elle avait, jamais vide.
 * (Pas la boîte d'Epic : elle peut avoir déjà disparu de la fenêtre, on verrait sa bibliothèque.)
 */
async function refreshPhoto(s: PanelSession): Promise<void> {
  const target = s.current
  if (!target || s.covered || boxAreaOf(s, target.hwnd)) return
  const photo = await snapshotOf(s, target.hwnd, CLICK_PHOTO_MS)
  if (!photo || session !== s || s.current !== target || s.covered) return
  s.snapshot = photo
  sendState(s)
}

/** Temps laissé à cette photo : plus tard, la fenêtre a déjà commencé à changer (ms) */
const CLICK_PHOTO_MS = 150
/** La fenêtre s'en va : temps laissé au plus pour la photographier, dessiner sa photo, et la voir passer derrière (ms) */
const LEAVING_PHOTO_MS = 250
const LEAVING_PAINT_MS = 350
const LEAVING_BEHIND_MS = 400

/**
 * La fenêtre, prête et cachée derrière le hub (ou l'écran de chargement), apparaît dans le panneau, sans rien qui bouge :
 *  1. elle est photographiée ;
 *  2. le panneau apparaît avec sa photo et son ombre, à sa taille finale : il passe de flou à net pendant que le hub se floute
 *     derrière ;
 *  3. le masque se pose sur le cadre (il dessine le même) ; une fois qu'il est à l'écran, la vraie fenêtre passe devant le
 *     hub, sous lui, pile sur sa photo. Windows dessine son ombre avec elle : le cadre retire la sienne juste avant.
 * Pas de photo possible : le cadre apparaît vide, puis le masque, milieu PLEIN, fait apparaître la fenêtre en fondu.
 */
async function revealWindow(s: PanelSession): Promise<void> {
  if (!s.current || s.revealing) return
  s.revealing = true
  wakeHidden(s)
  const target = s.current
  const { folder } = s
  const stillWanted = (): boolean => session === s && s.current === target && wm.isWindowShown(target.hwnd)
  try {
    place(s) // (encore juste derrière nous : un autre programme a pu passer devant elle pendant qu'elle se préparait)
    const photoTime = stillStarting(s) ? STARTING_PHOTO_MS : FIRST_PHOTO_MS
    const [photo] = await Promise.all([snapshotOf(s, target.hwnd, photoTime), preparePanelMask()])
    // (Rien n'a encore changé à l'écran. Le joueur est parti dans un autre programme : elle apparaîtra à son retour)
    if (!stillWanted() || s.away) return
    s.snapshot = photo
    s.shadow = wm.hasWindowShadow(target.hwnd)
    s.ready = true
    s.framed = true
    s.folder = null // (la carte du choix d'un dossier s'efface pendant que le cadre apparaît)
    s.lastSeenAt = s.lastShownAt
    // (Epic, Battle.net, Riot : toute grande fenêtre montrée est la bonne)
    if (isAwaited(s, target) || (s.prefer === 'large' && !isDialogSized(s, target))) s.awaitedShown = true
    await sendStatePainted(s, APPEAR_MAX_MS)
    if (!stillWanted()) return
    await posePanelMask(maskTargetOf(s, target), hostHwnd(s), !photo)
    if (s.shadow && stillWanted()) {
      s.shadow = false
      await sendStatePainted(s, SHADOW_SWAP_MS)
    }
    if (!stillWanted()) {
      if (session === s) hidePanelMask(true)
      return
    }
    raiseUnderMask(target.hwnd)
    s.topmost = wm.isTopmost(target.hwnd) ? BigInt(target.hwnd) : null
    s.covered = false
    s.cardWindow = null
    keepCurrentAboveCurtain(s)
    sendState(s)
    if (s.focusWhenShown) {
      s.focusWhenShown = false
      wm.bringToFront(target.hwnd)
    }
    if (!photo) await uncoverPanelWindow()
  } catch (error) {
    console.error("[launcher-panel] Erreur pendant l'apparition de la fenêtre", error)
    s.covered = false
    s.shadow = false
  } finally {
    s.revealing = false
    if (session === s) wakeHidden(s)
    if (folder?.status === 'real' && s.folder !== folder) showRealFolder(s, folder)
  }
}

/**
 * Les fenêtres cachées derrière nous se dessinent-elles (wm.keepAwakeBehind) ? Il le faut pour celle qu'on va montrer : elle
 * arrive déjà remplie. Mais une fenêtre éveillée se croit VISIBLE, et pour Steam ça change tout : il n'ouvre « Installer » (ou le
 * contrat) dans une petite fenêtre À PART que si sa grande fenêtre ne se voit pas. Éveillée derrière le hub, elle « se voyait » :
 * la boîte s'ouvrait DEDANS, et le joueur attendait pour rien (Isaac, le 23/12/2026 ; règle lue dans l'interface de Steam).
 * Elles dorment donc, sauf le temps de préparer la bonne.
 */
function wakeHidden(s: PanelSession): void {
  const steamBox = !!s.installGameId && s.prefer === 'small'
  const w = s.current
  // (Une petite fenêtre qu'on est en train de lire, aussi : endormie, elle ne se met plus à jour)
  const read = !!w && s.question?.hwnd === BigInt(w.hwnd) && isDialogSized(s, w)
  const ready = !steamBox || (!!w && (isAwaited(s, w) || read || s.summoned.has(BigInt(w.hwnd))))
  // (Epic, Battle.net, Riot : tout se passe dans leur grande fenêtre, et Gamer Room la regarde jusqu'à la fermeture du panneau)
  const always = s.host === 'hub' && !steamBox
  const on = always || s.revealing || (s.covered && ready)
  if (s.host === 'hub') keepBehindHubAwake(on)
  else if (!s.hostWindow.isDestroyed()) wm.keepAwakeBehind(hostHwnd(s), on)
}

/**
 * Redemander « Installer » à Steam (storeStart.ts). Sa boîte s'est sûrement ouverte dans sa grande fenêtre (voir wakeHidden), là
 * où le joueur ne la voit pas : on ferme d'abord cette grande fenêtre, et la boîte s'ouvre à part. Seulement celle qu'il a
 * ouverte pour nous, jamais celle du joueur. Steam reste ouvert près de l'horloge, et la rouvre avec la boîte.
 */
async function askStoreAgain(s: PanelSession, ask: () => Promise<void>): Promise<void> {
  const big = s.candidates().filter((w) => s.appeared.has(BigInt(w.hwnd)) && !isDialogSized(s, w) && !isHelperWindow(s, w))
  for (const w of big) wm.requestCloseWindow(w.hwnd)
  const until = Date.now() + BIG_CLOSED_MS
  while (big.some((w) => wm.isWindowShown(w.hwnd)) && Date.now() < until) await wait(50)
  if (session === s) await ask()
}

/** Temps laissé à Steam pour fermer sa grande fenêtre avant de lui redemander « Installer » (ms) */
const BIG_CLOSED_MS = 1_000

// ---------------------------------------------------------------------------------------------------------
//  Un magasin qui n'entend pas la demande
// ---------------------------------------------------------------------------------------------------------

/** Il était ouvert au moment du clic, et fermé depuis ce temps : il s'arrêtait déjà quand on lui a parlé (ms) */
const STORE_CLOSED_MS = 2_000

/** Aucune fenêtre de lui n'est jamais venue. Est-ce parce qu'il est figé, ou qu'il se fermait pile au moment du clic ? */
function whyDeaf(s: PanelSession): 'frozen' | 'closed' | null {
  if (!s.ask || s.restarted || s.current || s.lastShownAt || s.installStarted) return null
  if (s.freeze.check()) return 'frozen'
  // (Il démarrait pour nous : il se met peut-être à jour, on lui laisse plus de temps pour revenir)
  return s.storeLife.stoppedFor(s.storeLife.wasOpen ? STORE_CLOSED_MS : STORE_STOPPED_MS) ? 'closed' : null
}

/**
 * Il n'ouvrira rien tout seul : il est arrêté s'il est figé (Battle.net seulement : frozenStore.ts), puis la demande est refaite, comme
 * s'il avait été fermé au moment du clic. On ne peut pas l'arrêter : le joueur le sait tout de suite, au lieu d'attendre pour rien.
 */
async function restartStore(s: PanelSession, why: 'frozen' | 'closed'): Promise<void> {
  s.restarted = true
  s.wasFrozen = why === 'frozen'
  sendState(s)
  try {
    const now = why === 'frozen' ? await stopFrozenStore(s.store) : 'stopped'
    if (session !== s) return
    if (now === 'awake') {
      // (Il répond de nouveau, au dernier moment : il finira peut-être ce qu'on lui a demandé)
      s.restarted = s.wasFrozen = false
      return sendState(s)
    }
    if (now === 'refused') {
      console.log(`[launcher-panel] ${s.store} est figé : panneau fermé`)
      sendToHub(IPC.socialNotice, t('{store} ne répond plus. Ferme-le avec le Gestionnaire des tâches (Ctrl + Maj + Échap), puis réessaie.', { store: s.store }))
      return closeLauncherPanel(true)
    }
    console.log(`[launcher-panel] ${s.store} redémarre : la demande est refaite`)
    s.storeStarting = true
    s.awaitedShown = false
    s.storeLife = new StoreLife(s.store)
    s.waitFirst = s.waitLimit = STARTING_WAIT_MS
    s.waitingSince = s.coveredSince = s.lastChange = s.lastAppearance = Date.now()
    sendState(s)
    await s.ask!()
  } catch (error) {
    console.error(`[launcher-panel] ${s.store} ne redémarre pas`, error)
    if (session !== s) return
    sendToHub(IPC.socialNotice, t('{store} n’a pas ouvert sa fenêtre d’installation. Réessaie dans un instant.', { store: s.store }))
    closeLauncherPanel(true)
  }
}

/** Battle.net : le joueur est connecté, sa grande fenêtre est là depuis ce temps, et toujours pas la page du jeu (ms) */
const AFTER_LOGIN_MS = 4_000

/**
 * Battle.net était déjà ouvert, sur « Se connecter » : il n'a pas retenu la page qu'on lui demandait. Le joueur connecté, on la lui
 * redemande, une fois. (Démarré PAR cette demande, il s'en souvient : on ne la refait que si la carte ne trouve pas le jeu.)
 */
function askAfterLogin(s: PanelSession, windows: wm.WindowInfo[]): void {
  if (!s.ask || s.installStarted) return
  const login = windows.some((w) => isLoginTitle(w.title))
  s.loginSeen ||= login
  if (login || !s.loginSeen || !windows.some((w) => !isDialogSized(s, w))) {
    s.homeSince = 0
    return
  }
  s.homeSince ||= Date.now()
  if (Date.now() - s.homeSince < AFTER_LOGIN_MS) return
  s.loginSeen = false
  if (s.card ? s.card.understood : s.storeStarting) return
  console.log(`[launcher-panel] Le joueur est connecté à ${s.store} : on lui redemande la page du jeu`)
  s.ask().catch((error) => console.warn('[launcher-panel] Demande refaite impossible', error))
}

/** On n'a pas fini de redemander sa fenêtre au magasin, et elle n'est pas encore venue. */
function isAskingAgain(s: PanelSession): boolean {
  return !s.awaitedTaken && !s.installStarted && !!s.lostRequest?.stillAsking
}

/**
 * La grande fenêtre du magasin, déjà ouverte avant le clic, se voit-elle à côté de Gamer Room (2e écran, hub dans une fenêtre) ?
 * La boîte « Installer » s'est alors ouverte dedans, sous les yeux du joueur : la redemander la ferait repartir de zéro.
 */
function storeSeenBesideHub(s: PanelSession, windows: wm.WindowInfo[]): boolean {
  const hub = wm.getWindowScreenRect(hostHwnd(s))
  return windows.some((w) => {
    if (!s.before.has(BigInt(w.hwnd)) || isHelperWindow(s, w) || isDialogSized(s, w) || wm.isMinimized(w.hwnd)) return false
    const width = Math.min(w.rect.right, hub.right) - Math.max(w.rect.left, hub.left)
    const height = Math.min(w.rect.bottom, hub.bottom) - Math.max(w.rect.top, hub.top)
    const hidden = Math.max(0, width) * Math.max(0, height)
    // (Une fenêtre agrandie dépasse de l'écran de quelques pixels invisibles)
    return hidden < 0.95 * (w.rect.right - w.rect.left) * (w.rect.bottom - w.rect.top)
  })
}

/**
 * Temps laissé à la fenêtre pour avoir quelque chose à photographier (ms) : un programme qui démarre, ou qui dormait
 * derrière le hub (wm.keepAwakeBehind), met parfois un instant à se dessiner. Avant, on montrait une fenêtre toute noire.
 */
const FIRST_PHOTO_MS = 1_200
/** Pareil, pour un magasin qui démarre : il occupe tout le PC, et rien ne presse, le joueur lit « Steam démarre… » (ms) */
const STARTING_PHOTO_MS = 4_000
const PHOTO_RETRY_MS = 80
/** Temps laissé au panneau pour apparaître (sa mise au point : --panel-time, styles.css), au plus (ms) */
const APPEAR_MAX_MS = 1_200
/** Temps laissé au cadre pour retirer son ombre avant que la fenêtre arrive avec la sienne, au plus (ms) */
const SHADOW_SWAP_MS = 400

/** Numéro de la dernière photo */
let photoCount = 0

/**
 * Photo du contenu de la fenêtre (sous sa barre de titre : là où on la voit dans le trou du masque), à dessiner dans
 * le cadre. Windows demande à la fenêtre de se dessiner dans l'image (wm.captureWindow…) : ça marche même cachée
 * derrière le hub. Dans un autre fil, et jamais plus de `maxMs` : un programme occupé ne fait pas attendre Gamer Room.
 * Encore vide (toute d'une couleur) : on réessaie. null si ce n'est pas possible.
 */
async function snapshotOf(s: PanelSession, hwnd: wm.Hwnd, maxMs: number): Promise<PanelSnapshot | null> {
  const until = Date.now() + maxMs
  try {
    while (wm.isWindowShown(hwnd)) {
      const image = await Promise.race([wm.captureWindowInBackground(hwnd), wait(until - Date.now()).then(() => null)])
      const photo = image && seenInFrame(s, hwnd, image)
      if (photo) return photo
      if (Date.now() + PHOTO_RETRY_MS >= until) break
      await wait(PHOTO_RETRY_MS)
    }
  } catch (error) {
    console.warn('[launcher-panel] Photo de la fenêtre impossible', error)
  }
  return null
}

/** Ce que le masque laisse voir de cette fenêtre (pixels réels, depuis son coin en haut à gauche). */
function holeOf(s: PanelSession, hwnd: wm.Hwnd): { x: number; y: number; width: number; height: number } {
  const rect = wm.getWindowScreenRect(hwnd)
  const seen = maskHole(hwnd, boxAreaOf(s, hwnd))
  return { x: seen.left - rect.left, y: seen.top - rect.top, width: seen.right - seen.left, height: seen.bottom - seen.top }
}

/** La partie de cette photo que le joueur voit dans le cadre, ou null (rien de dessiné, tailles qui ne vont pas ensemble). */
function seenInFrame(s: PanelSession, hwnd: wm.Hwnd, image: { width: number; height: number; pixels: Buffer }): PanelSnapshot | null {
  const { x, y, width, height } = holeOf(s, hwnd)
  if (x < 0 || y < 0 || width <= 0 || height <= 0 || x + width > image.width || y + height > image.height) return null
  const pixels = new Uint8Array(width * height * 4)
  for (let row = 0; row < height; row++) {
    const start = ((y + row) * image.width + x) * 4
    pixels.set(image.pixels.subarray(start, start + width * 4), row * width * 4)
  }
  return looksBlank(pixels, width) ? null : { id: ++photoCount, pixels, x, y, width, height }
}

/** Photo toute d'une couleur (fenêtre pas encore dessinée, ou qui ne sait pas se dessiner dans une image) ? */
function looksBlank(pixels: Uint8Array, width: number): boolean {
  const colors = new Uint32Array(pixels.buffer)
  const color = (i: number): number => colors[i] & 0xffffff // (le 4e octet ne veut rien dire)
  for (let y = 0; y < colors.length / width; y += 17) {
    for (let x = 0; x < width; x += 13) if (color(y * width + x) !== color(0)) return false
  }
  return true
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
  if (isDue(s)) return true // (le joueur doit s'y connecter…)
  if (isHelperWindow(s, w)) return titleNamesGame(s, w)
  // La carte « Installer » s'est retirée pour elle. (Epic : un instant de plus, le temps de repérer sa boîte et de ne montrer
  // qu'elle, voir watchEpicBox)
  if (s.cardWindow === BigInt(w.hwnd) && (s.store !== 'Epic Games' || Date.now() - s.coveredSince >= CARD_WINDOW_WAIT_MS)) return true
  // Steam (installation par une PETITE fenêtre à part, `prefer: 'small'`) : sa grande fenêtre n'est pas celle qu'on
  // attend. Steam fermé au clic l'ouvre en démarrant, parfois quelques secondes avant « Installer » : elle était
  // montrée, puis remplacée par la petite (deux fenêtres de tailles différentes à la suite). Elle n'est montrée que
  // si rien d'autre ne vient (Steam y affiche une erreur, sa page…). Et pas tant qu'on lui redemande « Installer »
  // (storeStart.ts) : une fois sa grande fenêtre montrée, on ne redemande plus. Un Steam lent n'avait que deux chances.
  if (s.installGameId && s.prefer === 'small' && !isDialogSized(s, w)) {
    return !isAskingAgain(s) && Date.now() - s.lastChange >= BIG_WINDOW_WAIT_MS
  }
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
  if (!s.card && findEpicCancel(w.hwnd)) return true // (avec la carte, sa boîte est lue : pas besoin de photo)
  // Pas de boîte « Installer », mais Epic attend le JOUEUR (se connecter, accepter quelque chose, une erreur…) :
  // sa fenêtre ne bouge plus et aucun autre programme n'a pris le relais. On la montre, au lieu de la laisser
  // cachée derrière le hub jusqu'au filet de sécurité (15 s : le joueur allait la chercher derrière).
  // (Gamer Room ne lit pas le contenu de la fenêtre : seulement ces signes, comme pour les lancements bloqués)
  const wait = stillStarting(s) ? WAITS_FOR_PLAYER_STARTING_MS : WAITS_FOR_PLAYER_MS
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

/** Une fenêtre de cette taille n'est-elle qu'une petite boîte ? (Sert aussi pendant un lancement : launchQuestions.ts) */
export function isDialogRect(rect: wm.Rect): boolean {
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
  // Écran de chargement : elle est là depuis un moment, le joueur l'attend
  if (s.host === 'curtain') return { since: s.lastChange, ms: LOADING_SETTLE_MS }
  // Epic : sa boîte « Installer » est repérée, c'est elle qui compte (voir watchEpicBox)
  if (s.box && s.current && boxAreaOf(s, s.current.hwnd)) return { since: s.box.since, ms: BOX_STILL_MS }
  if (isDue(s)) return { since: s.lastChange, ms: SETTLE_MS }
  if (!stillStarting(s) || !s.current) return { since: s.lastChange, ms: SETTLE_MS }
  // (Petite fenêtre : celles qui arrivent après elle ne la remplacent plus, voir pickWindow. Elles ne comptent pas.)
  if (isAwaited(s, s.current)) {
    return s.prefer === 'small'
      ? { since: s.lastChange, ms: SETTLE_MS }
      : { since: Math.max(s.lastChange, s.lastAppearance), ms: MAIN_WINDOW_SETTLE_MS }
  }
  return { since: Math.max(s.lastChange, s.lastAppearance), ms: STARTUP_SETTLE_MS }
}

/**
 * Le magasin était fermé au clic (voir storeStarting), et le joueur n'a pas encore vu la fenêtre qu'on attend : il démarre
 * encore. Il a pu voir une fenêtre de passage qui dure (la mise à jour de Steam, « Se connecter ») : la bonne vient après.
 */
function stillStarting(s: PanelSession): boolean {
  return !!s.storeStarting && !s.awaitedShown
}

/**
 * Magasin qui démarre : une fenêtre de passage vient de se fermer. Si le joueur ne l'a pas vue, c'est comme si elle n'était
 * jamais venue : une fenêtre arrivée AVANT elle peut encore être montrée (la grande fenêtre de Steam, s'il ne vient rien
 * d'autre : il y affiche peut-être une erreur). Voir pickWindow.
 */
function forgetPassing(s: PanelSession, hwnd: wm.Hwnd): void {
  if (!s.covered) return
  s.shown.delete(BigInt(hwnd))
  s.lastShownAt = s.lastSeenAt
  if (wm.windowExists(hwnd)) wm.restoreWindowAnimations(hwnd) // (seulement cachée)
}

/**
 * La fenêtre a été redemandée (storeStart.ts), mais la première demande avait marché, juste plus lentement que prévu (vieux
 * PC…) : le magasin ouvre deux fois la même. La deuxième est refermée tout de suite, sans être montrée. Pareil quand le
 * joueur annule puis reclique pendant que le magasin démarre (askedBefore).
 */
function closeTwin(s: PanelSession, windows: wm.WindowInfo[]): void {
  const current = s.current
  const askedAt = s.lostRequest?.askedAgainAt || (s.askedBefore ? s.openedAt : 0)
  if (!current || !askedAt || !isAwaited(s, current)) return
  const since = Math.max(askedAt, s.firstSeen.get(BigInt(current.hwnd)) ?? 0)
  const sizeOf = (hwnd: wm.Hwnd): string => {
    const r = s.firstRects.get(BigInt(hwnd))
    return r ? `${r.right - r.left}×${r.bottom - r.top}` : ''
  }
  for (const w of windows) {
    const h = BigInt(w.hwnd)
    if (h === BigInt(current.hwnd) || s.twins.has(h) || w.pid !== current.pid || w.title !== current.title) continue
    const seen = s.firstSeen.get(h) ?? 0
    if (seen < askedAt || seen - since > TWIN_MS || sizeOf(w.hwnd) !== sizeOf(current.hwnd)) continue
    console.log(`[launcher-panel] "${w.title}" ouverte deux fois : la deuxième est refermée`)
    s.twins.add(h)
    wm.requestCloseWindow(w.hwnd)
  }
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

/** Écran de chargement : calme demandé avant de montrer une fenêtre du lancement (ms) */
const LOADING_SETTLE_MS = 250
/** Magasin fermé au clic : une fenêtre qui est peut-être « de passage » n'est montrée qu'après ce calme (ms) */
const STARTUP_SETTLE_MS = 4_000
/** Magasin fermé au clic : sa grande fenêtre vient de s'ouvrir, elle charge encore sa page (ms) */
const MAIN_WINDOW_SETTLE_MS = 1_200
/** Magasin qui s'est arrêté pendant son démarrage : on attend encore ça (il se relance peut-être, pour se mettre à jour) (ms) */
const STORE_STOPPED_MS = 6_000
/** Magasin qui démarre sans ouvrir la moindre fenêtre : on lui redemande quand même la bonne après ce temps (ms) */
const STORE_SILENT_MS = 12_000
/** Fenêtre redemandée : la même qui arrive deux fois dans ce délai est une copie (ms) */
const TWIN_MS = 10_000

/** Un launcher d'éditeur qui démarre peut être long (Ubisoft Connect : ~10 s) : filet de sécurité plus long */
const HELPER_MAX_COVERED_MS = 30_000
/** Un magasin qui démarre (et se met peut-être à jour) aussi */
const STARTUP_MAX_COVERED_MS = 40_000
function maxCoveredTime(s: PanelSession): number {
  if (s.current && isHelperWindow(s, s.current)) return HELPER_MAX_COVERED_MS
  return stillStarting(s) ? STARTUP_MAX_COVERED_MS : MAX_COVERED_MS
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
    // (Ici parce que c'est regardé très souvent : rien ne doit se voir quand le programme ouvre une boîte de dialogue)
    if (s.current && !s.covered && !s.recovering && !s.revealing) keepMaskAbove()
    lookForFolder(s)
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
    if (!down && s.boxCancelHeld) {
      // Epic : « Annuler » ou la croix de sa boîte, relâché : comme Échap, tout de suite. Attendre que la boîte ait disparu
      // laissait voir la bibliothèque d'Epic à sa place, 2 ou 3 images. (`boxGoneAt` : on garde la photo de la boîte)
      s.boxCancelHeld = false
      if (s.box && s.current && isOnBoxCancel(s.box, s.current.hwnd)) {
        console.log('[launcher-panel] Epic : boîte « Installer » annulée, panneau fermé')
        s.boxGoneAt = Date.now()
        closeLauncherPanel(true)
        return
      }
    }
    // (Pas tant qu'elle est cachée derrière le hub : le joueur ne la voit pas, son clic n'est pas pour elle. Un clic à
    //  l'endroit de son « Annuler » passait pour une annulation.)
    if (down && !s.mouseWasDown && s.current && !s.covered && wm.isWindowShown(s.current.hwnd)) {
      const cursor = wm.getCursorPos()
      const rect = wm.getWindowScreenRect(s.current.hwnd)
      const scale = screen.getDisplayNearestPoint(screen.screenToDipPoint(cursor)).scaleFactor || 1
      const box = boxAreaOf(s, s.current.hwnd) ? s.box : null
      if (box) {
        // La boîte d'Epic : sa croix ou son « Annuler » (le joueur annule), ou « Installer ». On regarde vite si elle
        // disparaît, pour ne pas laisser voir la bibliothèque d'Epic à sa place
        s.boxCancelHeld = isOnBoxCancel(box, s.current.hwnd)
        if (s.boxCancelHeld) s.crossClickAt = Date.now()
        for (const delay of LOOKS_AFTER_CLICK) setTimeout(() => session === s && watchEpicBox(s), delay)
        s.mouseWasDown = down
        return
      }
      const inCorner =
        cursor.x < rect.right &&
        cursor.x >= rect.right - CROSS_ZONE_WIDTH * scale &&
        cursor.y >= rect.top &&
        cursor.y < rect.top + CROSS_ZONE_HEIGHT * scale
      if (inCorner) s.crossClickAt = Date.now()
      const inWindow = cursor.x >= rect.left && cursor.x < rect.right && cursor.y >= rect.top && cursor.y < rect.bottom
      if (inWindow) {
        s.card?.noteClick()
        void refreshPhoto(s)
        if (isStoreDialog(s)) {
          // (Le dernier clic décide : « Annuler » raté, puis « Installer »)
          s.cancelClickAt = isCancelButtonAt(cursor, rect, scale) ? Date.now() : 0
          for (const delay of LOOKS_AFTER_CLICK) setTimeout(() => closedAfterClick(s) && tick(s), delay)
        }
      }
    }
    s.mouseWasDown = down
  } catch (error) {
    console.error('[launcher-panel] Erreur en regardant les clics', error)
  }
}

/** Une petite fenêtre de Steam pendant une installation (« Installer », le contrat…) : elle pose une question, puis se ferme */
function isStoreDialog(s: PanelSession): boolean {
  return s.host === 'hub' && !!s.installGameId && s.prefer === 'small'
}

/** Ce clic est-il sur un bouton GRIS du bas de la fenêtre (« Annuler », « Refuser ») ? Voir clickedButton.ts. */
function isCancelButtonAt(cursor: { x: number; y: number }, window: wm.Rect, scale: number): boolean {
  if (cursor.y < window.bottom - BUTTONS_HEIGHT * scale) return false
  const [w, h] = [Math.round((LOOK_WIDTH * scale) / 2), Math.round((LOOK_HEIGHT * scale) / 2)]
  const under = wm.captureScreenRect({ left: cursor.x - w, top: cursor.y - h, right: cursor.x + w, bottom: cursor.y + h })
  return !!under && isGreyButton(under)
}

/** La fenêtre montrée s'est-elle fermée ? (regardé souvent après un clic dedans : le panneau suit tout de suite) */
function closedAfterClick(s: PanelSession): boolean {
  return session === s && !!s.current && !wm.isWindowShown(s.current.hwnd)
}

// ---------------------------------------------------------------------------------------------------------
//  La carte « Installer » de Gamer Room (installCard/)
// ---------------------------------------------------------------------------------------------------------

/** La carte se retire devant la fenêtre d'Epic : on laisse ce temps à watchEpicBox pour y repérer sa boîte (ms) */
const CARD_WINDOW_WAIT_MS = 2_000

/** La carte est-elle à l'écran ? (La fenêtre du magasin reste alors cachée derrière le hub.) */
function cardShown(s: PanelSession): boolean {
  return !!s.card && !s.cardAside
}

/** Une carte de Gamer Room (« Installer », une question, le choix d'un dossier) est-elle à l'écran, à la place de la fenêtre ? */
function ourCardShown(s: PanelSession): boolean {
  return cardShown(s) || questionShown(s) || (!!s.folder && !s.recovering)
}

/** Cette fenêtre du magasin n'est-elle qu'une boîte ? Petite, ou ouverte par une autre de ses fenêtres (celle de Battle.net fait 920 pixels de large). */
function isBox(s: PanelSession, hwnd: bigint): boolean {
  return isDialogRect(s.firstRects.get(hwnd) ?? wm.getWindowScreenRect(hwnd)) || wm.hasOwner(hwnd)
}

/** Ce que la carte demande au panneau. */
function cardHostOf(s: PanelSession): StoreCardHost {
  return {
    windows: () => storeWindowsOf(s),
    isBox: (hwnd) => isBox(s, hwnd),
    keepFocus: () => {
      const foreground = session === s && !s.away ? wm.getForegroundWindow() : null
      if (foreground !== null && s.programPids.has(wm.getWindowPid(foreground))) bringHubToFront()
    },
    changed: () => {
      if (session === s) sendState(s)
    },
    giveUp: (why, hwnd) => {
      if (session !== s) return
      // (Cette fenêtre ne pose peut-être qu'une petite question : on la lit d'abord, la carte reste en attendant)
      const ask = hwnd === null ? null : askAbout(s, hwnd)
      if (ask?.state === 'thinking') s.leaving = { why, hwnd }
      else dropCard(s, why, hwnd)
    },
    done: () => {
      if (session !== s) return
      console.log(`[launcher-panel] ${s.store} a tout ce qu'il lui faut : panneau fermé`)
      // (Le hub affiche « Préparation… » sous le jeu en même temps que le panneau s'en va)
      if (s.installGameId) noteInstallAsked(s.installGameId, true, s.card?.view.diskBytes ?? null)
      closeLauncherPanel(true)
      if (!s.installStarted) watchLateWindow(s) // (un contrat à accepter peut encore arriver)
    }
  }
}

/** Les fenêtres où chercher la boîte du magasin : les siennes seulement, les petites d'abord (Steam en ouvre une exprès). */
function storeWindowsOf(s: PanelSession): bigint[] {
  const area = (w: wm.WindowInfo): number => (w.rect.right - w.rect.left) * (w.rect.bottom - w.rect.top)
  return s
    .candidates()
    .filter((w) => !s.twins.has(BigInt(w.hwnd)) && isWindowExeOfStore(s.store, pathOf(w.pid)) && !wm.isFolderWindow(w.hwnd))
    .filter((w) => !isLauncherSplash(s, w)) // (rien à y lire, et il se ferme tout seul)
    .sort((a, b) => area(a) - area(b))
    .map((w) => BigInt(w.hwnd))
}

/**
 * Personne d'autre ne prend la main pendant que la carte est à l'écran : la boîte du magasin s'ouvre CACHÉE derrière le hub, et
 * la touche Entrée du joueur y aurait validé l'installation à sa place. (Windows enlève ce verrou à la moindre occasion.)
 */
function lockForCard(s: PanelSession): void {
  if (s.host === 'hub' && ourCardShown(s) && inGamerRoom(s)) wm.lockForeground(true)
}

/** Plus de carte. (Écran de chargement : ce verrou est celui du lancement, gameLauncher.ts : on n'y touche pas.) */
function unlockAfterCard(s: PanelSession): void {
  if (s.host === 'hub') wm.lockForeground(false)
}

/**
 * La carte est là (ou de côté) : la boîte du magasin est-elle arrivée, et comprise ? `ready` : sa fenêtre est prête à être
 * montrée, et n'attend plus que le joueur.
 */
function followCard(s: PanelSession, ready: boolean): void {
  const card = s.card!
  card.look(s.cardAside)
  if (s.cardAside) {
    // Le joueur vient de se connecter, et la boîte d'Epic (ou la page du jeu, chez Riot) s'ouvre dans la MÊME fenêtre
    if (card.understood && !questionShown(s) && !s.recovering && !s.revealing) {
      bringCardBack(s)
      leaveFrame(s)
    }
    return
  }
  lockForCard(s)
  if (card.understood || s.leaving) return
  const puzzledBy = card.puzzledBy
  // Une boîte inconnue : juste une petite question ? Gamer Room la pose, et la carte revient après
  const ask = puzzledBy === null ? null : askAbout(s, puzzledBy)
  if (ask?.state === 'thinking') return
  if (puzzledBy !== null && ask?.view) {
    console.log(`[launcher-panel] ${s.store} pose une question : elle prend la place de la carte « Installer »`)
    s.cardAside = true
    s.ready = true
    takeWindow(s, puzzledBy)
    sendState(s)
  } else if (puzzledBy !== null && !stillStarting(s)) {
    if (card.hasNotAsked) {
      // (Riot, Battle.net : elle était là avant qu'on demande leur boîte « Installer ». Une fois que le joueur s'en est occupé,
      //  la carte reprend sa place)
      takeWindow(s, puzzledBy)
      return stepAside(s, puzzledBy)
    }
    noteMisread(s.store)
    card.leave('une boîte que Gamer Room ne connaît pas', puzzledBy) // pas-a-traduire
  } else if (ready && s.current && !s.answeredAt && (isLogin(s) || Math.min(Date.now() - s.lastChange, card.lostFor) >= card.patience)) {
    // (Sa fenêtre « Installer » elle-même, qu'on n'arrive pas à lire : la carte ne reviendra pas. Deux fenêtres pour la même
    //  question, l'une après l'autre, ce serait incompréhensible)
    if (s.prefer === 'small' && isAwaited(s, s.current) && !isLogin(s)) {
      noteMisread(s.store)
      return card.leave('sa fenêtre « Installer » ne se lit pas', BigInt(s.current.hwnd)) // pas-a-traduire
    }
    stepAside(s, BigInt(s.current.hwnd))
  }
}

/** Cette fenêtre du magasin attend le joueur : la carte lui laisse la place, et reviendra toute seule (bringCardBack). */
function stepAside(s: PanelSession, hwnd: bigint): void {
  console.log(`[launcher-panel] ${labelOf(s, wm.getWindowInfo(hwnd))} attend le joueur : la carte « Installer » lui laisse la place`)
  s.cardAside = true
  s.waitedBehindCard = hwnd
  showStoreWindow(s)
}

/** La fenêtre du magasin (ou sa question) va prendre la place de la carte : le panneau, déjà à l'écran, y reste. */
function showStoreWindow(s: PanelSession): void {
  if (!ourCardShown(s)) unlockAfterCard(s)
  s.ready = true
  s.coveredSince = Date.now()
  if (s.current) fitInPanel(s, s.current.hwnd) // (cachée derrière la carte, elle avait gardé sa taille)
  sendState(s)
}

/**
 * La carte se retire pour de bon : Gamer Room ne comprend pas ce que demande le magasin, ou le joueur veut voir sa fenêtre.
 * `hwnd` : celle à montrer (elle était peut-être déjà ouverte avant : la grande fenêtre de Steam, avec sa boîte dedans).
 */
function dropCard(s: PanelSession, why: string, hwnd: bigint | null): void {
  console.log(`[launcher-panel] Carte « Installer » retirée (${why}) : la fenêtre de ${s.store} prend sa place`)
  s.card = null
  s.cardAside = false
  s.cardLeft = true
  s.minCoveredMs = 0 // (elle est là depuis un moment, cachée)
  if (hwnd !== null) {
    s.awaitedTaken = true
    takeWindow(s, hwnd)
  } else s.cardWindow = null
  showStoreWindow(s)
  tick(s)
}

/** Le panneau prend CETTE fenêtre, avant toutes les autres. (Elle était peut-être là avant lui.) */
function takeWindow(s: PanelSession, hwnd: bigint): void {
  s.cardWindow = hwnd
  s.before.delete(hwnd)
  if (!s.firstSeen.has(hwnd)) s.firstSeen.set(hwnd, Date.now())
}

/** La fenêtre qui attendait le joueur est partie : la carte reprend sa place (sauf si le magasin a déjà sa réponse). */
function bringCardBack(s: PanelSession): void {
  if (!s.card || !s.cardAside || s.card.isPressed) return
  console.log('[launcher-panel] La carte « Installer » revient')
  if (s.question?.asked && !s.card.hasPage) s.answeredAt = Date.now()
  dropQuestion(s)
  s.card.comeBack()
  if (s.waitedBehindCard !== null) s.realQuestions.delete(s.waitedBehindCard) // (sa question suivante pourra être posée par Gamer Room)
  s.cardWindow = s.waitedBehindCard = null
  s.cardAside = false
  lockForCard(s)
}

/** La carte « Installer » : le joueur choisit un disque, un dossier ou une case. C'est fait tout de suite chez le magasin. */
export function chooseInstall(choice: InstallChoice): void {
  if (session && cardShown(session)) session.card!.choose(choice)
}

/** … et il a cliqué sur « Installer ». */
export function giveInstallOrder(): void {
  if (session && cardShown(session)) session.card!.give()
}

/** « Voir la fenêtre de Steam » : la carte laisse la place à la vraie fenêtre. */
export function leaveInstallCard(): void {
  if (!session || !cardShown(session)) return
  session.asksQuestions = false // (la vraie, et rien d'autre)
  session.card!.leave('le joueur veut voir la vraie fenêtre') // pas-a-traduire
}

// ---------------------------------------------------------------------------------------------------------
//  Une petite question du programme, posée par Gamer Room (questionCard/)
// ---------------------------------------------------------------------------------------------------------

/** Question répondue, carte « Installer » revenue, et toujours pas de boîte du magasin : on n'attend plus (ms) */
const ANSWERED_WAIT_MS = 4_000

/** Une question du programme est-elle à l'écran, à la place de sa fenêtre ? */
function questionShown(s: PanelSession): boolean {
  return !!s.question?.view && s.covered && !s.recovering && !cardShown(s)
}

/** Ce que Gamer Room lit de cette fenêtre (voir BoxKind), ou null : c'est la vraie que le joueur doit voir. */
function readablePart(s: PanelSession, hwnd: bigint): BoxKind | null {
  if (!s.asksQuestions || s.realQuestions.has(hwnd) || s.borrowed.has(hwnd) || wm.isFolderWindow(hwnd)) return null
  if (isLoginTitle(wm.getWindowInfo(hwnd).title)) return null // (se connecter : toujours la vraie, watchLogin)
  const path = pathOf(wm.getWindowPid(hwnd))
  // (Un jeu, un installateur… : seulement les messages de Windows. Leurs propres fenêtres disent souvent tout avec des images)
  if (!isKnownLauncherExe(path)) return isBox(s, hwnd) && wm.isMessageBox(hwnd) ? 'window' : null
  if (isBox(s, hwnd)) return 'window'
  // Une grande fenêtre : seulement une boîte ouverte dedans (celles de Steam ne se signalent pas comme telles)
  return isSteamClientExe(path) ? 'any' : 'blocking'
}

/** Lit cette fenêtre : que veut-elle ? (La suite : questionChanged.) null : Gamer Room ne la lit pas. */
function askAbout(s: PanelSession, hwnd: bigint): QuestionAsk | null {
  if (s.question?.hwnd === hwnd) return s.question
  const part = readablePart(s, hwnd)
  if (!part) return null
  dropQuestion(s)
  const store = storeOfWindowExe(pathOf(wm.getWindowPid(hwnd)))
  const ask: QuestionAsk = new QuestionAsk(hwnd, part, {
    from: store ?? s.game?.name ?? s.store,
    store,
    game: s.game?.name ?? null,
    patient: () => s.host === 'hub' && !s.card,
    changed: () => {
      if (session === s && s.question === ask) questionChanged(s, ask)
    }
  })
  s.question = ask
  return ask
}

/** On sait maintenant ce que veut cette fenêtre (ou ça vient de changer). */
function questionChanged(s: PanelSession, ask: QuestionAsk): void {
  if (s.leaving && ask.state !== 'thinking') {
    // La carte « Installer » n'attendait que ça pour lui laisser la place
    const { why, hwnd } = s.leaving
    s.leaving = null
    return dropCard(s, why, hwnd)
  }
  tick(s)
  if (session === s && questionShown(s)) sendState(s)
}

/** À chaque vérification : la fenêtre choisie, encore cachée, pose-t-elle une petite question ? */
function followQuestion(s: PanelSession): void {
  if (cardShown(s)) return // (la carte « Installer » décide de ce qu'il faut lire : followCard)
  if (!s.covered || s.recovering || s.revealing) return dropQuestion(s) // (la vraie fenêtre est à l'écran : c'est au joueur)
  const current = s.current ? BigInt(s.current.hwnd) : null
  // Une autre fenêtre a pris sa place. (Ou elle va prendre celle d'une autre : voir takeWindow)
  if (s.question && current !== null && s.question.hwnd !== current && s.question.hwnd !== s.cardWindow) dropQuestion(s)
  if (current !== null && !s.folder && s.cardWindow === null) askAbout(s, current)
  const ask = s.question
  if (!ask || ask.state === 'thinking') return
  if (ask.state === 'none') {
    if (ask.asked) questionOver(s)
    return
  }
  if (ask.state === 'real') {
    s.realQuestions.add(ask.hwnd)
    dropQuestion(s)
    if (!ask.asked) return // (jamais posée par Gamer Room : elle apparaît comme d'habitude)
    console.log(`[launcher-panel] La fenêtre de ${s.store} prend la place de sa question`)
    s.minCoveredMs = 0
    takeWindow(s, ask.hwnd)
    return showStoreWindow(s)
  }
  s.ready = true
  s.waitingSince = Date.now()
  lockForCard(s)
  // (« Entrée » dans la fenêtre cachée y répondrait à la place du joueur)
  const foreground = wm.getForegroundWindow()
  if (foreground === null || BigInt(foreground) !== ask.hwnd) return
  if (s.host === 'hub') bringHubToFront()
  else bringCurtainToFront()
}

function dropQuestion(s: PanelSession): void {
  if (!s.question) return
  const shown = questionShown(s)
  s.question.stop()
  s.question = null
  if (shown && !ourCardShown(s)) unlockAfterCard(s)
}

/** Le joueur a répondu, et cette fenêtre n'a plus rien à lui demander. */
function questionOver(s: PanelSession): void {
  if (s.card && s.cardAside && !s.card.isPressed) {
    bringCardBack(s)
    return sendState(s)
  }
  // Une question par-dessus la grande fenêtre du magasin, où le joueur doit encore cliquer sur « Installer » : la voilà
  if (s.host === 'hub' && s.installGameId && s.current && wm.isWindowShown(s.current.hwnd) && !isDialogSized(s, s.current)) {
    dropQuestion(s)
    return showStoreWindow(s)
  }
  console.log('[launcher-panel] Question répondue : panneau fermé')
  closeLauncherPanel(true)
  if (s.installGameId && !s.installStarted) watchLateWindow(s) // (un contrat à accepter peut encore arriver)
}

/** Le joueur a répondu, dans la carte de Gamer Room. */
export async function answerQuestion(answer: QuestionAnswer): Promise<void> {
  const s = session
  if (!s || !questionShown(s)) return
  const cancelled = await s.question!.answer(answer)
  if (!cancelled) return
  // « Annuler » : le magasin ne fera rien de plus. Le lancement s'arrête, ou le panneau se ferme
  if (s.onCancelled) s.onCancelled()
  else if (session === s) closeLauncherPanel(true)
}

/** « Voir la fenêtre de Steam » : la vraie, à la place de sa question. */
export function showQuestionWindow(): void {
  if (session && questionShown(session)) session.question!.showReal()
}

/** Le lancement est annulé pendant qu'une question est posée : elle l'est aussi (elle resterait ouverte chez le magasin, cachée). */
export function cancelPanelQuestion(): void {
  if (session?.host === 'curtain' && questionShown(session)) void session.question!.cancel()
}

// ---------------------------------------------------------------------------------------------------------
//  Le magasin demande de se connecter
// ---------------------------------------------------------------------------------------------------------

/** On regarde toutes les … (ms) */
const LOGIN_LOOK_MS = 400

/**
 * Se connecter, c'est TOUJOURS dans la vraie fenêtre du magasin (loginWindow.ts). Mais il n'y a alors rien à attendre d'autre :
 * elle est montrée tout de suite, au lieu de 4 à 10 secondes (le temps qu'on lui laissait pour finir de démarrer). Une fois le
 * joueur connecté, la carte « Installer » reprend sa place (bringCardBack).
 */
function watchLogin(s: PanelSession): void {
  const w = s.current
  if (!s.asksQuestions || !w || !s.covered || s.card?.understood || !isKnownLauncherExe(pathOf(w.pid))) return
  const hwnd = BigInt(w.hwnd)
  if (s.login?.hwnd !== hwnd) s.login = { hwnd, sign: null, since: 0, lookedAt: 0 }
  const { login } = s
  if (Date.now() - login.lookedAt < LOGIN_LOOK_MS) return
  login.lookedAt = Infinity // (pas deux fois en même temps)
  void senseLogin(hwnd, w.title, storeOfWindowExe(pathOf(w.pid))).then((sign) => {
    login.lookedAt = Date.now()
    login.since = sign ? login.since || Date.now() : 0
    login.sign = sign
  })
}

/** La fenêtre choisie attend-elle que le joueur se connecte ? */
function isLogin(s: PanelSession): boolean {
  const login = s.login
  if (!login?.sign || !s.current || login.hwnd !== BigInt(s.current.hwnd)) return false
  return Date.now() - login.since >= loginWait(login.sign, stillStarting(s))
}

/**
 * Rien de mieux à attendre que la fenêtre choisie : le joueur doit s'y connecter, ou elle a déjà attendu bien assez longtemps derrière la
 * carte « Installer », qui vient de lui laisser la place. (Sinon ces attentes s'ajoutaient : 10 secondes devant une fenêtre cachée.)
 */
function isDue(s: PanelSession): boolean {
  return isLogin(s) || (!!s.current && s.waitedBehindCard === BigInt(s.current.hwnd))
}

// ---------------------------------------------------------------------------------------------------------
//  Le programme demande un dossier (folderWindow.ts)
// ---------------------------------------------------------------------------------------------------------

/** Dossier choisi : temps laissé au programme pour l'écrire dans sa fenêtre, avant qu'elle revienne (ms) */
const FOLDER_SETTLE_MS = 180

/**
 * Cette fenêtre est-elle celle de Windows pour choisir un dossier, à remplacer par celle de Gamer Room ? Dans le hub seulement :
 * pendant un lancement (écran de chargement), c'est la vraie. Pas une fenêtre restée ouverte d'avant, ni une que le joueur a
 * demandé à voir.
 */
function isFolderChoice(s: PanelSession, hwnd: wm.Hwnd): boolean {
  return s.host === 'hub' && !s.before.has(BigInt(hwnd)) && !s.realFolders.has(BigInt(hwnd)) && wm.isFolderWindow(hwnd)
}

/**
 * Le programme demande-t-il un dossier ? Regardé toutes les 16 ms : Windows prépare sa fenêtre un moment avant de la montrer, on
 * la rend donc invisible AVANT que le joueur la voie. Celle du programme s'efface, et la carte de Gamer Room prend sa place.
 */
function lookForFolder(s: PanelSession): void {
  if (s.folder) return s.folder.keepHidden()
  if (s.host !== 'hub' || s.card || s.recovering || s.revealing) return
  const hwnd = wm.listFolderWindows((pid) => s.programPids.has(pid), true).find((h) => isFolderChoice(s, h))
  if (!hwnd) return
  console.log(`[launcher-panel] ${s.store} demande un dossier : il se choisit dans Gamer Room`)
  s.folder = new FolderAsk(hwnd)
  if (!s.covered) keepMaskAbove() // (en l'ouvrant, Windows a remonté la fenêtre du programme par-dessus le masque)
  // (Le clavier va au hub une fois la fenêtre partie : avant, il passerait devant elle, et on verrait le changement)
  leaveFrame(s, () => {
    if (session === s && inProgram(s)) bringHubToFront()
  })
}

/** À chaque vérification. Vrai : c'est choisi (ou annulé), la fenêtre du programme peut revenir. */
function followFolder(s: PanelSession, ask: FolderAsk): boolean {
  // (Pas pendant que la fenêtre du programme s'en va : la sienne, envoyée en bas, l'emmènerait avec elle)
  if (!s.recovering) ask.follow(hostHwnd(s))
  if (!ask.overAt) {
    lockForCard(s)
    // (« Entrée » dans la fenêtre cachée la validerait à la place du joueur)
    const foreground = wm.getForegroundWindow()
    if (!s.recovering && foreground !== null && BigInt(foreground) === BigInt(ask.hwnd)) bringHubToFront()
    s.waitingSince = Date.now()
    return false
  }
  wm.lockForeground(false)
  // (Privées de la main, elles ont clignoté dans la barre des tâches : ça ne veut rien dire)
  s.flashesAfter = Date.now()
  forgetFlash(ask.hwnd)
  if (s.current) forgetFlash(s.current.hwnd)
  if (ask.status === 'real') s.realFolders.add(BigInt(ask.hwnd))
  if (!s.current && !s.recovering) {
    // (La fenêtre du programme s'est fermée entre-temps : rien à remontrer, le panneau attend la suite)
    ask.show()
    s.folder = null
    sendState(s)
  }
  return Date.now() - ask.overAt >= FOLDER_SETTLE_MS
}

/** Le joueur a-t-il la main dans Gamer Room, ou dans le programme montré ? (Sinon il est parti : on ne le ramène pas) */
function inProgram(s: PanelSession): boolean {
  const foreground = wm.getForegroundWindow()
  return foreground === null || inGamerRoom(s) || s.programPids.has(wm.getWindowPid(foreground))
}

/** Le joueur a choisi un dossier dans Gamer Room, ou null (« Retour » : l'emplacement ne change pas). */
export async function answerFolder(folder: string | null): Promise<void> {
  const s = session
  const ask = s?.folder
  if (!s || !ask || s.recovering) return
  console.log(`[launcher-panel] Dossier ${folder === null ? 'annulé' : 'choisi'}`) // pas-a-traduire
  await ask.answer(folder)
  lookAgainAfterFolder(s, ask)
}

/** « Voir la fenêtre de Windows » : la vraie, par-dessus celle du programme (créer un dossier, un endroit du réseau…). */
export function showFolderWindow(): void {
  const s = session
  const ask = s?.folder
  if (!s || !ask || s.recovering) return
  console.log('[launcher-panel] Le joueur veut voir la fenêtre de dossier de Windows')
  ask.showReal()
  lookAgainAfterFolder(s, ask)
}

/** La vraie fenêtre de dossier : posée au milieu de celle du programme, PUIS visible, et le clavier va dedans (nom d'un dossier…). */
function showRealFolder(s: PanelSession, ask: FolderAsk): void {
  const here = session === s && !s.covered && inProgram(s)
  if (here) keepDialogsOnCurrent(s, s.candidates())
  ask.show()
  if (here && wm.isWindowShown(ask.hwnd)) wm.bringToFront(ask.hwnd)
}

/** Répondu : on n'attend pas la vérification suivante pour faire revenir la fenêtre du programme. */
function lookAgainAfterFolder(s: PanelSession, ask: FolderAsk): void {
  setTimeout(() => {
    if (session === s && s.folder === ask) tick(s)
  }, FOLDER_SETTLE_MS + 10)
}

// ---------------------------------------------------------------------------------------------------------
//  La boîte « Installer » d'Epic
// ---------------------------------------------------------------------------------------------------------

/**
 * Après un clic dans la fenêtre, on la regarde à ces moments-là (ms), en plus de la vérification normale. Epic : très
 * souvent, car tant qu'on n'a pas vu que sa boîte s'est fermée, sa bibliothèque se voit à sa place.
 */
const LOOKS_AFTER_CLICK = Array.from({ length: 30 }, (_, i) => 60 + i * 35)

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
  if (s.card || s.folder) return // (la carte de Gamer Room la LIT : installCard/ ; « Parcourir » : sa boîte attend dessous)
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
      let look = await lookForEpicBox(w.hwnd, s.box)
      // Plus là ? Une deuxième photo avant d'y croire (la première a pu tomber pendant qu'Epic se redessinait)
      if (!look.box && s.box) look = await lookForEpicBox(w.hwnd, s.box)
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
      leaveFrame(s) // (avec la photo de la boîte, puis on l'oublie)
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
  for (const delay of LOOKS_AFTER_CLICK) setTimeout(() => session === s && watchEpicBox(s), delay)
  return true
}

/** Epic : sa fenêtre retrouve la taille qu'elle avait avant d'être rétrécie autour de sa boîte. */
function giveSizeBack(s: PanelSession, hwnd: wm.Hwnd): void {
  const before = s.shrunk
  if (!before || before.hwnd !== BigInt(hwnd)) return
  s.shrunk = null
  if (wm.windowExists(hwnd)) wm.resizeWindow(hwnd, before.width, before.height)
}

/** Hub en fenêtre : temps laissé à la fenêtre d'un magasin pour se fermer, avant de renoncer à lui rendre sa taille (ms) */
const HIDDEN_WAIT_MS = 4_000

/**
 * La fenêtre quitte le panneau : on lui rend la taille que Gamer Room lui avait changée pour qu'elle y tienne (fitInPanel). Sinon
 * le magasin la retenait, et le joueur retrouvait Epic tout petit la fois d'après. Pas si elle en a changé toute seule
 * entre-temps (une autre page du launcher) : c'est la sienne. `behind` : rangée derrière nous, ça ne doit pas se voir.
 */
function giveOwnSizeBack(s: PanelSession, hwnd: wm.Hwnd, behind: boolean): void {
  const h = BigInt(hwnd)
  const fitted = s.fitted.get(h)
  s.fitted.delete(h)
  if (!fitted || !wm.windowExists(hwnd)) return giveSizeBack(s, hwnd)
  const now = wm.getWindowScreenRect(hwnd)
  if (s.shrunk?.hwnd === h) s.shrunk = null
  else if (now.right - now.left !== fitted.width || now.bottom - now.top !== fitted.height) return

  const { before } = fitted
  const width = before.right - before.left
  const height = before.bottom - before.top
  const left = Math.round((now.left + now.right - width) / 2)
  const top = Math.round((now.top + now.bottom - height) / 2)
  const here = { left, top, right: left + width, bottom: top + height }
  const host = s.hostWindow.isDestroyed() ? null : wm.getWindowScreenRect(hostHwnd(s))
  const unseen = (r: wm.Rect): boolean =>
    !wm.isWindowShown(hwnd) || (!!host && r.left >= host.left && r.top >= host.top && r.right <= host.right && r.bottom <= host.bottom)
  // À sa place d'avant ; elle était sur un autre écran : ici, derrière nous
  if (!behind || unseen(before)) return wm.setWindowRect(hwnd, before)
  if (unseen(here)) return wm.setWindowRect(hwnd, here)
  // (Hub en fenêtre : elle en dépasserait. On attend que le magasin l'ait cachée)
  const giveUpAt = Date.now() + HIDDEN_WAIT_MS
  const timer = setInterval(() => {
    const shown = wm.windowExists(hwnd) && wm.isWindowShown(hwnd)
    if (shown && Date.now() < giveUpAt) return
    clearInterval(timer)
    if (!shown && wm.windowExists(hwnd) && !wm.isMinimized(hwnd)) wm.setWindowRect(hwnd, before)
  }, TICK)
}

/**
 * Une photo de la fenêtre d'Epic : sa boîte « Installer » (ou null), et si sa page est libre (voir isEpicPageFree).
 * `known` : la boîte repérée juste avant. Son bouton a pu changer de couleur (souris dessus) : elle est peut-être toujours là.
 */
async function lookForEpicBox(
  hwnd: wm.Hwnd,
  known: PanelSession['box']
): Promise<{ box: { area: wm.Rect; cancel: { x: number; y: number } | null } | null; free: boolean }> {
  const image = await wm.captureWindowInBackground(hwnd)
  if (!image || !wm.windowExists(hwnd)) return { box: null, free: false }
  const rect = wm.getWindowScreenRect(hwnd)
  const scale = screen.getDisplayNearestPoint(screen.screenToDipPoint({ x: rect.left, y: rect.top })).scaleFactor || 1
  const box = findEpicInstallBox(image, scale)
  if (!box && known && isBoxStillThere(image, known.area, scale)) return { box: { area: known.area, cancel: known.cancel }, free: false }
  return {
    box: box && { area: { left: box.left, top: box.top, right: box.right, bottom: box.bottom }, cancel: box.cancel },
    free: !box && isEpicPageFree(image, scale)
  }
}

/** Epic : le curseur est-il sur la croix de la boîte, ou sur son « Annuler » ? */
function isOnBoxCancel({ area, cancel }: NonNullable<PanelSession['box']>, hwnd: wm.Hwnd): boolean {
  const cursor = wm.getCursorPos()
  const rect = wm.getWindowScreenRect(hwnd)
  const scale = screen.getDisplayNearestPoint(screen.screenToDipPoint(cursor)).scaleFactor || 1
  const at = { x: cursor.x - rect.left, y: cursor.y - rect.top } // (depuis le coin de la fenêtre, comme `area`)
  const onCross = at.x >= area.right - CROSS_ZONE_WIDTH * scale && at.x < area.right && at.y >= area.top && at.y < area.top + CROSS_ZONE_WIDTH * scale
  // (Moins large à droite : « Installer » commence 49 px après le milieu du mot « Annuler »)
  const fromCancel = cancel ? (at.x - cancel.x) / scale : Infinity
  const onCancel = !!cancel && fromCancel >= -50 && fromCancel <= 36 && Math.abs(at.y - cancel.y) <= 22 * scale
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
        installGameId: old.installGameId,
        game: old.game,
        asksQuestions: old.asksQuestions,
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

/** Deux fenêtres apparues à moins de SAME_TIME_MS d'écart sont venues « en même temps » (voir pickWindow) */
const SAME_TIME_MS = 1_500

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
  // Pareil pour celle devant qui la carte « Installer » s'est retirée (la grande fenêtre de Steam, sa boîte dedans…)
  if (s.cardWindow !== null) {
    const asked = windows.find((w) => BigInt(w.hwnd) === s.cardWindow)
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
    if (seen === undefined || s.twins.has(h)) continue // (fenêtre « d'avant », ou ouverte deux fois : ignorée)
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
  if (s.away) return // (le joueur est dans un autre programme : on ne le ramène pas de force)
  const host = BigInt(hostHwnd(s))
  const order = wm.listAllWindowHandles().map((h) => BigInt(h))
  const hostIndex = order.indexOf(host)
  if (hostIndex < 0) return
  // (Carte « Installer » à l'écran : TOUTES ses fenêtres. Le clavier ne doit pas aller dans sa boîte, cachée derrière le hub :
  //  « Entrée » y validerait à la place du joueur)
  const current = s.current && !ourCardShown(s) ? BigInt(s.current.hwnd) : null
  let pushed = false
  for (const w of windows) {
    const h = BigInt(w.hwnd)
    if (h === current) continue
    if (current !== null && isDialogOfCurrent(s, w)) continue // (ses boîtes de dialogue : keepDialogsOnCurrent)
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
  // (Mais une boîte de dialogue de la fenêtre montrée garde le clavier : le joueur y écrit, un nom de dossier, son adresse…)
  const foreground = wm.getForegroundWindow()
  const otherWindowHasFocus =
    foreground !== null &&
    !inDialogOfCurrent(s, foreground) &&
    windows.some((w) => BigInt(w.hwnd) === BigInt(foreground) && BigInt(w.hwnd) !== current)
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
  if (s.host !== 'hub' || s.recovering) return // (elle s'en va : slipBehind la déplace au bon moment)
  const current = s.current ? BigInt(s.current.hwnd) : null
  const foreground = wm.getForegroundWindow()
  // (La main n'est à personne, le temps que Windows la passe d'une fenêtre à l'autre : le joueur n'est pas parti pour autant)
  const here = foreground === null ? current === s.topmost : inGamerRoom(s)
  const wanted = current !== null && !s.covered && here ? current : null
  if (wanted === s.topmost) return
  if (s.topmost !== null && wm.windowExists(s.topmost)) {
    // Le joueur est parti dans un autre programme, et le hub vient de se ranger derrière lui (keepHubAboveProgram) : la
    // fenêtre aussi, juste devant le hub. Lui retirer seulement « toujours au-dessus » la laissait posée sur ce programme.
    if (foreground !== null && !s.hubTopmost) wm.stepBehind(s.topmost, foreground)
    else wm.setTopmost(s.topmost, false)
  }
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
  if (s.host !== 'curtain' || s.covered || !s.current || !wm.windowExists(s.current.hwnd)) return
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

/** L'écran de chargement redevient « toujours au-dessus », devant la fenêtre qu'on ne montre plus (voir ci-dessus). */
function raiseCurtain(s: PanelSession): void {
  if (s.host !== 'curtain' || !s.curtainLowered) return
  if (s.curtainWasTopmost) setCurtainTopmost(true)
  s.curtainLowered = false
}

/**
 * Hub : pendant le panneau, le hub est lui aussi « toujours au-dessus » (la fenêtre montrée reste au-dessus
 * de lui). Pourquoi : quand on ferme la fenêtre de Steam par SA croix, Windows donne la main à sa grande
 * fenêtre, qui passait devant Gamer Room le temps qu'on la remette derrière (petit flash). Une fenêtre normale
 * ne peut pas passer devant une fenêtre « toujours au-dessus » : elle prend la main, mais reste cachée derrière.
 *  - Pas quand le joueur est allé dans un autre programme (le hub se range juste derrière lui). Même pendant la première
 *    attente, s'il s'en va exprès (Alt+Tab, touche Windows…) : un magasin qui démarre peut prendre 20 secondes ;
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
    if (s.covered && (!s.ready || ourCardShown(s)) && !s.hubTopmost && !s.away) {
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
  const waiting = s.covered && (!s.ready || ourCardShown(s))
  if (!waiting || pid === process.pid) s.away = false
  else if (leftOnPurpose() && !s.programPids.has(pid)) s.away = true
  const wanted =
    pid === process.pid ||
    (!s.away &&
      (s.programPids.has(pid) ||
        waiting ||
        s.summoned.has(BigInt(foreground)) ||
        s.candidates().some((w) => BigInt(w.hwnd) === BigInt(foreground))))
  if (wanted === s.hubTopmost) return
  const hub = hostHwnd(s)
  if (wanted) {
    wm.setTopmost(hub, true)
    // (Le hub vient de passer tout en haut : la fenêtre montrée repasse au-dessus de lui)
    if (s.topmost !== null && wm.windowExists(s.topmost)) wm.setTopmost(s.topmost, true)
  } else {
    // Autre programme : le hub se range juste derrière lui (et perd « toujours au-dessus »)
    wm.stepBehind(hub, foreground)
  }
  s.hubTopmost = wanted
}

/** Le joueur est-il dans Gamer Room (son interface, la fenêtre montrée dans le panneau, ou une boîte de dialogue de celle-ci) ? */
function inGamerRoom(s: PanelSession): boolean {
  const foreground = wm.getForegroundWindow()
  if (foreground === null) return false
  if (wm.getWindowPid(foreground) === process.pid) return true
  return (!!s.current && BigInt(foreground) === BigInt(s.current.hwnd)) || inDialogOfCurrent(s, foreground)
}

/** Cette fenêtre est-elle une boîte de dialogue de la fenêtre montrée (isDialogOfCurrent) ? */
function inDialogOfCurrent(s: PanelSession, hwnd: wm.Hwnd): boolean {
  if (!s.current || s.covered) return false
  if (wm.isOwnedBy(hwnd, s.current.hwnd)) return true
  return !!s.dialogsOverCurrent && s.candidates().some((w) => BigInt(w.hwnd) === BigInt(hwnd) && isDialogOfCurrent(s, w))
}

/**
 * Échap ferme le panneau… mais quand on vient de cliquer dans la fenêtre de Steam, c'est Steam qui reçoit
 * les touches, pas Gamer Room : il fallait d'abord cliquer à côté. Tant que le panneau est ouvert et que le
 * joueur est dans Gamer Room (ou dans la fenêtre du panneau), Gamer Room prend Échap pour lui, où que soit
 * la main. Jamais quand il est allé dans un autre programme (on ne lui vole pas sa touche), ni dans une boîte de dialogue du
 * programme : Échap ne ferme alors qu'elle.
 */
let escapeRegistered = false

/**
 * Échap, mais pour la FENÊTRE : elle y ferme sa liste ouverte, ou sa boîte de dialogue (panelGamepad.ts). Notre raccourci est
 * retiré d'abord, sinon il prendrait la touche pour lui (il revient à la vérification suivante).
 */
export function sendEscapeToWindow(): void {
  if (escapeRegistered) globalShortcut.unregister('Escape')
  escapeRegistered = false
  wm.tapKey(wm.VK.escape)
}

function updateEscapeShortcut(s: PanelSession | null): void {
  // (Une carte de Gamer Room : le hub a la main, et Échap y recule d'abord d'un cran, dans le choix du dossier)
  const foreground = wm.getForegroundWindow()
  const inDialog = !!s && foreground !== null && inDialogOfCurrent(s, foreground)
  const wanted = !!s && s.canClose && !ourCardShown(s) && !inDialog && inGamerRoom(s)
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
  // (Epic et Battle.net se ré-agrandissent parfois tout seuls : la même taille qu'avant, donc sa place d'avant compte toujours)
  const known = s.fitted.get(BigInt(hwnd))?.before
  const before = known && known.right - known.left === width && known.bottom - known.top === height ? known : r
  const now = wm.getWindowScreenRect(hwnd)
  s.fitted.set(BigInt(hwnd), { before, width: now.right - now.left, height: now.bottom - now.top })
}

/**
 * La plus grande taille possible pour la fenêtre (pixels réels de l'écran), voir SLOT_MAX_WIDTH. Une carte de Gamer Room à l'écran
 * (ou peut-être, on la lit) : elle reste derrière le hub, il suffit qu'elle n'en dépasse pas (hub en fenêtre). On ne touche
 * presque jamais à sa taille.
 */
function maxWindowSize(s: PanelSession): { width: number; height: number } | null {
  if (s.hostWindow.isDestroyed()) return null
  try {
    const hidden = cardShown(s) || questionShown(s) || s.question?.state === 'thinking'
    const zoom = s.hostWindow.webContents.getZoomFactor()
    const content = s.hostWindow.getContentBounds()
    const r = screen.dipToScreenRect(s.hostWindow, {
      x: content.x,
      y: content.y,
      width: hidden ? content.width : Math.round(content.width * SLOT_MAX_WIDTH),
      height: hidden ? content.height : Math.round(content.height - SLOT_HEADER_CSS * zoom)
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
  if (s.covered) wm.moveWindowBehind(s.current.hwnd, left, top, hostHwnd(s)) // (elle se prépare, cachée mais éveillée)
  else if (openPanelList()) wm.moveWindowInPlace(s.current.hwnd, left, top) // (jamais par-dessus sa liste ouverte)
  else wm.moveWindowOnTop(s.current.hwnd, left, top)
  s.expected = wm.getWindowScreenRect(s.current.hwnd)
  dressWindow(s)
}

/**
 * Le masque habille la fenêtre montrée (bande du haut à la place de sa barre de titre, coins arrondis, voir
 * panelMask.ts), ou disparaît quand il n'y en a pas.
 */
function dressWindow(s: PanelSession): void {
  if (s.revealing || s.recovering) return // (revealWindow et leaveFrame s'en occupent)
  if (s.current && s.expected && !s.covered) showPanelMask(maskTargetOf(s, s.current))
  else hidePanelMask()
}

/** Quitter la fenêtre montrée, c'est ne plus lancer le jeu (voir onQuit). Pas une page du navigateur : on en revient à la question. */
function quits(s: PanelSession): boolean {
  return !!s.onQuit && !(s.current && s.summoned.has(BigInt(s.current.hwnd)))
}

function maskTargetOf(s: PanelSession, w: wm.WindowInfo): MaskTarget {
  return { hwnd: w.hwnd, title: s.title, exePath: pathOf(w.pid), canClose: s.canClose, quits: quits(s), area: boxAreaOf(s, w.hwnd) }
}

/** La fenêtre quitte le panneau : plus « toujours au-dessus » (rideau), rangée derrière ou laissée devant. */
function releaseWindow(s: PanelSession, hwnd: wm.Hwnd, behind: boolean): void {
  const h = BigInt(hwnd)
  if (s.topmost === h) s.topmost = null
  const saved = s.placements.get(h)
  s.placements.delete(h)
  s.summoned.delete(h)
  if (!wm.isWindowShown(hwnd)) return giveOwnSizeBack(s, hwnd, behind)
  wm.setTopmost(hwnd, false) // (plus « toujours au-dessus » : ni sur le rideau, ni sur le hub)
  if (behind) wm.sendToBack(hwnd)
  if (!saved) giveOwnSizeBack(s, hwnd, behind) // (une fois derrière, ça ne se voit pas ; empruntée : voir plus bas)
  if (!behind) wm.bringToFront(hwnd)
  // Fenêtre empruntée : une fois derrière Gamer Room, elle retrouve la place et la taille que le joueur lui avait
  // données (« Ouvrir à part » : elle reste devant, telle quelle)
  if (saved && behind) {
    console.log(`[launcher-panel] Fenêtre empruntée rendue (${exeLabel(wm.getWindowPid(hwnd))}), à sa place d'avant`)
    wm.restoreWindowPlacement(hwnd, saved)
    wm.restoreWindowAnimations(hwnd)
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
  // Le joueur est « dans Gamer Room » : la main est à Gamer Room, à une fenêtre du programme montré, ou à personne (un
  // instant, entre deux fenêtres)… sauf s'il était parti exprès dans un autre programme : il y est encore. Sans ça, il y
  // fermait une fenêtre, et la suivante de SON programme passait pour une fenêtre appelée : le panneau la lui prenait.
  const wasInside = s.wasInside
  if (fg === null) s.wasInside = !s.leftAway
  else {
    s.wasInside = fg === current || ownSet.has(fg) || s.summoned.has(fg) || wm.getWindowPid(foreground!) === process.pid
    s.leftAway = !s.wasInside && (s.leftAway || leftOnPurpose())
  }
  if (current !== null && s.summoned.has(current)) {
    const back =
      own.find((w) => BigInt(w.hwnd) === fg) ?? own.find((w) => flashedSince(w.hwnd, Math.max(s.lastShownAt, s.flashesAfter)))
    if (back) {
      console.log(`[launcher-panel] ${s.store} a repris la main ("${back.title}") : retour à sa fenêtre`)
      leaveSummoned(s, back.hwnd, false)
    }
    return
  }
  // (Pas pendant un fondu, ni si le joueur est parti dans un autre programme : on ne lui prend pas ses fenêtres. `away` :
  //  même si le magasin qui démarre lui prend la main un instant, et qu'il retourne d'un clic dans son programme)
  if (s.recovering || s.revealing || s.away || !wasInside) return
  const found = findSummonedWindow({
    since: s.openedAt,
    flashesAfter: s.flashesAfter,
    // (Ni la fenêtre d'un magasin où le joueur vient d'annuler : on est en train de la fermer)
    // (Ni celle du JEU, qui vient de démarrer : ce n'est pas le launcher qui « l'appelle ». Prise dans le panneau et remise à
    //  sa place au mauvais moment, elle ne se dessinait plus : Baldur's Gate 3, écran noir et menu en jeu invisible)
    skip: (h) => ownSet.has(h) || s.summoned.has(h) || s.dismissed.has(h) || isLateWindow(h) || !!s.isGame?.(wm.getWindowPid(h)),
    pathOf: (pid) => pathOf(pid),
    foreground: true
  })
  if (found && summon(s, found.hwnd, found.why)) s.wasInside = true
}

/** Une fenêtre que closeLateWindows est en train de fermer ? */
function isLateWindow(hwnd: bigint): boolean {
  if (lateStores.size === 0) return false
  const path = pathOf(wm.getWindowPid(hwnd))
  return [...lateStores.keys()].some((store) => isWindowExeOfStore(store, path))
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
  // « La plus récente » : c'est elle que pickWindow choisit, et le changement se fait en douceur (tick, étape 2)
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
  // Plus de fenêtre appelée (fermée), ou pas de launcher à remontrer : elle s'efface (puis elle est rendue), on attend
  s.waitingSince = Date.now()
  s.waitLimit = Math.max(s.waitNext, 3_000)
  if (stillShown) {
    leaveFrame(s, () => {
      releaseWindow(s, cur.hwnd, true)
      s.current = null
      s.expected = null
    })
    return
  }
  s.placements.delete(h)
  s.current = null
  s.expected = null
  leaveFrame(s)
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
  s.cancelled = true
  if (s.installGameId && stillStarting(s)) cancelledAsk = { gameId: s.installGameId, at: Date.now() }
  closeLauncherPanel()
  // Le jeu ne peut pas continuer sans elle : il ne sera pas lancé. (Une fois la fenêtre repassée derrière l'écran de
  // chargement : fermée sous les yeux du joueur, elle laissait un cadre vide)
  if (s.onQuit) {
    console.log('[launcher-panel] Le joueur ne répond pas : le lancement est annulé')
    void (closing ?? Promise.resolve()).then(s.onQuit)
  }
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

/** « Installer » vient d'être cliqué pour ce jeu (son numéro) : le panneau va s'ouvrir */
let openingInstall: string | null = null
/** Le dernier « Installer » annulé pendant que le magasin démarrait : il a quand même reçu la demande (voir askedBefore) */
let cancelledAsk: { gameId: string; at: number } | null = null
/** Les panneaux fermés qui sont en train d'annuler la boîte de leur magasin (« Annuler »), puis de fermer sa fenêtre */
const storeCleanups = new Set<StoreCleanup>()
interface StoreCleanup {
  store: string
  done: Promise<void>
  /** Carte « Installer » annulée avant l'arrivée de la boîte : ne plus l'attendre */
  hurry?: () => void
}
function trackCleanup(cleanup: StoreCleanup): void {
  storeCleanups.add(cleanup)
  void cleanup.done.finally(() => storeCleanups.delete(cleanup))
}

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
 *
 * `alreadyClicked` : le joueur vient de cliquer lui-même sur « Annuler » (voir watchCrossClicks). Epic met parfois un
 * instant à obéir : on attend d'abord que sa boîte parte toute seule. Un deuxième clic au même endroit tomberait sur ce
 * qu'il y a DESSOUS : sa bibliothèque.
 */
const MAX_EPIC_DIALOGS = 10
const EPIC_USELESS_CLICKS = 2
async function cancelEpicDialogs(hwnd: wm.Hwnd, alreadyClicked: boolean): Promise<number> {
  if (alreadyClicked) {
    const until = Date.now() + EPIC_OWN_CLICK_MS
    // (Les deux dessins de sa boîte : la nouvelle, sombre, puis l'ancienne, blanche)
    while (Date.now() < until && ((await lookForEpicBox(hwnd, null)).box || findEpicCancel(hwnd))) await wait(50)
    if (!findEpicCancel(hwnd)) return 0
  }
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
  // Panneau fermé pendant que sa fenêtre finissait d'apparaître (Échap dans la première demi-seconde) : cet état en retard
  // rouvrait le panneau dans l'interface, avec la photo d'une fenêtre partie, et plus rien ne pouvait le fermer
  if (s.closed) return
  // Taille et cadre : ceux de la fenêtre montrée (écran de chargement : de celle qui va l'être). Pendant qu'elle s'en
  // va (`recovering`), rien ne change dans son cadre : il s'effacera tel qu'il était.
  const measured = s.current?.hwnd ?? (s.framed && !s.lastShownAt ? s.initial : undefined)
  if (measured !== undefined && !s.recovering && wm.windowExists(measured)) {
    const rect = wm.getWindowScreenRect(measured)
    s.look = {
      width: rect.right - rect.left,
      height: rect.bottom - rect.top,
      frame: maskFrame(measured),
      hole: holeOf(s, measured),
      icon: maskIcon(pathOf(wm.getWindowPid(measured))),
      summoned: s.summoned.has(BigInt(measured))
    }
  }
  s.asking = questionShown(s)
  send(s, {
    open: true,
    id: s.id,
    title: s.title,
    store: s.store,
    canClose: s.canClose,
    quits: quits(s),
    canDetach: s.canDetach,
    phase: s.current || s.recovering ? 'embedded' : 'waiting',
    width: s.look?.width ?? 0,
    height: s.look?.height ?? 0,
    frame: s.look?.frame ?? null,
    hole: s.look?.hole ?? null,
    icon: s.look?.icon ?? null,
    padConnected: isPadConnected(),
    shown: !!s.current && !s.covered,
    ready: s.ready || ourCardShown(s),
    framed: s.framed,
    view: s.view,
    snapshot: s.snapshot,
    shadow: s.shadow,
    paintId: s.paintId,
    summoned: !!s.look?.summoned && (!!s.current || s.recovering),
    restarting: s.restartingSince !== 0,
    starting: stillStarting(s),
    wasFrozen: s.wasFrozen,
    awaited: s.cardLeft && s.lastSeenAt === 0,
    game: s.installGameId && s.game ? { id: s.game.id, name: s.game.name } : null,
    card: cardShown(s) ? s.card!.view : null,
    question: s.asking ? s.question!.view : null,
    folder: !!s.folder && !s.recovering
  })
}

/**
 * Envoie l'état, et attend que l'interface l'ait VRAIMENT à l'écran, photo dessinée et mise au point finie (paintAck.ts) ; au
 * plus `maxMs`. (Le numéro à confirmer reste dans les états suivants : un état envoyé entre-temps ne le fait pas oublier.)
 */
async function sendStatePainted(s: PanelSession, maxMs: number): Promise<void> {
  const painted = newPaintRequest(maxMs)
  s.paintId = painted.id
  sendState(s)
  await painted.done
}

function closedState(id: number): LauncherPanelState {
  return {
    open: false,
    id,
    title: '',
    store: '',
    canClose: true,
    quits: false,
    canDetach: false,
    phase: 'waiting',
    width: 0,
    height: 0,
    frame: null,
    hole: null,
    icon: null,
    padConnected: false,
    shown: false,
    ready: false,
    framed: false,
    view: 0,
    snapshot: null,
    shadow: false,
    summoned: false,
    restarting: false,
    wasFrozen: false,
    awaited: false,
    starting: false,
    game: null,
    card: null,
    question: null,
    folder: false
  }
}
