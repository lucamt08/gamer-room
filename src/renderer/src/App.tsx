// Composant principal : l'étagère + les fenêtres modales + la navigation.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Game, InstallProgress, RunningState, SgdbGame, Settings } from '@shared/types'
import { formatPlaytime, formatSize, playtimeFromSteam, totalPlaytimeSeconds } from '@shared/playtime'
import { DEFAULT_SCROLL_SETTINGS, type ScrollSettings } from '@shared/scroll'
import { storeName } from '@shared/launch'
import { LAUNCH_TIMELINE, RESUME_TIMELINE } from '@shared/launchTimeline'
import { gameOrigin, groupDuplicates, originLabel } from '@shared/duplicates'
import { DEFAULT_LIBRARIES, visibleLibraries } from '@shared/libraries'
import Shelf from './components/Shelf'
import GameEditor from './components/GameEditor'
import CoverPicker from './components/CoverPicker'
import SettingsPanel from './components/SettingsPanel'
import AudioPicker from './components/AudioPicker'
import UpdateBanner from './components/UpdateBanner'
import { usePaintAck } from './usePaintAck'
import PcImport from './components/PcImport'
import NewsPanel from './components/NewsPanel'
import MediaPanel from './components/MediaPanel'
import { useSocialState } from './social/useSocialState'
import { useInviteChime } from './party/chime'
import VoiceBadge from './components/VoiceBadge'
import GameDetails from './components/GameDetails'
import LibraryManager from './components/LibraryManager'
import FpsCounter from './components/FpsCounter'
import GridLetters, { gridLetter, LETTERS } from './components/GridLetters'
import LaunchIntro from './intro/LaunchIntro'
import LauncherPanel, { useLauncherPanel } from './components/LauncherPanel'
import TopBar, { TOP_BUTTONS, type TopButton } from './components/TopBar'
import CollectionScreen from './collection/CollectionScreen'
import QuickMenu, { type MenuItem } from './components/QuickMenu'
import ControlHints, { type ControlHint } from './components/ControlHints'
import PadGlyph from './components/PadGlyph'
import SearchPanel from './components/SearchPanel'
import VirtualKeyboard, { virtualKeyboardAction } from './components/VirtualKeyboard'
import { closeVirtualKeyboard, keyboardTarget } from './input/virtualKeyboard'
import type { NavAction } from './input/actions'
import { useKeyboard } from './input/useKeyboard'
import { useGamepad } from './input/useGamepad'
import { useInputMode } from './input/inputMode'
import { handleModalNav } from './input/focusNav'
import { cleanError } from './utils'
import { playTick } from './sound'
import { playBack, playConfirm, playDeny, playLaunch, playReturn, setUiSoundVolume } from './uiSounds'
import LavaBackground from './lava/LavaBackground'
import FilmGrain, { setFilmGrain } from './lava/FilmGrain'
import LaunchBlack, { useLaunchSteps, type LaunchKind } from './components/LaunchBlack'
import type { LavaMotion } from './lava/LavaRenderer'
import { applyPalette } from './theme/theme'

/**
 * Transforme la date du dernier lancement en texte lisible :
 * "Jamais joué", "Joué aujourd'hui", "Joué hier" ou "Joué il y a X jours".
 * On compte en jours "calendaires" (minuit à minuit), pas en tranches de 24 h.
 */
function formatLastPlayed(lastPlayedAt: string | null): string {
  if (!lastPlayedAt) return 'Jamais joué'
  const startOfDay = (date: Date): number => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const days = Math.round((startOfDay(new Date()) - startOfDay(new Date(lastPlayedAt))) / 86_400_000)
  if (days <= 0) return "Joué aujourd'hui"
  if (days === 1) return 'Joué hier'
  return `Joué il y a ${days} jours`
}

/**
 * Ligne affichée sous le nom du jeu sélectionné : temps de jeu total, dernière partie et taille.
 * Ex. "12 h 30 de jeu · Joué hier · 48,2 Go", "Jamais joué · ⬇ Non installé · ≈ 65 Go",
 * ou "98 h 32 de jeu · Installation… 42 %" pendant un téléchargement Steam.
 */
function formatGameStats(game: Game, installPercent: number | undefined): string {
  const parts: string[] = []
  const playtime = formatPlaytime(totalPlaytimeSeconds(game))
  if (playtime) parts.push(`${playtime} de jeu`)
  // Temps de départ saisi à la main mais jamais lancé : pas de "Jamais joué" à côté
  if (game.lastPlayedAt || !playtime) parts.push(formatLastPlayed(game.lastPlayedAt))
  const size = formatSize(game.sizeBytes)
  if (game.installed === false) {
    if (installPercent !== undefined) parts.push(`Installation… ${installPercent} %`)
    else parts.push(size ? `⬇ Non installé · ≈ ${size}` : '⬇ Non installé')
  } else if (size) {
    parts.push(size)
  }
  return parts.join(' · ')
}

