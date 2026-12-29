// Composant principal : l'étagère + les fenêtres modales + la navigation.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Game, MediaApp, RunningState, SgdbGame, Settings, ShopGame } from '@shared/types'
import type { Download } from '@shared/downloads'
import { compareNames, t, tn } from '@shared/i18n'
import { formatPlaytime, formatSize, playtimeFromSteam, totalPlaytimeSeconds } from '@shared/playtime'
import { DEFAULT_SCROLL_SETTINGS, type ScrollSettings } from '@shared/scroll'
import { LAUNCH_TIMELINE, RESUME_TIMELINE } from '@shared/launchTimeline'
import { gameOrigin, groupDuplicates, originLabel } from '@shared/duplicates'
import { DEFAULT_LIBRARIES, visibleLibraries } from '@shared/libraries'
import type { HubOrder, PageRequest } from '@shared/pages'
import Shelf from './components/Shelf'
import LaunchStage, { STAGE_BUTTONS, type GameFact, type StageButton } from './components/LaunchStage'
import CoverPicker from './components/CoverPicker'
import type { SettingsTab } from './components/SettingsPanel'
import ControllerMenu from './components/ControllerMenu'
import UpdateBanner from './components/UpdateBanner'
import { usePaintAck } from './usePaintAck'
import PcImport from './components/PcImport'
import NewsPanel from './components/NewsPanel'
import { useCarnet } from './carnet/useCarnet'
import { refFromGame, type CarnetOpen } from './carnet/carnetView'
import { useSocialState } from './social/useSocialState'
import { useInviteChime } from './party/chime'
import VoiceBadge from './components/VoiceBadge'
import GameDetails from './components/GameDetails'
import GameFooter, { type FooterFact } from './components/GameFooter'
import LibraryManager from './components/LibraryManager'
import FpsCounter from './components/FpsCounter'
import GridLetters, { gridLetter, LETTERS } from './components/GridLetters'
import LaunchIntro from './intro/LaunchIntro'
import FirstRun from './firstRun/FirstRun'
import LauncherPanel from './components/LauncherPanel'
import { useLauncherPanel } from './components/useLauncherPanel'
import { useInstall } from './components/useInstall'
import TopBar from './components/TopBar'
import type { NewsFirst } from './home/sections'
import HubFloors from './floors/HubFloors'
import type { FloorActions } from './floors/floorTypes'
import { arrange, underTheHub, useMenuLines } from './floors/hubLines'
import { leaveMenuSoftly, menuHints, sameSpot, type MenuSpot } from './floors/menuHints'
import HubBand from './floors/HubBand'
import FullPage from './fullpage/FullPage'
import {
  closePage,
  isPageOpen,
  keepHubHidden,
  noteWindow,
  pageKeys,
  pageShown,
  showPage as showFullPage,
  useFullPage,
  useHubHidden
} from './fullpage/pageState'
import { openPage, openVolet, registerPageHost } from './panels/openPage'
import ShopPage from './pages/ShopPage'
import CarnetPage from './pages/CarnetPage'
import PageTabs from './pages/PageTabs'
import { neighbourPage, pagePlace, type HubPageId, type PageAction } from './pages/hubPages'
import { useHubBand } from './floors/bandList'
import ControlHints, { type ControlHint } from './components/ControlHints'
import WordTabs from './components/wordTabs/WordTabs'
import SearchPanel from './components/SearchPanel'
import { downloadedSize, downloadFacts, isUpdateMoving, playButtonLabel, timeLeft, timeLeftSentence, toDownload, updateFact } from './downloads/downloadTexts'
import { useDownloads } from './downloads/useDownloads'
import { useUpdateCard } from './downloads/useUpdateCard'
import UpdateCard from './downloads/UpdateCard'
import { useDownloadsBand } from './downloads/downloadsBand'
import HubNotices from './downloads/HubNotices'
import VirtualKeyboard, { virtualKeyboardAction } from './components/VirtualKeyboard'
import { closeVirtualKeyboard, keyboardTarget } from './input/virtualKeyboard'
import type { NavAction } from './input/actions'
import { useKeyboard } from './input/useKeyboard'
import { useGamepad } from './input/useGamepad'
import { useInputMode } from './input/inputMode'
import { handleModalNav } from './input/focusNav'
import { cleanError, COVER_SEARCHES_AT_ONCE, forEachFewAtATime } from './utils'
import { playTick } from './sound'
import { playBack, playConfirm, playDeny, playFloor, playLaunch, playReturn, setUiSoundVolume } from './uiSounds'
import LavaBackground from './lava/LavaBackground'
import HubBackdrop from './components/HubBackdrop'
import './components/carouselPlaces.css'
import { isFreePlace, type Placement } from './shelf3d/carouselLayout'
import FilmLayer from './film/FilmLayer'
import StageWords from './film/hub/StageWords'
import { useFilmStyle } from './film/choice'
import { filmLaunch, filmLeave, filmPlaying, filmRefused, useHubFilm } from './film/hub/useHubFilm'
import './film/hub/hub.css'
import { loadArt } from './home/useShowcase'
import {
  DEFAULT_CAROUSEL_PLACE,
  DEFAULT_CAROUSEL_STYLE,
  DEFAULT_HUB_BACKDROP,
  isLeftPlace,
  type HubBackdrop as HubBackdropMode
} from '@shared/carousel'
import { useLanguage } from './i18n/language'
import { applyLook, lookOf } from './theme/look'
import LaunchBlack, { useLaunchSteps, type LaunchKind } from './components/LaunchBlack'
import type { LavaMotion } from './lava/LavaRenderer'
import { applyColors } from './theme/theme'
import { changeSettings, onSettings, saveNow } from './settingsStore'
import { useHubSeen } from './hubSeen'
import './fullpage/windows.css' // (les fenêtres du hub, en plein écran : en dernier, il corrige les styles de chacune)

/**
 * Transforme la date du dernier lancement en texte lisible :
 * "Jamais joué", "Joué aujourd'hui", "Joué hier" ou "Joué il y a X jours".
 * On compte en jours "calendaires" (minuit à minuit), pas en tranches de 24 h.
 */
function formatLastPlayed(lastPlayedAt: string | null): string {
  if (!lastPlayedAt) return t('Jamais joué')
  const startOfDay = (date: Date): number => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const days = Math.round((startOfDay(new Date()) - startOfDay(new Date(lastPlayedAt))) / 86_400_000)
  if (days <= 0) return t("Joué aujourd'hui")
  if (days === 1) return t('Joué hier')
  return tn(days, 'Joué il y a {n} jour', 'Joué il y a {n} jours')
}

/**
 * Les infos d'un jeu, une par une : temps de jeu total, dernière partie et taille. Écrites sous « Jouer »
 * (GameFooter.tsx) et dans la grande fiche. Ex. ["12 h 30 de jeu", "Joué hier", "48,2 Go"],
 * ["Jamais joué", "Pas installé", "≈ 65 Go"], ou ["33,6 Go sur 78,2 Go", "Encore 12 min"] pendant son installation (rien
 * d'autre : c'est ce qu'on regarde à ce moment-là).
 */
function gameStats(game: Game, download: Download | undefined): string[] {
  if (download && game.installed === false) return downloadFacts(game, download)
  const parts: string[] = []
  const playtime = formatPlaytime(totalPlaytimeSeconds(game))
  if (playtime) parts.push(t('{playtime} de jeu', { playtime }))
  // Temps de départ saisi à la main mais jamais lancé : pas de "Jamais joué" à côté
  if (game.lastPlayedAt || !playtime) parts.push(formatLastPlayed(game.lastPlayedAt))
  const size = formatSize(game.sizeBytes)
  if (game.installed === false) {
    parts.push(t('Pas installé'), ...(size ? [`≈ ${size}`] : []))
  } else if (size) {
    parts.push(size)
  }
  return parts
}

/** Dans la grande fiche : pareil, et d'abord sa mise à jour, à faire ou en route. */
function detailStats(game: Game, download: Download | undefined): string[] {
  return [...(download?.update ? [updateFact(download)] : []), ...gameStats(game, download)]
}

/**
 * La ligne d'infos sous « Jouer » : d'où vient le jeu, puis où il en est. `playingName` : le jeu en cours de partie, s'il
 * y en a un (`isPlaying` : c'est celui-ci).
 */
function footerFacts(game: Game, copies: Game[], playingName: string | null, isPlaying: boolean, download: Download | undefined): FooterFact[] {
  const facts: FooterFact[] = [{ text: gameOrigin(game) === 'pc' ? t('Jeu local') : originLabel(game) }]
  if (isPlaying) facts.push({ text: t('Partie en cours'), live: true })
  else if (playingName) return [...facts, { text: t('{playingName} est en cours', { playingName }), live: true }]
  const title = playtimeFromSteam(game) ? t('Temps de jeu importé de Steam') : t('Temps de jeu compté par Gamer Room')
  const played = t('{playtime} de jeu', { playtime: formatPlaytime(totalPlaytimeSeconds(game)) })
  // Une mise à jour est à faire, ou en route : on le dit d'abord (il faudra l'attendre pour y jouer)
  if (download?.update && !isPlaying) {
    facts.push({ text: updateFact(download), live: isUpdateMoving(download) })
    const left = timeLeftSentence(download)
    if (left) facts.push({ text: left })
  }
  for (const text of gameStats(game, download)) facts.push({ text, title: text === played ? title : undefined })
  if (copies.length > 0) {
    const places = copies.map((copy) => (copy.installed === false ? t('{magasin} (pas installé)', { magasin: originLabel(copy) }) : originLabel(copy)))
    facts.push({ text: t('Aussi : {magasins}', { magasins: places.join(', ') }) })
  }
  return facts
}

/**
 * Avant-lancement : un A pressé moins de 450 ms après son ouverture ne lance rien (deux appuis trop rapprochés = sans
 * doute une erreur ; la boîte du jeu n'est même pas encore arrivée à sa place).
 */
const STAGE_GRACE_MS = 450
/** Durée de la fermeture de l'avant-lancement (les infos remontent, launchStage.css), avant de le retirer. */
const STAGE_LEAVE_MS = 480
/** Lancement demandé depuis l'avant-lancement mais qui n'arrive pas (refusé…) : on le referme au bout de ce temps. */
const STAGE_LAUNCH_TIMEOUT_MS = 4000
/** Le menu sur le côté demande quelque chose, et le hub n'est pas encore à l'écran : on l'attend, ce temps au plus (ms). */
const ORDER_WAIT_MS = 1500
/** Ce qu'il vient de demander reste ouvert, même si le hub ne s'aperçoit qu'ensuite qu'il est revenu (ms). */
const ORDER_HOLDS_MS = 3000

/** Les infos de l'avant-lancement (LaunchStage.tsx) : temps de jeu, dernière partie, taille… */
function launchFacts(game: Game, download: Download | undefined): GameFact[] {
  const facts: GameFact[] = []
  const playtime = formatPlaytime(totalPlaytimeSeconds(game))
  facts.push({ label: t('Temps de jeu'), value: playtime || t('Jamais joué') })
  if (game.lastPlayedAt) facts.push({ label: t('Dernière partie'), value: formatLastPlayed(game.lastPlayedAt) })
  const size = formatSize(game.sizeBytes)
  // (« À installer » et le pourcentage sont déjà écrits au-dessus du nom et sur le bouton)
  const installing = game.installed === false ? download : undefined
  const downloaded = installing && downloadedSize(game, installing)
  if (downloaded || size) facts.push({ label: t('Taille'), value: downloaded || size })
  const left = download && timeLeft(download)
  if (left) facts.push({ label: t('Temps restant'), value: left })
  const waiting = download?.update && toDownload(download)
  if (waiting) facts.push({ label: t('Mise à jour'), value: waiting })
  return facts
}

/** Temps laissé à l'étagère 3D pour dessiner ses jaquettes, sous l'écran de lancement (ms après le chargement des jeux). */
const SPLASH_TIME = 900

/**
 * Quelle fenêtre est ouverte (au plus une à la fois) : en plein écran, sous le bandeau. Le reste n'en est plus une : le
 * Magasin et le Carnet sont des PAGES du hub, à côté des jeux (pages/hubPages.ts) ; la musique, les amis, le son, les
 * Paramètres et les réglages d'un jeu, des pages par-dessus lui (fullpage/).
 */
type ModalState =
  | null
  | { kind: 'cover'; gameId: string; results?: SgdbGame[] }
  | { kind: 'pc' } // « Ajouter un jeu »
  | { kind: 'news'; first?: NewsFirst } // « Nouveautés » (NewsPanel.tsx)
  | { kind: 'manage'; initialChecked?: string[] } // « Retirer des jeux » (plusieurs d'un coup)
  | { kind: 'search'; withKeyboard: boolean } // « Rechercher un jeu » (clavier virtuel tout de suite à la manette)
  | { kind: 'controllers' } // « Mes manettes » : la manette dessinée et ses touches (ControllerMenu.tsx)

/** Les onglets de l'ancienne fenêtre Paramètres (home/sections.ts les demande encore par leur nom) → les rubriques de la page. */
const GROUP_OF_TAB: Record<SettingsTab, string> = {
  general: 'app',
  accounts: 'account',
  appearance: 'look',
  mouse: 'controls',
  gamepad: 'controls',
  libraries: 'menus',
  saves: 'games',
  language: 'app'
}
/** Une fenêtre du hub ouverte depuis une page y ramène, une fois partie (ms) ; depuis le menu sur le côté, une fois le hub revenu. */
const BACK_TO_PAGE_MS = 180
const BACK_TO_VOLET_MS = 620

/** Infos d'une place libre du carrousel : deux changements plus rapprochés = défilement rapide (ms). */
const INFO_FAST_MS = 260
/** Temps sans changer de jeu avant de montrer ses infos : normal, et pendant un défilement rapide (ms). */
const INFO_SETTLE_MS = 170
const INFO_FAST_SETTLE_MS = 450
/** Attente du logo du jeu au plus (ms) : au-delà, son nom écrit. */
const INFO_LOGO_WAIT_MS = 700

