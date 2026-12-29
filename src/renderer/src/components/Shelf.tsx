// Le carrousel : une rangée de boîtes de jeux, le jeu sélectionné au centre et de face,
// les autres rangés de chaque côté, posés sur un sol brillant qui les reflète.
// Les boîtes sont dessinées en 3D par la carte graphique (WebGL) : voir shelf3d/ShelfScene.ts.
// Navigation : flèches / manette (gérées dans App.tsx), molette de la souris (voir input/useWheelScroll.ts)
// ou glisser à la souris (voir input/useDragScroll.ts). Un clic sur une boîte de côté la met au centre ;
// un clic sur la boîte du centre ouvre ses détails (GameDetails.tsx).
// On lance un jeu avec le bouton « Jouer » (dans App.tsx).
import { forwardRef, useEffect, useLayoutEffect, useRef, useState, type WheelEvent } from 'react'
import LaunchFlyAway, { type FlyingCard } from './LaunchFlyAway'
import type { Game } from '@shared/types'
import { t } from '@shared/i18n'
import type { ScrollSettings } from '@shared/scroll'
import { useWheelScroll, WHEEL_LEVELS } from '../input/useWheelScroll'
import { useDragScroll } from '../input/useDragScroll'
import {
  DRAG_COAST_TIME,
  DRAG_FLICK_SPEED,
  useMomentum,
  WHEEL_COAST_TIME,
  WHEEL_FLICK_NOTCHES,
  WHEEL_FLICK_SPEED
} from '../input/useMomentum'
import { FOCUS_SCALE, ShelfScene } from '../shelf3d/ShelfScene'
import { isFreePlace, shareHeight, TODAY_PLACEMENT, type Placement } from '../shelf3d/carouselLayout'
import { foldToPile } from '../shelf3d/pile'
import { registerStageRect } from '../shelf3d/stageRect'
import { handoffShelf } from '../shelf3d/handoffMeasure'
import { registerHandoffShelf } from './coverHandoff'
import { registerShelfDrawn } from '../hubZoom/hubResized'
import { registerFilmShelf } from '../film/box'
import { registerCardProvider, registerCardRectProvider } from '../lava/lavaSync'
import { currentPalette, onPaletteChange } from '../theme/theme'
import type { Downloads } from '@shared/downloads'
import { hexToRgb, type Palette } from '@shared/palettes'
import { useLanguage } from '../i18n/language'
import { rich } from '../i18n/rich'

/** Place (px) laissée au canvas AU-DESSUS de l'étagère pour la lueur et l'ombre de la carte du centre (en fondu). */
const TOP_ROOM = 100

