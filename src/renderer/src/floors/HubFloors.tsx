// Le MENU SOUS LE HUB : on y descend avec le stick, la molette, ou la poignée en bas de l'écran.
//
// Le carrousel se replie en une petite pile de jaquettes, en haut à gauche, et des LIGNES arrivent dessous, comme posées sur un
// tambour (MenuLine.tsx) : ce jeu, la musique, les amis. C'est le joueur qui choisit lesquelles, et dans quel ordre
// (« Personnaliser », ArrangeLines.tsx). Choisi par Isaac dans la maquette « Tout au clair », 28/12/2026
// (docs/decisions/0075-…).
//
//  - gauche / droite passent sur tout ce qu'il y a dans la ligne, dans l'ordre ; haut / bas changent TOUJOURS de ligne ;
//  - à la souris, on change de ligne à la molette ou d'un clic, JAMAIS parce qu'elle est passée quelque part ;
//  - ce qui est choisi, c'est ce qui a le focus (Choice.tsx), sauf dans la ligne du jeu, qui choisit à sa façon (GameRow.tsx).
import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject, type PointerEvent, type ReactElement, type WheelEvent } from 'react'
import { t } from '@shared/i18n'
import { Icon } from '../gamemenu/icons'
import type { NavAction } from '../input/actions'
import { focusOptions } from '../input/focusNav'
import { getInputMode, useInputMode } from '../input/inputMode'
import { playConfirm } from '../uiSounds'
import ArrangeLines from './ArrangeLines'
import FloorMarks from './FloorMarks'
import FriendsRow from './FriendsRow'
import GameRow, { type GameRowHold } from './GameRow'
import GameTitle from './GameTitle'
import { arrange, lineName, underTheHub, useArranging, useMenuLines, type LineId } from './hubLines'
import LibrariesRow from './LibrariesRow'
import { MenuContentProvider, useContentOf, type FloorContent } from './menuContent'
import type { MenuSpot } from './menuHints'
import MenuLine, { lineTops } from './MenuLine'
import { clamp, moved, Spring, useFrame, useStage } from './motion'
import MusicRow from './MusicRow'
import NewsRow from './NewsRow'
import PcRow from './PcRow'
import PlayingRow from './PlayingRow'
import './floors.css'
import './floorLines.css'
import './floorCards.css'
import './floorDrawings.css'
import './hubMenu.css'

interface Props extends FloorContent {
  /** La ligne où l'on est (0 = le carrousel : le menu est fermé). */
  floor: number
  /** `quiet` : sans son (la même ligne, qui a changé de rang). */
  onFloor: (floor: number, quiet?: boolean) => void
  /** Petit « tic » quand le choix bouge (réglage du son du défilement). */
  onTick: () => void
  /** Les boutons de la manette et les touches (App.tsx) : dit s'il s'en est occupé. */
  actionRef: MutableRefObject<((action: NavAction) => boolean) | null>
  /** Où l'on est, pour la légende de la manette (App.tsx). */
  onPlace: (spot: MenuSpot) => void
  /** La poignée sous le carrousel se montre (carrousel à l'écran, à la souris ou au clavier). */
  peek: boolean
  /** Une page ou une fenêtre est ouverte par-dessus : le choix sera repris quand elle s'en ira. */
  covered: boolean
}

/** Temps minimum entre deux changements de ligne à la molette (une molette envoie plein de petits crans). */
const WHEEL_GAP_MS = 380
/** Une ligne qui arrive n'a pas tout de suite de quoi être choisi : on réessaie pendant ce temps. */
const TRY_MS = 3000

const ROWS: Record<Exclude<LineId, 'game'>, () => ReactElement> = {
  playing: PlayingRow,
  music: MusicRow,
  friends: FriendsRow,
  news: NewsRow,
  libraries: LibrariesRow,
  pc: PcRow
}