/** Charge une image (true = prête à s'afficher), sans attendre plus de `maxMs`. */
function preloadImage(url: string, maxMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image()
    const timer = window.setTimeout(() => resolve(false), maxMs)
    img.onload = () => {
      window.clearTimeout(timer)
      resolve(true)
    }
    img.onerror = () => {
      window.clearTimeout(timer)
      resolve(false)
    }
    img.src = url
  })
}

export default function App() {
  const [games, setGames] = useState<Game[]>([])
  const [selected, setSelected] = useState(0)
  const [modal, putModal] = useState<ModalState>(null)
  // D'où venait la fenêtre ouverte : une page en plein écran, ou une page du menu sur le côté (`volet`). Elle y ramène en se
  // fermant, sauf si elle a emmené ailleurs (un jeu trouvé, des jeux ajoutés : forgetWayBack).
  const backTo = useRef<{ page: PageRequest; volet: boolean } | null>(null)
  const backTimer = useRef(0)
  const forgetWayBack = useCallback((): void => {
    backTo.current = null
    window.clearTimeout(backTimer.current)
  }, [])
  /** Ouvre une fenêtre du hub, ou la ferme (null). La page qui était devant lui laisse sa place, et le hub reste caché entre les deux. */
  const setModal = useCallback((next: ModalState): void => {
    window.clearTimeout(backTimer.current)
    const back = next ? null : backTo.current
    if (next) void closePage(true)
    else if (back && !back.volet) keepHubHidden(true) // (avant noteWindow(false) : sinon il clignoterait)
    noteWindow(!!next)
    putModal(next)
    if (next) return
    backTo.current = null
    if (back && !back.volet) {
      backTimer.current = window.setTimeout(() => {
        showFullPage(back.page)
        keepHubHidden(false)
      }, BACK_TO_PAGE_MS)
      return
    }
    keepHubHidden(false)
    if (back) backTimer.current = window.setTimeout(() => void window.api.openSideMenu(back.page), BACK_TO_VOLET_MS)
  }, [])
  // La page en plein écran ouverte par-dessus le hub (Musique, Amis, Son, Paramètres… : fullpage/), et « le hub est caché
  // derrière elle, ou derrière une fenêtre »
  const full = useFullPage()
  const hidden = useHubHidden()
  const [running, setRunning] = useState<RunningState>({ running: false, gameId: null })
  /**
   * Combien de fois le rideau s'est levé sur le hub (RunningState.covered). Compté quand le message arrive : sur un PC très chargé,
   * « caché dessous » et « levé » arrivent d'un coup, le hub ne se redessine qu'une fois, et ses cartes ne revenaient jamais.
   */
  const [lifts, setLifts] = useState(0)
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null)
  const [dragging, setDragging] = useState(false)
  // Téléchargements, tous magasins confondus (id du jeu → où il en est) : ceux qui sont en cours, et tous (mises à jour qui
  // attendent comprises : elles ne sont écrites que sous leur jeu)
  const { downloads, all: allDownloads } = useDownloads()
  // Réglages de défilement (molette, glisser, manette), mis à jour quand on enregistre les Paramètres
  const [scroll, setScroll] = useState<ScrollSettings>(DEFAULT_SCROLL_SETTINGS)
  // Bibliothèques cochées dans les Paramètres (onglets au-dessus de l'étagère), et celle affichée.
  // La bibliothèque affichée est retenue d'une fois sur l'autre (localStorage de l'interface).
  const [libraryIds, setLibraryIds] = useState<string[]>(DEFAULT_LIBRARIES)
  const [libraryId, setLibraryId] = useState<string>(() => localStorage.getItem('library') ?? 'all')
  // Fond lampe à lave : normal, ralenti ou fixe (Paramètres › Allure)
  const [lavaMotion, setLavaMotion] = useState<LavaMotion>('normal')
  // Carrousel en 3D ou à plat, sa place, et le fond derrière lui (Paramètres › Allure, shared/carousel.ts)
  const [placement, setPlacement] = useState<Placement>({ style: DEFAULT_CAROUSEL_STYLE, place: DEFAULT_CAROUSEL_PLACE })
  const [backdrop, setBackdrop] = useState<HubBackdropMode>(DEFAULT_HUB_BACKDROP)
  /** L'image du jeu en fond recouvre entièrement la lave : elle se met en pause (HubBackdrop.tsx). */
  const [backdropCovering, setBackdropCovering] = useState(false)
  // Derrière le Carnet et le Magasin, le fond animé passe aux couleurs de « Nuit » (lava/LavaBackground.tsx). Au retour,
  // il reprend les siennes ; avec une image du jeu en fond, seulement une fois qu'elle est revenue par-dessus lui
  // (hubBackdrop.css : 0,15 + 0,9 s), sinon un éclat de couleur se verrait entre les deux.
  const [nightBackground, setNightBackground] = useState(false)
  const freePlace = isFreePlace(placement)
  // Panneau où s'affiche la vraie fenêtre du launcher (connexion, installation) : voir LauncherPanel.tsx
  // (pendant son fondu de fermeture, il ne bloque déjà plus la navigation)
  const shownPanel = useLauncherPanel()
  const launcherPanel = shownPanel && !shownPanel.closing ? shownPanel.state : null
  /** La carte « Installer » de Gamer Room, dans ce panneau (InstallCard.tsx) : elle reçoit les touches et la manette */
  const panelActionRef = useRef<((action: NavAction) => void) | null>(null)
  const { openingId, install } = useInstall(shownPanel)

  // Panneau de détails ouvert (clic sur la boîte du centre, touche I, bouton View) : voir GameDetails.tsx
  const [detailsOpen, setDetailsOpen] = useState(false)
  // Le hub est une croix (fiche 0035) : en haut le BANDEAU (floors/HubBand.tsx), au milieu le carrousel, en bas le MENU
  // (floors/HubFloors.tsx).
  // Bandeau : le mot choisi (null = il dort) ; allumé à la manette ou au clavier (stick vers le haut), le carrousel recule.
  // Et le dernier choisi : on le retrouve en y remontant.
  const [bandFocus, setBandFocus] = useState<number | null>(null)
  const lastBand = useRef(1) // (la 1re fois : « Musique »)
  // Menu sous le hub (floors/) : la ligne où l'on est (0 = le carrousel). Ce qui est choisi dans chaque ligne, et la
  // navigation, sont dans HubFloors.tsx : il reçoit les boutons par `floorsActionRef`, et dit où il en est (pour la légende).
  const [floor, setFloor] = useState(0)
  const floorsActionRef = useRef<((action: NavAction) => boolean) | null>(null)
  const [spot, setSpot] = useState<MenuSpot>({ at: 'choice' })
  const noteSpot = useCallback((next: MenuSpot): void => setSpot((old) => (sameSpot(old, next) ? old : next)), [])
  // « On remonte du menu » : vrai un court instant après le retour au carrousel. Carrousel en bas de l'écran
  // (carouselPlaces.css) : il redescend en passant PAR la place des infos du jeu, qui attendent qu'il soit passé.
  // (Calculé pendant le rendu, pas dans un effet : la classe doit être là à la MÊME image que le retour, sinon la
  // transition des infos est déjà partie sans son attente.)
  const [lastFloor, setLastFloor] = useState(0)
  const [floorsLeaving, setFloorsLeaving] = useState(false)
  if (lastFloor !== floor) {
    setLastFloor(floor)
    setFloorsLeaving(floor === 0 && lastFloor > 0)
  }
  useEffect(() => {
    if (!floorsLeaving) return
    const timer = setTimeout(() => setFloorsLeaving(false), 700)
    return () => clearTimeout(timer)
  }, [floorsLeaving])
  // Avant-lancement (A sur le carrousel, LaunchStage.tsx) : 'open' = ouvert ; 'leaving' = en train de se refermer
  // (les infos remontent) ; 'launch' = le jeu se lance depuis lui : la boîte reste où elle est et part de là vers
  // l'écran de chargement (ShelfScene.setStaged), jusqu'à la fin de la partie
  const [stage, setStage] = useState<'off' | 'open' | 'leaving' | 'launch'>('off')
  const [stageFocus, setStageFocus] = useState(0)
  const stageOpenedAt = useRef(0)
  /** Le jeu pour lequel il a été ouvert (s'il change, bibliothèque mise à jour…, il se referme). */
  const stageGameId = useRef<string | null>(null)
  /** Lancement parti de l'avant-lancement : la partie a bien commencé (on attend sa fin pour tout ranger). */
  const stageLaunchSeen = useRef(false)
  // L'animation de lancement choisie (Paramètres › Allure). null : celle d'origine. Les autres (film/) déplacent les
  // vrais éléments du hub : l'avant-lancement d'origine (LaunchStage.tsx, cartes qui s'écartent) ne sert alors plus.
  const filmStyle = useFilmStyle()
  const staged = (stage === 'open' || stage === 'launch') && !filmStyle
  // Les PAGES du hub, côte à côte : Carnet ← Jeux → Magasin (gâchettes LT / RT, pages/hubPages.ts). Celle qu'on regarde,
  // ce qu'une page doit ouvrir en arrivant (demandé ailleurs : tuile « Mon avis », carte d'un jeu à acheter ; `id`
  // change à chaque demande), et la fonction que chaque page remplit pour recevoir les boutons de la manette.
  const [page, setPage] = useState<HubPageId>('games')
  const [shopRequest, setShopRequest] = useState<{ game: ShopGame; id: number } | null>(null)
  const [carnetRequest, setCarnetRequest] = useState<{ open: CarnetOpen; id: number } | null>(null)
  /** Le carnet d'un ami ouvert depuis la page « Amis » : le quitter y ramène. */
  const carnetBack = useRef<PageRequest | null>(null)
  const shopPageRef = useRef<PageAction | null>(null)
  const carnetPageRef = useRef<PageAction | null>(null)
  // À la manette, le hub cache ce qui est fait pour la souris (boutons du haut, boutons sous le jeu) : tout se fait
  // avec les boutons de la manette et les menus. Les légendes ne montrent que la manette (input/inputMode.ts).
  const padUi = useInputMode() === 'pad'
  // Mode sélection sur l'étagère (suppression en masse) : null = mode normal, sinon les jeux cochés
  const [shelfChecked, setShelfChecked] = useState<Set<string> | null>(null)
  // Mur de jaquettes (vue d'ensemble : LT, touche Z, Ctrl + molette) et son nombre de colonnes (voir ShelfScene)
  const [gridMode, setGridMode] = useState(false)
  const [gridColumns, setGridColumns] = useState(1)

  const shelfRef = useRef<HTMLDivElement>(null)
  const modalRef = useRef<HTMLDivElement>(null)
  // La fenêtre Nouveautés reçoit les actions avant la navigation normale (son lecteur d'articles : voir NewsPanel.tsx)
  const newsActionRef = useRef<((action: NavAction) => boolean) | null>(null)
  const detailsRef = useRef<HTMLDivElement>(null)
  /** Navigation dans la fiche d'un jeu (manette / flèches), remplie par GameDetails.tsx. */
  const detailsNavRef = useRef<((action: NavAction) => boolean) | null>(null)

  // Écran de lancement (LaunchIntro.tsx) : l'animation de l'ouverture du hub. Il couvre aussi le temps que la
  // bibliothèque et l'étagère 3D soient prêtes (`introReady`). « leaving » : il s'ouvre sur le hub.
  const [intro, setIntro] = useState<'playing' | 'leaving' | 'done'>('playing')
  const [introReady, setIntroReady] = useState(false)
  /** Change quand l'écran de lancement s'ouvre : l'étagère rejoue l'apparition de ses cartes (Shelf.tsx). */
  const [entrance, setEntrance] = useState(0)
  const lastRunning = useRef<RunningState>({ running: false, gameId: null })
  // Premier démarrage (firstRun/) : ouvert tant que le réglage firstRunDone est faux. Il prend la manette et le
  // clavier (firstRunActionRef), et le hub reste caché dessous (seul le fond animé se voit)
  const [firstRun, setFirstRun] = useState(false)
  const firstRunActionRef = useRef<((action: NavAction) => boolean) | null>(null)

  // --- Chargement initial + écoute de l'état "jeu en cours" ---
  useEffect(() => {
    window.api.getGames().then((list) => {
      setGames(list)
      // (on laisse à l'étagère 3D le temps de dessiner ses jaquettes, sous l'écran de lancement)
      window.setTimeout(() => setIntroReady(true), SPLASH_TIME)
    })
    // (tout de suite, puis à chaque changement, d'où qu'il vienne : la page Paramètres, le menu sur le côté…)
    const stopSettings = onSettings(applySettings)
    // Un jeu corrigé en arrière-plan au démarrage (ex. "Longshot" → son vrai nom et sa jaquette), ou changé ailleurs
    const stopGameUpdates = window.api.onGameUpdated(replaceGame)
    const stopGameRemovals = window.api.onGameRemoved((id) => setGames((list) => list.filter((g) => g.id !== id)))
    const stopRunning = window.api.onRunningState((state) => {
      // (Fin d'une partie : plus d'écran « Retour à Gamer Room… » dans le hub. Le rideau attend que le hub soit
      // dessiné avant de se lever, voir paintAck.ts, et la lave du hub, qui descend, doit se voir.)
      lastRunning.current = state
      setRunning(state)
      if (state.covered === false) setLifts((n) => n + 1)
      if (state.message) showToast(state.message)
      // Le lancement a appris quelque chose (vrai nom, jaquette…) : on met le jeu à jour
      if (state.game) replaceGame(state.game)
      // Quand un jeu se ferme, on recharge la liste pour avoir la date de dernier lancement à jour
      if (!state.running) window.api.getGames().then(setGames)
    })
    return () => {
      stopSettings()
      stopGameUpdates()
      stopGameRemovals()
      stopRunning()
    }
  }, [])

  // Amis et partie vocale (main/social/) : la partie en cours s'affiche dans le bandeau (« Amis »), un appel dans une
  // petite carte en haut à droite (VoiceBadge.tsx), et les petits messages (« Luca a refusé l'invitation »…) dans le
  // toast. Tout le reste se passe dans la page « Amis », ou dans le menu sur le côté.
  const social = useSocialState()
  useInviteChime(social?.invite)
  useEffect(() => window.api.onSocialNotice((text) => showToast(text)), [])

  // Le toast disparaît tout seul après 4 s
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(timer)
  }, [toast])

  const showToast = (text: string, error = false): void => setToast({ text, error })

  /** La DA de ce hub : une autre est choisie, il se recharge (main.tsx choisit laquelle construire). */
  const hubStyle = useRef<Settings['homeStyle'] | null>(null)
  /**
   * Paramètres lus au démarrage, puis à chaque changement (un réglage qu'on fait glisser en envoie beaucoup : ce qui n'a pas
   * changé garde le même objet, rien ne se redessine pour rien).
   */
  function applySettings(settings: Settings): void {
    if (hubStyle.current && hubStyle.current !== settings.homeStyle) return void saveNow().then(() => window.location.reload())
    hubStyle.current = settings.homeStyle
    const scrollKeys = Object.keys(DEFAULT_SCROLL_SETTINGS) as (keyof ScrollSettings)[]
    setScroll((old) => (scrollKeys.every((key) => old[key] === settings[key]) ? old : settings))
    setUiSoundVolume(settings.uiSound ? settings.uiSoundVolume / 10 : 0) // sons de l'interface (uiSounds.ts)
    setLibraryIds((old) => (old.join() === settings.libraries.join() ? old : settings.libraries))
    applyColors(settings)
    setLavaMotion(settings.backgroundMotion)
    setPlacement((old) =>
      old.style === settings.carouselStyle && old.place === settings.carouselPlace
        ? old
        : { style: settings.carouselStyle, place: settings.carouselPlace }
    )
    setBackdrop(settings.hubBackdrop)
    // (le fond animé choisi : appliqué ici ET retenu pour le rideau, qui est une autre fenêtre : theme/look.ts)
    if (settings.homeStyle === 'classic') applyLook(lookOf(settings))
    // Premier démarrage pas encore fait (ou « Revoir l'accueil » dans Paramètres › Appli) : il s'ouvre, par-dessus
    // tout (une page ou une fenêtre ouverte se ferme)
    if (!settings.firstRunDone && settings.homeStyle === 'classic') {
      setFirstRun(true)
      forgetWayBack()
      setModal(null)
      void closePage()
    }
  }

  /** Change quand le joueur change de langue : ce qui prépare des textes à l'avance les refait. */
  const lang = useLanguage()

  /** Remplace un jeu dans la liste (après modification). */
  const replaceGame = (game: Game): void => setGames((list) => list.map((g) => (g.id === game.id ? game : g)))

  // Les autres exemplaires de chaque jeu (ex. Rocket League sur Steam ET Epic), voir shared/duplicates.ts :
  // id d'un exemplaire → tous les autres. Pour TOUS les exemplaires (dans « Epic Games », c'est l'exemplaire
  // Epic qui est affiché : « Aussi : Steam » doit quand même apparaître).
  const otherCopies = useMemo(() => {
    const map = new Map<string, Game[]>()
    const { visible, otherCopies: hidden } = groupDuplicates(games)
    for (const best of visible) {
      const group = [best, ...(hidden.get(best.id) ?? [])]
      if (group.length < 2) continue
      for (const copy of group) map.set(copy.id, group.filter((g) => g !== copy))
    }
    return map
  }, [games])

  // Les bibliothèques à afficher en onglets (voir shared/libraries.ts) et celle choisie
  const libraries = useMemo(() => visibleLibraries(libraryIds, games), [libraryIds, games])
  const libraryIndex = Math.max(
    0,
    libraries.findIndex((l) => l.def.id === libraryId)
  )
  const library = libraries[libraryIndex]
  // L'étagère : les jeux de la bibliothèque choisie, un seul exemplaire par jeu
  const shelfGames = library.content.visible
  const selectedGame: Game | undefined = shelfGames[selected]

  // Infos du jeu choisi dans une place libre du carrousel (Paramètres › Allure, carouselPlaces.css) : son LOGO
  // plutôt que son nom, et un changement en fondu (les infos partent vite, puis reviennent avec le nouveau jeu une
  // fois arrêté, logo déjà chargé : pas de nom remplacé par un logo sous nos yeux). Au milieu, en grand : tout de
  // suite, comme au début.
  const [info, setInfo] = useState<{ game: Game | undefined; logo: string | null }>({ game: selectedGame, logo: null })
  const [infoSwapping, setInfoSwapping] = useState(false)
  const lastInfoChange = useRef(0)
  const infoId = useRef(info.game?.id)
  useEffect(() => {
    if (!freePlace || !selectedGame) {
      infoId.current = selectedGame?.id
      setInfo({ game: selectedGame, logo: null })
      setInfoSwapping(false)
      return
    }
    // (le même jeu, mis à jour : temps de jeu, installation… sans fondu)
    const same = infoId.current === selectedGame.id
    const now = performance.now()
    const fast = now - lastInfoChange.current < INFO_FAST_MS
    if (!same) {
      lastInfoChange.current = now
      setInfoSwapping(true)
    }
    let cancelled = false
    const timer = window.setTimeout(
      async () => {
        const art = await loadArt(selectedGame.id).catch(() => null)
        const logo = art?.logo && (await preloadImage(art.logo, INFO_LOGO_WAIT_MS)) ? art.logo : null
        if (cancelled) return
        infoId.current = selectedGame.id
        setInfo({ game: selectedGame, logo })
        setInfoSwapping(false)
      },
      same ? 0 : fast ? INFO_FAST_SETTLE_MS : INFO_SETTLE_MS
    )
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [selectedGame, freePlace])
  // (au milieu, en grand : le jeu choisi, sans attendre)
  // (le même jeu qui vient de changer, installé par exemple : tout de suite aussi, en même temps que le bouton)
  const infoGame = freePlace && info.game && info.game.id !== selectedGame?.id ? info.game : selectedGame
  const infoLogo = freePlace && info.game?.id === infoGame?.id ? info.logo : null

  // --- Mur de jaquettes : ordre des cases (A → Z, sauf bibliothèques rangées autrement) et lettres ---
  /** gridOrder[case] = numéro du jeu sur l'étagère. */
  const gridOrder = useMemo(() => {
    const order = shelfGames.map((_, index) => index)
    if (library.def.keepOrder) return order
    return order.sort((a, b) => compareNames(shelfGames[a].name, shelfGames[b].name))
  }, [shelfGames, library.def.keepOrder, lang])
  /** La case de chaque jeu (l'inverse de gridOrder). */
  const gridSlotOf = useMemo(() => {
    const slots: number[] = []
    gridOrder.forEach((index, slot) => (slots[index] = slot))
    return slots
  }, [gridOrder])
  /** La lettre de chaque jeu (# A B C…), et celles qui ont au moins un jeu. */
  const letterOf = useMemo(() => shelfGames.map((g) => gridLetter(g.name)), [shelfGames])
  const availableLetters = useMemo(() => new Set(letterOf), [letterOf])
  const showLetters = !library.def.keepOrder

  /** Ouvre (true) ou ferme (false) le mur de jaquettes. Pas en mode sélection (suppression en masse). */
  const setGrid = (on: boolean): void => {
    if (on && shelfChecked) return
    setGridMode(on)
    setDetailsOpen(false)
  }

  /** Mur : déplacement avec les flèches (haut / bas = une rangée). Renvoie false s'il n'y a rien dans ce sens. */
  const moveInGrid = (action: 'left' | 'right' | 'up' | 'down'): boolean => {
    const slot = gridSlotOf[selected] ?? 0
    const last = shelfGames.length - 1
    const columns = Math.max(1, gridColumns)
    let next = slot
    if (action === 'left') next = slot - 1
    if (action === 'right') next = slot + 1
    if (action === 'up') next = slot - columns
    if (action === 'down') {
      next = slot + columns
      // Dernière rangée incomplète : « bas » va sur le dernier jeu
      if (next > last && Math.floor(slot / columns) < Math.floor(last / columns)) next = last
    }
    if (next < 0 || next > last) return false
    setSelected(gridOrder[next])
    return true
  }

  /** Mur : va au premier jeu qui commence par cette lettre. */
  const jumpToLetter = (letter: string): void => {
    const slot = gridOrder.findIndex((index) => letterOf[index] === letter)
    if (slot >= 0) setSelected(gridOrder[slot])
  }

  /** Mur : lettre suivante (+1) ou précédente (-1) parmi celles qui ont des jeux (on fait le tour). */
  const stepLetter = (step: 1 | -1): void => {
    const present = LETTERS.filter((letter) => availableLetters.has(letter))
    if (present.length === 0) return
    const current = present.indexOf(letterOf[selected] ?? present[0])
    jumpToLetter(present[(current + step + present.length) % present.length])
  }

  /** Ce jeu de l'étagère est-il `gameId`, ou un autre exemplaire du même jeu ? */
  const isSameGame = (game: Game, gameId: string): boolean =>
    game.id === gameId || !!otherCopies.get(game.id)?.some((c) => c.id === gameId)

  /**
   * Affiche la bibliothèque n° `index` (dans les onglets). On reste sur le même jeu s'il y est,
   * sinon on se place sur le premier.
   */
  const showLibrary = (index: number): void => {
    const next = libraries[index]
    if (!next || index === libraryIndex) return
    const position = selectedGame ? next.content.visible.findIndex((g) => isSameGame(g, selectedGame.id)) : -1
    setLibraryId(next.def.id)
    localStorage.setItem('library', next.def.id)
    setSelected(Math.max(0, position))
  }

  /**
   * Sélectionne un jeu sur l'étagère : dans la bibliothèque affichée s'il y est, sinon dans la première
   * bibliothèque qui le contient (ex. un jeu qu'on vient d'ajouter, absent de « Joués récemment »).
   */
  const goToGame = (gameId: string): boolean => {
    const inCurrent = shelfGames.findIndex((g) => isSameGame(g, gameId))
    if (inCurrent >= 0) {
      setSelected(inCurrent)
      return true
    }
    for (const other of libraries) {
      const position = other.content.visible.findIndex((g) => isSameGame(g, gameId))
      if (position < 0) continue
      setLibraryId(other.def.id)
      localStorage.setItem('library', other.def.id)
      setSelected(position)
      return true
    }
    return false
  }

  // Jeu à sélectionner dès qu'il apparaît sur l'étagère (après un ajout)
  const [selectId, setSelectId] = useState<string | null>(null)
  useEffect(() => {
    if (!selectId) return
    // Le jeu ajouté peut être caché derrière un autre exemplaire : on sélectionne alors celui affiché
    if (games.some((g) => g.id === selectId)) {
      goToGame(selectId)
      setSelectId(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [games, selectId])

  // --- Actions principales ---
  /** Le joueur est devant le carrousel : le jeu choisi peut partir de là (animations de lancement, film/). */
  const onShelf = page === 'games' && floor === 0 && !gridMode && !hidden
  /** Ce jeu est-il celui en cours de partie ? (ou un autre exemplaire du même jeu, voir duplicates.ts) */
  const isPlaying = (game: Game | undefined): boolean =>
    !!game &&
    running.running &&
    running.phase === 'playing' &&
    (game.id === running.gameId || !!otherCopies.get(game.id)?.some((c) => c.id === running.gameId))

  /**
   * « Reprendre le jeu » : le retour des cartes joué à l'envers (elles repartent en vague, la jaquette va à sa place
   * de l'écran de chargement, l'interface s'efface), la lave prend la couleur de la jaquette puis se disperse, et
   * tout finit en noir absolu
   * (RESUME_TIMELINE, voir useLaunchSteps) pendant que le processus principal attend ; puis le rideau prend la suite
   * sur le même noir (gameLauncher.ts, resumeGame).
   */
  const [resuming, setResuming] = useState(false)
  const resumeFromHub = (): void => {
    setResuming(true)
    if (filmStyle) {
      // (animation choisie : elle part tout de suite, film/)
      const game = onShelf && isPlaying(selectedGame) ? selectedGame : undefined
      if (game && stage === 'off') openStageInGame(game.id)
      filmLeave(game ?? null)
    }
    window.api.resumeGame()
  }

  /** Lance ce jeu pour de bon (« Jouer » passe d'abord par updateCard.play : une mise à jour l'attend peut-être). */
  const launch = useCallback(
    async (game: Game | undefined, updateFirst = false) => {
      if (!game) return
      // Hub ouvert en pleine partie (bouton Xbox / PS) : « Reprendre le jeu »
      if (isPlaying(game)) {
        resumeFromHub()
        return
      }
      if (running.running) return
      try {
        // Jeu d'un magasin, pas installé : « Jouer » devient « Installer » (la carte de Gamer Room, InstallCard.tsx)
        if (game.installed === false) {
          // Déjà en cours (« Installation 42 % ») : sa carte, ou les téléchargements de son magasin
          if (downloads[game.id]) updateCard.show(game)
          else await install(game.id)
          return
        }
        playLaunch()
        if (filmStyle) {
          // (animation choisie : elle part tout de suite. D'ailleurs que du carrousel, l'écran passe au noir : film/)
          const direct = onShelf && selectedGame?.id === game.id
          stageLaunchSeen.current = false
          if (direct) setStage('launch')
          filmLaunch(game, direct)
        }
        await window.api.launchGame(game.id, updateFirst)
      } catch (e) {
        playDeny()
        showToast(cleanError(e), true)
        if (filmStyle) setStage(filmRefused() ? 'open' : 'off') // (refusé : l'avant-lancement revient)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [running, otherCopies, downloads, filmStyle, onShelf, selectedGame, stage]
  )
  // Une mise à jour attend le jeu : la carte « Mise à jour » la propose, avant de le lancer (downloads/UpdateCard.tsx)
  const updateCard = useUpdateCard(allDownloads, running.running, (game, updateFirst) => void launch(game, updateFirst))
  const updateCardGame = updateCard.card ? games.find((g) => g.id === updateCard.card!.gameId) : undefined

  /** Ajoute des jeux à partir de chemins de fichiers, puis cherche leurs jaquettes. */
  const addPaths = async (paths: string[]): Promise<void> => {
    for (const path of paths) {
      try {
        const game = await window.api.addGame(path)
        setGames((list) => [...list, game])
        setSelectId(game.id) // on sélectionne le nouveau jeu
        showToast(t('{name} ajouté', { name: game.name }))
        await findCover(game)
      } catch (e) {
        showToast(cleanError(e), true)
      }
    }
  }

  /**
   * Recherche automatique de jaquette après un ajout.
   * `askIfUnsure` : ouvrir la fenêtre Jaquette quand plusieurs jeux correspondent
   * (désactivé quand on importe plusieurs jeux d'un coup).
   */
  const findCover = async (game: Game, askIfUnsure = true): Promise<void> => {
    const result = await window.api.sgdbAutoCover(game.id)
    switch (result.status) {
      case 'applied':
        replaceGame(result.game)
        break
      case 'multiple':
        if (askIfUnsure) setModal({ kind: 'cover', gameId: game.id, results: result.results })
        break
      case 'no-key':
        showToast(t('Astuce : ajoute ta clé SteamGridDB dans les Paramètres pour avoir les jaquettes.'))
        break
      case 'error':
        showToast(result.message, true)
        break
      case 'none':
        break
    }
  }

  const pickAndAdd = async (): Promise<void> => {
    const path = await window.api.pickExecutable()
    if (!path) return
    // (depuis « Ajouter un jeu » : c'est fait, on va le voir sur l'étagère)
    if (modal?.kind === 'pc') {
      forgetWayBack()
      setModal(null)
      showPage('games')
    }
    await addPaths([path])
  }

  /** Jeux ajoutés depuis la fenêtre « Ajouter un jeu » : on va les voir sur l'étagère, puis on cherche leurs jaquettes. */
  const onImported = async (added: Game[]): Promise<void> => {
    if (added.length > 0) {
      forgetWayBack()
      showPage('games')
    }
    setModal(null)
    if (added.length === 0) return
    setGames((list) => [...list, ...added])
    showToast(tn(added.length, '{n} jeu ajouté', '{n} jeux ajoutés'))
    // (plusieurs à la fois : une par une, une grosse bibliothèque attendait ses jaquettes de longues minutes)
    await forEachFewAtATime(added, COVER_SEARCHES_AT_ONCE, (game) => findCover(game, added.length === 1))
  }

  // --- Barre du haut et recherche ---
  /** Ouvre « Rechercher un jeu ». `withKeyboard` : ouverte à la manette, le clavier virtuel s'affiche tout de suite. */
  const openSearch = (withKeyboard: boolean): void => {
    const from = pageShown()
    if (from) backTo.current = { page: { id: from.id, detail: from.detail }, volet: false } // (depuis une page : « Retour » y ramène)
    setModal({ kind: 'search', withKeyboard })
  }

  const notShown = (game: Game): string => t("« {name} » n'est dans aucune des bibliothèques affichées.", { name: game.name })

  /** Résultat de recherche choisi : on ferme la fenêtre et l'étagère va sur ce jeu (carrousel). */
  const pickFromSearch = (game: Game): void => {
    forgetWayBack()
    setModal(null)
    void closePage()
    showPage('games')
    closeBand(false)
    setFloor(0)
    setDetailsOpen(false)
    setGridMode(false)
    if (stage !== 'off') closeStage(false)
    if (!goToGame(game.id)) showToast(notShown(game))
  }
  /** Va sur ce jeu d'où qu'on soit dans le hub (menu, téléchargement choisi dans le bandeau, notification « jeu installé »). */
  const showGame = (gameId: string): void => {
    const game = games.find((g) => g.id === gameId)
    if (!game) return
    // (dans aucune bibliothèque affichée : on le dit, et on reste où l'on est)
    if (!libraries.some(({ content }) => content.visible.some((g) => isSameGame(g, gameId)))) return showToast(notShown(game))
    goToFloor(0)
    pickFromSearch(game)
  }

  // --- Les pages par-dessus le hub (fullpage/), et ce que le menu sur le côté lui demande ---
  /** Montre une page en plein écran. Une fenêtre était ouverte : elle lui laisse sa place, sans revoir le hub entre les deux. */
  const showHubPage = (request: PageRequest): void => {
    forgetWayBack()
    if (modal) {
      keepHubHidden(true)
      noteWindow(false)
      putModal(null)
    }
    showFullPage(request)
    // (aussi sans fenêtre : elle vient peut-être de se fermer, et le hub, gardé caché pour la page d'avant, le resterait)
    keepHubHidden(false)
  }
  /** Tout ce qui est ouvert par-dessus le hub s'en va. `keepGame` : sauf la partie en pause (« Reprendre le jeu »). */
  const clearHub = (keepGame = false): void => {
    forgetWayBack()
    setModal(null)
    void closePage()
    closeBand(false)
    setDetailsOpen(false)
    setGridMode(false)
    if (stage !== 'off' && !(keepGame && stage === 'launch')) closeStage(false)
  }
  /** `fromVolet` : le menu sur le côté l'a demandé (il s'est fermé). Sinon, une page en plein écran. */
  const runOrder = (order: HubOrder, fromVolet: boolean): void => {
    if (loadingNow || firstRun) return
    switch (order.do) {
      case 'home':
        clearHub(true)
        return page === 'games' ? goToFloor(0, true) : showPage('games')
      case 'resume':
        return resumeFromHub()
      case 'page':
        return openPage(order.page.id, order.page.detail)
      case 'arrange':
        clearHub()
        setShelfChecked(null)
        showPage('games')
        setFloor(1) // (après showPage, qui remonte sur les jeux)
        return arrange(true)
      case 'carnet':
        clearHub()
        setCarnetRequest({ open: { friend: order.friend }, id: Date.now() })
        showPage('carnet')
        carnetBack.current = (!fromVolet && order.back) || null // (après showPage, qui l'oublie)
        return
      case 'window':
        if (order.window === 'exe') return void pickAndAdd()
        if (order.window === 'welcome') return changeSettings({ firstRunDone: false, firstRunStep: '' }, 'now')
        backTo.current = order.back ? { page: order.back, volet: fromVolet } : null
        if (order.window === 'import') setModal({ kind: 'pc' })
        else if (order.window === 'remove') setModal({ kind: 'manage' })
        else if (order.window === 'controllers') setModal({ kind: 'controllers' })
        else if (order.gameId) setModal({ kind: 'cover', gameId: order.gameId })
    }
  }
  /**
   * Le menu sur le côté (☰, la touche M). Une fenêtre vient de se fermer et ramenait à lui, ou à une page : on n'attend plus ce retour
   * (il se refermerait). Une fenêtre encore ouverte, elle, garde le sien.
   */
  const openMenu = (): void => {
    if (!modal) {
      forgetWayBack()
      keepHubHidden(false)
    }
    openVolet(!!social?.invite)
  }
  const hubDoes = useRef({ showHubPage, runOrder })
  hubDoes.current = { showHubPage, runOrder }
  /** Ce que le menu sur le côté vient de demander, pas encore fait (voir plus bas, après le retour du hub), et quand on l'a fait. */
  const [asked, setAsked] = useState<HubOrder | null>(null)
  const askedAt = useRef(-Infinity)
  useEffect(() => {
    const stopHost = registerPageHost({
      show: (request) => hubDoes.current.showHubPage(request),
      askHub: (order) => hubDoes.current.runOrder(order, false)
    })
    const stopOrders = window.api.onHubOrder((order) => setAsked(order))
    return () => {
      stopHost()
      stopOrders()
    }
  }, [])
  // Le hub était fermé (Gamer Room près de l'horloge) quand le menu lui a demandé quelque chose : il le fait une fois ouvert
  useEffect(() => {
    if (intro !== 'done') return
    void window.api.waitingHubOrder().then((order) => order && setAsked(order))
  }, [intro])

  // --- Suppression en masse : mode sélection sur l'étagère ---
  /** Coche / décoche un jeu de l'étagère. */
  const toggleShelfCheck = (game: Game | undefined): void => {
    if (!game) return
    setShelfChecked((current) => {
      const next = new Set(current ?? [])
      if (next.has(game.id)) next.delete(game.id)
      else next.add(game.id)
      return next
    })
  }

  /** Ouvre « Retirer des jeux » avec ceux cochés sur l'étagère (et leurs doublons cachés) pour confirmer. */
  const reviewShelfSelection = (): void => {
    const ids = [...(shelfChecked ?? [])].flatMap((id) => [id, ...(otherCopies.get(id)?.map((c) => c.id) ?? [])])
    setModal({ kind: 'manage', initialChecked: ids })
  }

  // --- Navigation (clavier + manette) ---
  /** Un jeu se lance (l'écran de chargement est sur le rideau, voir CurtainApp.tsx : le hub est caché). */
  const loadingNow = running.running && running.phase !== 'playing'
  // Le processus principal attend que le hub ait dessiné son nouvel état avant de lever le rideau
  usePaintAck(running.paintId)
  // Animation de lancement : l'interface s'estompe pour laisser voir la lave qui s'embrase (styles.css, « launching »)
  const igniting = loadingNow || resuming
  // Fin de l'animation du hub, étape par étape (voir shared/launchTimeline.ts) : la jaquette s'envole (lancement) ou
  // les cartes repartent (« Reprendre »), la lave se disperse, puis un noir absolu. Le rideau prend la suite sur ce
  // noir. (Pas pour « Quitter » : phase 'closing'.)
  const launchKind: LaunchKind = filmStyle
    ? null // (animation choisie dans les Paramètres : film/ s'occupe de tout)
    : resuming
    ? 'resume'
    : loadingNow && running.phase !== 'closing'
      ? 'launch'
      : null
  const launchSteps = useLaunchSteps(launchKind)

  // Renvoie false quand l'action n'est pas utilisée (la touche garde alors son effet normal, voir useKeyboard.ts)
  const onAction = (action: NavAction, key?: string): boolean | void => {
    // 0. Un jeu se lance : l'écran de chargement est sur le rideau, c'est lui qui écoute les boutons
    //    (CurtainApp.tsx). Le hub ne fait rien : sinon le A qui lance le jeu déclenchait aussi « Afficher le
    //    launcher », et les launchers n'étaient plus cachés pendant ce lancement.
    if (loadingNow) {
      // (animation choisie : tant qu'elle joue dans le hub, le jeu n'a pas démarré, on peut encore changer d'avis)
      if (filmStyle && action === 'back') window.api.killGame()
      return
    }
    // 0 bis. Panneau du launcher ouvert : seul « retour » (Échap / B) compte, il referme le panneau. (Les cartes de Gamer Room,
    // elles, ont leurs propres boutons : InstallCard.tsx, FolderCard.tsx, QuestionCard.tsx)
    if (launcherPanel) {
      const card = launcherPanel.card || launcherPanel.folder || launcherPanel.question ? panelActionRef.current : null
      if (card) card(action)
      // (Aussi avant qu'une carte soit à l'écran : le magasin met une seconde ou deux à répondre, le joueur peut déjà annuler)
      else if (action === 'back') window.api.closeLauncherPanel()
      return
    }
    // … et la carte « Mise à jour », pareil (downloads/UpdateCard.tsx)
    if (updateCard.listens) {
      updateCard.actionRef.current?.(action)
      return
    }
    // 0 ter. Clavier virtuel ouvert (champ de texte rempli à la manette) : c'est lui qui écoute
    if (keyboardTarget()) return virtualKeyboardAction(action, key)
    // 0 quater. Premier démarrage : c'est lui qui écoute (rien tant que l'écran de lancement est là)
    if (firstRun) return intro === 'done' ? (firstRunActionRef.current?.(action) ?? false) : undefined
    // 0 quinquies. Une page en plein écran (Musique, Amis, Son, Paramètres…) : c'est elle qui répond, à tout (fullpage/FullPage.tsx)
    if (isPageOpen()) return pageKeys.current?.(action, key)
    // Bouton Menu ☰, ou la touche M : le menu sur le côté, d'où qu'on soit dans le hub (dans le mur de jaquettes, une lettre va
    // aux jeux qui commencent par elle)
    if (action === 'menu' || (action === 'letter' && key === 'm' && !gridMode)) {
      if (!resuming) openMenu()
      return
    }
    // Lettre tapée au clavier : utile seulement dans le mur de jaquettes (sinon la touche garde son effet)
    if (action === 'letter' && (modal || !gridMode)) return false


    // 1. Une fenêtre est ouverte : la navigation se fait dedans
    if (modal) {
      // Nouveautés : son lecteur d'articles prend d'abord les actions (haut / bas défilent, B revient à la liste)
      if (modal.kind === 'news' && newsActionRef.current?.(action)) return
      // Tab : champ suivant (effet normal)
      if ((action === 'prevLibrary' || action === 'nextLibrary') && key === 'Tab') return false
      if (action === 'search') return
      if (action === 'back') setModal(null)
      else handleModalNav(modalRef.current, action)
      return
    }

    // 1 ter. Avant-lancement : gauche / droite choisissent un bouton, A le valide, View (I) ouvre la grande fiche,
    //        B (Échap) ramène aux jeux. Pendant le lancement qui en part : plus rien. (Grande fiche ouverte par-dessus :
    //        c'est elle qui répond, voir 2. ; B la referme et ramène à l'avant-lancement)
    if (stage === 'launch' && !stageLive) return
    if (stageLive && !detailsOpen) {
      switch (action) {
        case 'left':
        case 'right': {
          const next = Math.max(0, Math.min(STAGE_BUTTONS.length - 1, stageFocus + (action === 'left' ? -1 : 1)))
          if (next !== stageFocus) {
            setStageFocus(next)
            if (scroll.scrollSound) playTick(scroll.scrollSoundVolume / 10)
          }
          break
        }
        case 'confirm':
          // (un 2e A trop rapproché du premier ne compte pas : c'est un double appui, pas un choix)
          if (performance.now() - stageOpenedAt.current >= STAGE_GRACE_MS) chooseStage(STAGE_BUTTONS[stageFocus])
          break
        case 'details':
          chooseStage('details')
          break
        case 'back':
          chooseStage('back')
          break
      }
      return
    }

    // 1 quinquies. Gâchettes (LT / RT ; Ctrl+← / Ctrl+→) : la page de gauche / de droite du hub, d'où qu'on soit
    //        (carrousel, menu, bandeau, mur de jaquettes). Pas pendant la grande fiche d'un jeu ni le mode sélection.
    if (action === 'pagePrev' || action === 'pageNext') {
      if (!detailsOpen) stepPage(action === 'pageNext' ? 1 : -1)
      return
    }

    // 1 bis. On est descendu dans le menu sous le hub : il s'occupe de tout (HubFloors.tsx, act), sauf de Rechercher et
    //        des Paramètres, qui gardent leur effet, et de la touche Z (le mur de jaquettes : il remonte d'abord).
    //        La fiche du jeu ouverte par-dessus lui répond avant (2.).
    if (floor > 0 && !detailsOpen && floorsActionRef.current?.(action)) return

    // 1 quater. Le BANDEAU est allumé (stick vers le haut depuis le carrousel) : gauche / droite changent de mot, A ouvre
    //        sa page, bas ou B ramènent d'où l'on venait. Les autres boutons (LB / RB, Rechercher, View…) l'éteignent et
    //        gardent leur effet.
    if (bandFocus !== null) {
      switch (action) {
        case 'left':
        case 'right': {
          const next = bandFocus + (action === 'right' ? 1 : -1)
          if (next >= 0 && next < band.length) {
            lastBand.current = next
            setBandFocus(next)
            tick()
          }
          return
        }
        case 'up':
          return
        case 'down':
        case 'back':
          closeBand(true)
          return
        case 'confirm':
          band[bandFocus]?.run()
          return
        default:
          closeBand(false)
      }
    }

    // 1 sexies. Une autre page que les jeux (Carnet, Magasin : pages/) : c'est ELLE qui répond (rangées, onglets,
    //        fiche d'un jeu…). Ce qu'elle ne prend pas : Haut tout en haut allume le bandeau, B ramène aux jeux.
    if (page !== 'games') {
      const pageAction = page === 'shop' ? shopPageRef.current : carnetPageRef.current
      if (pageAction?.(action, key)) return
      if (action === 'up') openBand()
      else if (action === 'back') showPage('games')
      else if (action === 'settings') openPage('settings')
      else return false
      return
    }

    // Ctrl+F / L3 : Rechercher un jeu (key absente = manette : clavier virtuel tout de suite)
    if (action === 'search') {
      if (!shelfChecked) openSearch(key === undefined)
      return
    }

    // LB / RB (Tab / Maj+Tab) : bibliothèque précédente / suivante, partout (étagère, boutons, détails, sélection).
    // On fait le tour : après la dernière, on revient à la première.
    if (action === 'prevLibrary' || action === 'nextLibrary') {
      const step = action === 'nextLibrary' ? 1 : -1
      showLibrary((libraryIndex + step + libraries.length) % libraries.length)
      return
    }

    // Touche Z : mur de jaquettes ↔ carrousel. (Les gâchettes LT / RT ne s'en occupent plus : elles changent de
    // page. À la manette, on peut remettre le mur sur un bouton : « Mes manettes », « Vue d'ensemble ».)
    if (action === 'zoom') {
      setGrid(!gridMode)
      return
    }

    // Mur de jaquettes : flèches dans la grille, une lettre tapée (ou le stick droit) pour aller à cette lettre,
    // A / B pour revenir au carrousel sur le jeu choisi
    if (gridMode) {
      if (key && /^[a-z0-9]$/i.test(key)) {
        if (showLetters) jumpToLetter(/[0-9]/.test(key) ? '#' : key.toUpperCase())
        return
      }
      switch (action) {
        case 'left':
        case 'right':
        case 'down':
          moveInGrid(action)
          break
        case 'up':
          // Première rangée : on monte dans le bandeau (en haut à droite)
          if (!moveInGrid('up')) openBand()
          break
        case 'nextLetter':
        case 'prevLetter':
          if (showLetters) stepLetter(action === 'nextLetter' ? 1 : -1)
          break
        case 'confirm':
        case 'back':
          setGrid(false)
          break
        case 'details':
          setGrid(false)
          if (selectedGame) setDetailsOpen(true)
          break
        case 'settings':
          openPage('settings')
          break
      }
      return
    }
    if (action === 'nextLetter' || action === 'prevLetter') return

    const last = shelfGames.length - 1

    // Mode sélection : A coche / décoche, Y passe à la suppression, B quitte le mode
    if (shelfChecked) {
      switch (action) {
        case 'left':
          setSelected((i) => Math.max(0, i - 1))
          break
        case 'right':
          setSelected((i) => Math.min(last, i + 1))
          break
        case 'confirm':
          toggleShelfCheck(selectedGame)
          break
        case 'edit':
          if (shelfChecked.size > 0) reviewShelfSelection()
          break
        case 'back':
          setShelfChecked(null)
          break
      }
      return
    }

    // 2. Panneau de détails ouvert : les directions et A se déplacent DANS la fiche (GameDetails.tsx) ;
    //    elles ne changent jamais de jeu (on change de jeu seulement depuis le carrousel)
    if (detailsOpen) {
      // (B aussi : pendant « Voir l'extrait », il ramène les infos au lieu de fermer la fiche)
      if (action !== 'details' && detailsNavRef.current?.(action)) return
      switch (action) {
        case 'back':
        case 'details':
          setDetailsOpen(false)
          break
        case 'up':
        case 'down':
          detailsRef.current?.scrollBy({ top: action === 'up' ? -200 : 200, behavior: 'smooth' })
          break
        case 'confirm':
          playFromDetails()
          break
        case 'edit':
          openGameSettings()
          break
        case 'cover':
          if (selectedGame) setModal({ kind: 'cover', gameId: selectedGame.id })
          break
        case 'settings':
          openPage('settings')
          break
        case 'add':
          break
      }
      return
    }

    // 3. Sinon, on navigue dans l'étagère
    const columns = Math.max(1, shelfGames.length) // l'étagère n'a qu'une rangée
    switch (action) {
      case 'left':
        setSelected((i) => Math.max(0, i - 1))
        break
      case 'right':
        setSelected((i) => Math.min(last, i + 1))
        break
      case 'up':
        // L'étagère n'a qu'une rangée : on monte dans le BANDEAU (le haut de la croix : Rechercher, Amis, Son…)
        openBand()
        break
      case 'down':
        // Pas de rangée en dessous (l'étagère n'en a qu'une) : on descend dans le menu
        if (selected + columns <= last) setSelected(selected + columns)
        else goToFloor(1)
        break
      case 'confirm':
        confirmShelfGame()
        break
      case 'edit':
        openGameSettings()
        break
      case 'cover':
        if (selectedGame) setModal({ kind: 'cover', gameId: selectedGame.id })
        break
      case 'settings':
        openPage('settings')
        break
      case 'add':
        pickAndAdd()
        break
      case 'details':
        if (selectedGame) setDetailsOpen(true)
        break
      case 'back':
        // Hub ouvert en pleine partie : B ramène au jeu
        if (playingNow) resumeFromHub()
        break
    }
  }

  /** « Réglages du jeu » : la page du jeu choisi (fullpage/GamePage.tsx). */
  const openGameSettings = (): void => {
    if (selectedGame) openPage('game', { game: selectedGame.id })
  }

  // Sons d'ouverture / de fermeture : une page, une fenêtre ou la fiche d'un jeu qui s'ouvre = « valider » ; qui se
  // ferme = « retour ». Si l'un s'ouvre pendant que l'autre se ferme, un seul son : « valider ».
  // (Le menu sous le hub a son propre son, playFloor : voir goToFloor.)
  const layers = [!!modal || full.open, detailsOpen]
  const lastLayers = useRef(layers)
  useEffect(() => {
    const before = lastLayers.current
    lastLayers.current = layers
    if (layers.some((open, i) => open && !before[i])) playConfirm()
    else if (layers.some((open, i) => !open && before[i])) playBack()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!modal || full.open, detailsOpen])

  /**
   * A (Entrée), ou un clic, sur le jeu du centre : il ne se lance pas tout de suite, l'avant-lancement d'abord, un 2e A
   * (ou « Jouer ») lance. Hub ouvert en pleine partie : pareil sur le jeu en cours, avec « Reprendre le jeu » (avant, A
   * le reprenait tout de suite : l'avant-lancement n'était là qu'une fois sur deux, a dit Isaac, 20/12/2026).
   * (Le clic ouvrait la grande fiche « Infos » : à la souris, on n'arrivait pas au même endroit qu'au clavier, Isaac,
   * 21/12/2026. La fiche reste à un clic : « Infos » dans l'avant-lancement.)
   */
  const confirmShelfGame = (): void => {
    if (games.length === 0) setModal({ kind: 'pc' }) // (bibliothèque vide : « Chercher les jeux de ce PC », Shelf.tsx)
    else if (selectedGame && !running.running) openStage()
    else if (selectedGame && isPlaying(selectedGame)) openStageInGame(selectedGame.id, true)
    else updateCard.play(selectedGame)
  }
  /** Ouvre l'avant-lancement (A sur le carrousel) : la boîte du jeu se décale, ses infos descendent d'en haut. */
  const openStage = (): void => {
    stageOpenedAt.current = performance.now()
    stageGameId.current = selectedGame?.id ?? null
    setStageFocus(0)
    setStage('open')
    playFloor(false) // (le son des étages quand on remonte : on « monte » vers le jeu)
  }
  /**
   * L'avant-lancement du jeu EN COURS de partie (hub rouvert par le bouton Xbox / PS, ou A sur ce jeu dans le
   * carrousel) : le même état que celui resté d'un lancement ('launch'). Il écoute tant que le hub est devant
   * (voir stageLive), se tait pendant « Reprendre », et se range tout seul à la fin de la partie.
   */
  const openStageInGame = (gameId: string, sound = false): void => {
    stageOpenedAt.current = performance.now()
    stageGameId.current = gameId
    stageLaunchSeen.current = true // (la partie a bien commencé : à sa fin, il se range)
    setStageFocus(0)
    setStage('launch')
    if (sound) playFloor(false) // (ouvert par A sur le carrousel : le même son que l'avant-lancement habituel)
  }
  /** Referme l'avant-lancement : les infos remontent, la boîte et les autres cartes reprennent leur place. */
  const closeStage = (sound = true): void => {
    setStage('leaving')
    if (sound) playBack()
  }
  /** Un bouton de l'avant-lancement (A, ou un clic). */
  const chooseStage = (button: StageButton): void => {
    const game = selectedGame
    if (button === 'back' || !game) return closeStage()
    // Infos : la grande fiche s'ouvre PAR-DESSUS l'avant-lancement (la boîte y devient sa jaquette, coverHandoff.ts) ;
    // B la referme et la jaquette retourne sur la boîte, toujours à sa place d'avant-lancement
    if (button === 'details') {
      setDetailsOpen(true)
      return
    }
    // Partie en cours (hub rouvert par le bouton Xbox / PS) : « Reprendre le jeu ». L'avant-lancement reste en place,
    // comme pendant le lancement : la boîte repart de là vers l'écran de chargement.
    if (isPlaying(game)) {
      resumeFromHub()
      return
    }
    // Jouer : la boîte reste à sa place et part de là vers l'écran de chargement. (Jeu pas installé : « Installer »
    // ouvre sa carte, l'avant-lancement se referme.)
    updateCard.play(game, () => {
      if (game.installed === false) return closeStage(false)
      stageLaunchSeen.current = false
      setStage('launch')
    })
  }
  /**
   * Un clic dans l'avant-lancement. (Juste après l'ouverture, il ne compte pas, comme le 2e A : un double-clic sur le jeu
   * l'ouvrait, et son 2e clic tombait sur « Jouer », « Retour » ou à côté.)
   */
  const chooseFromStage = (button: StageButton): void => {
    if (performance.now() - stageOpenedAt.current >= STAGE_GRACE_MS) chooseStage(button)
  }
  // Fermeture : retiré une fois que ses infos sont remontées
  useEffect(() => {
    if (stage !== 'leaving' || filmStyle) return // (film/ : il dit lui-même quand tout est rentré, voir useHubFilm)
    const timer = window.setTimeout(() => setStage((now) => (now === 'leaving' ? 'off' : now)), STAGE_LEAVE_MS)
    return () => window.clearTimeout(timer)
  }, [stage, filmStyle])
  // Lancement parti de l'avant-lancement : tout reste en place pendant la partie (le hub est caché), et se range à la
  // fin, sous le rideau. S'il n'a pas lieu (lancement refusé…), l'avant-lancement se referme.
  // Hub rouvert EN PLEINE PARTIE (bouton Xbox / PS) : on retrouve l'avant-lancement du jeu, de nouveau utilisable,
  // avec « Reprendre le jeu » à la place de « Jouer » (voir stageLive).
  useEffect(() => {
    if (stage !== 'launch') return
    if (running.running) {
      stageLaunchSeen.current = true
      return
    }
    if (filmStyle && filmPlaying()) return // (film/ : c'est l'animation qui dit quand tout est rentré)
    if (stageLaunchSeen.current) {
      setStage('off')
      return
    }
    const timer = window.setTimeout(() => setStage('leaving'), STAGE_LAUNCH_TIMEOUT_MS)
    return () => window.clearTimeout(timer)
  }, [stage, running.running, running.covered, filmStyle])
  // Plus de jeu choisi (ou un autre), une page, une fenêtre ou un jeu qui s'ouvre (autrement que par l'avant-lancement) : il se
  // referme. (Une page ouverte depuis la grande fiche, ex. ses réglages, ne le referme pas : il attend dessous.)
  useEffect(() => {
    if (stage !== 'open') return
    const otherGame = !selectedGame || selectedGame.id !== stageGameId.current
    if (otherGame || running.running || floor > 0 || (hidden && !detailsOpen) || gridMode) closeStage(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, selectedGame?.id, running.running, floor, hidden, gridMode, detailsOpen])
  /**
   * « Jouer » dans la grande fiche. Un jeu qui se lance referme la fiche : sa jaquette retourne sur sa boîte, qui part
   * de là vers l'écran de chargement (jamais deux jaquettes, coverHandoff.ts). « Installer » ou « Reprendre » : la
   * fiche reste. Ouverte depuis l'avant-lancement : c'est lui qui se lance (comme son bouton Jouer).
   */
  const playFromDetails = (): void => {
    const game = selectedGame
    if (!game) return
    updateCard.play(game, () => {
      if (game.installed === false || isPlaying(game) || running.running) return
      setDetailsOpen(false)
      if (stage === 'open') {
        stageLaunchSeen.current = false
        setStage('launch')
      }
    })
  }

  // Fenêtre fermée (ou remplacée) : le clavier virtuel qui la remplissait se ferme aussi. (Au départ de la précédente, pas à
  // l'arrivée de la suivante : « Rechercher », à la manette, ouvre le sien en arrivant.)
  useEffect(() => closeVirtualKeyboard, [modal?.kind])

  // Plus de jeu sélectionné (bibliothèque vide) : on referme le panneau de détails
  useEffect(() => {
    if (!selectedGame) setDetailsOpen(false)
  }, [selectedGame])

  // Le hub est-il à l'écran (au premier plan, ou sous le menu sur le côté) ? Pendant une partie, il est caché derrière le jeu
  // (voir gameLauncher.ts) : la manette ne doit pas le piloter en douce pendant qu'on joue
  const { seen: hubVisible, onScreen, wasHidden } = useHubSeen()

  // La lave reste allumée LAVA_GRACE_MS après que le hub a perdu la main : « Installer » ouvre une fenêtre de
  // Steam, qui prend la main AVANT que le panneau des fenêtres s'ouvre (et la rallume). Sans ce délai, la lave
  // s'arrêtait net entre les deux : toute l'image se figeait un instant, comme un lag.
  const [lavaGrace, setLavaGrace] = useState(false)
  useEffect(() => {
    if (hubVisible) return setLavaGrace(true)
    const timer = setTimeout(() => setLavaGrace(false), LAVA_GRACE_MS)
    return () => clearTimeout(timer)
  }, [hubVisible])

  // Hub rouvert pendant la partie (bouton Xbox / PS) : on se place sur le jeu en cours, sur « Reprendre le jeu »
  const playingNow = running.running && running.phase === 'playing'
  // L'avant-lancement écoute-t-il les boutons ? Ouvert normalement ; ou resté d'un lancement ('launch') et revenu à
  // l'écran avec le hub en pleine partie. (Avant, il restait affiché dans ce cas sans plus rien écouter : le joueur
  // était bloqué devant « Jouer / Infos / Retour », 19/12/2026.) Pendant « Reprendre », il se tait de nouveau.
  const stageLive = stage === 'open' || (stage === 'launch' && playingNow && hubVisible && !resuming)
  useEffect(() => {
    // (seulement s'il était vraiment caché, derrière le jeu. La fenêtre d'un autre programme passée devant, pour se connecter à sa
    //  musique, ou un fichier choisi dans Windows : on le retrouve comme on l'avait laissé.)
    if (!playingNow || !hubVisible || !wasHidden.current) return
    wasHidden.current = false
    // (l'avant-lancement resté de ce lancement : « Reprendre le jeu » choisi d'avance ; un appui trop rapproché ne compte pas)
    setStageFocus(0)
    stageOpenedAt.current = performance.now()
    const found = !!running.gameId && goToGame(running.gameId)
    // À CHAQUE retour au hub, l'avant-lancement du jeu en cours : aussi quand il avait été refermé (« Retour », puis
    // jeu repris depuis le carrousel) ou que le jeu avait été lancé sans lui (fiche, bouton « Jouer » sous le jeu).
    // Les cartes sont encore parties : il s'installe sans rien bouger, la boîte y reviendra (ShelfScene.raiseStage).
    if (found && running.gameId && stage !== 'launch') openStageInGame(running.gameId)
    // (sauf ce que le menu sur le côté vient de demander : c'est pour ça que le hub est revenu)
    if (performance.now() - askedAt.current < ORDER_HOLDS_MS) return
    setPage('games')
    setDetailsOpen(false)
    setGridMode(false)
    forgetWayBack()
    setModal(null)
    void closePage()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playingNow, hubVisible])
  // Ce que le menu sur le côté a demandé : fait une fois le hub à l'écran, APRÈS ce qui précède. (Sur un PC très chargé, la demande
  // arrive avant que le hub s'aperçoive qu'il est revenu : la page s'ouvrait, et ce retour la refermait aussitôt.)
  useEffect(() => {
    if (!asked) return
    const run = (): void => {
      setAsked(null)
      askedAt.current = performance.now()
      hubDoes.current.runOrder(asked, true)
    }
    if (hubVisible) return run()
    const timer = window.setTimeout(run, ORDER_WAIT_MS)
    return () => window.clearTimeout(timer)
  }, [asked, hubVisible])

  // --- Menu sous le hub (floors/) ---
  /** Ouvre une appli de musique / vocal (comme dans la fenêtre Musique et vocal). */
  const openMediaApp = (app: MediaApp): void => {
    void window.api.openMediaApp(app.id).then((result) => {
      if (!result) showToast(t("Impossible d'ouvrir {name}.", { name: app.name }))
      else if (result === 'store') showToast(t("{name} n'est pas installé : voici sa page du Microsoft Store.", { name: app.name }))
    })
  }
  // (le menu et le bandeau font les mêmes choses : une seule liste d'actions)
  const floorActions = useRef<FloorActions>(null as unknown as FloorActions)
  floorActions.current = {
    say: showToast,
    updateGame: (gameId, patch) => {
      window.api.updateGame(gameId, patch).then(replaceGame, (e) => showToast(cleanError(e), true))
    },
    // Une bibliothèque : elle s'affiche dans le carrousel, et on y remonte
    openLibraryPage: (index) => {
      showLibrary(index)
      goToFloor(0)
    },
    openSearch: () => openSearch(padUi),
    addGame: () => void pickAndAdd(),
    openPcImport: () => setModal({ kind: 'pc' }),
    openManage: () => setModal({ kind: 'manage' }),
    openNews: (first) => setModal({ kind: 'news', first }),
    // Magasin et Carnet : leur page, à côté des jeux (une carte d'un jeu à acheter : sa fiche s'y ouvre tout de suite)
    openShop: (first) => {
      if (first) setShopRequest({ game: first, id: Date.now() })
      clearHub()
      showPage('shop')
    },
    openMedia: () => openPage('music'),
    openMediaApp,
    openParty: () => openPage('friends'),
    openSound: () => openPage('volume'),
    openSettings: (tab) => openPage('settings', { group: GROUP_OF_TAB[tab] }),
    openControllers: () => setModal({ kind: 'controllers' }),
    openCarnet: (tab) => {
      if (tab) setCarnetRequest({ open: { tab }, id: Date.now() })
      clearHub()
      showPage('carnet')
    },
    toggleFullscreen: () => window.api.toggleFullscreen(),
    resumeGame: () => {
      goToFloor(0)
      resumeFromHub()
    },
    killGame: () => window.api.killGame(),
    // Fiche du jeu : elle s'ouvre par-dessus le menu (la jaquette de la petite pile y va, et en revient), et on retrouve
    // le menu là où on était en la fermant
    openGamePage: () => {
      if (selectedGame) setDetailsOpen(true)
    },
    editGame: openGameSettings,
    changeCover: () => {
      if (selectedGame) setModal({ kind: 'cover', gameId: selectedGame.id })
    },
    // « Mon avis » : la fiche du jeu choisi dans le carnet (note, coup de cœur, avis)
    reviewGame: () => {
      if (!selectedGame) return
      setCarnetRequest({ open: { game: refFromGame(selectedGame) }, id: Date.now() })
      clearHub()
      showPage('carnet')
    }
  }
  const librarySummaries = useMemo(
    () =>
      libraries.map(({ def, content }) => ({
        id: def.id,
        label: def.label,
        count: content.visible.length,
        // (ses 3 premières jaquettes : la ligne des bibliothèques les montre en éventail)
        covers: content.visible
          .filter((game) => game.coverFile)
          .slice(0, 3)
          .map((game) => `cover://img/${encodeURIComponent(game.coverFile!)}`)
      })),
    [libraries, lang]
  )
  const carnet = useCarnet()
  const playingGame = playingNow ? games.find((g) => g.id === running.gameId) : undefined
  const playingName = playingGame?.name ?? null
  /** Ce qu'il y a sous les jeux : les lignes choisies par le joueur (floors/hubLines.ts). */
  const menuLines = useMenuLines(!!playingGame, !!selectedGame)
  // Le contenu du bandeau (bandList.ts) ; la case des téléchargements : downloads/downloadsBand.ts
  const bandDownloads = useDownloadsBand(downloads, games)
  const band = useHubBand(social?.friends ?? [], !!social?.invite, bandDownloads, floorActions)
  // La case des téléchargements arrive (ou s'en va) à gauche des autres : celle qu'on avait choisie reste choisie
  const downloading = bandDownloads !== null
  const wasDownloading = useRef(false)
  useLayoutEffect(() => {
    if (downloading === wasDownloading.current) return
    wasDownloading.current = downloading
    const shift = downloading ? 1 : -1
    lastBand.current = Math.max(0, lastBand.current + shift)
    setBandFocus((at) => (at === null ? null : Math.max(0, at + shift)))
  }, [downloading])

  /** Petit « tic » quand le choix bouge (comme sur l'étagère), si le son du défilement est activé. */
  const tick = (): void => {
    if (scroll.scrollSound) playTick(scroll.scrollSoundVolume / 10)
  }

  /** Va à la ligne `target` du menu (0 = le carrousel), avec son petit son qui descend ou qui monte. (HubFloors.tsx ne
   *  demande jamais une ligne qui n'existe pas ; `quiet` : la même ligne, qui a changé de rang.) */
  const goToFloor = (target: number, quiet = false): void => {
    if (target === floor) return
    if (!quiet) playFloor(target > floor)
    if (target === 0) leaveMenuSoftly()
    if (target > 0) {
      closeBand(false)
      setDetailsOpen(false)
      if (gridMode) setGridMode(false)
    }
    setFloor(target)
  }
  // (une page en plein écran, ou une fenêtre : pareil, le fond animé reste seul)
  useEffect(() => {
    const night = page !== 'games' || hidden
    if (night || backdrop === 'motion') return setNightBackground(night)
    const timer = setTimeout(() => setNightBackground(false), 1100)
    return () => clearTimeout(timer)
  }, [page, hidden, backdrop])
  /**
   * Montre une page du hub (pages/hubPages.ts) : tout glisse sur le côté (pages.css). On quitte d'abord ce qu'on
   * faisait sur l'ancienne : menu, bandeau, grande fiche et mur de jaquettes.
   */
  const showPage = (next: HubPageId): void => {
    carnetBack.current = null
    if (next === page) return
    // (le son des étages : il descend vers la droite, il monte vers la gauche)
    playFloor(pagePlace(next) > pagePlace(page))
    closeBand(false)
    setFloor(0)
    setDetailsOpen(false)
    setGridMode(false)
    setPage(next)
  }
  /**
   * Un mot du haut (Carnet, Jeux, Magasin), ou une gâchette. Une page ou une fenêtre ouverte par-dessus le hub s'en va
   * d'abord, avec ce qu'on faisait dessous. (Sinon : rien pendant l'avant-lancement ni le mode sélection.)
   */
  const pickPage = (next: HubPageId): void => {
    const covered = isPageOpen() || !!modal
    if (!covered && (shelfChecked || stage !== 'off')) return
    forgetWayBack()
    setModal(null)
    void closePage()
    if (covered) setDetailsOpen(false)
    if (next === page) {
      if (next === 'games') goToFloor(0, covered)
      return
    }
    if (covered) {
      setShelfChecked(null)
      if (stage !== 'off') closeStage(false)
    }
    showPage(next)
  }
  /** Gâchette : la page de gauche (-1) ou de droite (1). Au bout de la rangée, rien (on ne fait pas le tour). */
  const stepPage = (step: -1 | 1): void => {
    const next = neighbourPage(page, step)
    if (next) pickPage(next)
    else playDeny()
  }
  /** Allume le bandeau (stick vers le haut depuis le carrousel), sur le dernier mot choisi. */
  const openBand = (): void => {
    playFloor(false)
    setBandFocus(Math.min(lastBand.current, band.length - 1))
  }
  /** Éteint le bandeau (retour au carrousel) ; `sound` : le petit son du menu qui redescend. */
  const closeBand = (sound: boolean): void => {
    if (bandFocus === null) return
    if (sound) playFloor(true)
    setBandFocus(null)
  }
  // « Voir mon hub » (Paramètres › Allure, fullpage/Peek.tsx) : la page s'efface un instant, sur les jeux
  useEffect(() => {
    if (!full.peeking) return
    setPage('games')
    setFloor(0)
    setDetailsOpen(false)
    setGridMode(false)
  }, [full.peeking])

  // Un jeu se lance ou reprend : on revient à la page des jeux, sur le carrousel (la carte du jeu part de sa vraie
  // place), bandeau éteint
  useEffect(() => {
    if (!igniting) return
    setPage('games')
    setFloor(0)
    setBandFocus(null)
    forgetWayBack()
    setModal(null)
    void closePage()
  }, [igniting])
  // « Reprendre » terminé (le hub est caché derrière le jeu) : on remet la lave au calme
  useEffect(() => {
    if (!playingNow || !hubVisible) setResuming(false)
  }, [playingNow, hubVisible])

  // Les cartes restent PARTIES (et l'interface effacée) depuis le clic sur Jouer, pendant tout le chargement et
  // toute la partie, jusqu'à ce que le hub redevienne visible (menu PS, fin de partie) : elles reviennent alors en
  // glissant, en miroir du lancement, pendant que la lave redescend.
  // « Reprendre le jeu » : elles repartent avec l'animation du retour jouée à l'envers (launchMirror).
  // Après une partie, elles ne reviennent que quand le processus principal dit « rideau levé » (running.covered ===
  // false), pas dès que le hub a la main : il l'a parfois avant de savoir qu'il est sous le rideau, et elles
  // glissaient dessous (pendant le fondu on voyait la jaquette du rideau ET celle du hub, puis un saut).
  // (« Rideau levé » = le moment où ce message arrive, une seule fois : un hub qui reprend la main en douce
  // pendant la partie, derrière le jeu, ne fait pas revenir les cartes.)
  const [cardsOut, setCardsOut] = useState(false)
  /** Le carrousel est à l'écran, seul : la souris peut descendre dans le menu (poignée du bas, coup vers le haut). */
  const floorsReachable =
    page === 'games' && floor === 0 && stage === 'off' && !gridMode && !shelfChecked && !detailsOpen && !cardsOut && !firstRun && !hidden
  const seenLifts = useRef(lifts)
  useEffect(() => {
    const lifted = lifts !== seenLifts.current
    seenLifts.current = lifts
    if (lifted) playReturn() // retour au hub après une partie : petit « ding » qui descend
    // (animation choisie dans les Paramètres : c'est elle qui fait partir et revenir les cartes, film/)
    if (filmStyle) setCardsOut(false)
    else if (loadingNow) setCardsOut(true)
    else if (lifted) setCardsOut(false)
    else if (resuming) setCardsOut(true) // (« Reprendre » : le retour des cartes à l'envers, voir launchMirror)
    else if (running.covered || (playingNow && !onScreen)) setCardsOut(true) // (caché derrière le jeu, pas seulement sans la main)
    else if (hubVisible && !running.running && running.covered === undefined) setCardsOut(false) // (sans partie)
  }, [loadingNow, resuming, hubVisible, onScreen, playingNow, lifts, running.covered, running.running, filmStyle])
  // Interface effacée tant que les cartes sont parties ; elle revient en fondu (classe « launch-return », styles.css)
  const cardsWereOut = useRef(false)
  useEffect(() => {
    const root = document.documentElement
    // (« Reprendre le jeu » : l'interface s'efface en miroir de son retour, sans flou : classe « resume-out »)
    root.classList.toggle('launching', cardsOut && !resuming)
    root.classList.toggle('resume-out', cardsOut && resuming)
    let timer = 0
    if (cardsWereOut.current && !cardsOut) {
      root.classList.add('launch-return')
      timer = window.setTimeout(() => root.classList.remove('launch-return'), 1100)
    }
    cardsWereOut.current = cardsOut
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardsOut])

  // Pendant le chargement : seulement le bouton A (« Afficher le launcher », voir onAction).
  // En pleine partie : seulement quand le hub est à l'écran.
  const inputEnabled = !running.running || loadingNow || (playingNow && hubVisible)
  useKeyboard(onAction, inputEnabled)
  useGamepad(onAction, inputEnabled, { speed: scroll.gamepadSpeed, acceleration: scroll.gamepadAcceleration })

  /**
   * Légende du coin (ControlHints.tsx) : seulement les contrôles utiles à ce qu'on regarde, quelques-uns.
   * Seulement à la manette (`pad`) : à la souris et au clavier, aucune touche n'est écrite (`keys` = la même, au clavier).
   */
  const hubHints = (): ControlHint[] => {
    const close: ControlHint = { pad: 'face-right', keys: [t('Échap')], label: t('Retour') }
    const menu: ControlHint = { pad: 'menu', label: t('Menu') }
    // Avant-lancement : choisir un bouton, le valider, la grande fiche, retour
    if (stageLive && !detailsOpen) {
      return [
        { pad: 'dpad-h', keys: ['←→'], label: t('Choisir') },
        { pad: 'face-down', keys: [t('Entrée')], label: t('Valider') },
        { pad: 'view', keys: ['I'], label: t('Infos') },
        close
      ]
    }
    if (stage !== 'off' && !detailsOpen) return []
    if (floor > 0 && !detailsOpen) return menuHints(spot)
    if (bandFocus !== null) {
      return [
        { pad: 'dpad-h', keys: ['←→'], label: t('Choisir') },
        { pad: 'face-down', keys: [t('Entrée')], label: t('Ouvrir') },
        // (le bandeau s'éteint : on retrouve la page d'où l'on venait)
        { pad: 'face-right', keys: [t('Échap')], label: page === 'shop' ? t('Retour au magasin') : page === 'carnet' ? t('Retour au carnet') : t('Retour aux jeux') }
      ]
    }
    if (shelfChecked) {
      return [
        { pad: 'face-down', keys: ['clic', t('Entrée')], label: t('Cocher') },
        { pad: 'face-up', keys: ['E'], label: t('Retirer') },
        { ...close, label: t('Terminer') }
      ]
    }
    if (detailsOpen) {
      return [
        { pad: 'dpad', keys: ['↑↓←→'], label: t('Parcourir') },
        { pad: 'face-down', keys: [t('Entrée')], label: t('Valider') },
        { ...close, label: t('Fermer') },
        menu
      ]
    }
    if (gridMode) {
      return [
        { pad: 'dpad', keys: ['↑↓←→'], label: t('Choisir') },
        showLetters && { pad: 'stick-right', keys: ['A…Z'], label: t('Lettre') },
        { pad: 'face-down', keys: [t('Entrée'), 'clic'], label: t('Ouvrir') },
        { pad: 'face-right', keys: ['Z'], label: t('Carrousel') },
        menu
      ].filter((hint): hint is ControlHint => !!hint)
    }
    if (games.length === 0) return [{ pad: 'face-down', keys: [t('Entrée')], label: t('Chercher les jeux de ce PC') }, menu]
    if (!selectedGame) return [menu, { pad: 'lb-rb', label: t('Bibliothèques') }]
    if (playingNow) {
      return [
        { pad: 'face-down', keys: [t('Entrée')], label: isPlaying(selectedGame) ? t('Reprendre') : t('Jouer') },
        { pad: 'face-right', keys: [t('Échap')], label: t('Retour au jeu') },
        menu
      ]
    }
    return [
      { pad: 'face-down', keys: [t('Entrée')], label: playButtonLabel(selectedGame, undefined) },
      { pad: 'view', keys: ['I'], label: t('Infos') },
      { pad: 'face-up', keys: ['E'], label: t('Réglages') },
      { pad: 'face-left', keys: ['C'], label: t('Jaquette') },
      // (les pages voisines, Carnet et Magasin : leurs gâchettes sont dans la barre du haut, PageTabs.tsx)
      // (les deux branches de la croix : en haut le bandeau, en bas ce que le joueur a mis dans le menu)
      { pad: 'dpad-up', keys: ['↑'], label: t('Amis et réglages') },
      { pad: 'dpad-down', label: underTheHub(menuLines) },
      menu
    ]
  }

  // F11 = plein écran du hub (fonctionne même quand une modale est ouverte)
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'F11') {
        e.preventDefault()
        window.api.toggleFullscreen()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Petit "clic" à chaque jaquette passée (molette, glisser, clavier, manette, clic)
  const previousSelected = useRef(selected)
  const previousLibrary = useRef(library.def.id)
  useEffect(() => {
    const passed = Math.abs(selected - previousSelected.current)
    previousSelected.current = selected
    // Changement de bibliothèque : l'étagère saute au jeu choisi, on ne fait pas « clic-clic-clic »
    const libraryChanged = previousLibrary.current !== library.def.id
    previousLibrary.current = library.def.id
    if (libraryChanged) return
    if (passed === 0 || !scroll.scrollSound) return
    const volume = scroll.scrollSoundVolume / 10
    // Plusieurs jaquettes d'un coup : un clic pour chacune, en rafale (4 au maximum)
    const timers: number[] = []
    // (dans le mur de jaquettes, une rangée ou une lettre fait sauter plein de jeux d'un coup : un seul clic)
    for (let i = 0; i < Math.min(passed, gridMode ? 1 : 4); i++) {
      timers.push(window.setTimeout(() => playTick(volume), i * 35))
    }
    return () => timers.forEach((t) => clearTimeout(t))
  }, [selected, library.def.id, gridMode, scroll.scrollSound, scroll.scrollSoundVolume])

  // Si la liste rétrécit (suppression), on garde une sélection valide
  useEffect(() => {
    if (selected > shelfGames.length - 1) setSelected(Math.max(0, shelfGames.length - 1))
  }, [shelfGames.length, selected])

  // --- Glisser-déposer ---
  // Sécurité : le cadre « Dépose ton .exe » se cache dès qu'un glisser se termine
  // (lâché ailleurs, annulé avec Échap) ou au moindre clic, pour ne jamais rester bloqué
  useEffect(() => {
    const hide = (): void => setDragging(false)
    window.addEventListener('dragend', hide)
    window.addEventListener('drop', hide)
    window.addEventListener('mousedown', hide)
    return () => {
      window.removeEventListener('dragend', hide)
      window.removeEventListener('drop', hide)
      window.removeEventListener('mousedown', hide)
    }
  }, [])

  const onDrop = (event: React.DragEvent): void => {
    event.preventDefault()
    setDragging(false)
    const paths = Array.from(event.dataTransfer.files).map((file) => window.api.getPathForFile(file))
    if (paths.length > 0) addPaths(paths)
  }

  const modalGame = modal && 'gameId' in modal ? games.find((g) => g.id === modal.gameId) : undefined

  // Animations de lancement (film/) : elles suivent l'avant-lancement, et tout ce qui est écrit à côté du jeu
  const shownGame = infoGame ?? selectedGame
  useHubFilm({
    style: filmStyle,
    stage,
    game: selectedGame,
    playing: isPlaying(selectedGame),
    hidden: !!running.covered,
    swapping: infoSwapping,
    content: shownGame
      ? [
          shownGame.id,
          shownGame.name,
          infoLogo,
          isPlaying(shownGame) ? 'playing' : playButtonLabel(shownGame, downloads[shownGame.id], openingId === shownGame.id),
          footerFacts(shownGame, otherCopies.get(shownGame.id) ?? [], playingName, isPlaying(shownGame), allDownloads[shownGame.id]).map((fact) => fact.text).join(' '),
          lang,
          placement.place,
          placement.style
        ].join('|')
      : '',
    focus: stageFocus,
    covered: detailsOpen,
    backdrop,
    onClosed: () => setStage((now) => (now === 'leaving' || now === 'open' ? 'off' : now)),
    onNeed: (gameId, state) => {
      setPage('games')
      setFloor(0)
      forgetWayBack()
      setModal(null)
      void closePage()
      setDetailsOpen(false)
      setGridMode(false)
      goToGame(gameId)
      if (state === 'still') openStageInGame(gameId)
    },
    onStage: (now) => {
      stageOpenedAt.current = performance.now()
      stageGameId.current = selectedGame?.id ?? null
      setStageFocus(0)
      setStage(now)
    }
  })

  return (
    <div
      className={`app hub-pages page-${page}${floor > 0 ? ' floors-open' : ''}${floorsLeaving ? ' floors-leaving' : ''}${bandFocus !== null ? ' band-open' : ''}${staged ? ' staging' : ''}${stage === 'leaving' && !filmStyle ? ' stage-leaving' : ''} cp-${placement.place} cs-${placement.style}${freePlace ? ' cp-free' : ''}${gridMode ? ' grid-open' : ''}${firstRun ? ' first-run-open' : ''}` /* (place et style du carrousel : components/carouselPlaces.css) */}
      // (page affichée : -1 Carnet, 0 Jeux, 1 Magasin, tout glisse sur le côté, pages/pages.css)
      style={{ '--page-at': pagePlace(page) } as React.CSSProperties}
      onDragOver={(e) => {
        // Seulement pour des fichiers venus de Windows : glisser une image ou un texte
        // de l'appli (souris qui bouge pendant un clic) ne doit pas afficher le cadre
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => {
        // relatedTarget vide = la souris est sortie de la fenêtre
        if (e.relatedTarget === null || !e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false)
      }}
      onDrop={onDrop}
    >
      {/* Le fond : lampe à lave en 3D, derrière tout le reste (voir lava/) */}
      <LavaBackground
        gameColors /* (« Couleurs du jeu » : le fond animé suit le jeu choisi, quand on s'arrête dessus : LavaBackground.tsx) */
        active={!backdropCovering && (hubVisible || lavaGrace || !!shownPanel || !!updateCard.card) && (intro !== 'playing' || introReady) /* (allumée SOUS l'écran de
          lancement, dès que l'appli est prête : son démarrage, un peu lourd, se fait caché et pas pendant l'ouverture
          sur le hub. Et pendant le panneau des fenêtres : c'est la fenêtre de Steam… qui a la main, mais la lave se
          voit floutée derrière la vitrine) */}
        night={nightBackground}
        motion={lavaMotion}
        game={firstRun ? undefined : selectedGame /* (premier démarrage : pas les couleurs d'un jeu, il n'y en a pas de choisi) */}
        launching={(igniting && !filmStyle) || !!running.covered /* (sous le rideau, le hub garde la lave du rideau, aux couleurs
          du jeu : elle se calme une fois le rideau levé, sous nos yeux, au lieu de changer de couleur d'un coup) */}
        disperse={launchSteps.disperse}
        disperseMs={launchKind === 'resume' ? RESUME_TIMELINE.DISPERSE_MS : LAUNCH_TIMELINE.DISPERSE_MS}
      />
      {/* Une image du jeu choisi en fond, par-dessus la lave (Paramètres › Allure › « Derrière les jeux ») : la
          lave se met en pause dessous, et reprend la main au lancement d'un jeu (voir HubBackdrop.tsx) */}
      <HubBackdrop
        mode={backdrop}
        game={selectedGame}
        shown={!cardsOut && page === 'games' && !hidden /* (sur le Carnet ou le Magasin, ou derrière une page : la lave seule, l'image s'efface) */}
        active={hubVisible}
        onCoveringChange={setBackdropCovering}
      />
      {/* Animations de lancement : les mots de leur avant-lancement, puis ce qu'elles dessinent en plus du hub (film/). Dans cet
          ordre : la pénombre qui est derrière ces mots passe SOUS tout ce qu'elles dessinent */}
      {filmStyle && (
        <StageWords
          game={selectedGame}
          download={selectedGame && allDownloads[selectedGame.id]}
          playing={isPlaying(selectedGame)}
          focus={stageFocus}
          live={stageLive && !detailsOpen}
          onFocus={setStageFocus}
          onChoose={chooseFromStage}
        />
      )}
      {filmStyle && <FilmLayer />}
      {launchSteps.black && (
        <LaunchBlack durationMs={launchKind === 'resume' ? RESUME_TIMELINE.BLACK_MS : LAUNCH_TIMELINE.BLACK_MS} />
      )}
      <UpdateBanner />
      <FpsCounter />

      <TopBar
        count={shelfGames.length}
        padUi={padUi}
        onOpenMenu={openMenu}
        pages={<PageTabs page={page} padUi={padUi} onPick={pickPage} />}
        band={
          // Le haut de la croix : Rechercher, Musique, Amis, Son, Paramètres (floors/HubBand.tsx)
          <HubBand
            entries={band}
            focus={bandFocus}
            awake={bandFocus !== null}
            padUi={padUi}
            party={social?.party ?? null}
            openWindow={modal?.kind}
            onCloseWindow={() => setModal(null)}
            live={hubVisible}
            onSay={showToast}
          />
        }
      />

      {/* Les bibliothèques (Paramètres › Menus) : LB / RB à la manette, Tab / Maj+Tab, la molette ou un clic.
          La rangée commence là où est le carrousel : à gauche, avec ses jaquettes, ou au milieu. Celles des launchers
          tiennent dans un seul mot, qui se déplie (components/wordTabs/). */}
      {libraries.length > 1 && (
        <WordTabs
          className="library-tabs"
          tabClassName="library-tab"
          label={t('Bibliothèques')}
          groupLabel={t('Launchers')}
          anchor={isLeftPlace(placement.place) ? 'left' : 'center'}
          tabs={[
            ...libraries.map(({ def, content }) => ({
              id: def.id,
              label: def.label,
              title: def.description,
              count: content.visible.length,
              grouped: def.id.startsWith('origin-')
            })),
            // (au bout de la rangée, à la souris : il manque un jeu ? C'est là qu'on regarde)
            { id: 'add', label: t('+ Ajouter un jeu'), title: t('Ceux de ce PC, ou un programme de ton choix'), extra: true }
          ]}
          active={libraryIndex}
          onPick={(index) => (index < libraries.length ? showLibrary(index) : setModal({ kind: 'pc' }))}
        />
      )}

      {/* (--pile-far : dans le menu, la petite pile de jaquettes s'éloigne un peu à chaque ligne, floors.css) */}
      <main className="shelf-scroll" style={{ '--pile-far': Math.min(Math.max(floor - 1, 0), 5) } as React.CSSProperties}>
        <Shelf
          ref={shelfRef}
          games={shelfGames}
          libraryId={library.def.id}
          allGames={games}
          selectedIndex={selected}
          onSelect={setSelected}
          onOpen={() => {
            // (clic sur le jeu du centre : comme Entrée, l'avant-lancement, voir confirmShelfGame)
            confirmShelfGame()
          }}
          onFindGames={() => setModal({ kind: 'pc' })}
          onSwipeUp={() => {
            if (floorsReachable) goToFloor(1)
          }}
          scroll={scroll}
          checkedIds={shelfChecked ?? undefined}
          onToggle={(index) => toggleShelfCheck(shelfGames[index])}
          grid={gridMode}
          gridOrder={gridOrder}
          onGridPick={(index) => {
            setSelected(index)
            setGrid(false)
          }}
          onZoom={setGrid}
          launching={cardsOut}
          launchMirror={resuming}
          cardExit={launchSteps.cardExit}
          onGridColumns={setGridColumns}
          entrance={entrance}
          dimmed={floor > 0}
          downloads={downloads}
          staged={staged}
          wholeScreen={!!filmStyle}
          placement={placement}
        />
        {/* Mur de jaquettes : la colonne des lettres (pas pour les bibliothèques rangées par date, temps de jeu…) */}
        {gridMode && showLetters && shelfGames.length > 0 && (
          <GridLetters available={availableLetters} current={letterOf[selected] ?? ''} onPick={jumpToLetter} />
        )}
      </main>

      {/* Mode sélection : barre en bas à la place des boutons du jeu */}
      {shelfChecked && (
        <footer className="details select-bar">
          <div>
            <div className="details-title">{t('Mode sélection')}</div>
            <div className="hint">{t('Choisis les jeux à retirer')}</div>
          </div>
          <div className="details-actions">
            <span className="hint">
              {tn(shelfChecked.size, '{n} sélectionné', '{n} sélectionnés')}
            </span>
            <button className="btn" onClick={() => setShelfChecked(new Set())} disabled={shelfChecked.size === 0}>
              {t('Tout désélectionner')}
            </button>
            <button className="btn btn-danger" onClick={reviewShelfSelection} disabled={shelfChecked.size === 0}>
              {t('Retirer…')}
            </button>
            <button className="btn" onClick={() => setShelfChecked(null)}>
              {t('Terminer')}
            </button>
          </div>
        </footer>
      )}

      {selectedGame && !shelfChecked && (
        <GameFooter
          name={(infoGame ?? selectedGame).name}
          logo={infoLogo}
          swapping={infoSwapping}
          facts={footerFacts(
            infoGame ?? selectedGame,
            otherCopies.get((infoGame ?? selectedGame).id) ?? [],
            playingName,
            isPlaying(infoGame ?? selectedGame),
            allDownloads[(infoGame ?? selectedGame).id]
          )}
          playLabel={
            isPlaying(selectedGame)
              ? t('Reprendre le jeu')
              : playButtonLabel(selectedGame, downloads[selectedGame.id], openingId === selectedGame.id)
          }
          install={selectedGame.installed === false && !isPlaying(selectedGame)}
          download={isPlaying(selectedGame) || selectedGame.installed !== false ? undefined : downloads[selectedGame.id]}
          opening={openingId === selectedGame.id}
          disabled={running.running && !isPlaying(selectedGame)}
          launching={running.running && running.phase !== 'playing' && running.gameId === selectedGame.id}
          chosen={!!filmStyle && stageLive && stageFocus === 0}
          onPlay={() => (filmStyle && stage !== 'off' ? chooseFromStage('play') : updateCard.play(selectedGame))}
          onPlayHover={() => {
            if (filmStyle && stageLive) setStageFocus(0)
          }}
        />
      )}

      {/* Légende des contrôles, dans le coin en bas à droite (seulement ceux de la manette OU du clavier) */}
      {/* (sur le Carnet ou le Magasin, la page a sa propre légende ; celle-ci ne revient que pour le bandeau allumé) */}
      {!modal && !launcherPanel && !updateCard.listens && (page === 'games' || bandFocus !== null) && <ControlHints hints={hubHints()} />}

      {/* Le menu sous le hub (stick vers le bas, la molette, ou la poignée en bas de l'écran) : voir floors/ */}
      <HubFloors
        game={selectedGame}
        playing={playingGame}
        games={games}
        libraries={librarySummaries}
        carnet={carnet}
        social={social}
        actions={floorActions}
        floor={floor}
        onFloor={goToFloor}
        onTick={tick}
        actionRef={floorsActionRef}
        onPlace={noteSpot}
        peek={floorsReachable && !padUi}
        covered={hidden}
      />

      {/* Les pages à côté des jeux (pages/) : le Carnet à gauche (LT), le Magasin à droite (RT). Toujours là, rangées
          hors de l'écran : elles glissent à leur place quand on y va, et ne se remplissent qu'à la 1re visite. */}
      <CarnetPage
        active={page === 'carnet'}
        games={games}
        request={carnetRequest}
        actionRef={carnetPageRef}
        onGoToGame={(gameId) => {
          showPage('games')
          goToGame(gameId)
        }}
        onExit={() => {
          const back = carnetBack.current
          showPage('games')
          if (back) showHubPage(back)
        }}
      />
      <ShopPage
        active={page === 'shop'}
        library={games}
        request={shopRequest}
        actionRef={shopPageRef}
        onMessage={showToast}
        onTick={tick}
      />

      {/* Une page en plein écran, par-dessus le hub : Musique, Amis, Son, Paramètres, les réglages d'un jeu, les
          téléchargements (fullpage/). Ce sont les boutons du hub qui l'ouvrent. */}
      <FullPage
        games={games}
        playing={playingGame}
        onTab={stepPage}
        onSearch={() => openSearch(padUi)}
        onDownload={(gameId) => {
          const game = games.find((g) => g.id === gameId)
          if (game) updateCard.show(game)
        }}
      />

      {/* Panneau de détails : le jeu à gauche, ses infos (succès, fiche Steam…) à droite */}
      {detailsOpen && selectedGame && (
        <GameDetails
          ref={detailsRef}
          game={selectedGame}
          otherCopies={otherCopies.get(selectedGame.id) ?? []}
          stats={detailStats(selectedGame, isPlaying(selectedGame) ? undefined : allDownloads[selectedGame.id])}
          download={downloads[selectedGame.id]}
          playLabel={playButtonLabel(selectedGame, downloads[selectedGame.id], openingId === selectedGame.id)}
          opening={openingId === selectedGame.id}
          running={running.running}
          active={hubVisible && !cardsOut}
          navRef={detailsNavRef}
          onClose={() => setDetailsOpen(false)}
          onPlay={playFromDetails}
          onEdit={openGameSettings}
          editLabel={t('Réglages')}
          onCover={() => setModal({ kind: 'cover', gameId: selectedGame.id })}
        />
      )}

      {/* Avant-lancement : A sur le carrousel ; un 2e A lance le jeu (LaunchStage.tsx). Gardé pendant le lancement
          qui en part : il s'efface avec le reste du hub (html.launching) */}
      {stage !== 'off' && selectedGame && !filmStyle && (
        <LaunchStage
          game={selectedGame}
          origin={gameOrigin(selectedGame) === 'pc' ? t('Jeu local') : originLabel(selectedGame)}
          facts={launchFacts(selectedGame, allDownloads[selectedGame.id])}
          playLabel={
            isPlaying(selectedGame)
              ? t('Reprendre le jeu')
              : playButtonLabel(selectedGame, downloads[selectedGame.id], openingId === selectedGame.id)
          }
          download={allDownloads[selectedGame.id]}
          opening={openingId === selectedGame.id}
          playing={isPlaying(selectedGame)}
          focus={stageFocus}
          leaving={stage === 'leaving'}
          launching={stage === 'launch' && !stageLive}
          covered={detailsOpen}
          onFocus={setStageFocus}
          onChoose={chooseFromStage}
        />
      )}

      {/* Premier démarrage : par-dessus le hub caché, après l'écran de lancement (firstRun/FirstRun.tsx) */}
      {firstRun && intro !== 'playing' && (
        <FirstRun
          actionRef={firstRunActionRef}
          onGamesAdded={(added) => void onImported(added)}
          onDone={() => {
            setFirstRun(false)
            setEntrance(Date.now()) // (les cartes de l'étagère font leur apparition)
          }}
        />
      )}

      {/* Écran de lancement : l'animation de l'ouverture du hub (lancée avant React par intro/introBoot.ts) */}
      {intro !== 'done' && (
        <LaunchIntro
          ready={introReady}
          onLeave={() => {
            setIntro('leaving')
            setEntrance(Date.now())
          }}
          onDone={() => setIntro('done')}
        />
      )}


      {shownPanel && <LauncherPanel key={shownPanel.state.id} panel={shownPanel} games={games} actionRef={panelActionRef} />}
      {updateCardGame && (
        <UpdateCard
          key={updateCardGame.id}
          control={updateCard}
          game={updateCardGame}
          download={allDownloads[updateCardGame.id]}
          onError={(e) => showToast(cleanError(e), true)}
        />
      )}

      {dragging && <div className="drop-overlay">{t('Dépose ton .exe ou raccourci ici')}</div>}

      {toast && <div className={`toast${toast.error ? ' toast-error' : ''}`}>{toast.text}</div>}

      {/* « Hollow Knight · prêt à jouer » : un jeu vient de finir de s'installer */}
      <HubNotices onGoTo={showGame} />

      {/* (en partie vocale, c'est « Amis », en haut, qui dit avec qui) */}
      {social?.invite && <VoiceBadge party={null} invite={social.invite} onOpen={() => openVolet(true)} />}

      {/* --- Les fenêtres du hub --- */}
      {modal?.kind === 'cover' && modalGame && (
        <CoverPicker
          ref={modalRef}
          game={modalGame}
          initialResults={modal.results}
          onClose={() => setModal(null)}
          onApplied={(game) => {
            replaceGame(game)
            setModal(null)
          }}
        />
      )}
      {modal?.kind === 'controllers' && <ControllerMenu ref={modalRef} onClose={() => setModal(null)} />}
      {modal?.kind === 'pc' && (
        <PcImport ref={modalRef} onClose={() => setModal(null)} onAdded={onImported} onPickExe={() => void pickAndAdd()} />
      )}
      {modal?.kind === 'news' && (
        <NewsPanel ref={modalRef} initialTab={modal.first?.tab} openFirst={modal.first} onClose={() => setModal(null)} actionRef={newsActionRef} />
      )}
      {modal?.kind === 'search' && (
        <SearchPanel
          ref={modalRef}
          games={games}
          withKeyboard={modal.withKeyboard}
          running={running.running}
          onClose={() => setModal(null)}
          onPick={pickFromSearch}
          onPlay={(game) => {
            pickFromSearch(game)
            updateCard.play(game)
          }}
          onAddGame={() => setModal({ kind: 'pc' })}
        />
      )}
      {modal?.kind === 'manage' && (
        <LibraryManager
          ref={modalRef}
          games={games}
          initialChecked={modal.initialChecked}
          onClose={() => setModal(null)}
          onRemoved={(ids) => {
            const removed = new Set(ids)
            setGames((list) => list.filter((g) => !removed.has(g.id)))
            setModal(null)
            setShelfChecked(null)
            showToast(tn(ids.length, '{n} jeu retiré de Gamer Room', '{n} jeux retirés de Gamer Room'))
          }}
          onPickOnShelf={() => {
            clearHub()
            showPage('games')
            goToFloor(0, true)
            setShelfChecked(new Set())
          }}
        />
      )}

      {/* Clavier virtuel de la manette (au-dessus de tout, quand on remplit un champ de texte à la manette) */}
      <VirtualKeyboard />
    </div>
  )
}

/** Temps pendant lequel la lave continue après que le hub a perdu la main (ms), voir lavaGrace */
const LAVA_GRACE_MS = 3000