interface Props {
  games: Game[]
  /** La bibliothèque affichée (voir shared/libraries.ts) : quand elle change, l'étagère saute au jeu choisi. */
  libraryId: string
  /** Tous les jeux, toutes bibliothèques confondues : leurs boîtes sont préparées à l'avance. */
  allGames: Game[]
  selectedIndex: number
  onSelect: (index: number) => void
  /** Clic sur la boîte du centre : comme Entrée (dans l'accueil principal, l'avant-lancement, App.tsx). */
  onOpen: (index: number) => void
  /** Bibliothèque vide : chercher les jeux de ce PC. */
  onFindGames: () => void
  /** Glisser vers le HAUT (souris enfoncée) : on « tire » les étages du hub, sous le carrousel (input/useDragScroll.ts). */
  onSwipeUp?: () => void
  /** Réglages de la molette et du glisser (venant des Paramètres). */
  scroll: ScrollSettings
  /**
   * Mode sélection (suppression en masse, voir App.tsx) : les jeux cochés.
   * Absent = mode normal. En mode sélection, un clic sur une boîte la coche / décoche (et la met au centre).
   */
  checkedIds?: Set<string>
  /** Mode sélection : clic sur une boîte. */
  onToggle?: (index: number) => void
  /** Mur de jaquettes affiché (vue d'ensemble, voir ShelfScene.setGridMode) ? */
  grid: boolean
  /** Ordre des jeux dans le mur : gridOrder[case] = numéro du jeu (ex. A → Z). */
  gridOrder: number[]
  /** Mur : clic sur une boîte (on revient au carrousel sur ce jeu). */
  onGridPick: (index: number) => void
  /** Ctrl + molette : true = passer au mur (dézoomer), false = revenir au carrousel. */
  onZoom: (out: boolean) => void
  /** Un jeu se lance (ou reprend) : les autres cartes sortent de l'écran, celle du jeu va sur la gauche (ShelfScene.setLaunching). */
  launching: boolean
  /** « Reprendre le jeu » : les cartes partent avec l'animation du retour jouée à l'envers (ShelfScene.setLaunching). */
  launchMirror?: boolean
  /** Fin de l'animation de lancement : la carte du jeu s'envole vers le haut (LaunchFlyAway). */
  cardExit?: 'fly' | null
  /** Nombre de colonnes du mur, à chaque changement de taille de la fenêtre. */
  onGridColumns: (columns: number) => void
  /** Change à la sortie de l'écran de lancement (LaunchIntro.tsx) : les cartes rejouent leur apparition. */
  entrance?: number
  /** On est descendu dans le menu sous le hub (floors/) : il est replié en une petite pile de jaquettes, en haut à
   *  gauche (ShelfScene.setDimmed, shelf3d/pile.ts). */
  dimmed?: boolean
  /** Téléchargements en cours : la jaquette d'un jeu qui s'installe se remplit (ShelfScene.setDownloads). */
  downloads: Downloads
  /** Avant-lancement (A sur le carrousel) : la carte du jeu se décale à gauche, les autres s'écartent (ShelfScene.setStaged). */
  staged?: boolean
  /**
   * Style (3D / à plat) et place du carrousel (Paramètres › Allure, shelf3d/carouselLayout.ts). Au milieu, en grand :
   * le dessin occupe la zone des cartes, comme au début ; les autres places : tout l'écran (carouselPlaces.css).
   */
  placement?: Placement
  /** Le dessin couvre tout l'écran, même carrousel au milieu : les animations de lancement y font voyager la boîte (film/). */
  wholeScreen?: boolean
}

/**
 * Bas de la barre du haut et des onglets des bibliothèques (px, depuis le haut de la fenêtre) : le carrousel d'une
 * place du haut, et le mur de jaquettes d'une place libre, commencent dessous. (Mesuré sans les transformations CSS
 * du hub : fenêtre ouverte, étages.)
 */
function topInset(): number {
  const bars = ['.library-tabs', '.topbar']
    .map((selector) => document.querySelector<HTMLElement>(selector))
    .filter((el): el is HTMLElement => !!el)
  return Math.max(0, ...bars.map((el) => el.offsetTop + el.offsetHeight))
}

