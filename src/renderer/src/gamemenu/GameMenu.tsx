// Le MENU EN JEU de la DA principale (appui long sur le bouton Xbox / PS, en jeu comme par-dessus le hub). Ce fichier est
// sa COQUILLE : il écoute le processus principal (main/gameOverlay.ts), la manette, le clavier et la souris, et montre
// celui des deux menus que le joueur a choisi (Paramètres › Menus) :
//  - « Le volet » (volet/Volet.tsx) : un panneau à gauche, de vrais boutons. Dans le hub, c'est toujours lui ;
//  - « Un seul trait » (trait/Trait.tsx) : des mots, un trait lumineux, rien d'autre.
// Leurs grandes pages (amis, son, paramètres, choix du service de musique) sont dans panels/ : les mêmes que dans le hub.
// À côté de lui, « Personnaliser » (customize/Customize.tsx) : ce qu'on met dedans, et lequel des deux on veut.
// Les autres DA gardent leur panneau à droite (components/OverlayPanel.tsx).
//
// L'ouverture, dans l'ordre : le main nous envoie la photo du jeu arrêté, et la même en tout petit ; on pose l'une (GameShot.tsx), on
// fait de l'autre le verre du menu ; on dessine ; on le dit au main (usePaintAck), qui rend la fenêtre visible et prépare ce qu'il y a
// dessous ; alors SEULEMENT le menu entre. La fermeture : 'panel' = le menu sort ; 'photo' = la photo s'efface sur le vrai jeu,
// reparti dessous ; 'hidden' = plus rien à l'écran, on arrête d'écouter la musique et le reste.
import { useEffect, useRef, useState, type MutableRefObject, type ReactElement } from 'react'
import type { Game, OverlayClosingStep, OverlayInfo } from '@shared/types'
import { DEFAULT_SCROLL_SETTINGS } from '@shared/scroll'
import { hubItems, type GameMenuKind, type GameMenuLayout, type MenuItemId } from '@shared/gameMenu'
import type { PageRequest } from '@shared/pages'
import VirtualKeyboard, { virtualKeyboardAction } from '../components/VirtualKeyboard'
import type { NavAction } from '../input/actions'
import { useGamepad } from '../input/useGamepad'
import { useKeyboard } from '../input/useKeyboard'
import { closeVirtualKeyboard, keyboardTarget } from '../input/virtualKeyboard'
import { registerPageHost } from '../panels/openPage'
import { readShot } from '../readShot'
import { changeSettings, onSettings } from '../settingsStore'
import { usePaintAck } from '../usePaintAck'
import Customize from './customize/Customize'
import { useDragging } from './customize/useDragging'
import { isUseful, MenuDataProvider, useMenuData } from './data/menuData'
import GameShot from './GameShot'
import { softPhoto } from './softPhoto'
import Trait from './trait/Trait'
import { useHubGlass } from './useHubGlass'
import { itemOfPage } from './volet/behaviour'
import Volet from './volet/Volet'
import './game-menu.css'
import './volet/volet.css'
import './trait/trait.css'
import './player/player.css'
import './player/lists.css'
import './player/left.css'
import './player/full/full.css'
import './customize/customize.css'

/** Ce que chaque menu fait d'une touche (renvoyer false : la touche n'est pas pour lui). */
export type MenuAction = (action: NavAction, key?: string) => boolean | void

/** Ce que reçoivent les deux menus : la même chose, qu'ils habillent chacun à leur façon. */
export interface MenuViewProps {
  /** Ce qu'il y a dedans, dans l'ordre. */
  items: MenuItemId[]
  layout: GameMenuLayout
  /** Le menu est à l'écran (sinon : pas encore visible, ou il s'en va). */
  open: boolean
  /** La chose choisie : commune au menu et à « Personnaliser ». */
  selected: MenuItemId
  onSelect: (id: MenuItemId) => void
  /** « Personnaliser » est ouvert : on range, rien ne s'ouvre. */
  customizing: boolean
  /** Celle qu'on est en train d'y déplacer : elle passe au-dessus des autres. */
  moving: MenuItemId | null
  /** Ouvre (ou referme) « Personnaliser » (absent : le bouton n'y est pas, menu par-dessus le hub). */
  onCustomize?: () => void
  /** La page à montrer tout de suite (« Amis », ouverts par une invitation…). */
  firstPage: PageRequest | null
  /** De quoi lui faire montrer une page plus tard : une autre page le demande (panels/openPage.ts). */
  showRef: MutableRefObject<((page: PageRequest) => void) | null>
  /** Le dernier geste venait de la souris : une page s'ouvre alors sans rien choisir d'avance. */
  byMouse: MutableRefObject<boolean>
  actionRef: MutableRefObject<MenuAction | null>
  /** La place que « Personnaliser » prend à droite en ce moment, en cqh. */
  room: MutableRefObject<number>
}

