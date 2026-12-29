// Hub « nouvelle DA » (style console, réglage Apparence → Style du hub, voir main.tsx) : l'accueil (rangée de jeux
// + sections), la page « Tous les jeux », la fiche du jeu, les fenêtres modales et la navigation (clavier + manette).
// L'ancienne DA (étagère 3D, mur de jaquettes, menu sous le hub) est dans App.tsx.
//
// Ce fichier sert à TROIS DA (`variant`) : la « Nouvelle DA » (home/), « Cinéma » (cinema/) et « Pop » (pop/).
// Elles ont la même navigation et les mêmes fenêtres ; seuls changent l'accueil affiché (HOMES), le fond et les
// sons (HUB_SOUNDS). Dans « Pop », le menu du dessous est une barre d'icônes (pop/dockItems.ts) et la rangée a une
// case de plus au bout : « Tous les jeux ».
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Game, MediaApp, RunningState, SgdbGame, Settings, ShopGame } from '@shared/types'
import type { Download } from '@shared/downloads'
import { t, tn } from '@shared/i18n'
import { formatPlaytime, formatSize, totalPlaytimeSeconds } from '@shared/playtime'
import { DEFAULT_SCROLL_SETTINGS, type ScrollSettings } from '@shared/scroll'
import { storeName } from '@shared/launch'
import { LAUNCH_TIMELINE, RESUME_TIMELINE } from '@shared/launchTimeline'
import { groupDuplicates } from '@shared/duplicates'
import { DEFAULT_LIBRARIES, visibleLibraries } from '@shared/libraries'
import { useLanguage } from './i18n/language'
import GameEditor from './components/GameEditor'
import CoverPicker from './components/CoverPicker'
import SettingsPanel, { type SettingsTab } from './components/SettingsPanel'
import ControllerMenu from './components/ControllerMenu'
import AudioPicker from './components/AudioPicker'
import UpdateBanner from './components/UpdateBanner'
import { usePaintAck } from './usePaintAck'
import PcImport from './components/PcImport'
import NewsPanel from './components/NewsPanel'
import CarnetPanel from './carnet/CarnetPanel'
import type { CarnetOpen } from './carnet/carnetView'
import ShopPanel from './components/ShopPanel'
import MediaPanel, { type MediaView } from './components/MediaPanel'
import GameDetails from './components/GameDetails'
import GameCard from './home/GameCard'
import LibraryManager from './components/LibraryManager'
import FpsCounter from './components/FpsCounter'
import LaunchIntro from './intro/LaunchIntro'
import LauncherPanel from './components/LauncherPanel'
import { useLauncherPanel } from './components/useLauncherPanel'
import { useInstall } from './components/useInstall'
import ControlHints, { type ControlHint } from './components/ControlHints'
import SearchPanel from './components/SearchPanel'
import VirtualKeyboard, { virtualKeyboardAction } from './components/VirtualKeyboard'
import { closeVirtualKeyboard, keyboardTarget, openVirtualKeyboard } from './input/virtualKeyboard'
import type { NavAction } from './input/actions'
import { useKeyboard } from './input/useKeyboard'
import { useGamepad } from './input/useGamepad'
import { useInputMode } from './input/inputMode'
import { handleModalNav } from './input/focusNav'
import { cleanError, countColumns, COVER_SEARCHES_AT_ONCE, forEachFewAtATime } from './utils'
import { playTick } from './sound'
import { setUiSoundVolume } from './uiSounds'
import ConsoleBackground from './home/ConsoleBackground'
import LaunchBlack, { useLaunchSteps, type LaunchKind } from './components/LaunchBlack'
import { downloadFacts, playButtonLabel, updateFact } from './downloads/downloadTexts'
import { useDownloads } from './downloads/useDownloads'
import { useUpdateCard } from './downloads/useUpdateCard'
import UpdateCard from './downloads/UpdateCard'
import HubNotices from './downloads/HubNotices'
import { applyColors } from './theme/theme'
import { applyLook, lookOf, useLook } from './theme/look'
import Home from './home/Home'
import HomeBackdrop from './home/HomeBackdrop'
import LibraryPage, { TOOLBAR, type ToolbarItem } from './home/LibraryPage'
import { useShowcase } from './home/useShowcase'
import { useHomeSections, type NewsFirst, type SectionActions } from './home/sections'
import type { EdgeBump, HomeZone, HubVariant } from './home/homeProps'
import { useBlurredCover } from './components/LaunchBackdrop'
import { useHubSounds, type HubSounds } from './home/hubSounds'
import HomeCinema from './cinema/HomeCinema'
import CinemaDust from './cinema/CinemaDust'
import { cinemaSounds } from './cinema/cinemaSounds'
import { setAmbience } from './cinema/ambience'
import { useSocialState } from './social/useSocialState'
import { useInviteChime } from './party/chime'
import VoiceBadge from './components/VoiceBadge'
import { openVolet } from './panels/openPage'
import HomePop from './pop/HomePop'
import { usePopDock } from './pop/dockItems'
import { popSounds } from './pop/popSounds'
import {
  DEFAULT_CHOICES,
  FILTER_ORDER,
  SORT_ORDER,
  applyChoices,
  nextOf,
  type LibraryChoices
} from './home/libraryView'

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
 * Ligne de la fiche du jeu : temps de jeu total, dernière partie et taille.
 * Ex. "12 h 30 de jeu · Joué hier · 48,2 Go", "Jamais joué · ⬇ Non installé · ≈ 65 Go",
 * ou "33,6 Go sur 78,2 Go · Encore 12 min" pendant son installation.
 */
function formatGameStats(game: Game, download: Download | undefined): string {
  if (download && game.installed === false) return downloadFacts(game, download).join(' · ')
  const parts: string[] = download ? [updateFact(download)] : []
  const playtime = formatPlaytime(totalPlaytimeSeconds(game))
  if (playtime) parts.push(t('{playtime} de jeu', { playtime }))
  // Temps de départ saisi à la main mais jamais lancé : pas de "Jamais joué" à côté
  if (game.lastPlayedAt || !playtime) parts.push(formatLastPlayed(game.lastPlayedAt))
  const size = formatSize(game.sizeBytes)
  if (game.installed === false) {
    parts.push(size ? t('⬇ Non installé · ≈ {size}', { size }) : t('⬇ Non installé'))
  } else if (size) {
    parts.push(size)
  }
  return parts.join(' · ')
}

/** Temps laissé à l'accueil pour charger ses jaquettes, sous l'écran de lancement (ms après le chargement des jeux). */
const SPLASH_TIME = 900

/** Nombre de jeux dans la rangée « Jeux récents » de l'accueil. */
const RECENT_COUNT = 24

/** Quelle fenêtre modale est ouverte (au plus une à la fois). */
type ModalState =
  | null
  | { kind: 'edit'; gameId: string }
  | { kind: 'cover'; gameId: string; results?: SgdbGame[] }
  | { kind: 'settings'; tab?: SettingsTab }
  | { kind: 'sound' } // « Sortie du son » (casque, enceintes…)
  | { kind: 'pc' }
  | { kind: 'media'; view?: MediaView } // « Musique et vocal » : Spotify, Deezer, Discord… (MediaPanel.tsx)
  | { kind: 'news'; first?: NewsFirst } // « Nouveautés » (NewsPanel.tsx)
  | { kind: 'shop'; first?: ShopGame } // « Magasin » : acheter des jeux (ShopPanel.tsx)
  | { kind: 'manage'; initialChecked?: string[] } // « Retirer des jeux » (plusieurs d’un coup)
  | { kind: 'search'; withKeyboard: boolean } // « Rechercher un jeu » (clavier virtuel tout de suite à la manette)
  | { kind: 'controllers' } // « Mes manettes » : la manette dessinée et ses touches (ControllerMenu.tsx)
  | { kind: 'carnet'; open: CarnetOpen } // « Carnet » de jeux : notes, avis, journal, amis (carnet/CarnetPanel.tsx)

