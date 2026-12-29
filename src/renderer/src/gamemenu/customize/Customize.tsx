// « Personnaliser » : une colonne sort du bord droit, et le menu se transforme en direct à côté. On y choisit lequel des
// deux menus on veut, ce qu'il y a dedans, dans quel ordre, et (dans « Le volet ») la taille de chaque chose.
//  - à la souris : on glisse une ligne (ou la chose elle-même, dans le menu) ; useDragging.ts ;
//  - à la manette et au clavier : « Valider » prend une ligne, haut / bas la déplacent, « Valider » la pose.
// Les changements partent dans les réglages tout seuls (GameMenu.tsx) : pas de bouton « Enregistrer ».
import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject, type ReactElement } from 'react'
import { formOf, isFixed, ITEM_FORMS, MENU_ITEMS, MENU_PRESETS, onePerPlace, type GameMenuKind, type GameMenuLayout, type MenuForm, type MenuItemId } from '@shared/gameMenu'
import { t } from '@shared/i18n'
import ControlHints, { type ControlHint } from '../../components/ControlHints'
import { focusOptions, handleModalNav, moveFocus } from '../../input/focusNav'
import { useInputMode } from '../../input/inputMode'
import type { MenuAction } from '../GameMenu'
import { Icon } from '../icons'
import { itemAbout, itemName, ITEM_ICONS, ITEM_ROLES } from '../menuItems'
import { clamp, Door, EXIT_SECONDS, setStyle, useFrame } from '../motion'
import { addItem, moveItem, resizeItem } from './arrange'
import { useGlide } from './useGlide'
import type { Dragging } from './useDragging'

/** Sa largeur, en cqh (la même que dans customize.css). */
const WIDTH = 54

const KINDS: readonly GameMenuKind[] = ['volet', 'trait']

function kindTexts(kind: GameMenuKind): { name: string; about: string } {
  return kind === 'volet' ? { name: t('Le volet'), about: t('Classique¦menu') } : { name: t('Un seul trait'), about: t('Épuré') }
}

function presetName(id: (typeof MENU_PRESETS)[number]['id']): string {
  switch (id) {
    case 'minimum':
      return t('Minimum')
    case 'essential':
      return t('Essentiel')
    case 'music':
      return t('Musique')
    case 'friends':
      return t('Amis')
    case 'all':
      return t('Tout')
  }
}

function formName(form: MenuForm): string {
  return form === 'mini' ? t('Raccourci') : form === 'row' ? t('Bouton') : t('Grand')
}

interface Props {
  /** Elle est là (sinon : elle s'en va, ou elle est rangée). */
  open: boolean
  kind: GameMenuKind
  layout: GameMenuLayout
  /** La chose choisie : la même dans la liste et dans le menu. */
  selected: MenuItemId
  /** Celle qu'on tient. */
  moving: MenuItemId | null
  onSelect: (id: MenuItemId) => void
  onKind: (kind: GameMenuKind) => void
  onLayout: (layout: GameMenuLayout) => void
  onMoving: (id: MenuItemId | null) => void
  onClose: () => void
  grabRow: Dragging['grabRow']
  /** La place qu'elle prend en ce moment, en cqh : « Un seul trait » raccourcit d'autant. */
  room: MutableRefObject<number>
  actionRef: MutableRefObject<MenuAction | null>
}

