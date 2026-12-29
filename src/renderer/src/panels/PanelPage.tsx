// Une page (panels/) posée dans le menu sur le côté, en jeu ou dans le hub : dans le volet, ou à droite des mots d'« Un seul
// trait » (LinePage). Son contenu est le même qu'en plein écran, en plus étroit.
import { useLayoutEffect, useRef, type MutableRefObject, type ReactElement } from 'react'
import type { PageDetail } from '@shared/pages'
import type { MenuAction } from '../gamemenu/GameMenu'
import { useMenuData } from '../gamemenu/data/menuData'
import { ITEM_ROLES, quickAction, type Role } from '../gamemenu/menuItems'
import { FrameProvider, type PageKeys } from './frame'
import Friends from './friends/Friends'
import GameSettings from './GameSettings'
import { navigatePage, takeFirst, takeFirstSoon } from './pageNav'
import Service from './Service'
import SettingsPages from './settings/Settings'
import Sound from './Sound'
import './panels.css'

/** « service » (Ta musique) et « game » (les réglages d'un jeu) n'ont pas leur mot dans le menu : on y va d'une autre page. */
export type PanelId = 'friends' | 'volume' | 'output' | 'settings' | 'service' | 'game'
const PANELS: readonly string[] = ['friends', 'volume', 'output', 'settings', 'service', 'game'] satisfies PanelId[]
export const isPanel = (id: string | null | undefined): id is PanelId => !!id && PANELS.includes(id)

export function PanelContent({ id }: { id: PanelId }): ReactElement {
  switch (id) {
    case 'friends':
      return <Friends />
    case 'volume':
    case 'output':
      return <Sound outputFirst={id === 'output'} />
    case 'settings':
      return <SettingsPages />
    case 'service':
      return <Service />
    case 'game':
      return <GameSettings />
  }
}

const roleOf = (id: PanelId): Role => (id === 'service' ? ITEM_ROLES.music : id === 'game' ? 'nav' : ITEM_ROLES[id])

interface Props {
  id: PanelId
  detail: PageDetail
  onBack: () => void
  /** Un niveau de la page vient d'arriver : le menu remonte en haut. */
  onShown: (root: HTMLElement | null) => void
  /** Les touches passent d'abord par la page. */
  actionRef: MutableRefObject<MenuAction | null>
  byMouse: MutableRefObject<boolean>
}

export function PanelPage({ id, detail, onBack, onShown, actionRef, byMouse }: Props): ReactElement {
  const data = useMenuData()
  const box = useRef<HTMLDivElement>(null)
  const keys = useRef<PageKeys | null>(null)
  /** Où l'on arrivait : la page ne repart pas de là si le menu se redessine. */
  const arrival = useRef(detail)
  const act = useRef<MenuAction>(() => {})
  act.current = (action, key) => {
    if (keys.current?.(action, key)) return
    if (action === 'back') return onBack()
    if (action === 'letter') return false
    if (action === 'cover') {
      if (id === 'friends' || id === 'volume' || id === 'output') quickAction(id, data)
      return
    }
    // (ce qui était choisi n'est plus là : le premier choix, jamais la flèche « retour » de la souris)
    if (!box.current?.contains(document.activeElement) && ['up', 'down', 'left', 'right', 'confirm'].includes(action)) return takeFirst(box.current, null)
    navigatePage(box.current, action)
  }
  useLayoutEffect(() => {
    const mine: MenuAction = (action, key) => act.current(action, key)
    actionRef.current = mine
    return () => {
      if (actionRef.current === mine) actionRef.current = null
    }
  }, [])
  return (
    <div ref={box} className={`gm-pg pn pn-page-${id}`} data-role={roleOf(id)}>
      <FrameProvider
        value={{
          large: false,
          inGame: !!data.game && !data.overHub,
          detail: arrival.current,
          leave: onBack,
          byMouse: () => byMouse.current,
          keys,
          arrive: (root, kept) => {
            onShown(null)
            takeFirstSoon(() => box.current, () => byMouse.current, root, kept)
          }
        }}
      >
        <PanelContent id={id} />
      </FrameProvider>
    </div>
  )
}

/** Dans « Un seul trait » : la même page, à droite des mots. */
export function LinePage(props: Omit<Props, 'onShown'>): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  const top = (): void => {
    if (box.current) box.current.scrollTop = 0
  }
  return (
    <div ref={box} className="pn-beside-line">
      <PanelPage key={props.id} {...props} onShown={top} />
    </div>
  )
}
