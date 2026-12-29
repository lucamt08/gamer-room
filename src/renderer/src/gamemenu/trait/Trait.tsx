// « Un seul trait » : tes grands mots à gauche, et UN trait qui part de sous le mot choisi. Les mots défilent, le trait ne
// bouge jamais de place. À droite, il devient ce dont on a besoin : l'avancée du morceau, une étagère, un volume…
//
//  - lines.tsx : son métier pour chaque chose ;   - Shelf.tsx : des choses posées dessus ;
//  - line.ts : ce que le contenu lui dit.
//  - ../player/ : la ligne « Musique », et le lecteur qui en sort (LE trait devient alors la barre du morceau) ;
//  - panels/ : les pages qui s'ouvrent à sa place (amis, son, paramètres), les mêmes que dans le hub.
// Ce fichier : les mots, le trait lui-même, et les touches.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactElement, type WheelEvent } from 'react'
import type { MenuItemId } from '@shared/gameMenu'
import { t } from '@shared/i18n'
import type { PageDetail } from '@shared/pages'
import ControlHints, { type ControlHint } from '../../components/ControlHints'
import type { NavAction } from '../../input/actions'
import { useInputMode } from '../../input/inputMode'
import { needsService } from '../../panels/names'
import { forgetTrail, goBackPage } from '../../panels/openPage'
import { isPanel, LinePage, type PanelId } from '../../panels/PanelPage'
import type { MenuAction, MenuViewProps } from '../GameMenu'
import { confirmHeld, HOLD_SECONDS, RELEASE_SECONDS } from '../holdToQuit'
import { Icon } from '../icons'
import { closeHint, itemName, ITEM_ROLES, quickAction, quickLabel } from '../menuItems'
import { clamp, Door, ease, EXIT_SECONDS, mix, setStyle, Spring, useFrame } from '../motion'
import { useMenuData } from '../data/menuData'
import { Swap } from '../parts'
import type { Bar } from '../player/geometry'
import { Player, type PlayerHandle } from '../player/Player'
import { clockText, useNow } from '../time'
import { itemOfPage } from '../volet/behaviour'
import { LineContext, NO_LEGEND, type Legend, type Line, type LineTools } from './line'
import { LineContent } from './lines'

/** La hauteur du trait, et l'écart d'un mot à l'autre (en cqh : 1 % de la hauteur de l'écran). */
const LINE_Y = 54
const STEP = 7.5
/** Les marges à gauche et à droite. */
const MARGIN = 10
/** Entre le mot le plus long et le contenu. */
const GAP = 7
const SHORTEST = 40
/** Un cran de molette. */
const NOTCH = 60

/** On arrive sur « Musique » : ce que montrait le mot d'avant s'en va d'abord (s). */
const MUSIC_WAIT = 0.16