interface Opened {
  info: OverlayInfo
  /** La photo de ce qu'il y a derrière, le jeu ou le hub, toute floue (le « verre » du volet). */
  soft: string | null
  /** Sa photo (null : par-dessus le hub, ou elle n'a pas pu être lue). */
  shot: HTMLImageElement | null
  /** Numéro de l'ouverture : le menu repart de zéro à chaque fois. */
  count: number
}

export default function GameMenu(): ReactElement | null {
  const [opened, setOpened] = useState<Opened | null>(null)
  /** La fenêtre est visible : le menu peut entrer. */
  const [shown, setShown] = useState(false)
  const [closing, setClosing] = useState<OverlayClosingStep | null>(null)
  const [games, setGames] = useState<Game[]>([])

  useEffect(() => {
    let last = 0
    const stopOpened = window.api.onOverlayOpened((info) => {
      const count = ++last
      window.api
        .getGames()
        .then(setGames)
        .catch(() => {})
      // (tout est décodé AVANT d'afficher le menu : sinon il apparaîtrait d'abord sans)
      void Promise.all([softPhoto(info.small, info.overHub), info.background ? readShot(info.background) : null]).then(([soft, shot]) => {
        if (count !== last) return
        closeVirtualKeyboard()
        setClosing(null)
        setShown(false)
        setOpened({ info, soft, shot, count })
      })
    })
    // (un jeu renommé, sa jaquette changée… pendant que le menu est ouvert)
    const stopUpdated = window.api.onGameUpdated((game) => setGames((list) => list.map((one) => (one.id === game.id ? game : one))))
    const stopRemoved = window.api.onGameRemoved((id) => setGames((list) => list.filter((one) => one.id !== id)))
    const stopEnter = window.api.onOverlayEnter(() => setShown(true))
    const stopClosing = window.api.onOverlayClosing((step) => {
      setClosing(step)
      if (step !== 'hidden') return
      last++
      setOpened(null)
      setShown(false)
    })
    return () => {
      stopOpened()
      stopUpdated()
      stopRemoved()
      stopEnter()
      stopClosing()
    }
  }, [])
  // (`waits` : la photo du jeu seule, tant que ce n'est pas prêt dessous)
  usePaintAck(opened?.info.paintId, () => !opened?.info.waits && setShown(true), !opened?.info.background || opened.shot !== null)

  if (!opened) return null
  return (
    <>
      <OpenMenu key={opened.count} {...opened} games={games} open={shown && !closing} unfreezing={closing === 'photo'} />
      {/* Clavier virtuel de la manette (pseudo de « Mon profil »), avec l'allure qu'il a partout */}
      <VirtualKeyboard />
    </>
  )
}

interface OpenProps extends Opened {
  games: Game[]
  open: boolean
  unfreezing: boolean
}

function OpenMenu(props: OpenProps): ReactElement {
  const [kind, setKind] = useState(props.info.menu.kind)
  const [layout, setLayout] = useState(props.info.menu.layout)
  return (
    <MenuDataProvider info={props.info} kind={kind} layout={layout} games={props.games}>
      <Menu {...props} kind={kind} layout={layout} onKind={setKind} onLayout={setLayout} />
    </MenuDataProvider>
  )
}

interface MenuProps extends OpenProps {
  kind: GameMenuKind
  layout: GameMenuLayout
  onKind: (kind: GameMenuKind) => void
  onLayout: (layout: GameMenuLayout) => void
}