/**
 * Texte du gros bouton : « Jouer », « Installer », ou « Installation… 42 % » pendant un téléchargement
 * Steam (un clic ouvre alors la page des téléchargements de Steam).
 */
function playButtonLabel(game: Game, installPercent: number | undefined): string {
  if (game.installed !== false) return 'Jouer'
  return installPercent !== undefined ? `Installation… ${installPercent} %` : 'Installer'
}

/** Temps laissé à l'étagère 3D pour dessiner ses jaquettes, sous l'écran de lancement (ms après le chargement des jeux). */
const SPLASH_TIME = 900

/**
 * Les boutons sous le jeu sélectionné, dans l'ordre (la manette s'y déplace avec gauche / droite).
 * « kill » (Forcer la fermeture) n'existe que pendant une partie (hub ouvert avec le bouton Xbox / PS).
 */
const FOOTER_BUTTONS = ['play', 'infos', 'edit', 'cover', 'kill'] as const
type FooterButton = (typeof FOOTER_BUTTONS)[number]

/** Quelle fenêtre modale est ouverte (au plus une à la fois). */
type ModalState =
  | null
  | { kind: 'edit'; gameId: string }
  | { kind: 'cover'; gameId: string; results?: SgdbGame[] }
  | { kind: 'settings' }
  | { kind: 'sound' } // « Sortie du son » (casque, enceintes…)
  | { kind: 'pc' }
  | { kind: 'media' } // « Musique et vocal » : Spotify, Deezer, Discord… (MediaPanel.tsx)
  | { kind: 'news' } // « Nouveautés » : promos, jeux gratuits, sorties, actus (NewsPanel.tsx)
  | { kind: 'collection' } // « Collection » : tous les jeux (PC + PlayStation) sur une étagère, espace à part (collection/)
  | { kind: 'manage'; initialChecked?: string[] } // « Gérer la bibliothèque » (suppression en masse)
  | { kind: 'search'; withKeyboard: boolean } // « Rechercher un jeu » (clavier virtuel tout de suite à la manette)

