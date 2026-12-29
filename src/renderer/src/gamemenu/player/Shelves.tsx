// Le LECTEUR du menu en jeu : les playlists, une rangée par famille (« Pour toi », « Tes playlists », « Les tops »…). Celles
// du joueur, et celles qu'Apple Music propose. De haut en bas, on passe d'une famille à l'autre (c'est Player.tsx qui
// défile, le haut du lecteur se replie en même temps) ; de gauche à droite, on parcourt la famille.
import { memo, useRef, type MutableRefObject, type ReactElement } from 'react'
import type { MusicPlaylist } from '@shared/types'
import Cover from '../../floors/Picture'
import { Icon } from '../icons'
import { clamp, setStyle, Spring } from '../motion'
import type { Shelf } from '../data/useShelves'
import { artwork, put, see, stage, type Geometry } from './geometry'
import { grab, hasMoved } from './pointer'
import { samePlace, type Place } from './where'

export interface ShelvesHandle {
  /** `scroll` : de combien on a défilé ; `push` : de combien le haut du lecteur pousse tout vers le bas ; `cut` : son bas ;
   * `away` : la pochette qui vole entre ici et le haut de sa liste (il ne reste que son nom, jamais deux pochettes). */
  frame: (dt: number, at: { alpha: number; x: number; scroll: number; push: number; cut: number; away: Place | null }) => void
  /** Amène une pochette bien en vue dans sa rangée. */
  reveal: (place: Place, instant?: boolean) => void
  /** Où est une pochette, haut déplié et rien de défilé. */
  spot: (place: Place) => { x: number; y: number }
  /** La pochette d'une autre famille qui est juste au-dessus (ou en dessous) à l'écran, même si les rangées n'ont pas défilé pareil. */
  across: (from: Place, shelf: number) => number
}

interface Props {
  handle: MutableRefObject<ShelvesHandle | null>
  g: Geometry
  glass: boolean
  shelves: Shelf[]
  /** Celle qu'on vise (null : le choix est ailleurs). */
  chosen: Place | null
  /** L'adresse de la playlist qui joue. */
  playing: string | null
  onChoose: (place: Place) => void
  onOpen: (place: Place) => void
  /** Attraper la page, de haut en bas (Player.tsx la fait défiler). */
  onGrab: Parameters<typeof grab>[2]
}