export default function HubFloors(props: Props): ReactElement {
  const { floor, onFloor, onTick, actionRef, onPlace, peek, covered, playing } = props
  const open = floor > 0
  const content = useContentOf(props, open)
  const { game, data } = content
  const lines = useMenuLines(!!playing, !!game)
  const arranging = useArranging()
  const pad = useInputMode() === 'pad'
  useStage()
  const at = clamp(floor - 1, 0, lines.length - 1)
  const here = lines[at]
  const root = useRef<HTMLDivElement>(null)
  const gameRow = useRef<GameRowHold | null>(null)
  /** Le dernier geste venait de la souris : elle choisit en survolant, on ne prend rien à sa place. */
  const byMouse = useRef(false)
  /** Ce qui était choisi dans chaque ligne, jusqu'à ce que le menu se ferme. */
  const last = useRef<Partial<Record<LineId, string>>>({})
  const [heights, setHeights] = useState<Partial<Record<LineId, number>>>({})

  // Une ligne arrive, part ou change de place : on reste sur la nôtre
  const stay = useRef({ floor, id: here })
  useLayoutEffect(() => {
    const before = stay.current
    const n = lines.indexOf(before.id)
    if (!open || before.floor !== floor || n + 1 === floor) {
      stay.current = { floor, id: here }
      return
    }
    const to = n >= 0 ? n + 1 : Math.min(floor, lines.length)
    stay.current = { floor: to, id: lines[to - 1] }
    if (to !== floor) onFloor(to, true)
  }, [floor, lines.join()])

  // ---------- Ce qui est choisi, c'est ce qui a le focus ----------
  const lineBox = (id: LineId): HTMLElement | null => root.current?.querySelector<HTMLElement>(`[data-line="${id}"]`) ?? null
  const take = (id: LineId): boolean => {
    const box = lineBox(id)
    if (!box) return false
    if (box.contains(document.activeElement)) return true
    const k = last.current[id]
    const target =
      (k && box.querySelector<HTMLElement>(`[data-k="${CSS.escape(k)}"]`)) || box.querySelector<HTMLElement>('[data-first]') || box.querySelector<HTMLElement>('.hm-choice')
    target?.focus(focusOptions())
    return box.contains(document.activeElement)
  }
  const letGo = (): void => {
    const now = document.activeElement
    if (now instanceof HTMLElement && root.current?.contains(now)) now.blur()
  }
  useEffect(() => {
    if (arranging) return
    if (!open) return letGo()
    if (covered) return
    if (getInputMode() === 'pad') byMouse.current = false
    if (here === 'game') {
      letGo()
      gameRow.current?.tell()
      return
    }
    // (la ligne arrive à peine : on réessaie tant que rien n'est pris)
    let stop = false
    const until = performance.now() + TRY_MS
    const attempt = (): void => {
      if (stop || byMouse.current) return
      if (!take(here) && performance.now() < until) requestAnimationFrame(attempt)
    }
    attempt()
    return () => {
      stop = true
    }
  }, [open, here, covered, arranging])
  // (refermé : la prochaine fois, on repart du début)
  useEffect(() => {
    if (open) return
    arrange(false)
    last.current = {}
  }, [open])
  // (la moindre touche : ce n'est plus la souris qui choisit)
  useEffect(() => {
    const press = (): void => {
      byMouse.current = false
    }
    window.addEventListener('keydown', press, true)
    return () => window.removeEventListener('keydown', press, true)
  }, [])

  // ---------- Les touches ----------
  const arrangeKeys = useRef<((action: NavAction) => void) | null>(null)
  const goLine = (step: 1 | -1, lowest: 0 | 1): void => {
    const to = clamp(floor + step, lowest, lines.length)
    if (to !== floor) onFloor(to)
  }
  actionRef.current = (action) => {
    if (!open) return false
    byMouse.current = false
    if (action === 'search' || action === 'settings') return false
    if (arranging) {
      arrangeKeys.current?.(action)
      return true
    }
    if (here === 'game' && gameRow.current?.act(action)) return true
    const box = lineBox(here)
    const focused = document.activeElement
    const now = focused instanceof HTMLElement && box?.contains(focused) ? focused.closest<HTMLElement>('.hm-choice') : null
    switch (action) {
      // « Bas » va TOUJOURS à la ligne suivante, « haut » à celle d'avant (docs/decisions/0035 : traverser des étages de
      // boutons, « ça bloque la fluidité »)
      case 'up':
        goLine(-1, 0)
        return true
      case 'down':
        goLine(1, 0)
        return true
      case 'prevLibrary':
        goLine(-1, 1)
        return true
      case 'nextLibrary':
        goLine(1, 1)
        return true
      case 'left':
      case 'right': {
        if (here === 'game') return true
        if (now) {
          const all = [...box!.querySelectorAll<HTMLElement>('.hm-choice')].filter((one) => one.offsetWidth > 0)
          const next = all[all.indexOf(now) + (action === 'right' ? 1 : -1)]
          if (!next) return true
          next.focus(focusOptions())
        } else take(here)
        onTick()
        return true
      }
      case 'confirm':
        if (now) {
          playConfirm()
          now.click()
        } else if (here !== 'game') take(here)
        return true
      case 'back':
        onFloor(0) // (avec son petit bruit à lui)
        return true
      case 'edit':
        playConfirm()
        arrange(true)
        return true
      case 'zoom':
        onFloor(0)
        return false
      default:
        return true
    }
  }

  // ---------- La souris : survoler choisit DANS la ligne où l'on est, jamais une autre ligne ----------
  const onMove = (e: PointerEvent): void => {
    if (!open || !moved(e)) return
    byMouse.current = true
    if (arranging) return
    const one = (e.target as HTMLElement).closest<HTMLElement>('.hm-choice')
    if (one && one !== document.activeElement && lineBox(here)?.contains(one)) one.focus({ preventScroll: true })
  }
  const lastStep = useRef(0)
  const lastTurn = useRef(0)
  /** Un cran de molette = une ligne. Un pavé tactile envoie une rafale de petits crans : un geste = une ligne aussi. */
  const wheelStep = (e: WheelEvent): 1 | -1 | 0 => {
    const size = Math.abs(e.deltaY)
    if (size < 8) return 0
    const now = performance.now()
    const burst = size < 80 && now - lastTurn.current < 140
    lastTurn.current = now
    if (burst || now - lastStep.current < WHEEL_GAP_MS) return 0
    lastStep.current = now
    return e.deltaY > 0 ? 1 : -1
  }
  const onWheel = (e: WheelEvent): void => {
    if (!open || arranging) return
    const step = wheelStep(e)
    if (!step) return
    byMouse.current = true
    goLine(step, 0)
  }
  const goByMouse = (to: number): void => {
    byMouse.current = true
    onFloor(to)
  }

  const opening = useRef(new Spring(open ? 1 : 0, 9.5)).current
  opening.speed = open ? 9.5 : 19 // (il part deux fois plus vite qu'il n'arrive : la place se libère)
  opening.to(open ? 1 : 0)
  useFrame((dt) => opening.step(dt))

  const tops = lineTops(lines, at, heights)
  const aboutPlaying = here === 'playing' && !!playing
  return (
    <MenuContentProvider value={content}>
      <div className={`hub-floors-veil${open ? ' is-open' : ''}`} aria-hidden="true" />
      <div
        ref={root}
        className={`hub-floors hm${open ? ' is-open' : ''}${arranging ? ' is-arranging' : ''}`}
        onWheel={onWheel}
        onPointerMove={onMove}
        onFocusCapture={(e) => {
          const choice = (e.target as HTMLElement).closest<HTMLElement>('.hm-choice')
          const id = choice?.closest<HTMLElement>('[data-line]')?.dataset.line as LineId | undefined
          if (!choice || !id) return
          last.current[id] = choice.dataset.k
          onPlace({ at: 'choice', verb: choice.dataset.verb })
        }}
      >
        {open && <button type="button" className="hub-floors-back" tabIndex={-1} aria-label={t('Revenir aux jeux')} onClick={() => (arranging ? arrange(false) : goByMouse(0))} />}
        {game && (
          <GameTitle
            name={aboutPlaying ? playing.name : game.name}
            logo={aboutPlaying && playing.id !== game.id ? null : (data.art?.logo ?? null)}
            shown={open && (here === 'game' || here === 'playing')}
            opening={opening}
          />
        )}
        <div className="hm-body">
          <div className="floor-drum hm-drum">
            {lines.map((id, n) => {
              const Row = id === 'game' ? null : ROWS[id]
              return (
                <MenuLine
                  key={id}
                  id={id}
                  away={n - at}
                  y={tops[n]}
                  height={heights[id]}
                  open={open}
                  opening={opening}
                  wide={id === 'game'}
                  onGo={() => {
                    playConfirm()
                    goByMouse(n + 1)
                  }}
                  onHeight={(height) => setHeights((all) => (Math.abs((all[id] ?? 0) - height) < 0.2 ? all : { ...all, [id]: height }))}
                >
                  {Row ? <Row /> : <GameRow here={open && n === at} hold={gameRow} onSpot={onPlace} onTick={onTick} />}
                </MenuLine>
              )
            })}
          </div>
        </div>
        <FloorMarks labels={[t('Jeux'), ...lines.map(lineName)]} at={floor} open={open && !arranging} onPick={goByMouse} />
        {!pad && (
          <button
            type="button"
            tabIndex={-1}
            className="hm-arrange"
            onClick={() => {
              playConfirm()
              arrange(!arranging)
            }}
          >
            <Icon name="sliders" />
            {t('Personnaliser')}
          </button>
        )}
        <ArrangeLines open={open && arranging} actionRef={arrangeKeys} onPlace={onPlace} byMouse={byMouse} />
      </div>
      {/* La poignée, sous le carrousel : un clic (ou la molette vers le bas dessus) et le menu arrive. À part, par-dessus le
          carrousel : dans .hub-floors, la marge des infos du jeu la recouvrait. */}
      <button
        type="button"
        tabIndex={-1}
        className={`hub-floors-peek${peek && !open ? ' is-shown' : ''}`}
        onClick={() => goByMouse(1)}
        onWheel={(e) => {
          if (!open && wheelStep(e) > 0) goByMouse(1)
        }}
      >
        <span className="hub-floors-peek-label">{underTheHub(lines)}</span>
        <svg className="hub-floors-peek-chevron" viewBox="0 0 24 12" aria-hidden="true">
          <path d="M3 2.5 12 9.5 21 2.5" />
        </svg>
      </button>
    </MenuContentProvider>
  )
}