/** Où est le cadre sur la page « Tous les jeux » : dans la grille, ou sur la barre au-dessus (recherche, tri…). */
type PageZone = 'grid' | 'toolbar'

/** L'accueil de chaque DA (ils reçoivent tous la même chose : home/homeProps.ts). */
const HOMES = { console: Home, cinema: HomeCinema, pop: HomePop }
/** Les sons de chaque DA (home/hubSounds.ts). La « Nouvelle DA » n'a que le clic de défilement de sound.ts. */
const HUB_SOUNDS: Record<HubVariant, HubSounds | null> = { console: null, cinema: cinemaSounds, pop: popSounds }

export default function AppConsole({ variant = 'console' }: { variant?: HubVariant }) {
  const HomeView = HOMES[variant]
  const hubSounds = HUB_SOUNDS[variant]
  const [games, setGames] = useState<Game[]>([])
  const [modal, setModal] = useState<ModalState>(null)
  const [running, setRunning] = useState<RunningState>({ running: false, gameId: null })
  /** Combien de fois le rideau s'est levé sur le hub, compté quand le message arrive (voir App.tsx). */
  const [lifts, setLifts] = useState(0)
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null)
  const [dragging, setDragging] = useState(false)
  // Téléchargements, tous magasins confondus (id du jeu → où il en est) : ceux qui sont en cours, et tous (mises à jour qui
  // attendent comprises : elles ne sont écrites que sous leur jeu)
  const { downloads, all: allDownloads } = useDownloads()
  // Réglages de défilement (molette, glisser, manette), mis à jour quand on enregistre les Paramètres
  const [scroll, setScroll] = useState<ScrollSettings>(DEFAULT_SCROLL_SETTINGS)
  // Réglages d'apparence utiles ici : le fond animé / ralenti / fixe, et l'ambiance sonore de la DA Cinéma
  const [look, setLook] = useState<Pick<Settings, 'backgroundMotion' | 'homeAmbience'>>({
    backgroundMotion: 'normal',
    homeAmbience: false
  })
  // Bibliothèques cochées dans les Paramètres (onglets de la page « Tous les jeux »), et celle affichée.
  // La bibliothèque affichée est retenue d'une fois sur l'autre (localStorage de l'interface).
  const [libraryIds, setLibraryIds] = useState<string[]>(DEFAULT_LIBRARIES)
  const [libraryId, setLibraryId] = useState<string>(() => localStorage.getItem('library') ?? 'all')
  // Panneau où s'affiche la vraie fenêtre du launcher (connexion, installation) : voir LauncherPanel.tsx
  // (pendant son fondu de fermeture, il ne bloque déjà plus la navigation)
  const shownPanel = useLauncherPanel()
  const launcherPanel = shownPanel && !shownPanel.closing ? shownPanel.state : null
  /** La carte « Installer » de Gamer Room, dans ce panneau (InstallCard.tsx) : elle reçoit les touches et la manette */
  const panelActionRef = useRef<((action: NavAction) => void) | null>(null)
  const { openingId, install } = useInstall(shownPanel)

  // --- Où on est : l'accueil (rangée de jeux, ou sections en dessous) ou la page « Tous les jeux » ---
  const [view, setView] = useState<'home' | 'library'>('home')
  // Sur l'accueil, le cadre va de haut en bas : boutons du haut, rangée de jeux, boutons du jeu (Cinéma), menu
  const [zone, setZone] = useState<HomeZone>('row')
  const [topIndex, setTopIndex] = useState(0)
  const [actionIndex, setActionIndex] = useState(0)
  const [rowIndex, setRowIndex] = useState(0)
  const [sectionIndex, setSectionIndex] = useState(0)
  const [tileIndex, setTileIndex] = useState(0)
  // Page « Tous les jeux » : jeu choisi, cadre sur la grille ou sur la barre, recherche / tri / filtre
  const [pageIndex, setPageIndex] = useState(0)
  const [pageZone, setPageZone] = useState<PageZone>('grid')
  const [toolbarIndex, setToolbarIndex] = useState(0)
  const [choices, setChoices] = useState<LibraryChoices>(DEFAULT_CHOICES)
  // Les sections ne se remplissent (Nouveautés : Internet) qu'une fois qu'on y descend
  const [sectionsSeen, setSectionsSeen] = useState(false)

  // Panneau de détails ouvert (A sur un jeu, clic, touche I, bouton View) : voir GameDetails.tsx
  const [detailsOpen, setDetailsOpen] = useState(false)
  // Dans la fiche (GameCard.tsx), « Fiche complète » ouvre l'ancien panneau de détails (GameDetails.tsx)
  const [fullDetails, setFullDetails] = useState(false)
  useEffect(() => {
    if (!detailsOpen) setFullDetails(false)
  }, [detailsOpen])
  // À la manette, les légendes ne montrent que la manette (input/inputMode.ts)
  const padUi = useInputMode() === 'pad'

  const modalRef = useRef<HTMLDivElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  // La fenêtre Nouveautés reçoit les actions avant la navigation normale (son lecteur d'articles : voir NewsPanel.tsx)
  const newsActionRef = useRef<((action: NavAction) => boolean) | null>(null)
  // Pareil pour le Magasin : B sur la fiche d'un jeu revient à la liste (ShopPanel.tsx)
  const shopActionRef = useRef<((action: NavAction) => boolean) | null>(null)
  /** Paramètres : la fenêtre a sa navigation à elle (rubriques à gauche, lignes et pages à droite, SettingsPanel.tsx). */
  const settingsActionRef = useRef<((action: NavAction) => boolean) | null>(null)
  // Pareil pour la fenêtre Musique et vocal (MediaPanel.tsx)
  const mediaActionRef = useRef<((action: NavAction) => boolean) | null>(null)
  // Et pour le Carnet : B y revient d'abord d'un cran (fiche d'un jeu → onglet), voir carnet/CarnetPanel.tsx
  const carnetActionRef = useRef<((action: NavAction, key?: string) => boolean) | null>(null)
  const detailsRef = useRef<HTMLDivElement>(null)
  /** Navigation dans la fiche d'un jeu (manette / flèches), remplie par GameDetails.tsx. */
  const detailsNavRef = useRef<((action: NavAction) => boolean) | null>(null)

  // Écran de lancement (LaunchIntro.tsx) : l'animation de l'ouverture du hub. Il couvre aussi le temps que la
  // bibliothèque et l'accueil soient prêts (`introReady`). « leaving » : il s'ouvre sur le hub.
  const [intro, setIntro] = useState<'playing' | 'leaving' | 'done'>('playing')
  const [introReady, setIntroReady] = useState(false)
  const lastRunning = useRef<RunningState>({ running: false, gameId: null })

  // --- Chargement initial + écoute de l'état "jeu en cours" ---
  useEffect(() => {
    window.api.getGames().then((list) => {
      setGames(list)
      // (on laisse à l'accueil le temps de charger ses jaquettes, sous l'écran de lancement)
      window.setTimeout(() => setIntroReady(true), SPLASH_TIME)
    })
    window.api.getSettings().then(applySettings)
    // Un jeu corrigé en arrière-plan au démarrage (ex. "Longshot" → son vrai nom et sa jaquette)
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
      stopGameUpdates()
      stopGameRemovals()
      stopRunning()
    }
  }, [])

  // Le toast disparaît tout seul après 4 s
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(timer)
  }, [toast])

  const showToast = (text: string, error = false): void => setToast({ text, error })

  // Amis et partie vocale (main/social/) : la partie en cours s'affiche en haut à droite (VoiceBadge.tsx), les petits
  // messages (« Luca a refusé l'invitation »…) dans le toast ; le reste se passe dans le menu sur le côté.
  const social = useSocialState()
  useInviteChime(social?.invite)
  useEffect(() => window.api.onSocialNotice((text) => showToast(text)), [])

  /** Paramètres lus au démarrage ou enregistrés : défilement, bibliothèques et apparence. */
  function applySettings(settings: Settings): void {
    setScroll(settings)
    setLook({ backgroundMotion: settings.backgroundMotion, homeAmbience: settings.homeAmbience })
    setLibraryIds(settings.libraries)
    // (les petits bruits de la carte « Installer » et du Carnet, uiSounds.ts ; l'accueil a les siens)
    setUiSoundVolume(settings.uiSound ? settings.uiSoundVolume / 10 : 0)
    applyColors(settings)
    // (le fond de la DA : appliqué ici ET retenu pour le rideau, voir theme/look.ts)
    if (settings.homeStyle === variant) applyLook(lookOf(settings))
  }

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

  // La rangée « Jeux récents » de l'accueil : les derniers jeux lancés (tous exemplaires confondus), puis les
  // derniers ajoutés, un seul exemplaire par jeu
  const recentGames = useMemo(() => {
    const { visible, otherCopies: hidden } = groupDuplicates(games)
    const time = (iso: string | null | undefined): number => (iso ? new Date(iso).getTime() || 0 : 0)
    const copies = (game: Game): Game[] => [game, ...(hidden.get(game.id) ?? [])]
    const played = (game: Game): number => Math.max(...copies(game).map((g) => time(g.lastPlayedAt)))
    return [...visible]
      .sort((a, b) => played(b) - played(a) || time(b.addedAt) - time(a.addedAt))
      .slice(0, RECENT_COUNT)
  }, [games])

  // Les bibliothèques (onglets de la page « Tous les jeux », voir shared/libraries.ts) et celle choisie
  const libraries = useMemo(() => visibleLibraries(libraryIds, games), [libraryIds, games])
  const libraryIndex = Math.max(
    0,
    libraries.findIndex((l) => l.def.id === libraryId)
  )
  const library = libraries[libraryIndex]
  // (DA Pop : son bouton rond s'appelle « Tous les jeux », il ouvre donc cette bibliothèque-là, pas la dernière vue ;
  //  si le joueur l'a retirée de ses onglets, c'est le premier onglet)
  const allGamesIndex = Math.max(
    0,
    libraries.findIndex((l) => l.def.id === 'all')
  )
  // La page « Tous les jeux » : la bibliothèque choisie, cherchée / filtrée / triée (home/libraryView.ts)
  const pageGames = useMemo(() => applyChoices(library.content.visible, choices), [library, choices])

  // Le jeu choisi : celui de la rangée (accueil) ou celui de la grille (page « Tous les jeux »)
  const selectedGame: Game | undefined = view === 'library' ? pageGames[pageIndex] : recentGames[rowIndex]
  const showcase = useShowcase(view === 'home' ? recentGames[rowIndex] : undefined)
  // Le fond choisi pour cette DA (Paramètres → Apparence, voir theme/look.ts). DA Cinéma, fond « Affiche floue » :
  // la grande image est la JAQUETTE du jeu, floutée (image préparée une fois par blurredCover.ts, pas un flou CSS
  // recalculé à chaque image)
  const daLook = useLook()
  const blurredMode = variant === 'cinema' && daLook.background === 'blurred'
  const blurredHero = useBlurredCover(
    (blurredMode && view === 'home' && recentGames[rowIndex]?.coverFile) || undefined
  )

  /** Ce jeu est-il `gameId`, ou un autre exemplaire du même jeu ? */
  const isSameGame = (game: Game, gameId: string): boolean =>
    game.id === gameId || !!otherCopies.get(game.id)?.some((c) => c.id === gameId)

  /** Affiche la bibliothèque n° `index` sur la page « Tous les jeux ». On reste sur le même jeu s'il y est. */
  const showLibrary = (index: number): void => {
    const next = libraries[index]
    if (!next) return
    const list = applyChoices(next.content.visible, choices)
    const position = selectedGame ? list.findIndex((g) => isSameGame(g, selectedGame.id)) : -1
    setLibraryId(next.def.id)
    localStorage.setItem('library', next.def.id)
    setPageIndex(Math.max(0, position))
  }

  /** Ouvre la page « Tous les jeux » sur la bibliothèque n° `index`, sur sa première jaquette. */
  const openLibraryPage = (index: number): void => {
    const next = libraries[index] ?? libraries[0]
    setLibraryId(next.def.id)
    localStorage.setItem('library', next.def.id)
    setPageIndex(0)
    setPageZone('grid')
    setDetailsOpen(false)
    setView('library')
  }

  /** Retour de la page « Tous les jeux » à l'accueil, sur la section Bibliothèque (là d'où on vient). */
  const backToHome = (): void => {
    closeVirtualKeyboard()
    searchRef.current?.blur()
    setView('home')
  }

  /**
   * Va sur un jeu : dans la rangée de l'accueil s'il y est, sinon sur la page « Tous les jeux » (toute la
   * bibliothèque, sans recherche ni filtre). Renvoie false si le jeu n'existe pas.
   */
  const goToGame = (gameId: string): boolean => {
    const inRow = recentGames.findIndex((g) => isSameGame(g, gameId))
    if (inRow >= 0) {
      setRowIndex(inRow)
      setZone('row')
      setView('home')
      return true
    }
    const all = libraries.find((l) => l.def.id === 'all') ?? libraries[0]
    const list = applyChoices(all.content.visible, DEFAULT_CHOICES)
    const position = list.findIndex((g) => isSameGame(g, gameId))
    if (position < 0) return false
    setLibraryId(all.def.id)
    setChoices(DEFAULT_CHOICES)
    setPageIndex(position)
    setPageZone('grid')
    setView('library')
    return true
  }

  // Jeu à choisir dès qu'il apparaît (après un ajout)
  const [selectId, setSelectId] = useState<string | null>(null)
  useEffect(() => {
    if (!selectId) return
    // Le jeu ajouté peut être caché derrière un autre exemplaire : on choisit alors celui affiché
    if (games.some((g) => g.id === selectId)) {
      goToGame(selectId)
      setSelectId(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [games, selectId])

  // --- Actions principales ---
  /** Ce jeu est-il celui en cours de partie ? (ou un autre exemplaire du même jeu, voir duplicates.ts) */
  const isPlaying = (game: Game | undefined): boolean =>
    !!game &&
    running.running &&
    running.phase === 'playing' &&
    (game.id === running.gameId || !!otherCopies.get(game.id)?.some((c) => c.id === running.gameId))
  /** La mise à jour du jeu choisi, à faire ou en route (rien pendant qu'on y joue) */
  const itsDownload = selectedGame && allDownloads[selectedGame.id]
  const selectedUpdate = itsDownload?.update && !isPlaying(selectedGame) ? itsDownload : undefined

  /**
   * « Reprendre le jeu » : l'interface s'efface, la lave prend la couleur de la jaquette puis se disperse, et
   * tout finit en noir absolu (RESUME_TIMELINE, voir useLaunchSteps) pendant que le processus principal attend ;
   * puis le rideau prend la suite sur le même noir (gameLauncher.ts, resumeGame).
   */
  const [resuming, setResuming] = useState(false)
  const resumeFromHub = (): void => {
    setResuming(true)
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
        // Jeu Steam, Epic ou Riot pas installé : « Jouer » devient « Installer » (le magasin ouvre sa fenêtre
        // d'installation, affichée dans un panneau de Gamer Room : voir LauncherPanel.tsx)
        if (game.installed === false) {
          // Déjà en cours (« Installation 42 % ») : sa carte, ou les téléchargements de son magasin
          if (downloads[game.id]) updateCard.show(game)
          else await install(game.id)
          return
        }
        await window.api.launchGame(game.id, updateFirst)
      } catch (e) {
        showToast(cleanError(e), true)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [running, otherCopies, downloads]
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
        setSelectId(game.id) // on choisit le nouveau jeu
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
    if (modal?.kind === 'pc') setModal(null) // (depuis « Ajouter un jeu » : c'est fait)
    await addPaths([path])
  }

  /** Jeux ajoutés depuis la fenêtre « Ajouter un jeu » : on les affiche, puis on cherche leurs jaquettes. */
  const onImported = async (added: Game[]): Promise<void> => {
    setModal(null)
    if (added.length === 0) return
    setGames((list) => [...list, ...added])
    showToast(tn(added.length, '{n} jeu ajouté', '{n} jeux ajoutés'))
    // (plusieurs à la fois : une par une, une grosse bibliothèque attendait ses jaquettes de longues minutes)
    await forEachFewAtATime(added, COVER_SEARCHES_AT_ONCE, (game) => findCover(game, added.length === 1))
  }

  /** Ouvre « Rechercher un jeu ». `withKeyboard` : ouverte à la manette, le clavier virtuel s'affiche tout de suite. */
  const openSearch = (withKeyboard: boolean): void => setModal({ kind: 'search', withKeyboard })

  /** Ouvre une appli de musique / vocal (comme dans la fenêtre Musique et vocal). */
  const openMediaApp = (app: MediaApp): void => {
    void window.api.openMediaApp(app.id).then((result) => {
      if (!result) showToast(t("Impossible d'ouvrir {name}.", { name: app.name }))
      else if (result === 'store') showToast(t("{name} n'est pas installé : voici sa page du Microsoft Store.", { name: app.name }))
    })
  }

  /** Résultat de recherche choisi : on ferme la fenêtre et on va sur ce jeu. */
  const pickFromSearch = (game: Game): void => {
    setModal(null)
    setDetailsOpen(false)
    if (!goToGame(game.id)) showToast(t("« {name} » n'est dans aucune des bibliothèques affichées.", { name: game.name }))
  }
  /** Notification « jeu installé » : va sur ce jeu. */
  const showGame = (gameId: string): void => {
    const game = games.find((g) => g.id === gameId)
    if (game) pickFromSearch(game)
  }

  // --- Les sections de l'accueil (home/sections.ts) ---
  const playingNow = running.running && running.phase === 'playing'
  const playingGame = playingNow ? games.find((g) => g.id === running.gameId) : undefined
  const sectionActions = useRef<SectionActions>(null as unknown as SectionActions)
  sectionActions.current = {
    openLibraryPage,
    openSearch: () => openSearch(padUi),
    addGame: () => void pickAndAdd(),
    openPcImport: () => setModal({ kind: 'pc' }),
    openManage: () => setModal({ kind: 'manage' }),
    openNews: (first) => setModal({ kind: 'news', first }),
    openShop: (first) => setModal({ kind: 'shop', first }),
    openMedia: (mediaView) => setModal({ kind: 'media', view: mediaView }),
    openMediaApp,
    openParty: () => openVolet(true),
    openSound: () => setModal({ kind: 'sound' }),
    openSettings: (tab) => setModal({ kind: 'settings', tab }),
    openControllers: () => setModal({ kind: 'controllers' }),
    openCarnet: (tab) => setModal({ kind: 'carnet', open: { tab } }),
    toggleFullscreen: () => window.api.toggleFullscreen(),
    resumeGame: resumeFromHub,
    killGame: () => window.api.killGame()
  }
  const lang = useLanguage()
  const librarySummaries = useMemo(
    () => libraries.map(({ def, content }) => ({ id: def.id, label: def.label, count: content.visible.length })),
    [libraries, lang]
  )
  // DA Pop : pas de sections, une barre d'icônes (une seule ligne, voir pop/dockItems.ts). Les sections ne sont
  // alors jamais remplies (pas de Nouveautés demandées à Internet pour rien).
  const homeSections = useHomeSections(
    sectionsSeen && variant !== 'pop',
    librarySummaries,
    playingGame?.name ?? null,
    sectionActions
  )
  // Les boutons du HAUT de l'écran, de gauche à droite, tels que chaque accueil les affiche : DA Cinéma, « Jeux »,
  // « Bibliothèque » puis les quatre ronds (HomeCinema.tsx) ; les autres DA, la pastille (StatusPill.tsx).
  // À la manette, « haut » depuis la rangée de jeux y monte : plus aucun bouton réservé à la souris.
  const topButtons: (() => void)[] =
    variant === 'cinema'
      ? [
          () => setZone('row'),
          () => openLibraryPage(libraryIndex),
          () => openSearch(padUi),
          () => setModal({ kind: 'sound' }),
          () => setModal({ kind: 'settings' }),
          () => window.api.toggleFullscreen()
        ]
      : [() => openSearch(padUi), () => setModal({ kind: 'sound' }), () => window.api.toggleFullscreen()]
  const dock = usePopDock(playingGame?.name ?? null, sectionActions)
  const sections = variant === 'pop' ? dock : homeSections
  const section = sections[Math.min(sectionIndex, sections.length - 1)]
  // DA Pop : au bout de la rangée, une case de plus (le bouton rond « Tous les jeux »)
  const rowCount = recentGames.length + (variant === 'pop' ? 1 : 0)
  const onAllGamesSlot = variant === 'pop' && view === 'home' && zone === 'row' && rowIndex === recentGames.length
  // Dernière butée contre un bout de la rangée (son + petit rebond de la rangée, voir pop/PopRow.tsx)
  const [edge, setEdge] = useState<EdgeBump | null>(null)
  const volume = scroll.scrollSound ? scroll.scrollSoundVolume / 10 : 0
  const bumpEdge = (side: EdgeBump['side']): void => {
    setEdge((last) => ({ side, id: (last?.id ?? 0) + 1 }))
    hubSounds?.edge(volume)
  }

  /** Descend dans les sections (true) ou remonte à la rangée de jeux (false). */
  const scrollHome = (down: boolean): void => {
    if (down) {
      setSectionsSeen(true)
      setZone('sections')
    } else {
      setZone('row')
    }
  }

  /** Change de section (on fait le tour), sur sa première tuile. */
  const stepSection = (step: 1 | -1): void => {
    setSectionIndex((index) => (index + step + sections.length) % sections.length)
    setTileIndex(0)
  }

  /** Une tuile choisie (A, Entrée ou clic). */
  const runTile = (index: number): void => {
    setTileIndex(index)
    section?.tiles[index]?.run()
  }

  /** Un bouton de la barre de la page « Tous les jeux » (A, Entrée ou clic). */
  const runToolbar = (item: ToolbarItem, viaPad: boolean): void => {
    setPageZone('toolbar')
    setToolbarIndex(TOOLBAR.indexOf(item))
    switch (item) {
      case 'search':
        if (searchRef.current) {
          if (viaPad) openVirtualKeyboard(searchRef.current)
          else searchRef.current.focus()
        }
        break
      case 'installedFirst':
        setChoices((c) => ({ ...c, installedFirst: !c.installedFirst }))
        setPageIndex(0)
        break
      case 'sort':
        setChoices((c) => ({ ...c, sort: nextOf(SORT_ORDER, c.sort) }))
        setPageIndex(0)
        break
      case 'filter':
        setChoices((c) => ({ ...c, filter: nextOf(FILTER_ORDER, c.filter) }))
        setPageIndex(0)
        break
    }
  }

  /** Ouvre la fiche du jeu choisi. */
  const openDetails = (): void => {
    if (selectedGame) setDetailsOpen(true)
  }

  // --- Navigation (clavier + manette) ---
  /** Un jeu se lance (l'écran de chargement est sur le rideau, voir CurtainApp.tsx : le hub est caché). */
  const loadingNow = running.running && running.phase !== 'playing'
  // Le processus principal attend que le hub ait dessiné son nouvel état avant de lever le rideau
  usePaintAck(running.paintId)
  // Animation de lancement : l'interface s'estompe pour laisser voir la lave qui s'embrase (styles.css, « launching »)
  const igniting = loadingNow || resuming
  // Fin de l'animation du hub, étape par étape (voir shared/launchTimeline.ts) : la lave se disperse, puis un noir
  // absolu. Le rideau prend la suite sur ce noir. (Pas pour « Quitter » : phase 'closing'.)
  const launchKind: LaunchKind = resuming
    ? 'resume'
    : loadingNow && running.phase !== 'closing'
      ? 'launch'
      : null
  const launchSteps = useLaunchSteps(launchKind)
  // DA Pop : à la fin, le noir se referme en ROND sur la tuile du jeu (theme/da-transitions.css). On dit au style
  // où est son milieu ; sans tuile à l'écran (jeu lancé depuis sa fiche, la page des jeux…) : le milieu de l'écran.
  useEffect(() => {
    if (variant !== 'pop' || !launchKind) return
    const tile = document.querySelector('.home.pop .pop-tile.pop-focus')
    if (!tile) return
    const box = tile.getBoundingClientRect()
    const root = document.documentElement
    root.style.setProperty('--iris-x', `${Math.round(box.left + box.width / 2)}px`)
    root.style.setProperty('--iris-y', `${Math.round(box.top + box.height / 2)}px`)
    return () => {
      root.style.removeProperty('--iris-x')
      root.style.removeProperty('--iris-y')
    }
  }, [variant, launchKind])

  /** Page « Tous les jeux » : la manette et le clavier. */
  const onLibraryAction = (action: NavAction, fromPad: boolean): void => {
    const last = pageGames.length - 1
    const columns = countColumns(gridRef.current)

    // LB / RB : bibliothèque précédente / suivante (on fait le tour)
    if (action === 'prevLibrary' || action === 'nextLibrary') {
      const step = action === 'nextLibrary' ? 1 : -1
      showLibrary((libraryIndex + step + libraries.length) % libraries.length)
      setPageZone('grid')
      return
    }
    if (action === 'search') {
      runToolbar('search', fromPad)
      return
    }

    // La barre au-dessus de la grille : recherche, installés en premier, tri, filtre
    if (pageZone === 'toolbar') {
      switch (action) {
        case 'left':
          setToolbarIndex((i) => Math.max(0, i - 1))
          return
        case 'right':
          setToolbarIndex((i) => Math.min(TOOLBAR.length - 1, i + 1))
          return
        case 'down':
          searchRef.current?.blur()
          if (pageGames.length) setPageZone('grid')
          return
        case 'confirm':
          runToolbar(TOOLBAR[toolbarIndex], fromPad)
          return
        case 'back':
          if (document.activeElement === searchRef.current) {
            searchRef.current?.blur()
            return
          }
          backToHome()
          return
      }
      return
    }

    // La grille
    switch (action) {
      case 'left':
        setPageIndex((i) => Math.max(0, i - 1))
        break
      case 'right':
        setPageIndex((i) => Math.min(last, i + 1))
        break
      case 'up':
        // Première rangée : on monte sur la barre (recherche)
        if (pageIndex - columns >= 0) setPageIndex(pageIndex - columns)
        else {
          setPageZone('toolbar')
          setToolbarIndex(0)
        }
        break
      case 'down': {
        const next = pageIndex + columns
        // Dernière rangée incomplète : « bas » va sur le dernier jeu
        if (next <= last) setPageIndex(next)
        else if (Math.floor(pageIndex / columns) < Math.floor(last / columns)) setPageIndex(last)
        break
      }
      case 'confirm':
      case 'details':
        openDetails()
        break
      case 'menu':
        updateCard.play(selectedGame)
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
      case 'back':
      case 'pageNext': // (RT : retour à l'accueil, comme avant les pages du hub de la DA principale)
        backToHome()
        break
    }
  }

  /** Accueil : la manette et le clavier. */
  const onHomeAction = (action: NavAction): void => {
    // LB / RB : section précédente / suivante. Depuis la rangée, on descend d'abord dans les sections.
    if (action === 'prevLibrary' || action === 'nextLibrary') {
      if (zone !== 'sections') scrollHome(true)
      else stepSection(action === 'nextLibrary' ? 1 : -1)
      return
    }
    // LT : la page « Tous les jeux », directement
    if (action === 'pagePrev' || action === 'zoom') {
      openLibraryPage(libraryIndex)
      return
    }
    if (action === 'settings') {
      setModal({ kind: 'settings' })
      return
    }

    if (zone === 'sections') {
      const count = section?.tiles.length ?? 0
      switch (action) {
        case 'left':
          setTileIndex((i) => Math.max(0, i - 1))
          break
        case 'right':
          setTileIndex((i) => Math.min(count - 1, i + 1))
          break
        case 'up':
          // (DA Cinéma : on repasse par les boutons du jeu, qui sont entre le menu et le bandeau)
          if (variant === 'cinema' && selectedGame) setZone('actions')
          else scrollHome(false)
          break
        case 'back':
          scrollHome(false)
          break
        case 'confirm':
          runTile(tileIndex)
          break
      }
      return
    }

    // Les boutons du haut de l'écran (on fait le tour : « gauche » sur le premier va au dernier)
    if (zone === 'top') {
      const count = topButtons.length
      switch (action) {
        case 'left':
          setTopIndex((i) => (i - 1 + count) % count)
          break
        case 'right':
          setTopIndex((i) => (i + 1) % count)
          break
        case 'down':
        case 'back':
          setZone('row')
          break
        case 'confirm':
          topButtons[topIndex]?.()
          break
      }
      return
    }

    // DA Cinéma : les boutons du jeu choisi (Jouer, « ⋯ »)
    if (zone === 'actions') {
      switch (action) {
        case 'left':
          setActionIndex(0)
          break
        case 'right':
          setActionIndex(1)
          break
        case 'up':
        case 'back':
          setZone('row')
          break
        case 'down':
          scrollHome(true)
          break
        case 'confirm':
          if (actionIndex === 0) updateCard.play(selectedGame)
          else openDetails()
          break
        case 'details':
          openDetails()
          break
        case 'menu':
          updateCard.play(selectedGame)
          break
      }
      return
    }

    // La rangée « Jeux récents »
    const last = rowCount - 1
    switch (action) {
      case 'left':
        if (rowIndex <= 0) bumpEdge('left')
        setRowIndex((i) => Math.max(0, i - 1))
        break
      case 'right':
        if (rowIndex >= last) bumpEdge('right')
        setRowIndex((i) => Math.min(last, i + 1))
        break
      case 'up':
        setTopIndex(0)
        setZone('top')
        break
      case 'down':
        // (DA Cinéma : d'abord Jouer et « ⋯ », sous le jeu ; les sections sont un cran plus bas)
        if (variant === 'cinema' && selectedGame) {
          setActionIndex(0)
          setZone('actions')
        } else scrollHome(true)
        break
      case 'confirm':
      case 'details':
        // (DA Pop, sur le bouton rond du bout de la rangée : la page « Tous les jeux »)
        if (onAllGamesSlot) openLibraryPage(allGamesIndex)
        else openDetails()
        break
      case 'menu':
        updateCard.play(selectedGame)
        break
      case 'edit':
        if (selectedGame) setModal({ kind: 'edit', gameId: selectedGame.id })
        break
      case 'cover':
        if (selectedGame) setModal({ kind: 'cover', gameId: selectedGame.id })
        break
      case 'add':
        void pickAndAdd()
        break
      case 'back':
        // Hub ouvert en pleine partie : B ramène au jeu
        if (playingNow) resumeFromHub()
        break
    }
  }

  // Renvoie false quand l'action n'est pas utilisée (la touche garde alors son effet normal, voir useKeyboard.ts)
  const onAction = (action: NavAction, key?: string): boolean | void => {
    // 0. Un jeu se lance : l'écran de chargement est sur le rideau, c'est lui qui écoute les boutons
    //    (CurtainApp.tsx). Le hub ne fait rien : sinon le A qui lance le jeu déclenchait aussi « Afficher le
    //    launcher », et les launchers n'étaient plus cachés pendant ce lancement.
    if (loadingNow) return
    // 0 ter bis. Un ami nous invite en partie vocale (VoiceBadge.tsx) : le bouton Menu ☰ ouvre la partie vocale, pour répondre
    if (action === 'menu' && social?.invite && !modal) {
      openVolet(true)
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
    // Lettre tapée au clavier : on la laisse (elle écrit dans un champ de texte, s'il y en a un)
    if (action === 'letter') return false

    // 1. Une modale est ouverte : la navigation se fait dedans
    if (modal) {
      // Nouveautés : son lecteur d'articles prend d'abord les actions (haut / bas défilent, B revient à la liste)
      if (modal.kind === 'news' && newsActionRef.current?.(action)) return
      // Magasin : le stick droit fait défiler, B sur la fiche d'un jeu revient à la liste, B pendant une recherche
      // l'efface (ShopPanel.tsx)
      if (modal.kind === 'shop' && shopActionRef.current?.(action)) return
      // Musique et vocal : B dans Radios / YouTube Music revient à l'accueil de la fenêtre (MediaPanel.tsx)
      if (modal.kind === 'media' && mediaActionRef.current?.(action)) return
      // Carnet : B revient de la fiche d'un jeu (ou du carnet d'un ami) à l'onglet d'où on venait
      if (modal.kind === 'carnet' && carnetActionRef.current?.(action, key)) return
      // Tab : champ suivant (effet normal). LB / RB, Page préc. / suiv. : onglet précédent / suivant (Paramètres)
      if ((action === 'prevLibrary' || action === 'nextLibrary') && key === 'Tab') return false
      if (action === 'search' || action === 'menu') return
      // Paramètres : B revient d'abord d'un cran (page → liste → rubriques), puis ferme la fenêtre
      if (modal.kind === 'settings' && settingsActionRef.current?.(action)) return
      if (action === 'back') setModal(null)
      else handleModalNav(modalRef.current, action)
      return
    }

    const fromPad = key === undefined

    // 2. Fiche d'un jeu ouverte : les directions et A se déplacent DANS la fiche (GameCard.tsx, ou GameDetails.tsx
    // pour la fiche complète)
    if (detailsOpen) {
      // (B aussi : pendant « Voir l'extrait », il ramène les infos au lieu de fermer la fiche)
      if (action !== 'details' && detailsNavRef.current?.(action)) return
      switch (action) {
        case 'back':
        case 'details':
          // La fiche complète se referme sur la carte du jeu ; la carte, sur l'accueil
          if (fullDetails) setFullDetails(false)
          else setDetailsOpen(false)
          break
        case 'up':
        case 'down':
          detailsRef.current?.scrollBy({ top: action === 'up' ? -200 : 200, behavior: 'smooth' })
          break
        case 'confirm':
        case 'menu':
          updateCard.play(selectedGame)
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
      }
      return
    }

    // Ctrl+F / L3 : Rechercher un jeu (sur la page « Tous les jeux » : son champ de recherche)
    if (action === 'search' && view === 'home') {
      openSearch(fromPad)
      return
    }

    if (view === 'library') onLibraryAction(action, fromPad)
    else onHomeAction(action)
  }

  // Fenêtre fermée (ou remplacée) : le clavier virtuel qui la remplissait se ferme aussi. (Au départ de la précédente, pas à
  // l'arrivée de la suivante : « Rechercher », à la manette, ouvre le sien en arrivant.)
  useEffect(() => closeVirtualKeyboard, [modal?.kind])

  // Plus de jeu choisi (bibliothèque vide) : on referme la fiche
  useEffect(() => {
    if (!selectedGame) setDetailsOpen(false)
  }, [selectedGame])

  // Le hub est-il au premier plan ? Pendant une partie, il reste juste derrière le jeu (voir gameLauncher.ts) :
  // la manette ne doit pas le piloter en douce pendant qu'on joue
  const isActive = (): boolean => document.visibilityState === 'visible' && document.hasFocus()
  const [hubVisible, setHubVisible] = useState(isActive)
  /** Sa fenêtre est là, même si la main est ailleurs (le menu sur le côté, un fichier à choisir) : l'interface reste. */
  const [onScreen, setOnScreen] = useState(() => document.visibilityState === 'visible')
  useEffect(() => {
    const onChange = (): void => {
      setOnScreen(document.visibilityState === 'visible')
      setHubVisible(isActive())
    }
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

  // Hub rouvert pendant la partie (bouton Xbox / PS) : on se place sur le jeu en cours, dans la rangée
  useEffect(() => {
    if (!playingNow || !hubVisible) return
    if (running.gameId) goToGame(running.gameId)
    setDetailsOpen(false)
    setZone('row')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playingNow, hubVisible])

  // « Reprendre » terminé (le hub est caché derrière le jeu) : on remet la lave au calme
  useEffect(() => {
    if (!playingNow || !hubVisible) setResuming(false)
  }, [playingNow, hubVisible])

  // L'interface reste EFFACÉE depuis le clic sur Jouer, pendant tout le chargement et toute la partie, jusqu'à ce
  // que le hub redevienne visible (menu PS, fin de partie) : elle revient alors en fondu, pendant que la lave
  // redescend. Après une partie, elle ne revient que quand le processus principal dit « rideau levé »
  // (running.covered === false), pas dès que le hub a la main : il l'a parfois avant de savoir qu'il
  // est sous le rideau. (« Rideau levé » une seule fois : un hub qui reprend la main en douce pendant la partie,
  // derrière le jeu, ne fait pas revenir l'interface.)
  const [cardsOut, setCardsOut] = useState(false)
  const seenLifts = useRef(lifts)
  useEffect(() => {
    const lifted = lifts !== seenLifts.current
    seenLifts.current = lifts
    if (loadingNow) setCardsOut(true)
    else if (lifted) setCardsOut(false)
    else if (resuming) setCardsOut(true)
    else if (running.covered || (playingNow && !onScreen)) setCardsOut(true)
    else if (hubVisible && !running.running && running.covered === undefined) setCardsOut(false) // (sans partie)
  }, [loadingNow, resuming, hubVisible, onScreen, playingNow, lifts, running.covered, running.running])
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
   * Chaque ligne a sa version manette (`pad`) et clavier / souris (`keys`) ; la légende ne montre que l'une des deux.
   */
  const hubHints = (): ControlHint[] => {
    const close: ControlHint = { pad: 'face-right', keys: [t('Échap')], label: t('Retour') }
    if (detailsOpen && !fullDetails) {
      // Comme la vidéo d'exemple : Options de lancement · Fermer · Sélectionner
      return [
        { pad: 'face-left', keys: ['C'], label: t('Options de lancement') },
        { ...close, label: t('Fermer') },
        { pad: 'face-down', keys: [t('Entrée')], label: t('Sélectionner') }
      ]
    }
    if (detailsOpen) {
      return [
        { pad: 'dpad', keys: ['↑↓←→'], label: t('Parcourir') },
        { pad: 'face-down', keys: [t('Entrée')], label: t('Valider') },
        { ...close, label: t('Fermer') }
      ]
    }
    const play: ControlHint | null = selectedGame
      ? {
          pad: 'menu',
          label: isPlaying(selectedGame) ? t('Reprendre') : playButtonLabel(selectedGame, downloads[selectedGame.id])
        }
      : null
    if (view === 'library') {
      if (pageZone === 'toolbar') {
        return [
          { pad: 'dpad-h', keys: ['←→'], label: t('Choisir') },
          { pad: 'face-down', keys: [t('Entrée')], label: t('Changer') },
          { pad: 'dpad-down', keys: ['↓'], label: t('Jeux') },
          close
        ]
      }
      return [
        play,
        { pad: 'stick-left-click', keys: [t('Ctrl+F')], label: t('Rechercher') },
        { pad: 'lb-rb', keys: [t('Tab')], label: t('Bibliothèques') },
        close,
        { pad: 'face-down', keys: [t('Entrée')], label: t('Sélectionner') }
      ].filter((hint): hint is ControlHint => !!hint)
    }
    // (DA Pop : pas de sections sous la rangée, mais une barre d'icônes : on l'appelle « Menu »)
    const below = variant === 'pop' ? t('Menu') : t('Sections')
    if (zone === 'top') {
      return [
        { pad: 'dpad-h', keys: ['←→'], label: t('Choisir') },
        { pad: 'dpad-down', keys: ['↓'], label: t('Jeux récents') },
        { pad: 'face-down', keys: [t('Entrée')], label: t('Sélectionner') }
      ]
    }
    if (zone === 'actions') {
      return [
        { pad: 'dpad-up', keys: ['↑'], label: t('Jeux récents') },
        { pad: 'dpad-down', keys: ['↓'], label: below },
        { pad: 'face-down', keys: [t('Entrée')], label: actionIndex === 0 ? (play?.label ?? t('Jouer')) : t('Fiche du jeu') }
      ]
    }
    if (zone === 'sections') {
      const hints: (ControlHint | false)[] = [
        variant !== 'pop' && { pad: 'lb-rb', keys: [t('Tab')], label: t('Sections') },
        { pad: 'dpad-up', keys: ['↑'], label: t('Jeux récents') },
        { pad: 'face-down', keys: [t('Entrée')], label: t('Sélectionner') }
      ]
      return hints.filter((hint): hint is ControlHint => !!hint)
    }
    if (!selectedGame) {
      const hints: (ControlHint | false)[] = [
        onAllGamesSlot && { pad: 'face-down', keys: [t('Entrée')], label: t('Tous les jeux') },
        { pad: 'dpad-down', keys: ['↓'], label: below }
      ]
      return hints.filter((hint): hint is ControlHint => !!hint)
    }
    return [
      play,
      { pad: 'stick-left-click', keys: [t('Ctrl+F')], label: t('Rechercher') },
      playingNow
        ? { ...close, label: t('Retour au jeu') }
        : { pad: 'dpad-down', keys: ['↓'], label: variant === 'cinema' ? t('Jouer') : below },
      { pad: 'face-down', keys: [t('Entrée')], label: t('Sélectionner') }
    ].filter((hint): hint is ControlHint => !!hint)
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

  // Petit "clic" à chaque déplacement du cadre (jaquette, tuile, onglet)
  const cursor = `${view}|${zone}|${rowIndex}|${sectionIndex}|${tileIndex}|${pageZone}|${pageIndex}|${toolbarIndex}|${libraryId}|${topIndex}|${actionIndex}`
  const previousCursor = useRef(cursor)
  useEffect(() => {
    if (previousCursor.current === cursor) return
    previousCursor.current = cursor
    // (les DA Cinéma et Pop ont leurs propres sons, juste en dessous)
    if (!scroll.scrollSound || hubSounds) return
    playTick(scroll.scrollSoundVolume / 10)
  }, [cursor, scroll.scrollSound, scroll.scrollSoundVolume, hubSounds])

  // Les sons des DA Cinéma et Pop : se déplacer, changer d'étage, ouvrir, fermer, lancer (home/hubSounds.ts).
  // Ils suivent le même réglage que le clic de défilement (Paramètres → Général → Son).
  useHubSounds(hubSounds, volume, {
    cursor,
    zone: view === 'home' ? zone : 'page',
    level: modal ? 4 : fullDetails ? 3 : detailsOpen ? 2 : view === 'library' ? 1 : 0,
    launching: igniting
  })

  // DA Cinéma : la nappe d'ambiance, seulement quand on est vraiment sur le hub, au calme (cinema/ambience.ts).
  // Coupée pendant un jeu, hub caché, écran d'ouverture, fiche complète (bande-annonce) et Musique et vocal.
  const ambienceOn =
    variant === 'cinema' &&
    look.homeAmbience &&
    hubVisible &&
    intro === 'done' &&
    !running.running &&
    !fullDetails &&
    !launcherPanel &&
    modal?.kind !== 'media'
  useEffect(() => {
    setAmbience(ambienceOn, scroll.scrollSoundVolume / 10)
  }, [ambienceOn, scroll.scrollSoundVolume])
  useEffect(() => () => setAmbience(false), [])

  // Si une liste rétrécit (suppression, filtre), on garde un choix valide
  useEffect(() => {
    if (rowIndex > rowCount - 1) setRowIndex(Math.max(0, rowCount - 1))
  }, [rowCount, rowIndex])
  useEffect(() => {
    if (pageIndex > pageGames.length - 1) setPageIndex(Math.max(0, pageGames.length - 1))
  }, [pageGames.length, pageIndex])
  useEffect(() => {
    const count = section?.tiles.length ?? 0
    if (tileIndex > count - 1) setTileIndex(Math.max(0, count - 1))
  }, [section, tileIndex])
  useEffect(() => {
    if (sectionIndex > sections.length - 1) setSectionIndex(0)
  }, [sections.length, sectionIndex])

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

  return (
    <div
      className={`app home-app da-${variant}${detailsOpen ? ' card-open' : ''}`}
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
      {/* Le fond (pas de lampe à lave dans ces DA) : un dégradé aux couleurs de la palette ; DA Cinéma : sombre,
          avec un faisceau de lumière (cinema.css) ; DA Pop : une couleur unie (pop.css) */}
      {variant === 'console' ? <ConsoleBackground /> : <div className={`${variant}-background`} aria-hidden="true" />}
      {/* La grande image du jeu choisi : sur la rangée seulement ; DA Cinéma : elle reste (assombrie) dans les
          sections ; DA Pop : jamais (fond uni) */}
      <HomeBackdrop
        hero={blurredMode ? (blurredHero ?? null) : showcase.hero}
        loading={
          blurredMode
            ? !blurredHero && !!recentGames[rowIndex]?.coverFile
            : !!recentGames[rowIndex] && showcase.gameId !== recentGames[rowIndex].id
        }
        show={
          variant !== 'pop' &&
          !(variant === 'cinema' && daLook.background === 'dark') &&
          view === 'home' &&
          (zone !== 'sections' || variant === 'cinema') &&
          !detailsOpen &&
          !!recentGames[rowIndex]
        }
      />
      {/* DA Cinéma : les poussières de lumière, par-dessus la grande image */}
      {variant === 'cinema' && <CinemaDust motion={look.backgroundMotion} />}
      {launchSteps.black && (
        <LaunchBlack durationMs={launchKind === 'resume' ? RESUME_TIMELINE.BLACK_MS : LAUNCH_TIMELINE.BLACK_MS} />
      )}
      <UpdateBanner />
      <FpsCounter />

      {view === 'home' ? (
        <HomeView
          games={recentGames}
          rowIndex={rowIndex}
          zone={zone}
          showcase={
            // (une mise à jour à faire, ou en route : elle ouvre la ligne d'infos du jeu)
            selectedUpdate ? { ...showcase, meta: `${updateFact(selectedUpdate)} · ${showcase.meta}` } : showcase
          }
          game={recentGames[rowIndex]}
          sections={sections}
          sectionIndex={Math.min(sectionIndex, sections.length - 1)}
          tileIndex={tileIndex}
          topIndex={topIndex}
          actionIndex={actionIndex}
          padUi={padUi}
          playingId={playingGame?.id ?? null}
          downloads={downloads}
          onPickGame={(index) => {
            setZone('row')
            if (index === rowIndex) setDetailsOpen(true)
            else setRowIndex(index)
          }}
          onPickSection={(index) => {
            scrollHome(true)
            setSectionIndex(index)
            setTileIndex(0)
          }}
          onPickTile={(index) => {
            setZone('sections')
            runTile(index)
          }}
          onScrollTo={scrollHome}
          onSearch={() => openSearch(false)}
          onSound={() => setModal({ kind: 'sound' })}
          onFullscreen={() => window.api.toggleFullscreen()}
          playLabel={
            selectedGame
              ? isPlaying(selectedGame)
                ? t('Reprendre')
                : playButtonLabel(selectedGame, downloads[selectedGame.id], openingId === selectedGame.id)
              : ''
          }
          onPlay={() => updateCard.play(selectedGame)}
          onDetails={openDetails}
          onOpenLibrary={() => openLibraryPage(variant === 'pop' ? allGamesIndex : libraryIndex)}
          onSettings={() => setModal({ kind: 'settings' })}
          edge={edge}
        />
      ) : (
        <LibraryPage
          libraryLabels={libraries.map((l) => l.def.label)}
          libraryIndex={libraryIndex}
          onLibrary={(index) => {
            showLibrary(index)
            setPageZone('grid')
          }}
          games={pageGames}
          choices={choices}
          onQuery={(query) => {
            setChoices((c) => ({ ...c, query }))
            setPageIndex(0)
          }}
          onToolbar={(item) => runToolbar(item, false)}
          focus={pageZone === 'grid' ? { zone: 'grid', index: pageIndex } : { zone: 'toolbar', index: toolbarIndex }}
          onPickGame={(index) => {
            setPageZone('grid')
            if (index === pageIndex) setDetailsOpen(true)
            else setPageIndex(index)
          }}
          playingId={playingGame?.id ?? null}
          downloads={downloads}
          padUi={padUi}
          gridRef={gridRef}
          searchRef={searchRef}
        />
      )}

      {/* Légende des contrôles, dans le coin en bas à droite (seulement ceux de la manette OU du clavier) */}
      {!modal && !launcherPanel && !updateCard.listens && <ControlHints hints={hubHints()} />}

      {/* Fiche du jeu : une carte au milieu (comme la vidéo d'exemple) */}
      {detailsOpen && !fullDetails && selectedGame && (
        <GameCard
          game={selectedGame}
          playLabel={
            isPlaying(selectedGame)
              ? t('Reprendre')
              : playButtonLabel(selectedGame, downloads[selectedGame.id], openingId === selectedGame.id)
          }
          update={selectedUpdate ? updateFact(selectedUpdate) : null}
          navRef={detailsNavRef}
          onClose={() => setDetailsOpen(false)}
          onPlay={() => updateCard.play(selectedGame)}
          onEdit={() => setModal({ kind: 'edit', gameId: selectedGame.id })}
          onCover={() => setModal({ kind: 'cover', gameId: selectedGame.id })}
          onFull={() => setFullDetails(true)}
        />
      )}

      {/* Fiche complète (l'ancien panneau de détails) : le jeu à gauche, ses infos (succès, fiche Steam…) à droite */}
      {detailsOpen && fullDetails && selectedGame && (
        <GameDetails
          ref={detailsRef}
          game={selectedGame}
          otherCopies={otherCopies.get(selectedGame.id) ?? []}
          stats={[formatGameStats(selectedGame, allDownloads[selectedGame.id])]}
          playLabel={playButtonLabel(selectedGame, downloads[selectedGame.id], openingId === selectedGame.id)}
          opening={openingId === selectedGame.id}
          running={running.running}
          active={hubVisible && !cardsOut}
          navRef={detailsNavRef}
          onClose={() => setFullDetails(false)}
          onPlay={() => updateCard.play(selectedGame)}
          onEdit={() => setModal({ kind: 'edit', gameId: selectedGame.id })}
          onCover={() => setModal({ kind: 'cover', gameId: selectedGame.id })}
        />
      )}

      {/* Écran de lancement : l'animation de l'ouverture du hub (lancée avant React par intro/introBoot.ts) */}
      {intro !== 'done' && (
        <LaunchIntro ready={introReady} onLeave={() => setIntro('leaving')} onDone={() => setIntro('done')} />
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

      <HubNotices onGoTo={showGame} />

      {(social?.party || social?.invite) && (
        <VoiceBadge party={social.party} invite={social.invite} onOpen={() => openVolet(true)} />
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
      {modal?.kind === 'pc' && (
        <PcImport ref={modalRef} onClose={() => setModal(null)} onAdded={onImported} />
      )}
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
        <NewsPanel ref={modalRef} initialTab={modal.first?.tab} openFirst={modal.first} onClose={() => setModal(null)} actionRef={newsActionRef} />
      )}
      {modal?.kind === 'carnet' && (
        <CarnetPanel
          key={modal.open.game?.key ?? modal.open.tab ?? 'carnet'}
          ref={modalRef}
          games={games}
          open={modal.open}
          onClose={() => setModal(null)}
          actionRef={carnetActionRef}
          onGoToGame={(gameId) => {
            setModal(null)
            setDetailsOpen(false)
            if (!goToGame(gameId)) showToast(t("Ce jeu n'est dans aucune des bibliothèques affichées."))
          }}
          />
        )}
      {modal?.kind === 'shop' && (
        <ShopPanel
          ref={modalRef}
          openFirst={modal.first}
          library={games}
          onClose={() => setModal(null)}
          actionRef={shopActionRef}
          onMessage={(text) => showToast(text)}
        />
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
            showToast(tn(ids.length, '{n} jeu retiré de Gamer Room', '{n} jeux retirés de Gamer Room'))
          }}
        />
      )}

      {/* Clavier virtuel de la manette (au-dessus de tout, quand on remplit un champ de texte à la manette) */}
      <VirtualKeyboard />
    </div>
  )
}
