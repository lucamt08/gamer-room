// « PERSONNALISER » le menu sous le hub : un volet sort à droite, et le menu change en direct à côté. Le même geste que dans le
// menu en jeu (gamemenu/customize/) :
//  - à la souris : on attrape une ligne et on la glisse ;
//  - à la manette et au clavier : « Valider » la prend, haut / bas la déplacent, « Valider » la pose.
// Rien à enregistrer : c'est gardé tout de suite (hubLines.ts).
import { useEffect, useRef, useState, type MutableRefObject, type PointerEvent, type ReactElement } from 'react'
import { DEFAULT_HUB_MENU, HUB_LINES, moveHubLine, type HubLineId } from '@shared/hubMenu'
import { t } from '@shared/i18n'
import { useGlide } from '../gamemenu/customize/useGlide'
import { Icon } from '../gamemenu/icons'
import type { NavAction } from '../input/actions'
import { focusOptions, moveFocus } from '../input/focusNav'
import { useInputMode } from '../input/inputMode'
import { playConfirm } from '../uiSounds'
import FloorIcon from './FloorIcon'
import { arrange, keepLines, LINE_ICONS, lineAbout, lineName, useKeptLines } from './hubLines'
import type { MenuSpot } from './menuHints'
import { moved } from './motion'

interface Props {
  open: boolean
  /** Les touches, données par HubFloors.tsx. */
  actionRef: MutableRefObject<((action: NavAction) => void) | null>
  /** Où l'on est, pour la légende de la manette. */
  onPlace: (spot: MenuSpot) => void
  /** Le dernier geste venait de la souris : on ne prend rien à sa place. */
  byMouse: MutableRefObject<boolean>
}

/** La souris a bougé d'autant (en pixels) : elle glisse la ligne, ce n'est pas un simple clic. */
const DRAG_FROM_PX = 5
/** Le volet arrive à peine : on réessaie de choisir sa première ligne pendant ce temps. */
const TRY_MS = 800