export default function Customize(props: Props): ReactElement | null {
  const { open, kind, layout, selected, moving, onSelect, onKind, onLayout, onMoving, onClose, grabRow, room, actionRef } = props
  const pad = useInputMode() === 'pad'
  const items = layout[kind]
  // (jamais deux lignes qui mènent au même endroit : dans « Le volet », la sortie du son se choisit dans « Son »)
  const extras = onePerPlace([...items, ...MENU_ITEMS.filter((id) => !items.includes(id))], kind).filter((id) => !items.includes(id))
  /** Dans la page tant qu'elle n'est pas complètement sortie de l'écran. */
  const [there, setThere] = useState(open)
  if (open && !there) setThere(true)
  /** Ce qui est choisi : une chose de la liste ou à ajouter, sinon un mot ou une carte. */
  const [aimed, setAimed] = useState<MenuItemId | null>(null)
  /** Prise à la manette ou au clavier (à la souris, elle se pose toute seule quand on lâche). */
  const [held, setHeld] = useState<MenuItemId | null>(null)
  /** La liste du joueur, mise de côté quand il essaie un ensemble tout prêt. */
  const [mine, setMine] = useState<Partial<Record<GameMenuKind, MenuItemId[]>>>({})

  const panel = useRef<HTMLDivElement>(null)
  const soft = useRef<HTMLDivElement>(null)
  const top = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const more = useRef<HTMLDivElement>(null)
  const done = useRef<HTMLButtonElement>(null)
  useGlide(list, there ? items.join() : null)
  useGlide(more, there ? extras.join() : null)

  // ----- La colonne sort du bord ; l'image floue du jeu, derrière elle, ne bouge pas (comme le volet, en face) -----
  const [side] = useState(() => new Door(12, EXIT_SECONDS))
  const slide = (dt: number): void => {
    const x = 1 - side.step(open, dt)
    setStyle(panel.current, 'transform', `translate3d(${(x * 100).toFixed(3)}%,0,0)`)
    setStyle(soft.current, 'transform', `translate3d(${(-x * WIDTH).toFixed(3)}cqh,0,0)`)
    room.current = side.value * WIDTH
    if (!open && there && side.value === 0) setThere(false)
  }
  useFrame(slide)
  useLayoutEffect(() => {
    if (there) slide(0)
  }, [there])

  // ----- Ce qui est choisi, c'est ce qui a le focus -----
  const row = (id: MenuItemId): HTMLElement | null => list.current?.querySelector<HTMLElement>(`[data-row="${id}"]`) ?? null
  const focus = (node: HTMLElement | null | undefined): void => {
    if (!node) return
    if (node !== document.activeElement) node.focus(focusOptions())
    node.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }
  useEffect(() => {
    if (open) return focus(row(selected) ?? row(items[0]))
    setHeld(null)
    onMoving(null)
    if (panel.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur()
  }, [open])
  // La liste a changé : une ligne déplacée, ajoutée ou retirée a perdu le focus, on le rend à la chose choisie. Sinon, on
  // vient de choisir une chose dans le menu lui-même, à côté : sa ligne suit.
  const order = items.join()
  const known = useRef(order)
  useLayoutEffect(() => {
    const changed = order !== known.current
    known.current = order
    if (!open) return
    const lost = !panel.current?.contains(document.activeElement)
    if (changed ? lost : aimed !== selected) focus(row(selected))
  }, [selected, order])
  const aim = (id: MenuItemId | null): void => {
    setAimed(id)
    if (id && items.includes(id) && id !== selected) onSelect(id)
  }

  // ----- Ce qu'on change -----
  const setItems = (next: MenuItemId[]): void => onLayout({ ...layout, [kind]: next })
  const hold = (id: MenuItemId | null): void => {
    setHeld(id)
    onMoving(id)
  }
  const add = (id: MenuItemId): void => {
    setItems(onePerPlace(addItem(items, id), kind))
    setAimed(id)
    onSelect(id)
  }
  const remove = (id: MenuItemId): void => {
    if (isFixed(id)) return
    hold(null)
    const at = items.indexOf(id)
    const next = items.filter((one) => one !== id)
    setItems(next)
    setAimed(next[at])
    onSelect(next[at])
  }
  const resize = (id: MenuItemId, step: 1 | -1): void => {
    if (kind === 'volet') onLayout(resizeItem(layout, id, step))
  }
  const isPreset = (one: MenuItemId[]): boolean => MENU_PRESETS.some((preset) => preset.items[kind].join() === one.join())
  /** Un ensemble tout prêt remplace la liste ; celle que le joueur s'était faite reste à un clic. */
  const apply = (next: MenuItemId[]): void => {
    if (!isPreset(items)) setMine({ ...mine, [kind]: items })
    setItems(next)
  }

  // ----- Les touches -----
  actionRef.current = (action, key) => {
    const at = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const id = list.current?.contains(at) ? (at?.dataset.row as MenuItemId) : null
    if (held) {
      const step = action === 'up' || action === 'left' ? -1 : action === 'down' || action === 'right' ? 1 : 0
      if (step) return setItems(moveItem(items, held, Math.max(1, items.indexOf(held) + step)))
      if (action === 'confirm' || action === 'back') return hold(null)
      if (action === 'cover') return remove(held)
      return action === 'letter' ? false : undefined
    }
    switch (action) {
      case 'back':
      case 'edit':
        return onClose()
      case 'cover':
        return id ? remove(id) : undefined
      case 'confirm':
        if (id) return isFixed(id) ? undefined : hold(id)
        return void handleModalNav(panel.current, 'confirm')
      case 'letter':
        // (Suppr n'est pas dans les actions : il passe par onKeyDown, plus bas)
        return key ? false : undefined
      case 'left':
      case 'right':
        if (id) return resize(id, action === 'right' ? 1 : -1)
    }
    if (action !== 'up' && action !== 'down' && action !== 'left' && action !== 'right') return
    if (!at || !panel.current?.contains(at)) return focus(row(selected) ?? row(items[0]))
    // Chaque partie (en haut, la liste, à ajouter) se parcourt toute seule ; au bord, on passe à la suivante
    const part = [top, list, more].find((one) => one.current?.contains(at))?.current
    if (id) {
      const next = items[items.indexOf(id) + (action === 'down' ? 1 : -1)]
      if (next) return focus(row(next))
    } else if (part && moveFocus(part, at, action, false)) return
    if (action === 'down') {
      if (part === top.current) return focus(row(items.includes(selected) ? selected : items[0]))
      return focus((part === list.current ? more.current?.querySelector<HTMLElement>('button') : null) ?? done.current)
    }
    if (action === 'up') {
      if (part === list.current) return focus(top.current?.querySelector<HTMLElement>('.cu-set.is-lit') ?? top.current?.querySelector<HTMLElement>('.cu-set'))
      if (part === more.current) return focus(row(items[items.length - 1]))
      if (at === done.current) return focus(more.current?.querySelector<HTMLElement>('button') ?? row(items[items.length - 1]))
    }
  }

  if (!there) return null

  const aimedRow = !!aimed && items.includes(aimed)
  const sizable = aimedRow && kind === 'volet' && ITEM_FORMS[aimed].length > 1
  const hints: (ControlHint | false)[] = held
    ? [
        { pad: 'dpad-v', label: t('Déplacer') },
        { pad: 'face-down', label: t('Poser') }
      ]
    : [
        !(aimedRow && isFixed(aimed)) && { pad: 'face-down', label: aimedRow ? t('Prendre') : aimed ? t('Ajouter') : t('Choisir') },
        aimedRow && !isFixed(aimed) && { pad: 'face-left', label: t('Retirer') },
        sizable && { pad: 'dpad-h', label: t('Taille') },
        { pad: 'face-right', label: t('Terminé¦bouton') }
      ]

  return (
    <aside
      ref={panel}
      className="gm-custom-panel"
      aria-label={t('Personnaliser')}
      // Survoler, c'est choisir (une souris immobile ne vole jamais le choix de la manette)
      onPointerMove={(event) => {
        if ((!event.movementX && !event.movementY) || moving || held) return
        const node = (event.target as HTMLElement).closest<HTMLElement>('[data-row], button')
        if (node && node !== document.activeElement) node.focus({ preventScroll: true })
      }}
      onKeyDown={(event) => {
        if (event.key === 'Delete' && aimedRow) remove(aimed)
      }}
    >
      <div ref={soft} className="gm-soft" />
      <i className="gm-shade" />
      <div className="cu">
        <h2>{t('Ton menu')}</h2>
        <div ref={top} onFocus={() => aim(null)}>
          <div className="cu-kinds">
            {KINDS.map((one) => (
              <button key={one} type="button" className={`cu-kind${one === kind ? ' is-lit' : ''}`} aria-pressed={one === kind} onClick={() => onKind(one)}>
                <KindDrawing kind={one} />
                <b>{kindTexts(one).name}</b>
                <small>{kindTexts(one).about}</small>
              </button>
            ))}
          </div>
          <div className="cu-sets">
            {MENU_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`cu-set${preset.items[kind].join() === items.join() ? ' is-lit' : ''}`}
                onClick={() => apply(preset.items[kind])}
              >
                {presetName(preset.id)}
              </button>
            ))}
            {mine[kind] && (
              <button type="button" className={`cu-set${mine[kind]!.join() === items.join() ? ' is-lit' : ''}`} onClick={() => apply(mine[kind]!)}>
                {t('Le mien')}
              </button>
            )}
          </div>
        </div>
        <div ref={list} className="cu-list gm-edges">
          {items.map((id) => (
            <div
              key={id}
              role="button"
              tabIndex={0}
              data-row={id}
              data-role={ITEM_ROLES[id]}
              className={`cu-row${isFixed(id) ? ' is-fixed' : ''}${id === (held ?? moving) ? ' is-held' : ''}`}
              onFocus={() => aim(id)}
              onPointerDown={(event) => {
                event.currentTarget.focus({ preventScroll: true })
                if (!(event.target as HTMLElement).closest('.cu-size, .cu-remove')) grabRow(id, event)
              }}
            >
              <Icon name="grip" className="cu-grip" />
              <Icon name={ITEM_ICONS[id]} className="cu-icon" />
              <b>{itemName(id)}</b>
              {/* (des « span » : à la manette, la ligne se choisit en entier, gauche / droite changent sa taille) */}
              {isFixed(id) ? (
                <span className="cu-always">{id === 'resume' ? t('Toujours en haut') : t('Toujours en bas')}</span>
              ) : (
                <>
                  {kind === 'volet' && ITEM_FORMS[id].length > 1 && (
                    <span className="cu-size" title={t('Taille')} onClick={() => resize(id, 1)}>
                      {formName(formOf(layout, id))}
                    </span>
                  )}
                  <span className="cu-remove" role="button" aria-label={t('Retirer {nom}', { nom: itemName(id) })} onClick={() => remove(id)}>
                    <Icon name="minus" />
                  </span>
                </>
              )}
            </div>
          ))}
        </div>
        {extras.length > 0 && <p className="cu-title">{t('À ajouter¦menu')}</p>}
        <div ref={more} className="cu-more">
          {extras.map((id) => (
            <button key={id} type="button" className="cu-extra" data-row={id} data-role={ITEM_ROLES[id]} onFocus={() => aim(id)} onClick={() => add(id)}>
              <Icon name="plus" />
              {itemName(id)}
            </button>
          ))}
        </div>
        <p className="cu-about">{aimed ? itemAbout(aimed) : ''}</p>
        <div className="cu-foot">
          {pad ? (
            <ControlHints placement="inline" hints={hints} />
          ) : (
            <button ref={done} type="button" className="cu-done" onFocus={() => aim(null)} onClick={onClose}>
              {t('Terminé¦bouton')}
            </button>
          )}
        </div>
      </div>
    </aside>
  )
}