const KINDS: readonly GameMenuKind[] = ['volet', 'trait']
/** Le temps que l'ancien menu sorte, quand on en change dans « Personnaliser » (ms) : jamais les deux à l'écran. */
const KIND_OUT = 260

function Menu({ info, soft, shot, open, unfreezing, kind, layout, onKind, onLayout }: MenuProps): ReactElement {
  const data = useMenuData()
  const { overHub } = data
  const [customizing, setCustomizing] = useState(false)
  const [moving, setMoving] = useState<MenuItemId | null>(null)
  const [firstPage, setFirstPage] = useState<PageRequest | null>(info.view ?? null)
  /** La ligne d'une page demandée. */
  const [asked, setAsked] = useState(() => firstPage && itemOfPage(firstPage.id, []))
  const [picked, setPicked] = useState<MenuItemId>(asked ?? 'resume')

  // On change de menu dans « Personnaliser » : l'ancien sort d'abord. (Dans le hub, c'est toujours « Le volet ».)
  const wanted: GameMenuKind = overHub ? 'volet' : kind
  const [shownKind, setShownKind] = useState(wanted)
  useEffect(() => {
    if (wanted === shownKind) return
    const timer = setTimeout(() => setShownKind(wanted), KIND_OUT)
    return () => clearTimeout(timer)
  }, [wanted, shownKind])
  // On en change dans ses « Paramètres » : pareil, et le nouveau s'ouvre au même endroit
  const latestKind = useRef(kind)
  latestKind.current = kind
  useEffect(() => {
    if (overHub) return
    return onSettings(({ gameMenu }) => {
      if (gameMenu === latestKind.current) return
      setFirstPage({ id: 'settings', detail: { group: 'menus', aim: 'game-menu' } })
      setAsked('settings')
      onKind(gameMenu)
    })
  }, [])

  // Une page en ouvre une autre (« Tous les paramètres » › « Son »), ou demande au hub ce que lui seul sait faire
  const showRef = useRef<MenuViewProps['showRef']['current']>(null)
  useEffect(
    () =>
      registerPageHost({
        show: (page) => {
          setAsked(itemOfPage(page.id, []))
          showRef.current?.(page)
        },
        askHub: (order) => void window.api.askHub(order)
      }),
    []
  )

  // Ce qui est dans le menu : la liste du joueur, sans ce qui serait vide. En partie vocale (ou invité), « Amis » est toujours
  // là, même retiré du menu : on doit pouvoir couper son micro. Et la ligne d'une page qu'on a demandée aussi.
  const list: readonly MenuItemId[] = overHub ? hubItems(!!info.game) : layout[shownKind]
  const talking = !!data.social?.party || !!data.social?.invite
  const items = customizing ? [...list] : withThese([...list], [talking && 'friends', asked]).filter((id) => isUseful(id, data))
  const selected = items.includes(picked) ? picked : items[0]

  // Ce qu'on change part tout seul dans les réglages (une chose qu'on déplace : une fois posée)
  const saved = useRef({ kind, layout })
  useEffect(() => {
    if (moving) return
    const before = saved.current
    saved.current = { kind, layout }
    if (kind !== before.kind) changeSettings({ gameMenu: kind }, 'now')
    if (layout !== before.layout) changeSettings({ gameMenuLayout: layout }, 'now')
  }, [kind, layout, moving])

  // ----- Manette, clavier, souris -----
  /** Le dernier geste venait de la souris (les pages ne choisissent alors rien d'avance, et montrent leur flèche « retour »). */
  const byMouse = useRef(false)
  const [mouse, setMouse] = useState(false)
  const setByMouse = (value: boolean): void => {
    byMouse.current = value
    setMouse(value)
  }
  const menuAction = useRef<MenuAction | null>(null)
  const customizeAction = useRef<MenuAction | null>(null)
  const room = useRef(0)
  const onAction = (action: NavAction, key?: string): boolean | void => {
    if (action !== 'letter') setByMouse(false)
    // Clavier virtuel ouvert (pseudo rempli à la manette) : c'est lui qui écoute
    if (keyboardTarget()) return virtualKeyboardAction(action, key)
    // (sur le hub, ☰ et la touche M l'ouvrent : ils le referment aussi)
    if (overHub && action === 'menu') return void window.api.overlayAction('resume')
    const did = (customizing ? customizeAction : menuAction).current?.(action, key)
    return did === false && overHub && action === 'letter' && key === 'm' ? void window.api.overlayAction('resume') : did
  }
  useKeyboard(onAction, open)
  useGamepad((action) => void onAction(action), open, {
    speed: DEFAULT_SCROLL_SETTINGS.gamepadSpeed,
    acceleration: DEFAULT_SCROLL_SETTINGS.gamepadAcceleration
  })

  const dragging = useDragging({
    kind,
    list: layout[kind],
    onList: (next) => onLayout({ ...layout, [kind]: next }),
    onMoving: (id) => {
      if (id) setPicked(id)
      setMoving(id)
    }
  })

  const box = useRef<HTMLDivElement>(null)
  useHubGlass(box, overHub)

  const menu: MenuViewProps = {
    items,
    layout,
    open: open && wanted === shownKind,
    selected,
    onSelect: setPicked,
    customizing,
    moving,
    onCustomize: overHub ? undefined : () => setCustomizing(!customizing),
    firstPage: customizing ? null : firstPage,
    showRef,
    byMouse,
    actionRef: menuAction,
    room
  }
  return (
    <div
      ref={box}
      className={`gm gm-${shownKind}${menu.open ? ' is-open' : ''}${unfreezing ? ' is-unfreezing' : ''}${mouse ? ' with-mouse' : ''}${overHub ? ' is-over-hub' : ''}${info.game ? ' has-game' : ''}${soft ? ' has-glass' : ''}${customizing ? ' is-custom' : ''}${moving && mouse ? ' is-grabbing' : ''}`}
      style={soft ? { ['--gm-photo' as string]: `url("${soft}")` } : undefined}
      onPointerMoveCapture={(event) => {
        // (une souris immobile sous le menu ne vole jamais le choix de la manette)
        if ((event.movementX || event.movementY) && !byMouse.current) setByMouse(true)
      }}
      onPointerDownCapture={customizing ? dragging.grabInMenu : undefined}
    >
      {!overHub && <GameShot image={shot} />}
      {/* Autour du menu, le jeu est assombri (chacun à sa façon : on passe de l'une à l'autre en fondu). Un clic dessus
          ferme « Personnaliser », ou le menu */}
      {KINDS.map((one) => (
        <div
          key={one}
          className={`gm-veil gm-veil-${one}${open && one === wanted ? ' is-on' : ''}`}
          onClick={() => (customizing ? setCustomizing(false) : void window.api.overlayAction('resume'))}
        />
      ))}
      {shownKind === 'trait' ? <Trait {...menu} /> : <Volet {...menu} />}
      {!overHub && (
        <Customize
          open={open && customizing}
          kind={kind}
          layout={layout}
          selected={layout[kind].includes(picked) ? picked : layout[kind][0]}
          moving={moving}
          onSelect={setPicked}
          onKind={onKind}
          onLayout={onLayout}
          onMoving={setMoving}
          onClose={() => setCustomizing(false)}
          grabRow={dragging.grabRow}
          room={room}
          actionRef={customizeAction}
        />
      )}
      <Notice />
    </div>
  )
}

/** Ajoute à la liste celles qui n'y sont pas, juste sous « Reprendre ». */
function withThese(items: MenuItemId[], more: (MenuItemId | false | null)[]): MenuItemId[] {
  const missing = more.filter((id): id is MenuItemId => !!id && !items.includes(id))
  return missing.length > 0 ? [...items.slice(0, 1), ...new Set(missing), ...items.slice(1)] : items
}

/** Le petit mot en bas de l'écran (« Clip publié dans ton carnet. »). Il garde son texte pendant qu'il s'en va. */
function Notice(): ReactElement {
  const { notice } = useMenuData()
  const last = useRef('')
  if (notice) last.current = notice
  return (
    <p className={`gm-notice${notice ? ' is-on' : ''}`} role="status">
      {last.current}
    </p>
  )
}