const Shelf = forwardRef<HTMLDivElement, Props>(function Shelf(
  {
    games,
    libraryId,
    allGames,
    selectedIndex,
    onSelect,
    onOpen,
    onFindGames,
    onSwipeUp,
    scroll,
    checkedIds,
    onToggle,
    grid,
    gridOrder,
    onGridPick,
    onZoom,
    launching,
    launchMirror = false,
    cardExit = null,
    onGridColumns,
    entrance,
    dimmed = false,
    downloads,
    staged = false,
    placement = TODAY_PLACEMENT,
    wholeScreen = false
  },
  ref
) {
  // Jeu visé par la molette / le glisser. On le garde à part car plusieurs mouvements
  // peuvent arriver avant que l'interface ait eu le temps de se redessiner.
  const target = useRef(selectedIndex)
  /** Derniers jeux demandés par l'étagère elle-même (molette, glisser, élan), pour les reconnaître. */
  const requested = useRef<number[]>([selectedIndex])
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  // Élément invisible qui donne la largeur d'une boîte (variable CSS --box-width, qui dépend de la fenêtre)
  const probe = useRef<HTMLDivElement>(null)
  const scene = useRef<ShelfScene | null>(null)
  const empty = games.length === 0
  // (gardé dans une ref : la fonction de redimensionnement ci-dessous est créée une seule fois)
  const columnsChanged = useRef(onGridColumns)
  columnsChanged.current = onGridColumns
  // (style et place du carrousel, lus par la mise à la taille ci-dessous)
  const placementRef = useRef(placement)
  placementRef.current = placement
  // (carrousel au milieu : le canvas couvre tout l'écran. Le mur, lui, garde sa zone.)
  const whole = wholeScreen && !grid
  const wholeRef = useRef(whole)
  wholeRef.current = whole
  const resizeRef = useRef<() => void>(() => {})
  /** Dit à la zone de l'étagère où et de combien se replier (pile.ts), d'après la place du carrousel. */
  const placePile = (): void => {
    const shelf = stage.current?.closest<HTMLElement>('.shelf-scroll')
    const card = scene.current?.restCard()
    if (shelf && canvas.current && card) foldToPile(shelf, canvas.current, card)
  }

  /**
   * Bas des onglets, et hauteur de la carte du jeu choisi (places libres). La page l'apprend aussi : les infos du jeu se posent à
   * côté de la carte, et leur logo prend la hauteur qui reste (carouselPlaces.css).
   */
  const layOut = (): { inset: number; card: number } => {
    const [area, where, inset] = [stage.current, placementRef.current, topInset()]
    if (!area || !isFreePlace(where)) return { inset, card: 0 }
    const { card, logo } = shareHeight(where, { width: area.clientWidth, height: Math.max(1, area.clientHeight), top: inset })
    const page = area.closest<HTMLElement>('.app')
    page?.style.setProperty('--free-card-h', `${card.toFixed(2)}px`)
    page?.style.setProperty('--logo-room', `${logo.toFixed(2)}px`)
    return { inset, card }
  }

  // Création de la scène 3D, et mise à la bonne taille quand la fenêtre change
  useEffect(() => {
    if (empty || !canvas.current || !stage.current || !probe.current) return
    const shelf = new ShelfScene(canvas.current)
    scene.current = shelf
    // Les ombres ne sont pas noires : c'est la couleur la plus froide de la palette, très assombrie (les cartes flottent
    // dans la lampe, leur ombre garde un peu de sa couleur).
    const applyColors = (palette: Palette): void => {
      const [r, g, b] = hexToRgb(palette.lava[0])
      shelf.setShadowColor([Math.round(r * 0.16), Math.round(g * 0.16), Math.round(b * 0.16)])
    }
    applyColors(currentPalette())
    const stopPalette = onPaletteChange(applyColors)
    /** La taille du canvas à l'écran. */
    const cover = (height: number): void => {
      // (animations de lancement : un point du dessin = un pixel de l'écran, même réglé à 150 ou 175 %. Sinon le dessin est
      // étiré d'un rien, un peu flou, et la photo de la boîte, dans le rideau, n'est pas exactement au même endroit.)
      const ratio = Math.min(window.devicePixelRatio, 2)
      const dots = (size: number): number => (wholeRef.current ? Math.floor(size * ratio) / ratio : size)
      canvas.current!.style.height = `${dots(height)}px`
      canvas.current!.style.width = wholeRef.current ? `${dots(stage.current!.clientWidth)}px` : ''
    }
    const resize = (): void => {
      const boxWidth = probe.current?.offsetWidth ?? 200
      const boxHeight = boxWidth * 1.5
      const stageHeight = boxHeight * FOCUS_SCALE + 24 // (comme --stage-height dans styles.css)
      const { inset, card } = layOut()
      shelf.setPlacement(placementRef.current, inset, card)
      if (isFreePlace(placementRef.current)) {
        // Autre place que celle du début : le canvas couvre tout l'écran (la zone des cartes aussi, carouselPlaces.css),
        // et les cartes sont posées par carouselLayout.ts. Le mur de jaquettes commence sous les onglets.
        const height = Math.max(1, stage.current!.clientHeight)
        cover(height)
        canvas.current!.style.top = '0px'
        canvas.current!.style.removeProperty('--fade-from')
        shelf.setSize(stage.current!.clientWidth, height, stageHeight, boxWidth, inset + 12, true)
      } else {
        // Le canvas dépasse sous l'étagère (place pour l'ombre), et AU-DESSUS (TOP_ROOM) : sinon la lueur et l'ombre
        // de la carte du centre étaient coupées net en haut, une ligne droite bien visible sur la lave
        let height = TOP_ROOM + stageHeight + boxHeight * 0.6
        let above = TOP_ROOM
        if (wholeRef.current) {
          // (animations de lancement : la boîte voyage dans tout l'écran, film/. Rien ne change de place pour autant.)
          above = 0
          for (let node: HTMLElement | null = stage.current; node; node = node.offsetParent as HTMLElement | null) above += node.offsetTop
          height = window.innerHeight
        }
        cover(height)
        canvas.current!.style.top = `${-above}px`
        if (wholeRef.current) {
          // (`offsetTop` est arrondi : sur un écran réglé à 125 ou 150 %, la boîte serait à un pixel de sa photo dans le rideau)
          const { top } = canvas.current!.getBoundingClientRect()
          canvas.current!.style.top = `${-above - (Math.abs(top) < 2 ? top : top - Math.round(top))}px`
        }
        canvas.current!.style.setProperty('--fade-from', `${above - TOP_ROOM}px`)
        shelf.setSize(stage.current!.clientWidth, height, stageHeight, boxWidth, above)
      }
      columnsChanged.current(shelf.gridColumns)
      placePile()
    }
    resizeRef.current = resize
    resize()
    // L'avant-lancement pose les infos du jeu juste à côté de la carte (LaunchStage.tsx)
    const stopStage = registerStageRect(() => shelf.stageTargetRect())
    // Au lancement, le rideau reçoit la carte du jeu telle qu'elle est dessinée ici (lava/lavaSync.ts)
    const stopCard = registerCardProvider(() => shelf.selectedCard())
    const stopRect = registerCardRectProvider(() => shelf.selectedRect())
    // La boîte du centre devient la jaquette de la fiche du jeu, et inversement (coverHandoff.ts)
    const stopHandoff = registerHandoffShelf(handoffShelf(shelf, canvas.current))
    // Passage en plein écran : la photo du hub attend que l'étagère soit dessinée (hubZoom/hubResized.ts)
    const stopDrawn = registerShelfDrawn(() => shelf.isDrawn(), () => shelf.cardMark())
    // Animations de lancement : elles posent elles-mêmes les cartes (film/)
    const stopFilm = registerFilmShelf(shelf)
    const observer = new ResizeObserver((changed) => {
      if (wholeRef.current || changed.some((one) => one.target === stage.current)) resize()
    })
    observer.observe(stage.current)
    // (animations de lancement : une fenêtre plus haute peut déplacer la zone des cartes sans changer sa taille)
    observer.observe(stage.current.parentElement!)
    return () => {
      stopPalette()
      stopStage()
      stopCard()
      stopRect()
      stopHandoff()
      stopDrawn()
      stopFilm()
      observer.disconnect()
      shelf.dispose()
      scene.current = null
    }
  }, [empty])

  // Autre style ou autre place (Paramètres › Allure) : la scène se remet à la bonne taille et pose ses cartes. (Avant que l'écran
  // se redessine : les infos et les cartes changent de place à la même image. À l'ouverture, la scène n'est pas encore là : les
  // infos, elles, sont déjà à leur place.)
  useLayoutEffect(() => {
    if (scene.current) resizeRef.current()
    else layOut()
  }, [placement.style, placement.place, whole, empty])

  // Hub au premier plan ? Sinon (derrière un jeu pendant la partie, autre fenêtre devant), la scène arrête
  // de se dessiner : elle ne prend plus rien à la carte graphique (voir ShelfScene.setActive)
  useEffect(() => {
    if (empty) return
    const update = (): void => scene.current?.setActive(document.visibilityState === 'visible' && document.hasFocus())
    update()
    document.addEventListener('visibilitychange', update)
    window.addEventListener('focus', update)
    window.addEventListener('blur', update)
    return () => {
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener('focus', update)
      window.removeEventListener('blur', update)
    }
  }, [empty])

  // Sélection puis jeux transmis à la scène (après sa création ci-dessus, grâce à l'ordre des effets)
  useEffect(() => {
    // La sélection a changé autrement (clavier, manette…) : on arrête une éventuelle glissade.
    // (React peut afficher un jeu demandé par l'étagère avec un peu de retard : ceux-là ne comptent pas)
    if (!requested.current.includes(selectedIndex)) momentum.stop()
    target.current = selectedIndex
    scene.current?.setSelected(selectedIndex)
  }, [selectedIndex, empty])

  // Lancement d'un jeu : les autres cartes s'en vont, celle du jeu se place pour l'écran de chargement
  useEffect(() => {
    // (avant-lancement encore ouvert au retour des cartes : la carte du jeu y revient, voir setLaunching)
    scene.current?.setLaunching(launching, launchMirror, staged)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launching, empty])

  // Menu sous le hub : les cartes se rangent en pile derrière celle du jeu choisi (ShelfScene.setDimmed). (Avant le
  // dessin de l'écran : la zone de l'étagère part à cette même image, floors.css.)
  useLayoutEffect(() => {
    if (dimmed) placePile()
    scene.current?.setDimmed(dimmed)
  }, [dimmed, empty])

  // Avant-lancement. (useLayoutEffect : la place de la carte est calculée AVANT que l'avant-lancement, rendu après
  // l'étagère dans App.tsx, ne la lise pour poser ses infos à côté)
  useLayoutEffect(() => {
    scene.current?.setStaged(staged)
  }, [staged, empty])

  // Sortie de l'écran de lancement : les cartes rejouent leur apparition en cascade
  useEffect(() => {
    if (entrance) scene.current?.playEntrance()
  }, [entrance])

  // Fin du lancement : la carte 3D est remplacée par son image, posée pile au même endroit, qui s'envole vers le haut
  const [flying, setFlying] = useState<(FlyingCard & { kind: 'fly' }) | null>(null)
  useEffect(() => {
    if (!cardExit) {
      setFlying(null)
      return
    }
    const rect = scene.current?.selectedRect()
    const card = scene.current?.selectedCard()
    if (rect && card) setFlying({ rect, image: card.image, kind: cardExit })
  }, [cardExit])
  useLayoutEffect(() => {
    scene.current?.setSelectedHidden(!!flying)
  }, [flying])

  // Mur de jaquettes : ordre des cases (avant les jeux : la scène en a besoin pour se placer), puis le mode
  useEffect(() => {
    scene.current?.setGridOrder(gridOrder)
  }, [gridOrder, empty])
  useEffect(() => {
    if (grid) momentum.stop()
    scene.current?.setGridMode(grid)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grid, empty])

  // Changement de bibliothèque : l'étagère se place directement sur le jeu choisi (sans défiler)
  const shownLibrary = useRef(libraryId)
  useEffect(() => {
    const libraryChanged = shownLibrary.current !== libraryId
    shownLibrary.current = libraryId
    if (libraryChanged) momentum.stop()
    scene.current?.setGames(games, libraryChanged)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [games, libraryId, empty])

  useEffect(() => {
    scene.current?.setDownloads(downloads)
  }, [downloads, empty])

  // Boîtes des autres bibliothèques préparées à l'avance (changement de bibliothèque immédiat)
  useEffect(() => {
    scene.current?.prepare(allGames)
  }, [allGames, empty])

  // Autre langue : les badges écrits sur les boîtes (« NOUVEAU »…) sont redessinés
  const lang = useLanguage()
  useEffect(() => {
    scene.current?.redrawSoon()
  }, [lang])

  // Mode sélection : cases à cocher dessinées sur les jaquettes (voir ShelfScene.setChecked)
  useEffect(() => {
    scene.current?.setChecked(checkedIds ?? null)
  }, [checkedIds, empty])

  /** Avance de `steps` jeux (négatif = vers la gauche), sans sortir de la liste. */
  const moveBy = (steps: number): void => {
    const next = Math.min(games.length - 1, Math.max(0, target.current + steps))
    if (next === target.current) return
    target.current = next
    requested.current = [...requested.current.slice(-31), next]
    // La scène est prévenue tout de suite, sans attendre que React redessine l'appli :
    // sinon, pendant un glisser, l'étagère reculerait d'un cran pendant une image (à-coup)
    scene.current?.setSelected(next)
    onSelect(next)
  }

  // Élan après un coup de souris ou de molette (voir input/useMomentum.ts)
  const momentum = useMomentum({
    count: games.length,
    current: () => target.current,
    select: (index) => moveBy(index - target.current),
    setOffset: (offset, active) => scene.current?.setDrag(offset, active)
  })
  const wheelTimer = useRef(0)
  const wheelBurst = useRef<{ t: number; notches: number }[]>([])

  const wheelScroll = useWheelScroll({
    speed: scroll.wheelLevel,
    acceleration: scroll.wheelAcceleration,
    // Chaque cran ajoute des jeux au mouvement en cours, sans jamais l'interrompre (voir useMomentum.ts)
    moveBy: (steps) => momentum.wheelBy(steps)
  })

  /**
   * Molette + élan. On mesure la vitesse de la MOLETTE elle-même (crans par seconde) pendant une « rafale »
   * (crans à moins de 150 ms d'écart), pas les jeux passés : avec la vitesse « 1 jeu / 3 crans », une molette
   * tournée vite ne fait passer que peu de jeux, mais c'est bien un « coup de molette ».
   * (Quand on tourne très vite, Chromium regroupe plusieurs crans en un seul événement : d'où ce comptage.)
   */
  // Mur de jaquettes : la molette avance d'une rangée par cran (dans l'ordre du mur)
  const gridWheel = useRef(0)
  const onGridWheel = (event: WheelEvent<HTMLDivElement>): void => {
    gridWheel.current += event.deltaY * (event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? 800 : 1)
    const rows = Math.trunc(gridWheel.current / 100)
    if (rows === 0) return
    gridWheel.current -= rows * 100
    const columns = scene.current?.gridColumns ?? 1
    const slot = gridOrder.indexOf(selectedIndex)
    const next = Math.min(games.length - 1, Math.max(0, slot + rows * columns))
    if (next !== slot && gridOrder[next] !== undefined) onSelect(gridOrder[next])
  }

  const onWheel = (event: WheelEvent<HTMLDivElement>): void => {
    // Ctrl + molette : dézoomer (mur de jaquettes) / zoomer (carrousel), comme dans un navigateur
    if (event.ctrlKey) {
      if (event.deltaY !== 0) onZoom(event.deltaY > 0)
      return
    }
    if (grid) return onGridWheel(event)
    wheelScroll(event)
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
    const notches = (delta * (event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? 800 : 1)) / 100
    if (notches === 0) return
    const now = performance.now()
    const burst = wheelBurst.current
    const previous = burst[burst.length - 1]
    // Pause ou changement de sens : nouvelle rafale
    if (!previous || now - previous.t > 150 || Math.sign(notches) !== Math.sign(previous.notches)) burst.length = 0
    burst.push({ t: now, notches })
    // La molette s'arrête : si on la tournait vite, l'étagère continue un peu sur son élan
    clearTimeout(wheelTimer.current)
    wheelTimer.current = window.setTimeout(() => {
      const events = wheelBurst.current
      wheelBurst.current = []
      const total = events.reduce((sum, e) => sum + e.notches, 0)
      if (Math.abs(total) < WHEEL_FLICK_NOTCHES) return // quelques crans : pas d'élan
      // Vitesse sur la FIN de la rafale (200 ms) : si la molette (ou l'élan d'un pavé tactile) ralentissait
      // déjà, pas d'élan en plus
      const last = events[events.length - 1].t
      const recent = events.filter((e) => last - e.t <= 200)
      const span = Math.max(0.08, (last - recent[0].t) / 1000 + 0.04)
      const notchesPerSecond = recent.reduce((sum, e) => sum + e.notches, 0) / span
      if (Math.abs(notchesPerSecond) < WHEEL_FLICK_SPEED) return // molette tournée doucement
      // Élan en jeux, selon le réglage « Vitesse de la molette » (au moins un jeu, pour qu'il se voie).
      // Il PROLONGE le mouvement en cours (pas de nouvel élan qui couperait le premier).
      const level = WHEEL_LEVELS[Math.min(5, Math.max(1, Math.round(scroll.wheelLevel))) - 1]
      const extra = Math.max(1, Math.round(Math.abs(notchesPerSecond / level.notchesPerGame) * WHEEL_COAST_TIME))
      momentum.wheelBy(Math.sign(notchesPerSecond) * extra)
    }, 130)
  }
  const drag = useDragScroll({
    enabled: scroll.dragScroll && !grid, // (pas de glisser dans le mur de jaquettes)
    sensitivity: scroll.dragSensitivity,
    moveBy,
    onSwipeUp: grid ? undefined : onSwipeUp,
    // L'étagère suit le curseur entre deux crans (sinon elle avance par à-coups)
    onDrag: (offset, dragging) => {
      scene.current?.setDrag(offset, dragging)
      if (dragging) momentum.sample(target.current + offset)
    },
    // Lâché en plein mouvement : l'étagère glisse sur son élan. Lâché à l'arrêt (glisser précis) : non.
    onRelease: (offset) => {
      const speed = momentum.velocity()
      momentum.clearSamples()
      if (Math.abs(speed) < DRAG_FLICK_SPEED) return false
      momentum.fling(target.current + offset, speed, DRAG_COAST_TIME)
      return true
    }
  })

  if (empty) {
    return (
      <div className="shelf-empty">
        <p className="shelf-empty-title">{t('Ta bibliothèque est vide')}</p>
        <button type="button" className="big-word" onClick={onFindGames}>
          <b>{t('Chercher les jeux de ce PC')}</b>
        </button>
        <p>
          {rich('Tu peux aussi glisser un {exe} ou un raccourci {lnk} dans la fenêtre.', {
            exe: <code>.exe</code>,
            lnk: <code>.lnk</code>
          })}
        </p>
      </div>
    )
  }

  return (
    <div
      ref={(element) => {
        stage.current = element
        if (typeof ref === 'function') ref(element)
        else if (ref) ref.current = element
      }}
      className={`cf-stage${grid ? ' cf-grid' : ''}`}
      onWheel={onWheel}
      {...drag}
      onPointerMove={(event) => {
        drag.onPointerMove(event)
        const dragging = event.currentTarget.classList.contains('dragging')
        const hit = scene.current?.pointerMove(event.clientX, event.clientY, dragging) ?? -1
        // Main au survol d'une carte (comme un lien)
        event.currentTarget.style.cursor = hit >= 0 && !dragging ? 'pointer' : ''
      }}
      onPointerDown={(event) => {
        // Un clic arrête l'étagère qui glisse (comme le doigt sur un téléphone)
        momentum.stop()
        momentum.clearSamples()
        drag.onPointerDown(event)
        if (event.button === 0) scene.current?.setPressed(true, event.clientX, event.clientY)
      }}
      onPointerUp={(event) => {
        drag.onPointerUp(event)
        scene.current?.setPressed(false)
      }}
      onPointerLeave={() => scene.current?.pointerLeave()}
      // (le clic est écouté ici et pas sur le canvas : le canvas dépasse au-dessus de l'étagère et ne doit pas
      // prendre les clics des onglets des bibliothèques, il les laisse passer, voir .cf-canvas dans styles.css)
      onClick={(event) => {
        // (un clic qui termine un glisser est annulé avant d'arriver ici, voir useDragScroll.ts)
        const index = scene.current?.hitTest(event.clientX, event.clientY) ?? -1
        if (index < 0) return
        // Mur de jaquettes : on revient au carrousel sur le jeu cliqué
        if (grid) return onGridPick(index)
        // Mode sélection : on coche / décoche la carte (et on la met au centre).
        // Sinon : clic sur le jeu du centre = onOpen (comme Entrée), clic sur un jeu de côté = on le met au centre.
        if (checkedIds && onToggle) onToggle(index)
        else if (index === selectedIndex) return onOpen(index)
        target.current = index
        scene.current?.setSelected(index)
        onSelect(index)
      }}
    >
      <div ref={probe} className="cf-probe" />
      {/* Les cartes des jeux, en 3D */}
      <canvas ref={canvas} className="cf-canvas" />
      {/* Lancement : la carte du jeu qui s'envole vers le haut */}
      {flying?.kind === 'fly' && <LaunchFlyAway card={flying} />}
    </div>
  )
})

export default Shelf