/** Un petit dessin de chaque menu, pour les reconnaître sans lire. */
function KindDrawing({ kind }: { kind: GameMenuKind }): ReactElement {
  const bar = (x: number, y: number, width: number, height: number, opacity: number, lit = false): ReactElement => (
    <rect key={`${x} ${y}`} x={x} y={y} width={width} height={height} rx={clamp(height / 2, 0, 1.6)} opacity={opacity} className={lit ? 'is-lit' : undefined} />
  )
  return (
    <svg viewBox="0 0 96 54" fill="currentColor" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {kind === 'volet'
        ? [
            <path key="panel" d="M0 0h37v54H0z" opacity="0.13" />,
            bar(4, 4.5, 6, 9, 0.5),
            bar(13, 8.5, 20, 5, 1, true),
            bar(4, 17, 29, 9, 0.3),
            bar(4, 28.5, 29, 4.4, 0.3),
            bar(4, 34.5, 29, 4.4, 0.3),
            ...[4, 11.6, 19.2, 26.8].map((x) => bar(x, 41, 6.2, 5, 0.3))
          ]
        : [
            bar(8, 13, 14, 3.4, 0.3),
            bar(8, 20, 18, 3.4, 0.3),
            bar(8, 27, 16, 3.4, 1),
            bar(8, 33, 62, 1.5, 1, true),
            bar(8, 39, 20, 3.4, 0.3),
            bar(8, 46, 13, 3.4, 0.3),
            bar(36, 18, 12, 12, 0.42),
            bar(51, 18, 12, 12, 0.42),
            bar(66, 18, 12, 12, 0.2)
          ]}
    </svg>
  )
}