export default function ArrangeLines({ open, actionRef, onPlace, byMouse }: Props): ReactElement {
  const pad = useInputMode() === 'pad'
  const kept = useKeptLines()
  const extras = HUB_LINES.filter((id) => !kept.includes(id))
  const [held, setHeld] = useState<HubLineId | null>(null)
  const [aimed, setAimed] = useState<HubLineId | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  useGlide(list, open ? kept.join() : null)
  const latest = useRef(kept)
  latest.current = kept
  const focus = (node: Element | null | undefined): void => {
    if (node instanceof HTMLElement) node.focus(focusOptions())
  }
  const row = (id: HubLineId | undefined): Element | null | undefined => id && root.current?.querySelector(`[data-row="${id}"]`)

  // Il s'ouvre : sa première ligne est choisie, sauf à la souris
  useEffect(() => {
    if (!open) {
      setHeld(null)
      const now = document.activeElement
      if (now instanceof HTMLElement && root.current?.contains(now)) now.blur()
      return
    }
    let stop = false
    const until = performance.now() + TRY_MS
    const attempt = (): void => {
      if (stop || byMouse.current || root.current?.contains(document.activeElement)) return
      focus(row(latest.current[0]))
      if (performance.now() < until) requestAnimationFrame(attempt)
    }
    attempt()
    return () => {
      stop = true
    }
  }, [open])
  // Déplacée, ajoutée ou retirée, la ligne a perdu le focus : on le lui rend (à la suivante, si elle est partie)
  const follow = useRef<HubLineId | null>(null)
  useEffect(() => {
    if (open && follow.current) focus(row(follow.current))
    follow.current = null
  }, [kept.join()])
  const at: MenuSpot['at'] = held ? 'held' : !aimed ? 'word' : kept.includes(aimed) ? 'line' : 'extra'
  useEffect(() => {
    if (open) onPlace({ at })
  }, [open, at])

  // ----- Ce qu'on change -----
  const move = (id: HubLineId, to: number): void => keepLines(moveHubLine(latest.current, id, to))
  const remove = (id: HubLineId): void => {
    if (kept.length < 2) return
    const n = kept.indexOf(id)
    const next = kept.filter((one) => one !== id)
    setHeld(null)
    if (!byMouse.current) follow.current = next[Math.min(n, next.length - 1)]
    keepLines(next)
  }
  const add = (id: HubLineId): void => {
    if (!byMouse.current) follow.current = id
    keepLines([...kept, id])
  }

  // ----- Les touches -----
  actionRef.current = (action) => {
    const now = document.activeElement instanceof HTMLElement && root.current?.contains(document.activeElement) ? document.activeElement : null
    const id = now?.dataset.row as HubLineId | undefined
    if (held) {
      if (action === 'up' || action === 'down') {
        follow.current = held
        move(held, kept.indexOf(held) + (action === 'down' ? 1 : -1))
      } else if (action === 'confirm' || action === 'back') {
        playConfirm()
        setHeld(null)
      } else if (action === 'cover') remove(held)
      return
    }
    switch (action) {
      case 'back':
      case 'edit':
        return arrange(false)
      case 'cover':
        return id && kept.includes(id) ? remove(id) : undefined
      case 'confirm':
        if (!id || !kept.includes(id)) return now?.click()
        playConfirm()
        return setHeld(id)
      case 'up':
      case 'down':
      case 'left':
      case 'right':
        if (now && root.current) moveFocus(root.current, now, action, false)
        else focus(row(kept[0]))
    }
  }

  /** À la souris : la ligne suit la main, les autres lui font de la place. */
  const grab = (id: HubLineId, e: PointerEvent<HTMLElement>): void => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('.cu-remove')) return
    byMouse.current = true
    const height = e.currentTarget.offsetHeight
    const from = e.clientY
    let dragging = false
    const follows = (now: globalThis.PointerEvent): void => {
      if (!dragging && Math.abs(now.clientY - from) < DRAG_FROM_PX) return
      dragging = true
      setHeld(id)
      const top = list.current?.getBoundingClientRect().top ?? 0
      const to = Math.max(0, Math.min(latest.current.length - 1, Math.floor((now.clientY - top) / height)))
      if (to !== latest.current.indexOf(id)) move(id, to)
    }
    const drop = (): void => {
      window.removeEventListener('pointermove', follows)
      window.removeEventListener('pointerup', drop)
      window.removeEventListener('blur', drop)
      setHeld(null)
    }
    window.addEventListener('pointermove', follows)
    window.addEventListener('pointerup', drop)
    window.addEventListener('blur', drop)
  }

  return (
    <aside
      className={`gm hm-side${open ? ' is-open' : ''}`}
      aria-label={t('Personnaliser')}
      inert={!open}
      // Survoler, c'est choisir (une souris immobile ne vole jamais le choix de la manette)
      onPointerMove={(e) => {
        if (!moved(e) || held) return
        const one = (e.target as HTMLElement).closest<HTMLElement>('[data-row], button')
        if (one && one !== document.activeElement) one.focus({ preventScroll: true })
      }}
      onKeyDown={(e) => {
        if (e.key === 'Delete' && aimed && kept.includes(aimed)) remove(aimed)
      }}
      onWheel={(e) => e.stopPropagation()}
    >
      <div ref={root} className="cu">
        <h2>{t('Ton menu')}</h2>
        <p className="hm-help">{pad ? t('Prends une ligne pour la déplacer.') : t('Attrape une ligne pour la déplacer.')}</p>
        <div ref={list} className="cu-list">
          {kept.map((id) => (
            <div
              key={id}
              role="button"
              tabIndex={0}
              data-row={id}
              data-role="act"
              className={`cu-row${id === held ? ' is-held' : ''}`}
              onFocus={() => setAimed(id)}
              onPointerDown={(e) => {
                e.currentTarget.focus({ preventScroll: true })
                grab(id, e)
              }}
            >
              <Icon name="grip" className="cu-grip" />
              <span className="cu-icon">
                <FloorIcon name={LINE_ICONS[id]} size={22} />
              </span>
              <b>{lineName(id)}</b>
              {kept.length > 1 && (
                <span className="cu-remove" role="button" aria-label={t('Retirer {nom}', { nom: lineName(id) })} onClick={() => remove(id)}>
                  <Icon name="minus" />
                </span>
              )}
            </div>
          ))}
        </div>
        {extras.length > 0 && <p className="cu-title">{t('À ajouter¦menu')}</p>}
        <div className="cu-more">
          {extras.map((id) => (
            <button key={id} type="button" data-row={id} data-role="act" className="cu-extra" onFocus={() => setAimed(id)} onClick={() => add(id)}>
              <Icon name="plus" />
              {lineName(id)}
            </button>
          ))}
        </div>
        <p className="cu-about">{aimed ? lineAbout(aimed) : ''}</p>
        <div className="cu-foot">
          <button type="button" className="cu-done" onFocus={() => setAimed(null)} onClick={() => arrange(false)}>
            {t('Terminé¦bouton')}
          </button>
          {kept.join() !== DEFAULT_HUB_MENU.join() && (
            <button type="button" className="cu-set" onFocus={() => setAimed(null)} onClick={() => keepLines(DEFAULT_HUB_MENU)}>
              {t('Comme au départ')}
            </button>
          )}
        </div>
      </div>
    </aside>
  )
}
