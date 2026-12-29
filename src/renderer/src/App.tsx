// Composant principal : l'étagère + les fenêtres modales + la navigation.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Game, MediaApp, NewsArticle, NewsGame, RunningState, SgdbGame, Settings, ShopGame } from '@shared/types'
import type { Download } from '@shared/downloads'
import { compareNames, t, tn } from '@shared/i18n'
import { formatPlaytime, formatSize, playtimeFromSteam, totalPlaytimeSeconds } from '@shared/playtime'
import { DEFAULT_SCROLL_SETTINGS, type ScrollSettings } from '@shared/scroll'
import { LAUNCH_TIMELINE, RESUME_TIMELINE } from '@shared/launchTimeline'
import { gameOrigin, groupDuplicates, originLabel } from '@shared/duplicates'
import { DEFAULT_LIBRARIES, visibleLibraries } from '@shared/libraries'
import Shelf from './components/Shelf'
import LaunchStage, { STAGE_BUTTONS, type GameFact, type StageButton } from './components/LaunchStage'
import GameEditor from './components/GameEditor'
import CoverPicker from './components/CoverPicker'
import SettingsPanel, { type SettingsTab } from './components/SettingsPanel'
import ControllerMenu from './components/ControllerMenu'
import AudioPicker from './components/AudioPicker'
import UpdateBanner from './components/UpdateBanner'
import { usePaintAck } from './usePaintAck'
import PcImport from './components/PcImport'
import NewsPanel from './components/NewsPanel'
import MediaPanel, { type MediaView } from './components/MediaPanel'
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
import HubFloors, { type FloorPlace } from './floors/HubFloors'
import type { FloorActions } from './floors/floorTypes'
import HubBand from './floors/HubBand'
import ShopPage from './pages/ShopPage'
import CarnetPage from './pages/CarnetPage'
import PageTabs from './pages/PageTabs'
import { neighbourPage, pagePlace, type HubPageId, type PageAction } from './pages/hubPages'
import { useHubBand } from './floors/bandList'
import { useHomeSections } from './home/sections'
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
 * Quelle fenêtre modale est ouverte (au plus une à la fois). Le Magasin et le Carnet n'en sont plus : ce sont des
 * PAGES du hub, à côté des jeux (pages/hubPages.ts).
 */