export function Shelves({ handle, g, glass, shelves, chosen, playing, onChoose, onOpen, onGrab }: Props): ReactElement {
  const root = useRef<HTMLDivElement>(null)
  const nodes = useRef<Array<{ name: HTMLElement | null; row: HTMLElement | null }>>([])
  const slides = useRef<Spring[]>([])
  const grabbed = useRef(0)
  const flown = useRef<Element | null>(null)
  const step = g.card + g.gap
  const slide = (shelf: number): Spring => (slides.current[shelf] ??= new Spring(0, 12))
  const count = (shelf: number): number => shelves[shelf]?.playlists.length ?? 0
  // (dans « Le volet », on en voit trois et le début d'une autre : la rangée avance d'une pochette entière)
  const most = (shelf: number): number =>
    glass ? Math.max(0, count(shelf) * step - g.gap + 2 * g.edge - g.width) : Math.max(0, count(shelf) - 3) * step

  handle.current = {
    frame: (dt, { alpha, x, scroll, push, cut, away }) => {
      // (un attribut, pas une classe : React réécrit la classe de la carte)
      const gone = away && nodes.current[away.shelf]?.row?.children[away.col]
      if (gone !== flown.current) {
        flown.current?.removeAttribute('data-away')
        gone?.setAttribute('data-away', '')
        flown.current = gone ?? null
      }
      if (!see(root.current, alpha)) return
      put(root.current, x, 0)
      setStyle(root.current, '--cut', `${cut.toFixed(2)}cqh`)
      shelves.forEach((_, i) => {
        const at = slide(i).step(dt)
        const y = g.tall + g.air + i * g.block - scroll + push
        const node = nodes.current[i]
        if (!node) return
        const seen = y < g.height + 1 && y + g.block > 0
        setStyle(node.name, 'display', seen ? 'block' : 'none')
        setStyle(node.row, 'display', seen ? 'block' : 'none')
        if (!seen) return
        put(node.name, g.edge, y)
        put(node.row, g.edge - at, y + 3.9)
      })
    },
    reveal: ({ shelf, col }, instant = false) => {
      const row = slide(shelf)
      let left = row.target
      if (glass) {
        const x = col * step
        if (x - step * 0.6 < left) left = x - step * 0.6
        if (x + g.card * 1.7 + 2 * g.edge > left + g.width) left = x + g.card * 1.7 + 2 * g.edge - g.width
      } else left = clamp(Math.round(left / step), col - 2, Math.max(0, col - 1)) * step
      left = clamp(left, 0, most(shelf))
      row.speed = 12
      if (instant) row.jump(left)
      else row.to(left)
    },
    spot: ({ shelf, col }) => ({ x: g.edge + col * step - slide(shelf).value, y: g.tall + g.air + 3.9 + shelf * g.block }),
    across: (from, shelf) => clamp(Math.round((from.col * step - slide(from.shelf).target + slide(shelf).target) / step), 0, Math.max(0, count(shelf) - 1))
  }

  const placeOf = (target: EventTarget): Place | null => {
    const card = (target as HTMLElement).closest<HTMLElement>('[data-col]')
    return card ? { shelf: Number(card.dataset.shelf), col: Number(card.dataset.col) } : null
  }
  return (
    <div
      ref={root}
      className={`mp-home${chosen ? ' has-choice' : ''}`}
      onPointerDown={(event) => grab(event, 'y', onGrab)}
      onPointerMove={(event) => {
        const place = hasMoved(event) ? placeOf(event.target) : null
        if (place && !samePlace(place, chosen)) onChoose(place)
      }}
      onClick={(event) => {
        const place = placeOf(event.target)
        if (place) onOpen(place)
      }}
    >
      {shelves.map((shelf, i) => {
        const nodesOf = (nodes.current[i] ??= { name: null, row: null })
        return (
          <section key={shelf.id}>
            <h3 ref={(node) => void (nodesOf.name = node)} className={`mp-name${chosen?.shelf === i ? ' is-here' : ''}`}>
              {shelf.name}
            </h3>
            <div
              ref={(node) => void (nodesOf.row = node)}
              className="mp-row"
              onPointerDown={(event) =>
                grab(event, 'x', {
                  start: () => (grabbed.current = slide(i).value),
                  move: (distance) => void (slide(i).to(clamp(grabbed.current - distance, -4, most(i) + 4)).speed = 40),
                  drop: (speed) => {
                    const x = clamp(slide(i).value - speed * 0.3, 0, most(i))
                    slide(i).to(glass ? x : Math.min(most(i), Math.round(x / step) * step)).speed = 6
                  }
                })
              }
            >
              {shelf.playlists.map((playlist, col) => (
                <Card
                  key={playlist.uri}
                  playlist={playlist}
                  image={artwork(playlist.image, coverPixels(g))}
                  shelf={i}
                  col={col}
                  left={col * step}
                  side={g.card}
                  on={chosen?.shelf === i && chosen.col === col}
                  now={playlist.uri === playing}
                />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

/** La taille demandée pour une pochette : celle d'une playlist ouverte (la même image vole de l'une à l'autre, sans se recharger). */
export const coverPixels = (g: Geometry): number => Math.ceil((g.cover.size * stage.unit * window.devicePixelRatio) / 60) * 60

interface CardProps {
  playlist: MusicPlaylist
  image: string | null
  shelf: number
  col: number
  left: number
  side: number
  on: boolean
  now: boolean
}

const Card = memo(function Card({ playlist, image, shelf, col, left, side, on, now }: CardProps): ReactElement {
  return (
    <button
      type="button"
      tabIndex={-1}
      className={`mp-card${on ? ' is-on' : ''}${now ? ' is-now' : ''}`}
      data-shelf={shelf}
      data-col={col}
      style={{ left: `${left}cqh`, width: `${side}cqh`, height: `${side}cqh` }}
    >
      <Cover
        src={image}
        className=""
        lazy
        instead={
          <i className="mp-blank">
            <Icon name={playlist.uri === 'liked' ? 'heartFull' : 'music'} />
          </i>
        }
      />
      <span>{playlist.name}</span>
    </button>
  )
})