export default function App() {
  const [games, setGames] = useState<Game[]>([])
  const [selected, setSelected] = useState(0)
  const [modal, setModal] = useState<ModalState>(null)
  const [running, setRunning] = useState<RunningState>({ running: false, gameId: null })
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null)
  const [dragging, setDragging] = useState(false)
  // Téléchargements Steam en cours (id du jeu → pourcentage)
  const [installProgress, setInstallProgress] = useState<InstallProgress>({})
  // Réglages de défilement (molette, glisser, manette), mis à jour quand on enregistre les Paramètres
  const [scroll, setScroll] = useState<ScrollSettings>(DEFAULT_SCROLL_SETTINGS)
  // Bibliothèques cochées dans les Paramètres (onglets au-dessus de l'étagère), et celle affichée.
  // La bibliothèque affichée est retenue d'une fois sur l'autre (localStorage de l'interface).
  const [libraryIds, setLibraryIds] = useState<string[]>(DEFAULT_LIBRARIES)
  const [libraryId, setLibraryId] = useState<string>(() => localStorage.getItem('library') ?? 'all')
  // Fond lampe à lave : normal, ralenti ou fixe (Paramètres → Apparence)
  const [lavaMotion, setLavaMotion] = useState<LavaMotion>('normal')
  // Panneau où s'affiche la vraie fenêtre du launcher (connexion, installation) : voir LauncherPanel.tsx
  // (pendant son fondu de fermeture, il ne bloque déjà plus la navigation)
  const shownPanel = useLauncherPanel()
  const launcherPanel = shownPanel && !shownPanel.closing ? shownPanel.state : null

  // Panneau de détails ouvert (clic sur la boîte du centre, touche I, bouton View) : voir GameDetails.tsx
  const [detailsOpen, setDetailsOpen] = useState(false)
  // Bouton choisi au clavier sous le jeu (index dans FOOTER_BUTTONS), ou null = on est sur l'étagère
  const [footerFocus, setFooterFocus] = useState<number | null>(null)
  // Bouton « Menu » de la barre du haut choisi au clavier (0), ou null
  const [topFocus, setTopFocus] = useState<number | null>(null)
  // Menu rapide (bouton Menu ☰ de la manette ou de la barre du haut, QuickMenu.tsx) : ligne choisie, ou null = fermé.
  // -1 = ouvert à la souris, aucune ligne choisie
  const [menuFocus, setMenuFocus] = useState<number | null>(null)
  // À la manette, le hub cache ce qui est fait pour la souris (boutons du haut, boutons sous le jeu) : tout se fait
  // avec les boutons de la manette et le menu rapide. Les légendes ne montrent que la manette (input/inputMode.ts).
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
  // Pareil pour la fenêtre Musique et vocal (MediaPanel.tsx)
  const mediaActionRef = useRef<((action: NavAction) => boolean) | null>(null)
  // La Collection reçoit TOUTES les actions (son étagère, ses filtres, l'inspection : collection/CollectionScreen.tsx)
  const collectionActionRef = useRef<((action: NavAction) => boolean) | null>(null)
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
    const stopInstallProgress = window.api.onInstallProgress(setInstallProgress)
    // Téléchargements déjà en cours à l'ouverture (l'avancement n'est envoyé que quand il change)
    window.api.getInstallProgress().then(setInstallProgress)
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
      stopInstallProgress()
      stopRunning()
    }
  }, [])

  // Amis et partie vocale (main/social/) : la partie en cours s'affiche en haut à droite (VoiceBadge.tsx), et les
  // petits messages (« Luca a refusé l'invitation »…) dans le toast. Tout le reste se passe dans le menu sur le
  // côté (appui long sur le bouton Xbox / PS, ou « Partie vocale » du menu rapide : window.api.openPartyMenu).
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
    applyPalette(settings.palette)
    setLavaMotion(settings.backgroundMotion)
    setFilmGrain(settings.filmGrain)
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

  // --- Mur de jaquettes : ordre des cases (A → Z, sauf bibliothèques rangées autrement) et lettres ---
  /** gridOrder[case] = numéro du jeu sur l'étagère. */
  const gridOrder = useMemo(() => {
    const order = shelfGames.map((_, index) => index)
    if (library.def.keepOrder) return order
    const collator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true })
    return order.sort((a, b) => collator.compare(shelfGames[a].name, shelfGames[b].name))
  }, [shelfGames, library.def.keepOrder])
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
    setFooterFocus(null)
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
    window.api.resumeGame()
  }

  const launch = useCallback(
    async (game: Game | undefined) => {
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
          // Téléchargement déjà en cours (« Installation… 42 % ») : la page des téléchargements de Steam
          if (installProgress[game.id] !== undefined) await window.api.openDownloads()
          else await window.api.installGame(game.id)
          return
        }
        playLaunch()
        await window.api.launchGame(game.id)
      } catch (e) {
        playDeny()
        showToast(cleanError(e), true)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [running, otherCopies, installProgress]
  )

  /** Ajoute des jeux à partir de chemins de fichiers, puis cherche leurs jaquettes. */
  const addPaths = async (paths: string[]): Promise<void> => {
    for (const path of paths) {
      try {
        const game = await window.api.addGame(path)
        setGames((list) => [...list, game])
        setSelectId(game.id) // on sélectionne le nouveau jeu
        showToast(`${game.name} ajouté`)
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
        showToast('Astuce : ajoute ta clé SteamGridDB dans les Paramètres pour avoir les jaquettes.')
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
    showToast(`${added.length} jeu${added.length > 1 ? 'x' : ''} ajouté${added.length > 1 ? 's' : ''}`)
    for (const game of added) await findCover(game, added.length === 1)
  }

  /** Un bouton sous le jeu : clic à la souris, ou A / Entrée quand il est choisi à la manette / au clavier. */
  const runFooterButton = (button: FooterButton): void => {
    if (!selectedGame) return
    switch (button) {
      case 'play':
        launch(selectedGame)
        break
      case 'infos':
        setFooterFocus(null) // en refermant le panneau, on revient sur l'étagère
        setDetailsOpen(true)
        break
      case 'edit':
        setModal({ kind: 'edit', gameId: selectedGame.id })
        break
      case 'cover':
        setModal({ kind: 'cover', gameId: selectedGame.id })
        break
      case 'kill':
        if (playingNow) window.api.killGame()
        break
    }
  }

  // --- Barre du haut et recherche ---
  /** Ouvre « Rechercher un jeu ». `withKeyboard` : ouverte à la manette, le clavier virtuel s'affiche tout de suite. */
  const openSearch = (withKeyboard: boolean): void => setModal({ kind: 'search', withKeyboard })

  /** Un bouton de la barre du haut : clic à la souris, ou A / Entrée quand il est choisi. `viaPad` : à la manette. */
  const runTopButton = (button: TopButton, viaPad = false): void => {
    switch (button) {
      case 'search':
        openSearch(viaPad)
        break
      case 'add':
        pickAndAdd()
        break
      case 'pc':
        setModal({ kind: 'pc' })
        break
      case 'news':
        setModal({ kind: 'news' })
        break
      case 'collection':
        setModal({ kind: 'collection' })
        break
      case 'media':
        setModal({ kind: 'media' })
        break
      case 'friends':
        void window.api.openPartyMenu()
        break
      case 'grid':
        setGrid(!gridMode)
        break
      case 'manage':
        setModal({ kind: 'manage' })
        break
      case 'sound':
        setModal({ kind: 'sound' })
        break
      case 'settings':
        setModal({ kind: 'settings' })
        break
    }
  }

  // --- Menu rapide (bouton Menu ☰ de la manette) ---
  /** Ses lignes : les boutons de la barre du haut, et « Forcer la fermeture » pendant une partie. */
  const menuItems: MenuItem[] =
    running.running && running.phase === 'playing' ? [...TOP_BUTTONS, 'kill'] : [...TOP_BUTTONS]
  /** Une ligne du menu rapide choisie (A, Entrée ou clic) : le menu se ferme, et on fait comme le bouton du haut. */
  const runMenuItem = (item: MenuItem, viaPad = true): void => {
    setMenuFocus(null)
    if (item === 'kill') window.api.killGame()
    else runTopButton(item, viaPad)
  }

  /** Résultat de recherche choisi : on ferme la fenêtre et l'étagère va sur ce jeu (carrousel). */
  const pickFromSearch = (game: Game): void => {
    setModal(null)
    setTopFocus(null)
    setFooterFocus(null)
    setDetailsOpen(false)
    setGridMode(false)
    if (!goToGame(game.id)) showToast(`« ${game.name} » n'est dans aucune des bibliothèques affichées.`)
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
  const launchKind: LaunchKind = resuming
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
    if (loadingNow) return
    // 0 bis. Panneau du launcher ouvert : seul « retour » (Échap / B) compte, il referme le panneau
    if (launcherPanel) {
      if (action === 'back') window.api.closeLauncherPanel()
      return
    }
    // 0 ter. Clavier virtuel ouvert (champ de texte rempli à la manette) : c'est lui qui écoute
    if (keyboardTarget()) return virtualKeyboardAction(action, key)
    // Lettre tapée au clavier : utile seulement dans le mur de jaquettes (sinon la touche garde son effet)
    if (action === 'letter' && (modal || !gridMode)) return false


    // 1. Une modale est ouverte : la navigation se fait dedans
    if (modal) {
      // Collection : elle gère tout elle-même (B range la boîte inspectée avant de fermer l'écran)
      if (modal.kind === 'collection') {
        collectionActionRef.current?.(action)
        return
      }
      // Nouveautés : son lecteur d'articles prend d'abord les actions (haut / bas défilent, B revient à la liste)
      if (modal.kind === 'news' && newsActionRef.current?.(action)) return
      // Musique et vocal : B dans Radios / YouTube Music revient à l'accueil de la fenêtre (MediaPanel.tsx)
      if (modal.kind === 'media' && mediaActionRef.current?.(action)) return
      // Tab : champ suivant (effet normal). LB / RB, Page préc. / suiv. : onglet précédent / suivant (Paramètres)
      if ((action === 'prevLibrary' || action === 'nextLibrary') && key === 'Tab') return false
      if (action === 'search' || action === 'menu') return
      if (action === 'back') setModal(null)
      else handleModalNav(modalRef.current, action)
      return
    }

    // 1 bis. Menu rapide ouvert (QuickMenu.tsx) : haut / bas choisissent une ligne (on fait le tour), A la valide,
    //        B, gauche ou Menu le referment. Les autres boutons ne font rien tant qu'il est ouvert.
    if (menuFocus !== null) {
      const count = menuItems.length
      switch (action) {
        case 'up':
          setMenuFocus(menuFocus < 0 ? count - 1 : (menuFocus - 1 + count) % count)
          break
        case 'down':
          setMenuFocus((menuFocus + 1) % count)
          break
        case 'confirm':
          if (menuFocus >= 0) runMenuItem(menuItems[menuFocus], key === undefined)
          break
        case 'back':
        case 'left':
        case 'menu':
          setMenuFocus(null)
          break
      }
      return
    }

    // Bouton Menu ☰ : ouvre le menu rapide, sur sa première ligne (pas en mode sélection : il a sa propre barre).
    // Un ami nous invite en partie vocale (VoiceBadge.tsx) : il ouvre plutôt la partie vocale, pour répondre.
    if (action === 'menu') {
      if (social?.invite) {
        void window.api.openPartyMenu()
        return
      }
      if (!shelfChecked) {
        setTopFocus(null)
        setFooterFocus(null)
        setMenuFocus(0)
      }
      return
    }

    // À la manette (key absente), les boutons du haut et ceux sous le jeu sont cachés (padUi) : on n'y reste pas,
    // le bouton pressé agit comme sur l'étagère
    const fromPad = key === undefined
    if (fromPad && topFocus !== null) setTopFocus(null)
    if (fromPad && footerFocus !== null) setFooterFocus(null)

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

    // LT / touche Z : mur de jaquettes ↔ carrousel
    // (LT dézoome, RT rezoome ; la touche Z passe de l'un à l'autre)
    if (action === 'zoom' || action === 'zoomOut' || action === 'zoomIn') {
      setGrid(action === 'zoom' ? !gridMode : action === 'zoomOut')
      return
    }

    // Bouton « Menu » de la barre du haut, atteint au clavier avec « haut » depuis l'étagère
    if (topFocus !== null && !fromPad) {
      switch (action) {
        case 'left':
        case 'right':
          return
        case 'down':
        case 'back':
          setTopFocus(null) // retour à l'étagère
          return
        case 'up':
          return
        case 'confirm':
          setTopFocus(null)
          setMenuFocus(0)
          return
      }
      // Les autres boutons (Start, View, Y…) : on quitte la barre et ils font la même chose que sur l'étagère
      setTopFocus(null)
    }

    // Mur de jaquettes : flèches dans la grille, une lettre tapée (ou le stick droit) pour aller à cette lettre,
    // A / B / LT pour revenir au carrousel sur le jeu choisi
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
          // Première rangée : on monte sur le bouton « Menu » de la barre du haut (au clavier : à la manette, il est caché)
          if (!moveInGrid('up') && !fromPad) setTopFocus(0)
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
          launch(selectedGame)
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

    // 3. Rangée de boutons sous le jeu (Jouer · Infos · Modifier · Jaquette), atteinte au clavier avec « bas »
    if (footerFocus !== null && !fromPad) {
      switch (action) {
        case 'left':
          setFooterFocus(Math.max(0, footerFocus - 1))
          return
        case 'right':
          // « Forcer la fermeture » (dernier bouton) seulement pendant une partie
          setFooterFocus(Math.min(FOOTER_BUTTONS.length - (playingNow ? 1 : 2), footerFocus + 1))
          return
        case 'up':
        case 'back':
          setFooterFocus(null) // retour à l'étagère
          return
        case 'confirm':
          runFooterButton(FOOTER_BUTTONS[footerFocus])
          return
        case 'down':
          return
      }
      // Les autres boutons (Y, X, Start, RB…) font la même chose que sur l'étagère
    }

    // 4. Sinon, on navigue dans l'étagère
    const columns = Math.max(1, shelfGames.length) // l'étagère n'a qu'une rangée
    switch (action) {
      case 'left':
        setSelected((i) => Math.max(0, i - 1))
        break
      case 'right':
        setSelected((i) => Math.min(last, i + 1))
        break
      case 'up':
        // L'étagère n'a qu'une rangée : on monte dans la barre du haut, sur le bouton « Menu »
        // (au clavier seulement : à la manette, la barre est cachée, tout est dans le menu rapide)
        if (!fromPad) setTopFocus(0)
        break
      case 'down':
        // Pas de rangée en dessous (l'étagère n'en a qu'une) : on descend sur les boutons, sur « Infos »
        if (selected + columns <= last) setSelected(selected + columns)
        else if (selectedGame && !fromPad) setFooterFocus(FOOTER_BUTTONS.indexOf('infos'))
        break
      case 'confirm':
        launch(selectedGame)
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
        if (selectedGame) runFooterButton('infos')
        break
      case 'back':
        // Hub ouvert en pleine partie : B ramène au jeu
        if (playingNow) resumeFromHub()
        break
    }
  }

  // Sons d'ouverture / de fermeture : une fenêtre (modale), la fiche d'un jeu ou le menu rapide qui s'ouvre =
  // « valider » ; qui se ferme = « retour ». Si l'un s'ouvre pendant que l'autre se ferme (le menu rapide qui
  // ouvre les Paramètres), un seul son : « valider ».
  const layers = [!!modal, detailsOpen, menuFocus !== null]
  const lastLayers = useRef(layers)
  useEffect(() => {
    const before = lastLayers.current
    lastLayers.current = layers
    if (layers.some((open, i) => open && !before[i])) playConfirm()
    else if (layers.some((open, i) => !open && before[i])) playBack()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!modal, detailsOpen, menuFocus !== null])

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
  useEffect(() => {
    if (!playingNow || !hubVisible) return
    if (running.gameId) goToGame(running.gameId)
    setDetailsOpen(false)
    setGridMode(false)
    setFooterFocus(FOOTER_BUTTONS.indexOf('play'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playingNow, hubVisible])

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
  const lastCovered = useRef(running.covered)
  useEffect(() => {
    const lifted = lastCovered.current === true && running.covered === false
    lastCovered.current = running.covered
    if (lifted) playReturn() // retour au hub après une partie : petit « ding » qui descend
    if (loadingNow) setCardsOut(true)
    else if (lifted) setCardsOut(false)
    else if (resuming) setCardsOut(true) // (« Reprendre » : le retour des cartes à l'envers, voir launchMirror)
    else if (running.covered || (playingNow && !hubVisible)) setCardsOut(true)
    else if (hubVisible && !running.running && running.covered === undefined) setCardsOut(false) // (sans partie)
  }, [loadingNow, resuming, hubVisible, playingNow, running.covered, running.running])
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
    const close: ControlHint = { pad: 'face-right', keys: ['Échap'], label: 'Retour' }
    const menu: ControlHint = { pad: 'menu', label: 'Menu' }
    if (shelfChecked) {
      return [
        { pad: 'face-down', keys: ['clic', 'Entrée'], label: 'Cocher' },
        { pad: 'face-up', keys: ['E'], label: 'Supprimer' },
        { ...close, label: 'Terminer' }
      ]
    }
    if (detailsOpen) {
      return [
        { pad: 'dpad', keys: ['↑↓←→'], label: 'Parcourir' },
        { pad: 'face-down', keys: ['Entrée'], label: 'Valider' },
        { ...close, label: 'Fermer' },
        menu
      ]
    }
    if (gridMode) {
      return [
        { pad: 'dpad', keys: ['↑↓←→'], label: 'Choisir' },
        showLetters && { pad: 'stick-right', keys: ['A…Z'], label: 'Lettre' },
        { pad: 'face-down', keys: ['Entrée', 'clic'], label: 'Ouvrir' },
        { pad: 'rt', keys: ['Z'], label: 'Carrousel' },
        menu
      ].filter((hint): hint is ControlHint => !!hint)
    }
    if (!selectedGame) return [menu, { pad: 'lb-rb', label: 'Bibliothèques' }]
    if (playingNow) {
      return [
        { pad: 'face-down', keys: ['Entrée'], label: isPlaying(selectedGame) ? 'Reprendre' : 'Jouer' },
        { pad: 'face-right', keys: ['Échap'], label: 'Retour au jeu' },
        menu
      ]
    }
    return [
      { pad: 'face-down', keys: ['Entrée'], label: playButtonLabel(selectedGame, undefined) },
      { pad: 'view', keys: ['I'], label: 'Infos' },
      { pad: 'face-up', keys: ['E'], label: 'Modifier' },
      { pad: 'face-left', keys: ['C'], label: 'Jaquette' },
      { pad: 'lt', keys: ['Z'], label: "Vue d'ensemble" },
      { keys: ['Ctrl+F'], label: 'Rechercher' },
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

  return (
    <div
      className="app"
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
        active={(hubVisible || lavaGrace || !!shownPanel) && (intro !== 'playing' || introReady) && modal?.kind !== 'collection' /* (éteinte
          pendant la Collection : un espace à part, sans lave. Allumée SOUS l'écran de
          lancement, dès que l'appli est prête : son démarrage, un peu lourd, se fait caché et pas pendant l'ouverture
          sur le hub. Et pendant le panneau des fenêtres : c'est la fenêtre de Steam… qui a la main, mais la lave se
          voit floutée derrière la vitrine) */}
        motion={lavaMotion}
        game={selectedGame}
        launching={igniting || !!running.covered /* (sous le rideau, le hub garde la lave du rideau, aux couleurs
          du jeu : elle se calme une fois le rideau levé, sous nos yeux, au lieu de changer de couleur d'un coup) */}
        disperse={launchSteps.disperse}
        disperseMs={launchKind === 'resume' ? RESUME_TIMELINE.DISPERSE_MS : LAUNCH_TIMELINE.DISPERSE_MS}
      />
      {/* Un grain très léger et des coins assombris, par-dessus la lave ET les cartes : la même « matière ».
          En option (Paramètres → Apparence) : il ne se voit que si la case est cochée (voir FilmGrain.tsx) */}
      <FilmGrain />
      {launchSteps.black && (
        <LaunchBlack durationMs={launchKind === 'resume' ? RESUME_TIMELINE.BLACK_MS : LAUNCH_TIMELINE.BLACK_MS} />
      )}
      <UpdateBanner />
      <FpsCounter />

      <TopBar count={shelfGames.length} focus={topFocus !== null} padUi={padUi} onOpenMenu={() => setMenuFocus(-1)} onToggleFullscreen={() => window.api.toggleFullscreen()} />

      {/* Les bibliothèques (Paramètres → Bibliothèques) : LB / RB à la manette, Tab / Maj+Tab, ou un clic.
          De chaque côté, le contrôle qui y mène (manette : le bouton du dessus allumé ; clavier : la touche) */}
      {libraries.length > 1 && (
        <nav className="library-tabs" aria-label="Bibliothèques">
          <span className="library-tabs-key">{padUi ? <PadGlyph name="lb" size={18} /> : <kbd>Maj+Tab</kbd>}</span>
          {libraries.map(({ def, content }, index) => (
            <button
              key={def.id}
              type="button"
              tabIndex={-1}
              className={`library-tab${index === libraryIndex ? ' library-tab-active' : ''}`}
              onClick={() => showLibrary(index)}
              title={def.description}
            >
              {def.label}
              <span className="library-tab-count">{content.visible.length}</span>
            </button>
          ))}
          <span className="library-tabs-key">{padUi ? <PadGlyph name="rb" size={18} /> : <kbd>Tab</kbd>}</span>
        </nav>
      )}

      <main className="shelf-scroll">
        <Shelf
          ref={shelfRef}
          games={shelfGames}
          libraryId={library.def.id}
          allGames={games}
          selectedIndex={selected}
          onSelect={setSelected}
          onOpen={(index) => {
            setSelected(index)
            setFooterFocus(null)
            setDetailsOpen(true)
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
            <div className="details-title">Mode sélection</div>
            <div className="hint">Choisis les jeux à supprimer</div>
          </div>
          <div className="details-actions">
            <span className="hint">
              {shelfChecked.size} sélectionné{shelfChecked.size > 1 ? 's' : ''}
            </span>
            <button className="btn" onClick={() => setShelfChecked(new Set())} disabled={shelfChecked.size === 0}>
              Tout désélectionner
            </button>
            <button className="btn btn-danger" onClick={reviewShelfSelection} disabled={shelfChecked.size === 0}>
              Supprimer…
            </button>
            <button className="btn" onClick={() => setShelfChecked(null)}>
              Terminer
            </button>
          </div>
        </footer>
      )}

      {selectedGame && !shelfChecked && (
        <footer className="details">
          <div>
            <div className="details-title">{selectedGame.name}</div>
            {/* D'où vient le jeu (Steam, Epic Games… ou jeu local sans launcher), et ses autres exemplaires */}
            <div className="details-origin">
              <span className={`origin-tag origin-${gameOrigin(selectedGame)}`}>{originLabel(selectedGame)}</span>
              {otherCopies.get(selectedGame.id) && (
                <span className="hint">
                  Aussi :{' '}
                  {otherCopies
                    .get(selectedGame.id)!
                    .map((copy) => originLabel(copy) + (copy.installed === false ? ' (non installé)' : ''))
                    .join(', ')}
                </span>
              )}
            </div>
            <div
              className="hint"
              title={playtimeFromSteam(selectedGame) ? 'Temps de jeu importé de Steam' : 'Temps de jeu compté par Gamer Room'}
            >
              {formatGameStats(selectedGame, installProgress[selectedGame.id])}
            </div>
          </div>
          {/* Boutons sous le jeu. À la manette / au clavier : « bas » pour y aller, gauche / droite, A pour valider */}
          <div className="details-actions">
            {/* Gros bouton « Jouer » (le seul moyen de lancer à la souris : plus de double-clic) */}
            <button
              className={`play-btn${footerFocus === 0 ? ' pad-focus' : ''}`}
              onClick={() => runFooterButton('play')}
              disabled={running.running && !isPlaying(selectedGame)}
            >
              <span className="play-btn-icon" aria-hidden="true">
                {selectedGame.installed === false && !isPlaying(selectedGame) ? '⬇' : '▶'}
              </span>
              {isPlaying(selectedGame)
                ? 'Reprendre le jeu'
                : playButtonLabel(selectedGame, installProgress[selectedGame.id])}
            </button>
            {/* (à la manette, ces boutons s'effacent : Infos, Modifier et Jaquette ont chacun leur bouton, voir
                la légende dans le coin) */}
            <div className={`details-more${padUi ? ' details-more-hidden' : ''}`}>
              <button className={`btn${footerFocus === 1 ? ' pad-focus' : ''}`} onClick={() => runFooterButton('infos')}>
                ⓘ Infos
              </button>
              <button className={`btn${footerFocus === 2 ? ' pad-focus' : ''}`} onClick={() => runFooterButton('edit')}>
                Modifier
              </button>
              <button className={`btn${footerFocus === 3 ? ' pad-focus' : ''}`} onClick={() => runFooterButton('cover')}>
                Jaquette
              </button>
            </div>
          </div>
          {/* En pleine partie : rappel du jeu en cours, et fermeture forcée à la souris (à la manette : menu rapide) */}
          {playingNow && (
            <div className="details-help">
              Jeu en cours
              {!padUi && (
                <>
                  {' · '}
                  <button
                    className={`btn btn-ghost btn-danger${footerFocus === FOOTER_BUTTONS.indexOf('kill') ? ' pad-focus' : ''}`}
                    onClick={() => runFooterButton('kill')}
                  >
                    Forcer la fermeture
                  </button>
                </>
              )}
            </div>
          )}
        </footer>
      )}

      {/* Légende des contrôles, dans le coin en bas à droite (seulement ceux de la manette OU du clavier) */}
      {!modal && menuFocus === null && !launcherPanel && <ControlHints hints={hubHints()} />}

      {/* Menu rapide (bouton Menu ☰ de la manette) */}
      <QuickMenu
        items={menuItems}
        focus={menuFocus}
        gridMode={gridMode}
        onRun={(item) => runMenuItem(item, false)}
        onClose={() => setMenuFocus(null)}
      />

      {/* Panneau de détails : le jeu à gauche, ses infos (succès, fiche Steam…) à droite */}
      {detailsOpen && selectedGame && (
        <GameDetails
          ref={detailsRef}
          game={selectedGame}
          otherCopies={otherCopies.get(selectedGame.id) ?? []}
          stats={formatGameStats(selectedGame, installProgress[selectedGame.id])}
          playLabel={playButtonLabel(selectedGame, installProgress[selectedGame.id])}
          running={running.running}
          active={hubVisible && !cardsOut}
          navRef={detailsNavRef}
          onClose={() => setDetailsOpen(false)}
          onPlay={() => launch(selectedGame)}
          onEdit={() => setModal({ kind: 'edit', gameId: selectedGame.id })}
          onCover={() => setModal({ kind: 'cover', gameId: selectedGame.id })}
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


      {shownPanel && <LauncherPanel state={shownPanel.state} closing={shownPanel.closing} />}

      {dragging && <div className="drop-overlay">Dépose ton .exe ou raccourci ici</div>}

      {toast && <div className={`toast${toast.error ? ' toast-error' : ''}`}>{toast.text}</div>}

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
            if (game) replaceGame(game)
            setModal(null)
          }}
        />
      )}
      {modal?.kind === 'settings' && <SettingsPanel ref={modalRef} onClose={() => setModal(null)} onSaved={applySettings} />}
      {modal?.kind === 'sound' && (
        <AudioPicker
          ref={modalRef}
          onClose={() => setModal(null)}
          onChanged={(device) => showToast(`Le son sort maintenant par : ${device.name}`)}
        />
      )}
      {modal?.kind === 'pc' && <PcImport ref={modalRef} onClose={() => setModal(null)} onAdded={onImported} />}
      {modal?.kind === 'media' && (
        <MediaPanel
          ref={modalRef}
          onClose={() => setModal(null)}
          onMessage={(text) => showToast(text)}
          actionRef={mediaActionRef}
        />
      )}
      {modal?.kind === 'collection' && (
        <CollectionScreen
          games={games}
          onGameChanged={replaceGame}
          actionRef={collectionActionRef}
          onClose={() => setModal(null)}
          onOpenSettings={() => setModal({ kind: 'settings' })}
        />
      )}
      {modal?.kind === 'news' &&<NewsPanel ref={modalRef} onClose={() => setModal(null)} actionRef={newsActionRef} />}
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
            launch(game)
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
            showToast(`${ids.length} jeu${ids.length > 1 ? 'x' : ''} retiré${ids.length > 1 ? 's' : ''} de Gamer Room`)
          }}
          onPickOnShelf={() => {
            setModal(null)
            setDetailsOpen(false)
            setFooterFocus(null)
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