type ModalState =
  | null
  | { kind: 'edit'; gameId: string }
  | { kind: 'cover'; gameId: string; results?: SgdbGame[] }
  | { kind: 'settings'; tab?: SettingsTab } // (tab : l'onglet à ouvrir, depuis une tuile des étages)
  | { kind: 'sound' } // « Sortie du son » (casque, enceintes…)
  | { kind: 'pc' }
  | { kind: 'media'; view?: MediaView } // « Musique et vocal » : Spotify, Deezer, Discord… (MediaPanel.tsx)
  | { kind: 'news'; first?: { game?: NewsGame; article?: NewsArticle } } // « Nouveautés » (NewsPanel.tsx)
  | { kind: 'manage'; initialChecked?: string[] } // « Gérer la bibliothèque » (suppression en masse)
  | { kind: 'search'; withKeyboard: boolean } // « Rechercher un jeu » (clavier virtuel tout de suite à la manette)
  | { kind: 'controllers' } // « Mes manettes » : la manette dessinée et ses touches (ControllerMenu.tsx)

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
  const [modal, setModal] = useState<ModalState>(null)
  const [running, setRunning] = useState<RunningState>({ running: false, gameId: null })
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
  // Fond lampe à lave : normal, ralenti ou fixe (Paramètres → Apparence)
  const [lavaMotion, setLavaMotion] = useState<LavaMotion>('normal')
  // Carrousel en 3D ou à plat, sa place, et le fond derrière lui (Paramètres → Apparence, shared/carousel.ts)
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
  // Le hub est une croix (fiche 0035) : en haut le BANDEAU (floors/HubBand.tsx), au milieu le carrousel, en bas les
  // ÉTAGES (floors/HubFloors.tsx).
  // Bandeau : la case choisie (null = il dort), l'élément choisi dans son tiroir (-1 = sur la case), « allumé à la
  // manette ou au clavier » (stick vers le haut : le carrousel recule ; survolé à la souris : il ne bouge pas), et la
  // dernière case choisie (on la retrouve en y remontant).
  const [bandFocus, setBandFocus] = useState<number | null>(null)
  const [bandItem, setBandItem] = useState(-1)
  const [bandAwake, setBandAwake] = useState(false)
  const lastBand = useRef(1) // (la 1re fois : « Amis », son tiroir se déroule tout de suite)
  // Menu sous le carrousel (floors/) : la ligne où l'on est (0 = le carrousel). Ce qui est choisi dans chaque ligne, et la
  // navigation, sont dans HubFloors.tsx : il reçoit les boutons par `floorsActionRef`, et dit où il en est (pour la légende).
  const [floor, setFloor] = useState(0)
  const floorsActionRef = useRef<((action: NavAction) => boolean) | null>(null)
  const [floorPlace, setFloorPlace] = useState<FloorPlace>('piece')
  // « On remonte des étages » : vrai un court instant après le retour au carrousel. Carrousel en bas de l'écran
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
  // L'animation de lancement choisie (Paramètres → Apparence). null : celle d'origine. Les autres (film/) déplacent les
  // vrais éléments du hub : l'avant-lancement d'origine (LaunchStage.tsx, cartes qui s'écartent) ne sert alors plus.
  const filmStyle = useFilmStyle()
  const staged = (stage === 'open' || stage === 'launch') && !filmStyle
  // Les PAGES du hub, côte à côte : Carnet ← Jeux → Magasin (gâchettes LT / RT, pages/hubPages.ts). Celle qu'on regarde,
  // ce qu'une page doit ouvrir en arrivant (demandé ailleurs : tuile « Mon avis », carte d'un jeu à acheter ; `id`
  // change à chaque demande), et la fonction que chaque page remplit pour recevoir les boutons de la manette.
  const [page, setPage] = useState<HubPageId>('games')
  const [shopRequest, setShopRequest] = useState<{ game: ShopGame; id: number } | null>(null)
  const [carnetRequest, setCarnetRequest] = useState<{ open: CarnetOpen; id: number } | null>(null)
  const shopPageRef = useRef<PageAction | null>(null)
  const carnetPageRef = useRef<PageAction | null>(null)
  // À la manette, le hub cache ce qui est fait pour la souris (boutons du haut, boutons sous le jeu) : tout se fait
  // avec les boutons de la manette et les étages. Les légendes ne montrent que la manette (input/inputMode.ts).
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
  /** Paramètres : la fenêtre a sa navigation à elle (rubriques à gauche, lignes et pages à droite, SettingsPanel.tsx). */
  const settingsActionRef = useRef<((action: NavAction) => boolean) | null>(null)
  // Pareil pour la fenêtre Musique et vocal (MediaPanel.tsx)
  const mediaActionRef = useRef<((action: NavAction) => boolean) | null>(null)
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
    window.api.getSettings().then(applySettings)
    // Un jeu corrigé en arrière-plan au démarrage (ex. "Longshot" → son vrai nom et sa jaquette)
    const stopGameUpdates = window.api.onGameUpdated(replaceGame)
    const stopRunning = window.api.onRunningState((state) => {
      // (Fin d'une partie : plus d'écran « Retour à Gamer Room… » dans le hub. Le rideau attend que le hub soit
      // dessiné avant de se lever, voir paintAck.ts, et la lave du hub, qui descend, doit se voir.)
      lastRunning.current = state
      setRunning(state)
      if (state.message) showToast(state.message)
      // Le lancement a appris quelque chose (vrai nom, jaquette…) : on met le jeu à jour
      if (state.game) replaceGame(state.game)
      // Quand un jeu se ferme, on recharge la liste pour avoir la date de dernier lancement à jour
      if (!state.running) window.api.getGames().then(setGames)
    })
    return () => {
      stopGameUpdates()
      stopRunning()
    }
  }, [])

  // Amis et partie vocale (main/social/) : la partie en cours s'affiche en haut à droite (VoiceBadge.tsx), et les
  // petits messages (« Luca a refusé l'invitation »…) dans le toast. Tout le reste se passe dans le menu sur le
  // côté (appui long sur le bouton Xbox / PS, ou tuile « Partie vocale » des étages : window.api.openPartyMenu).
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

  /** Paramètres lus au démarrage ou enregistrés : défilement, bibliothèques et apparence. */
  function applySettings(settings: Settings): void {
    setScroll(settings)
    setUiSoundVolume(settings.uiSound ? settings.uiSoundVolume / 10 : 0) // sons de l'interface (uiSounds.ts)
    setLibraryIds(settings.libraries)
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
    // Premier démarrage pas encore fait (ou « Revoir l'accueil » dans Paramètres › Général) : il s'ouvre, par-dessus
    // tout (une fenêtre ouverte se ferme)
    if (!settings.firstRunDone && settings.homeStyle === 'classic') {
      setFirstRun(true)
      setModal(null)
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

  // Infos du jeu choisi dans une place libre du carrousel (Paramètres → Apparence, carouselPlaces.css) : son LOGO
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
  const onShelf = page === 'games' && floor === 0 && !gridMode && !modal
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
    if (path) await addPaths([path])
  }

  /** Jeux ajoutés depuis la fenêtre « Jeux de ce PC » : on les affiche, puis on cherche leurs jaquettes. */
  const onImported = async (added: Game[]): Promise<void> => {
    setModal(null)
    if (added.length === 0) return
    setGames((list) => [...list, ...added])
    showToast(tn(added.length, '{n} jeu ajouté', '{n} jeux ajoutés'))
    // (plusieurs à la fois : une par une, une grosse bibliothèque attendait ses jaquettes de longues minutes)
    await forEachFewAtATime(added, COVER_SEARCHES_AT_ONCE, (game) => findCover(game, added.length === 1))
  }

  // --- Barre du haut et recherche ---
  /** Ouvre « Rechercher un jeu ». `withKeyboard` : ouverte à la manette, le clavier virtuel s'affiche tout de suite. */
  const openSearch = (withKeyboard: boolean): void => setModal({ kind: 'search', withKeyboard })

  const notShown = (game: Game): string => t("« {name} » n'est dans aucune des bibliothèques affichées.", { name: game.name })

  /** Résultat de recherche choisi : on ferme la fenêtre et l'étagère va sur ce jeu (carrousel). */
  const pickFromSearch = (game: Game): void => {
    setModal(null)
    showPage('games')
    closeBand(false)
    setDetailsOpen(false)
    setGridMode(false)
    if (!goToGame(game.id)) showToast(notShown(game))
  }
  /** Va sur ce jeu d'où qu'on soit dans le hub (menu, téléchargement choisi dans le bandeau, notification « jeu installé »). */
  const showGame = (gameId: string): void => {
    const game = games.find((g) => g.id === gameId)
    if (!game) return
    // (dans aucune bibliothèque affichée : on le dit, et on reste où l'on est)
    if (!libraries.some(({ content }) => content.visible.some((g) => isSameGame(g, gameId)))) return showToast(notShown(game))
    if (stage !== 'off') closeStage(false)
    goToFloor(0)
    pickFromSearch(game)
  }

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

  /** Ouvre « Gérer la bibliothèque » avec les jeux cochés sur l'étagère (et leurs doublons cachés) pour confirmer. */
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
    // Lettre tapée au clavier : utile seulement dans le mur de jaquettes (sinon la touche garde son effet)
    if (action === 'letter' && (modal || !gridMode)) return false


    // 1. Une modale est ouverte : la navigation se fait dedans
    if (modal) {
      // Nouveautés : son lecteur d'articles prend d'abord les actions (haut / bas défilent, B revient à la liste)
      if (modal.kind === 'news' && newsActionRef.current?.(action)) return
      // Musique et vocal : B dans Radios / YouTube Music revient à l'accueil de la fenêtre (MediaPanel.tsx)
      if (modal.kind === 'media' && mediaActionRef.current?.(action)) return
      // Tab : champ suivant (effet normal). LB / RB, Page préc. / suiv. : onglet précédent / suivant (Paramètres)
      if ((action === 'prevLibrary' || action === 'nextLibrary') && key === 'Tab') return false
      if (action === 'search' || action === 'menu') return
      // Paramètres : B revient d'abord d'un cran (page → liste → rubriques), puis ferme la fenêtre
      if (modal.kind === 'settings' && settingsActionRef.current?.(action)) return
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
    //        (carrousel, étages, bandeau, mur de jaquettes). Pas pendant la grande fiche d'un jeu ni le mode sélection.
    if (action === 'pagePrev' || action === 'pageNext') {
      if (!detailsOpen && !shelfChecked && stage === 'off') stepPage(action === 'pageNext' ? 1 : -1)
      return
    }

    // 1 bis. On est descendu dans le menu sous le carrousel : il s'occupe de tout (HubFloors.tsx, act), sauf de Rechercher et
    //        des Paramètres, qui gardent leur effet, et de la touche Z (le mur de jaquettes : il remonte d'abord).
    //        La fiche du jeu ouverte par-dessus lui répond avant (2.) ; le bouton Menu la referme.
    if (floor > 0 && detailsOpen && action === 'menu') {
      setDetailsOpen(false)
      return
    }
    if (floor > 0 && !detailsOpen && floorsActionRef.current?.(action)) return

    // 1 quater. Le BANDEAU est allumé (stick vers le haut depuis le carrousel) : gauche / droite changent de case (le
    //        tiroir de la case choisie se déroule tout seul), bas entre dans le tiroir et le descend (tout en bas :
    //        retour au carrousel), haut le remonte, A ouvre, B ressort du tiroir puis ramène au carrousel.
    //        Les autres boutons (LB / RB, Rechercher, Menu, View…) éteignent le bandeau et gardent leur effet.
    if (bandFocus !== null) {
      const entry = band[bandFocus]
      const items = entry?.items
      if (!bandAwake) setBandAwake(true) // (il avait été ouvert en le survolant à la souris)
      switch (action) {
        case 'left':
        case 'right': {
          const next = bandFocus + (action === 'right' ? 1 : -1)
          if (next >= 0 && next < band.length) {
            focusBand(next)
            tick()
          }
          return
        }
        case 'down':
          if (items && bandItem < items.length - 1) {
            setBandItem(bandItem + 1)
            tick()
          } else closeBand(true)
          return
        case 'up':
          if (bandItem >= 0) {
            setBandItem(bandItem - 1)
            tick()
          }
          return
        case 'confirm':
          runBandEntry(bandFocus, bandItem)
          return
        case 'back':
          if (bandItem >= 0) {
            setBandItem(-1)
            playBack()
          } else closeBand(true)
          return
        default:
          closeBand(false)
      }
    }

    // 1 sexies. Une autre page que les jeux (Carnet, Magasin : pages/) : c'est ELLE qui répond (rangées, onglets,
    //        fiche d'un jeu…). Ce qu'elle ne prend pas : Haut tout en haut allume le bandeau, B ramène aux jeux.
    //        Le bouton Menu ☰ n'y fait rien (les étages sont sous les jeux), sauf répondre à une invitation.
    if (page !== 'games') {
      if (action === 'menu') {
        if (social?.invite) void window.api.openPartyMenu()
        return
      }
      const pageAction = page === 'shop' ? shopPageRef.current : carnetPageRef.current
      if (pageAction?.(action, key)) return
      if (action === 'up') openBand()
      else if (action === 'back') showPage('games')
      else if (action === 'settings') setModal({ kind: 'settings' })
      else return false
      return
    }

    // Bouton Menu ☰ : descend dans les étages, sur le premier (pas en mode sélection : il a sa propre barre).
    // Un ami nous invite en partie vocale (VoiceBadge.tsx) : il ouvre plutôt la partie vocale, pour répondre.
    if (action === 'menu') {
      if (social?.invite) {
        void window.api.openPartyMenu()
        return
      }
      if (!shelfChecked) goToFloor(1)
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
          setModal({ kind: 'settings' })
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
          if (selectedGame) setModal({ kind: 'edit', gameId: selectedGame.id })
          break
        case 'cover':
          if (selectedGame) setModal({ kind: 'cover', gameId: selectedGame.id })
          break
        case 'settings':
          setModal({ kind: 'settings' })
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
        // Pas de rangée en dessous (l'étagère n'en a qu'une) : on descend dans les étages
        if (selected + columns <= last) setSelected(selected + columns)
        else goToFloor(1)
        break
      case 'confirm':
        confirmShelfGame()
        break
      case 'edit':
        if (selectedGame) setModal({ kind: 'edit', gameId: selectedGame.id })
        break
      case 'cover':
        if (selectedGame) setModal({ kind: 'cover', gameId: selectedGame.id })
        break
      case 'settings':
        setModal({ kind: 'settings' })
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

  // Sons d'ouverture / de fermeture : une fenêtre (modale) ou la fiche d'un jeu qui s'ouvre = « valider » ; qui se
  // ferme = « retour ». Si l'un s'ouvre pendant que l'autre se ferme, un seul son : « valider ».
  // (Les étages ont leur propre son, playFloor : voir goToFloor.)
  const layers = [!!modal, detailsOpen]
  const lastLayers = useRef(layers)
  useEffect(() => {
    const before = lastLayers.current
    lastLayers.current = layers
    if (layers.some((open, i) => open && !before[i])) playConfirm()
    else if (layers.some((open, i) => !open && before[i])) playBack()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!modal, detailsOpen])

  /**
   * A (Entrée), ou un clic, sur le jeu du centre : il ne se lance pas tout de suite, l'avant-lancement d'abord, un 2e A
   * (ou « Jouer ») lance. Hub ouvert en pleine partie : pareil sur le jeu en cours, avec « Reprendre le jeu » (avant, A
   * le reprenait tout de suite : l'avant-lancement n'était là qu'une fois sur deux, a dit Isaac, 20/12/2026).
   * (Le clic ouvrait la grande fiche « Infos » : à la souris, on n'arrivait pas au même endroit qu'au clavier, Isaac,
   * 21/12/2026. La fiche reste à un clic : « Infos » dans l'avant-lancement.)
   */
  const confirmShelfGame = (): void => {
    if (selectedGame && !running.running) openStage()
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
  // Plus de jeu choisi (ou un autre), une fenêtre ou un jeu qui s'ouvre (autrement que par l'avant-lancement) : il se
  // referme. (Une fenêtre ouverte depuis la grande fiche, ex. « Modifier », ne le referme pas : il attend dessous.)
  useEffect(() => {
    if (stage !== 'open') return
    const otherGame = !selectedGame || selectedGame.id !== stageGameId.current
    if (otherGame || running.running || floor > 0 || (!!modal && !detailsOpen) || gridMode) closeStage(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, selectedGame?.id, running.running, floor, !!modal, gridMode, detailsOpen])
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

  // Fenêtre fermée (ou remplacée) : le clavier virtuel qui la remplissait se ferme aussi
  useEffect(() => {
    closeVirtualKeyboard()
  }, [modal?.kind])

  // Plus de jeu sélectionné (bibliothèque vide) : on referme le panneau de détails
  useEffect(() => {
    if (!selectedGame) setDetailsOpen(false)
  }, [selectedGame])

  // Le hub est-il au premier plan ? Pendant une partie, il reste juste derrière le jeu (voir gameLauncher.ts) :
  // la manette ne doit pas le piloter en douce pendant qu'on joue
  const isActive = (): boolean => document.visibilityState === 'visible' && document.hasFocus()
  const [hubVisible, setHubVisible] = useState(isActive)
  useEffect(() => {
    const onChange = (): void => setHubVisible(isActive())
    // La fenêtre a pu prendre le focus entre le premier affichage et ce moment (aucun événement ne le dira) :
    // on vérifie tout de suite
    onChange()
    document.addEventListener('visibilitychange', onChange)
    window.addEventListener('focus', onChange)
    window.addEventListener('blur', onChange)
    return () => {
      document.removeEventListener('visibilitychange', onChange)
      window.removeEventListener('focus', onChange)
      window.removeEventListener('blur', onChange)
    }
  }, [])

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
    if (!playingNow || !hubVisible) return
    // (l'avant-lancement resté de ce lancement : « Reprendre le jeu » choisi d'avance ; un appui trop rapproché ne compte pas)
    setStageFocus(0)
    stageOpenedAt.current = performance.now()
    const found = !!running.gameId && goToGame(running.gameId)
    // À CHAQUE retour au hub, l'avant-lancement du jeu en cours : aussi quand il avait été refermé (« Retour », puis
    // jeu repris depuis le carrousel) ou que le jeu avait été lancé sans lui (fiche, bouton « Jouer » sous le jeu).
    // Les cartes sont encore parties : il s'installe sans rien bouger, la boîte y reviendra (ShelfScene.raiseStage).
    if (found && running.gameId && stage !== 'launch') openStageInGame(running.gameId)
    setPage('games')
    setDetailsOpen(false)
    setGridMode(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playingNow, hubVisible])

  // --- Menu sous le carrousel (floors/) ---
  /** Ouvre une appli de musique / vocal (comme dans la fenêtre Musique et vocal). */
  const openMediaApp = (app: MediaApp): void => {
    void window.api.openMediaApp(app.id).then((result) => {
      if (!result) showToast(t("Impossible d'ouvrir {name}.", { name: app.name }))
      else if (result === 'store') showToast(t("{name} n'est pas installé : voici sa page du Microsoft Store.", { name: app.name }))
    })
  }
  // (le menu et les cases du bandeau font les mêmes choses : une seule liste d'actions)
  const floorActions = useRef<FloorActions>(null as unknown as FloorActions)
  floorActions.current = {
    say: showToast,
    // Un jeu du menu (« Jamais lancés », un jeu sur le disque…) ou du bandeau (un téléchargement) : on va dessus dans le carrousel
    goToGame: showGame,
    updateGame: (gameId, patch) => {
      window.api.updateGame(gameId, patch).then(replaceGame, (e) => showToast(cleanError(e), true))
    },
    openDownloads: (gameId) => {
      const game = games.find((g) => g.id === gameId)
      if (game) updateCard.show(game)
    },
    // Son : fait sortir le son par cet appareil (et le dit)
    setAudioOutput: (device) =>
      window.api.setAudioOutput(device.id).then(() => showToast(t('Le son sort maintenant par : {name}', { name: device.name }))),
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
      setModal(null)
      showPage('shop')
    },
    openMedia: (view) => setModal({ kind: 'media', view }),
    openMediaApp,
    openParty: () => void window.api.openPartyMenu(),
    openSound: () => setModal({ kind: 'sound' }),
    openSettings: (tab) => setModal({ kind: 'settings', tab }),
    openControllers: () => setModal({ kind: 'controllers' }),
    openCarnet: (tab) => {
      if (tab) setCarnetRequest({ open: { tab }, id: Date.now() })
      setModal(null)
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
    editGame: () => {
      if (selectedGame) setModal({ kind: 'edit', gameId: selectedGame.id })
    },
    changeCover: () => {
      if (selectedGame) setModal({ kind: 'cover', gameId: selectedGame.id })
    },
    // « Mon avis » : la fiche du jeu choisi dans le carnet (note, coup de cœur, avis)
    reviewGame: () => {
      if (!selectedGame) return
      setCarnetRequest({ open: { game: refFromGame(selectedGame) }, id: Date.now() })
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
  // Le contenu du bandeau (bandList.ts) : les onglets des Paramètres viennent des sections de l'accueil (home/sections.ts), la
  // case des téléchargements de downloads/downloadsBand.ts. (Celui du menu sous le carrousel : floors/useFloorLines.tsx.)
  const sections = useHomeSections(false, librarySummaries, playingName, floorActions)
  const bandDownloads = useDownloadsBand(downloads, games, floorActions)
  const band = useHubBand(bandFocus !== null, sections, social?.friends ?? [], !!social?.invite, bandDownloads, floorActions)
  // La case des téléchargements arrive (ou s'en va) à gauche des autres : celle qu'on avait choisie reste choisie
  const downloading = bandDownloads !== null
  const wasDownloading = useRef(false)
  useLayoutEffect(() => {
    if (downloading === wasDownloading.current) return
    wasDownloading.current = downloading
    const shift = downloading ? 1 : -1
    lastBand.current = Math.max(0, lastBand.current + shift)
    setBandFocus((at) => (at === null ? null : Math.max(0, at + shift)))
    if (!downloading && bandFocus === 0) setBandItem(-1) // (on était dans son tiroir)
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    if (target > 0) {
      closeBand(false)
      setDetailsOpen(false)
      if (gridMode) setGridMode(false)
    }
    setFloor(target)
  }
  useEffect(() => {
    if (page !== 'games' || backdrop === 'motion') return setNightBackground(page !== 'games')
    const timer = setTimeout(() => setNightBackground(false), 1100)
    return () => clearTimeout(timer)
  }, [page, backdrop])
  /**
   * Montre une page du hub (pages/hubPages.ts) : tout glisse sur le côté (pages.css). On quitte d'abord ce qu'on
   * faisait sur l'ancienne : étages, bandeau, grande fiche et mur de jaquettes.
   */
  const showPage = (next: HubPageId): void => {
    if (next === page) return
    // (le son des étages : il descend vers la droite, il monte vers la gauche)
    playFloor(pagePlace(next) > pagePlace(page))
    closeBand(false)
    setFloor(0)
    setDetailsOpen(false)
    setGridMode(false)
    setPage(next)
  }
  /** Gâchette : la page de gauche (-1) ou de droite (1). Au bout de la rangée, rien (on ne fait pas le tour). */
  const stepPage = (step: -1 | 1): void => {
    const next = neighbourPage(page, step)
    if (next) showPage(next)
    else playDeny()
  }
  /** Allume le bandeau (stick vers le haut depuis le carrousel), sur la dernière case choisie. */
  const openBand = (): void => {
    if (band.length === 0) return
    playFloor(false)
    setBandFocus(Math.min(lastBand.current, band.length - 1))
    setBandItem(-1)
    setBandAwake(true)
  }
  /** Choisit la case `index` du bandeau (son tiroir se déroule). */
  const focusBand = (index: number): void => {
    lastBand.current = index
    setBandFocus(index)
    setBandItem(-1)
  }
  /** Éteint le bandeau (retour au carrousel) ; `sound` : le petit son des étages qui redescend. */
  const closeBand = (sound: boolean): void => {
    if (bandFocus === null) return
    if (sound && bandAwake) playFloor(true)
    setBandFocus(null)
    setBandItem(-1)
    setBandAwake(false)
  }
  /** A (ou clic) dans le bandeau : sur une case à tiroir, on y entre ; sinon la case, ou l'élément, s'ouvre. */
  const runBandEntry = (index: number, item: number): void => {
    const entry = band[index]
    if (!entry) return
    if (!entry.items) return entry.run?.()
    if (item >= 0) return entry.items[item]?.run()
    if (entry.items.length === 0) return
    setBandFocus(index)
    setBandItem(0)
    tick()
  }

  // Un jeu se lance ou reprend : on revient à la page des jeux, sur le carrousel (la carte du jeu part de sa vraie
  // place), bandeau éteint
  useEffect(() => {
    if (!igniting) return
    setPage('games')
    setFloor(0)
    setBandFocus(null)
    setBandItem(-1)
    setBandAwake(false)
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
  // (« Rideau levé » = le passage de covered de true à false, une seule fois : un hub qui reprend la main en douce
  // pendant la partie, derrière le jeu, ne fait pas revenir les cartes.)
  const [cardsOut, setCardsOut] = useState(false)
  /** Le carrousel est à l'écran, seul : la souris peut descendre dans le menu (poignée « Menu », coup vers le haut). */
  const floorsReachable =
    page === 'games' && floor === 0 && stage === 'off' && !gridMode && !shelfChecked && !detailsOpen && !cardsOut && !firstRun
  const lastCovered = useRef(running.covered)
  useEffect(() => {
    const lifted = lastCovered.current === true && running.covered === false
    lastCovered.current = running.covered
    if (lifted) playReturn() // retour au hub après une partie : petit « ding » qui descend
    // (animation choisie dans les Paramètres : c'est elle qui fait partir et revenir les cartes, film/)
    if (filmStyle) setCardsOut(false)
    else if (loadingNow) setCardsOut(true)
    else if (lifted) setCardsOut(false)
    else if (resuming) setCardsOut(true) // (« Reprendre » : le retour des cartes à l'envers, voir launchMirror)
    else if (running.covered || (playingNow && !hubVisible)) setCardsOut(true)
    else if (hubVisible && !running.running && running.covered === undefined) setCardsOut(false) // (sans partie)
  }, [loadingNow, resuming, hubVisible, playingNow, running.covered, running.running, filmStyle])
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
    if (floor > 0 && !detailsOpen) {
      // Dans un tiroir : choisir dedans, l'ouvrir, en ressortir, ou passer à la ligne suivante
      if (floorPlace === 'drawer') {
        return [
          { pad: 'dpad-h', keys: ['←→'], label: t('Choisir') },
          { pad: 'face-down', keys: [t('Entrée'), 'clic'], label: t('Ouvrir') },
          { pad: 'face-right', keys: [t('Échap'), '↑'], label: t('Remonter') },
          { pad: 'dpad-down', keys: ['↓'], label: t('Ligne suivante') }
        ]
      }
      return [
        { pad: 'dpad-h', keys: ['←→'], label: t('Choisir') },
        { pad: 'dpad-v', keys: ['↑↓', 'molette'], label: t('Changer de ligne') },
        { pad: 'face-down', keys: [t('Entrée'), 'clic'], label: floorPlace === 'closed-drawer' ? t('Ouvrir le tiroir') : t('Ouvrir') },
        { pad: 'face-right', keys: [t('Échap')], label: t('Retour aux jeux') }
      ]
    }
    if (bandFocus !== null && bandAwake) {
      const entry = band[bandFocus]
      // Dans le tiroir d'une case : haut / bas dedans (tout en bas : retour aux jeux), A, B pour en ressortir
      if (entry?.items && bandItem >= 0) {
        return [
          { pad: 'dpad-v', keys: ['↑↓'], label: t('Choisir') },
          { pad: 'face-down', keys: [t('Entrée')], label: t('Valider') },
          { pad: 'dpad-h', keys: ['←→'], label: t('Case voisine') },
          { pad: 'face-right', keys: [t('Échap')], label: t('Remonter') }
        ]
      }
      return [
        { pad: 'dpad-h', keys: ['←→'], label: t('Choisir') },
        entry?.items?.length
          ? { pad: 'dpad-down', keys: ['↓'], label: t('Entrer') }
          : { pad: 'face-down', keys: [t('Entrée')], label: t('Ouvrir') },
        // (le bandeau s'éteint : on retrouve la page d'où l'on venait)
        { pad: 'face-right', keys: [t('Échap')], label: page === 'shop' ? t('Retour au magasin') : page === 'carnet' ? t('Retour au carnet') : t('Retour aux jeux') }
      ]
    }
    if (shelfChecked) {
      return [
        { pad: 'face-down', keys: ['clic', t('Entrée')], label: t('Cocher') },
        { pad: 'face-up', keys: ['E'], label: t('Supprimer') },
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
      { pad: 'face-up', keys: ['E'], label: t('Modifier') },
      { pad: 'face-left', keys: ['C'], label: t('Jaquette') },
      // (les pages voisines, Carnet et Magasin : leurs gâchettes sont dans la barre du haut, PageTabs.tsx)
      // (les deux branches de la croix : en haut le bandeau, en bas les étages)
      { pad: 'dpad-up', keys: ['↑'], label: t('Amis et réglages') },
      { pad: 'dpad-down', label: t('Menu') }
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
      setModal(null)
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
      className={`app hub-pages page-${page}${floor > 0 ? ' floors-open' : ''}${floorsLeaving ? ' floors-leaving' : ''}${bandFocus !== null && bandAwake ? ' band-open' : ''}${staged ? ' staging' : ''}${stage === 'leaving' && !filmStyle ? ' stage-leaving' : ''} cp-${placement.place} cs-${placement.style}${freePlace ? ' cp-free' : ''}${gridMode ? ' grid-open' : ''}${firstRun ? ' first-run-open' : ''}` /* (place et style du carrousel : components/carouselPlaces.css) */}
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
      {/* Une image du jeu choisi en fond, par-dessus la lave (Paramètres → Apparence → « Derrière le carrousel ») : la
          lave se met en pause dessous, et reprend la main au lancement d'un jeu (voir HubBackdrop.tsx) */}
      <HubBackdrop
        mode={backdrop}
        game={selectedGame}
        shown={!cardsOut && page === 'games' /* (sur le Carnet ou le Magasin : la lave seule, l'image s'efface) */}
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
        menuOpen={floor > 0}
        onOpenMenu={() => {
          // (depuis le Carnet ou le Magasin : le menu est sous les jeux, on y revient d'abord)
          if (page === 'games') return goToFloor(floor > 0 ? 0 : 1)
          showPage('games')
          setFloor(1)
        }}
        pages={
          <PageTabs
            page={page}
            padUi={padUi}
            onPick={(next) => {
              if (!shelfChecked && stage === 'off') showPage(next)
            }}
          />
        }
        band={
          // Le haut de la croix : Rechercher, Amis, Son, Paramètres, Plein écran (floors/HubBand.tsx)
          <HubBand
            entries={band}
            focus={bandFocus}
            item={bandItem}
            awake={bandAwake}
            padUi={padUi}
            onHover={(index) => {
              if (index === null) {
                // (la souris quitte le bandeau : il se rendort, sauf s'il a été allumé au clavier / à la manette)
                if (!bandAwake) closeBand(false)
              } else focusBand(index)
            }}
            onItemHover={(index, item) => {
              setBandFocus(index)
              setBandItem(item)
            }}
            onRun={(index) => runBandEntry(index, -1)}
            onRunItem={runBandEntry}
          />
        }
      />

      {/* Les bibliothèques (Paramètres → Bibliothèques) : LB / RB à la manette, Tab / Maj+Tab, la molette ou un clic.
          La rangée commence là où est le carrousel : à gauche, avec ses jaquettes, ou au milieu. Celles des launchers
          tiennent dans un seul mot, qui se déplie (components/wordTabs/). */}
      {libraries.length > 1 && (
        <WordTabs
          className="library-tabs"
          tabClassName="library-tab"
          label={t('Bibliothèques')}
          groupLabel={t('Launchers')}
          anchor={isLeftPlace(placement.place) ? 'left' : 'center'}
          tabs={libraries.map(({ def, content }) => ({
            id: def.id,
            label: def.label,
            title: def.description,
            count: content.visible.length,
            grouped: def.id.startsWith('origin-')
          }))}
          active={libraryIndex}
          onPick={showLibrary}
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
            <div className="hint">{t('Choisis les jeux à supprimer')}</div>
          </div>
          <div className="details-actions">
            <span className="hint">
              {tn(shelfChecked.size, '{n} sélectionné', '{n} sélectionnés')}
            </span>
            <button className="btn" onClick={() => setShelfChecked(new Set())} disabled={shelfChecked.size === 0}>
              {t('Tout désélectionner')}
            </button>
            <button className="btn btn-danger" onClick={reviewShelfSelection} disabled={shelfChecked.size === 0}>
              {t('Supprimer…')}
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
      {!modal && !launcherPanel && !updateCard.listens && (page === 'games' || (bandFocus !== null && bandAwake)) && <ControlHints hints={hubHints()} />}

      {/* Le menu sous le carrousel (stick vers le bas, ou bouton Menu ☰) : voir floors/ */}
      <HubFloors
        game={selectedGame}
        playing={playingGame}
        games={games}
        libraries={librarySummaries}
        carnet={carnet}
        social={social}
        downloads={allDownloads}
        actions={floorActions}
        floor={floor}
        onFloor={goToFloor}
        onTick={tick}
        actionRef={floorsActionRef}
        onPlace={setFloorPlace}
        peek={floorsReachable && !padUi && !modal}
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
        onExit={() => showPage('games')}
      />
      <ShopPage
        active={page === 'shop'}
        library={games}
        request={shopRequest}
        actionRef={shopPageRef}
        onMessage={showToast}
        onTick={tick}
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
          onEdit={() => setModal({ kind: 'edit', gameId: selectedGame.id })}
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
          onSettings={applySettings}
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

      {(social?.party || social?.invite) && (
        <VoiceBadge party={social.party} invite={social.invite} onOpen={() => void window.api.openPartyMenu()} />
      )}

      {/* --- Fenêtres modales --- */}
      {modal?.kind === 'edit' && modalGame && (
        <GameEditor
          ref={modalRef}
          game={modalGame}
          onClose={() => setModal(null)}
          onSaved={(game) => {
            replaceGame(game)
            setModal(null)
          }}
          onRemoved={(id) => {
            setGames((list) => list.filter((g) => g.id !== id))
            setModal(null)
          }}
          onChangeCover={() => setModal({ kind: 'cover', gameId: modalGame.id })}
        />
      )}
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
      {modal?.kind === 'settings' && (
        <SettingsPanel
          ref={modalRef}
          initialTab={modal.tab}
          onClose={() => setModal(null)}
          onSaved={applySettings}
          actionRef={settingsActionRef}
          onOpenControllers={() => setModal({ kind: 'controllers' })}
        />
      )}
      {modal?.kind === 'controllers' && <ControllerMenu ref={modalRef} onClose={() => setModal(null)} />}
      {modal?.kind === 'sound' && (
        <AudioPicker
          ref={modalRef}
          onClose={() => setModal(null)}
          onChanged={(device) => showToast(t('Le son sort maintenant par : {name}', { name: device.name }))}
        />
      )}
      {modal?.kind === 'pc' && <PcImport ref={modalRef} onClose={() => setModal(null)} onAdded={onImported} />}
      {modal?.kind === 'media' && (
        <MediaPanel
          ref={modalRef}
          initialView={modal.view}
          onClose={() => setModal(null)}
          onMessage={(text) => showToast(text)}
          actionRef={mediaActionRef}
          onOpenAccounts={() => setModal({ kind: 'settings', tab: 'accounts' })}
        />
      )}
      {modal?.kind === 'news' && (
        <NewsPanel ref={modalRef} openFirst={modal.first} onClose={() => setModal(null)} actionRef={newsActionRef} />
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
            setModal(null)
            setDetailsOpen(false)
            setGridMode(false)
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