export default function Trait(props: MenuViewProps): ReactElement {
  const { items, open, selected, onSelect, customizing, moving, onCustomize, firstPage, showRef, byMouse, actionRef, room } = props
  const data = useMenuData()
  const now = useNow()
  const pad = useInputMode() === 'pad'
  /** La page ouverte à la place du trait. `turn` : la même, redemandée autrement (un autre ami), est une nouvelle page. */
  const [page, setPage] = useState<{ id: PanelId; detail: PageDetail; turn: number } | null>(
    firstPage && isPanel(firstPage.id) ? { id: firstPage.id, detail: firstPage.detail ?? {}, turn: 0 } : null
  )
  const [legend, setLegend] = useState<Legend>(NO_LEGEND)
  /** Le lecteur de musique est sorti de sa ligne. */
  const [listening, setListening] = useState(false)

  // ----- Les éléments, leurs tailles, leurs ressorts -----
  const root = useRef<HTMLDivElement>(null)
  const lit = useRef<HTMLElement>(null)
  const faint = useRef<HTMLElement>(null)
  const wave = useRef<SVGSVGElement>(null)
  const hit = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const player = useRef<PlayerHandle | null>(null)
  const clock = useRef<HTMLSpanElement>(null)
  const words = useRef(new Map<MenuItemId, HTMLButtonElement>())
  const lines = useRef(new Map<string, Line>())
  /** Ce que fait la page ouverte d'une touche. */
  const pageAction = useRef<MenuAction | null>(null)
  /** Mesuré quand quelque chose change de taille, jamais à chaque image. En cqh, sauf `unit` (1 cqh en pixels). */
  const size = useRef({ unit: 10, width: 178, words: new Map<MenuItemId, number>() })
  const [s] = useState(() => ({
    open: new Door(9.5, EXIT_SECONDS),
    /** Le mot au niveau du trait. */
    scroll: new Spring(Math.max(0, items.indexOf(selected)), 13),
    /** Où finit la partie allumée, depuis le début des mots ; le reste du trait, en pâle (0 → 1). */
    end: new Spring(0, 11),
    rest: new Spring(0, 10),
    /** Où commence le contenu, juste après le mot le plus long. */
    left: new Spring(60, 12),
    /** Une page est ouverte : les autres mots s'effacent (0 → 1). */
    page: new Spring(page ? 1 : 0, 12),
    /** « Quitter » : combien du trait est rempli (0 → 1). */
    held: 0,
    waving: 0,
    /** Depuis quand « Musique » est choisie (s). */
    music: 0,
    fresh: true
  }))

  const measure = useCallback((): void => {
    const node = root.current
    if (!node) return
    const unit = node.clientHeight / 100 || 1
    const width = node.clientWidth / unit
    const known = new Map([...words.current].map(([id, word]) => [id, word.offsetWidth / unit] as const))
    size.current = { unit, width, words: known }
    s.left.to(clamp(Math.max(0, ...known.values()) + GAP, 42, width * 0.42))
    if (s.fresh) s.left.jump(s.left.target)
    s.fresh = false
  }, [s])
  useLayoutEffect(() => {
    measure()
    const watcher = new ResizeObserver(measure)
    if (root.current) watcher.observe(root.current)
    for (const word of words.current.values()) watcher.observe(word)
    return () => watcher.disconnect()
  }, [items.join(), measure])

  useEffect(() => {
    if (!open) holding.current = null
  }, [open])

  // ----- Ce que le contenu peut demander au trait -----
  /** La longueur du trait à droite des mots. */
  const length = useCallback((): number => Math.max(SHORTEST, size.current.width - room.current - 2 * MARGIN - s.left.value), [room, s])
  /** D'une ligne : un nouveau départ, « Retour » ramènera au trait. */
  const openPage = useCallback((id: PanelId, detail: PageDetail = {}): void => {
    forgetTrail()
    setPage((last) => ({ id, detail, turn: (last?.turn ?? 0) + 1 }))
  }, [])
  const tools = useMemo(
    (): Omit<LineTools, 'id'> => ({
      lines,
      tell: setLegend,
      length,
      end: () => s.end.value - s.left.value,
      unit: () => size.current.unit,
      player,
      open: openPage
    }),
    [length, s]
  )
  const line = (): Line | undefined => (page ? undefined : lines.current.get(selected))

  /** Les touches pressées avant que le contenu soit arrivé (l'ancien s'en va d'abord) : elles l'attendent, une par image. */
  const waiting = useRef<{ action: NavAction; key?: string }[]>([])
  useEffect(() => {
    waiting.current = []
  }, [selected, page])

  // ----- « Quitter » : rester appuyé -----
  /** Avec quoi on appuie en ce moment. */
  const holding = useRef<'pad' | 'key' | 'mouse' | null>(null)
  useEffect(() => {
    const release = (): void => {
      holding.current = null
    }
    const keyUp = (event: KeyboardEvent): void => {
      if (event.key === 'Enter') release()
    }
    window.addEventListener('keyup', keyUp)
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    window.addEventListener('blur', release)
    return () => {
      window.removeEventListener('keyup', keyUp)
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
      window.removeEventListener('blur', release)
    }
  }, [])

  // ----- Choisir -----
  const step = (by: 1 | -1): void => onSelect(items[(Math.max(0, items.indexOf(selected)) + by + items.length) % items.length])
  const press = (how: 'pad' | 'key' | 'mouse'): void => {
    const now = line()
    if (now?.hold) holding.current = how
    else now?.confirm?.()
  }
  const closePage = (): void => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    setPage(null)
  }
  /** « Retour », tout en haut d'une page : celle d'où l'on vient, sinon le trait. */
  const leavePage = (): void => {
    if (goBackPage()) return
    closePage()
  }
  // Une page en demande une autre, ou « Retour » y ramène. (La musique et les téléchargements sont une ligne, pas une page)
  showRef.current = ({ id, detail = {} }) => {
    onSelect(itemOfPage(id, items))
    setListening(false)
    if (isPanel(id)) setPage((last) => ({ id, detail, turn: (last?.turn ?? 0) + 1 }))
    else closePage()
  }
  useEffect(() => {
    if (customizing && page) closePage()
    if (customizing) setListening(false)
  }, [customizing])
  /** Aucun service relié : la ligne montre les services, le lecteur attend dans le trait. */
  const noService = needsService(data)
  useEffect(() => {
    if (noService) setListening(false)
  }, [noService])

  actionRef.current = (action: NavAction, key?: string): boolean | void => {
    // (la page arrive à peine : B la referme quand même)
    if (page) return pageAction.current ? pageAction.current(action, key) : action === 'back' ? leavePage() : undefined
    if (listening) return player.current?.act(action, key)
    const now = line()
    if (!now && ['left', 'right', 'prevLibrary', 'nextLibrary', 'confirm'].includes(action)) {
      waiting.current.push({ action, key })
      return
    }
    switch (action) {
      case 'up':
      case 'down':
        return step(action === 'down' ? 1 : -1)
      case 'left':
        return now?.left?.()
      case 'right':
        return now?.right?.()
      case 'prevLibrary':
        return (now?.previous ?? now?.left)?.()
      case 'nextLibrary':
        return (now?.next ?? now?.right)?.()
      case 'confirm':
        return press(key === undefined ? 'pad' : 'key')
      case 'cover':
        return void quickAction(selected, data)
      case 'edit':
        return onCustomize?.()
      case 'back':
        return void window.api.overlayAction('resume')
      case 'letter':
        return false
    }
  }

  // ----- La souris : un mot, la molette, le trait lui-même -----
  const turned = useRef(0)
  const onWheel = (event: WheelEvent): void => {
    if (page || customizing) return
    if (listening) return player.current?.wheel(event)
    turned.current += event.deltaY
    if (Math.abs(turned.current) < NOTCH) return
    step(turned.current > 0 ? 1 : -1)
    turned.current = 0
  }
  const onLineDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0) return
    if (line()?.hold) return press('mouse')
    pull(event)
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  /** Le trait se tire : le volume suit la souris. */
  const pull = (event: PointerEvent<HTMLDivElement>): void => {
    const box = event.currentTarget.getBoundingClientRect()
    line()?.seek?.(clamp((event.clientX - box.left) / box.width))
  }

  // ----- Chaque image -----
  const draw = (dt: number, time: number): void => {
    const o = s.open.step(open, dt)
    const left = s.left.step(dt)
    const long = length()
    const away = s.page.to(page ? 1 : 0).step(dt)
    const here = line()
    const next = here && waiting.current.shift()
    // (Entrée, sur « Quitter » : on ne sait plus si elle est encore enfoncée, il faut appuyer de nouveau)
    if (next && !(here.hold && next.key !== undefined)) actionRef.current?.(next.action, next.key)
    setStyle(clock.current, 'transform', `translate3d(${(-room.current).toFixed(2)}cqh,0,0)`)
    setStyle(root.current, '--left', `${(left + MARGIN).toFixed(2)}cqh`)
    setStyle(root.current, '--length', `${long.toFixed(2)}cqh`)

    // Le lecteur : fermé, il est la ligne « Musique » ; ouvert, il prend le trait (jamais deux barres). Il n'en sort qu'une fois
    // le mot arrivé au niveau du trait
    const music = selected === 'music' && !page && !noService
    s.music = music ? s.music + dt : 0
    const settled = music && Math.abs(s.scroll.value - items.indexOf('music')) < 0.4
    const own: Bar = { left: -left, lit: s.end.value - left, end: long, y: LINE_Y }
    const playing = player.current?.frame(dt, { menu: o, line: { left: left + MARGIN, length: long, bar: own, rest: s.rest.value, on: music && s.music >= MUSIC_WAIT, settled } })
    const out = playing?.out ?? 0
    // (en plein écran, il a pris le trait, puis il cache tout le menu : quand on ferme, c'est sa page qui s'efface)
    setStyle(root.current, 'visibility', playing?.covers ? 'hidden' : 'visible')
    const bar = playing?.bar ?? own
    // (ce que montre un autre mot attend que la musique soit rentrée dans le trait : jamais deux choses à la même place)
    setStyle(content.current, 'opacity', (1 - ease(0, 0.12, playing?.there ?? 0)).toFixed(3))

    // Les mots. Ils s'écartent du trait à l'ouverture et s'en rapprochent à la fermeture ; celui qui traverse le trait
    // s'éteint juste le temps de passer dessous (jamais un mot barré) ; ceux qui approchent du bord s'effacent
    const scroll = s.scroll.to(Math.max(0, items.indexOf(selected))).step(dt)
    const seen = ease(0.08, 0.92, o)
    items.forEach((id, i) => {
      const word = words.current.get(id) ?? null
      const far = i - scroll
      const past = clamp(far)
      const y = LINE_Y - 8.3 + (far * STEP + 4.3 * past * past * (3 - 2 * past)) * mix(0.72, 1, o)
      const under = 1 - 0.94 * Math.max(0, 1 - ((far - 0.44) / 0.42) ** 2) ** 1.5
      const near = clamp(1 - Math.abs(far))
      const opacity = seen * under * mix(mix(0.4, 0.32, out), 1, near) * mix(1, mix(0.4, 1, near), away) * ease(-3, 7, y) * ease(97, 85, y)
      setStyle(word, 'transform', `translate3d(0,${y.toFixed(2)}cqh,0)`)
      setStyle(word, 'opacity', opacity.toFixed(3))
    })

    // « Quitter » : le trait se remplit tant qu'on appuie, et redescend quand on lâche
    if (holding.current === 'pad' && !confirmHeld()) holding.current = null
    if (!here?.hold) holding.current = null
    s.held = here?.hold ? clamp(s.held + (holding.current ? dt / HOLD_SECONDS : -dt / RELEASE_SECONDS)) : 0
    if (s.held >= 1) {
      s.held = 0
      holding.current = null
      here?.hold?.()
    }

    // Le trait : il part de sous le mot, et va jusqu'où le contenu le demande
    const word = size.current.words.get(selected) ?? 20
    const wanted = here?.lit() ?? 'word'
    // (on tire la barre du morceau : il suit la souris de près)
    s.end.speed = music && player.current?.pulled() ? 44 : 11
    if (s.held > 0) s.end.jump(mix(s.end.value, mix(word, left + long, s.held), 0.5))
    else s.end.to(wanted === 'word' ? word : left + clamp(wanted, 0, long)).step(dt)
    s.rest.to(here?.faint ? 1 : 0).step(dt)
    const end = s.end.value * o
    const at = `translate3d(${(left + bar.left).toFixed(3)}cqh, ${(bar.y - LINE_Y).toFixed(3)}cqh, 0)`
    // (la partie pâle passe SOUS la partie allumée, du même départ : un seul trait, jamais deux bouts séparés)
    setStyle(faint.current, 'width', `${(bar.end - bar.left).toFixed(2)}cqh`)
    setStyle(faint.current, 'transform', `${at} scaleX(${((playing?.rest ?? s.rest.value) * o).toFixed(4)})`)
    setStyle(faint.current, 'visibility', playing?.gone ? 'hidden' : 'inherit')
    here?.frame?.(dt, time)

    // La partie vocale : le trait ondule là où quelqu'un parle. (C'est la suite du même trait : il se replie d'abord par là)
    s.waving = clamp(s.waving + (here?.wave ? dt * 5 : -dt * 7))
    setStyle(wave.current, 'opacity', s.waving.toFixed(2))
    if (here?.wave) {
      const { unit } = size.current
      const to = Math.min(long, end - left)
      let path = ''
      for (let x = 0; x <= to; x += 0.5) path += `${path ? 'L' : 'M'}${(x * unit).toFixed(1)} ${((20 + here.wave(x, time)) * unit).toFixed(1)}`
      wave.current?.firstElementChild?.setAttribute('d', path || 'M0 0')
    }
    const bright = Math.max(0, bar.lit - bar.left) * o
    setStyle(lit.current, 'transform', at)
    setStyle(lit.current, 'width', `${(here?.wave ? Math.min(bright, left) : bright).toFixed(2)}cqh`)
    setStyle(lit.current, 'opacity', playing?.gone ? '0' : clamp(bright / 3).toFixed(3))
    hit.current?.classList.toggle('is-able', !!(here?.seek || here?.hold))
  }
  useFrame(draw)
  // (la toute première image, avant même que la fenêtre soit visible)
  useLayoutEffect(() => draw(0, performance.now()), [])

  // ----- Les boutons de la manette, en bas à droite de l'écran -----
  const quick = !page || page.id === 'service' || page.id === 'game' ? '' : quickLabel(page.id, data)
  const hints: (ControlHint | false)[] = listening
    ? [] // (le lecteur a les siennes)
    : page
    ? [{ pad: 'face-down', label: t('Valider') }, !!quick && { pad: 'face-left', label: quick }, { pad: 'face-right', label: t('Retour') }]
    : [
        !!legend.confirm && { pad: 'face-down', label: legend.confirm },
        !!legend.turn && { pad: 'dpad-h', label: legend.turn },
        !!legend.pair && { pad: 'lb-rb', label: legend.pair },
        !!legend.quick && { pad: 'face-left', label: legend.quick },
        !!onCustomize && { pad: 'face-up', label: t('Personnaliser') },
        selected !== 'resume' && closeHint(data)
      ]

  return (
    <>
      <div className="tr-soft" />
      <div ref={root} className="gm-line-menu" data-role={ITEM_ROLES[selected]} onWheel={onWheel}>
        <span ref={clock} className="tr-clock">
          {clockText(now)}
        </span>
        {items.map((id) => (
          <button
            key={id}
            ref={(node) => {
              if (node) words.current.set(id, node)
              else words.current.delete(id)
            }}
            type="button"
            tabIndex={-1}
            data-mod={id}
            className={`tr-word${id === selected ? ' is-on' : ''}${id === moving ? ' is-drag' : ''}`}
            onPointerDown={(event) => event.button === 0 && !customizing && id === selected && line()?.hold && press('mouse')}
            onClick={() => {
              setListening(false)
              if (id !== selected) {
                if (page) closePage()
                return onSelect(id)
              }
              if (customizing || listening) return
              if (page) return closePage()
              if (!line()?.hold) press('mouse')
            }}
          >
            {itemName(id, data)}
          </button>
        ))}
        <i ref={faint} className="tr-faint" />
        <i ref={lit} className="tr-lit" />
        <svg ref={wave} className="tr-wave" aria-hidden="true">
          <path />
        </svg>
        <div className="tr-right">
          {/* (un clic raté entre deux choses ne ferme pas le menu : il s'arrête ici) */}
          <div className="tr-ground" />
          <div ref={content} className="tr-content">
            <Swap id={page ? `${page.id} ${page.turn}` : selected} out={150}>
              {page ? (
                <div className="tr-page">
                  <LinePage id={page.id} detail={page.detail} onBack={leavePage} actionRef={pageAction} byMouse={byMouse} />
                </div>
              ) : (
                <LineContext.Provider value={{ ...tools, id: selected }}>
                  <LineContent id={selected} />
                </LineContext.Provider>
              )}
            </Swap>
          </div>
        </div>
        {items.includes('music') && (
          <div className="tr-player">
            {/* (le menu se referme : le lecteur se replie dans le trait, tel qu'il est) */}
            <Player handle={player} open={listening} glass byMouse={byMouse} onOpen={() => setListening(true)} onClose={() => setListening(false)} />
          </div>
        )}
        <div ref={hit} className="tr-hit" onPointerDown={onLineDown} onPointerMove={(event) => event.buttons === 1 && pull(event)} />
        {/* (à la manette : son bouton est dans la légende) */}
        {onCustomize && !pad && (
          <button type="button" tabIndex={-1} className="tr-custom" onClick={onCustomize}>
            <Icon name="sliders" />
            {t('Personnaliser')}
          </button>
        )}
      </div>
      <ControlHints hints={hints} />
    </>
  )
}
