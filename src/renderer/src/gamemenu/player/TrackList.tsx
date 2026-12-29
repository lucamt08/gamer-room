// Le LECTEUR du menu en jeu : TOUS les morceaux d'une playlist, qu'il y en ait 19 ou 2 000. Seules les lignes visibles (et
// deux de chaque côté) existent vraiment. Molette, attraper et lancer, flèches, manette, ou la petite prise sur le côté.
import { memo, useEffect, useRef, useState, type MutableRefObject, type ReactElement, type ReactNode, type WheelEvent } from 'react'
import { flushSync } from 'react-dom'
import type { MusicTrack } from '@shared/types'
import { formatTime } from '../../components/useSpotify'
import Cover from '../../floors/Picture'
import { Bars } from '../parts'
import { clamp, setStyle, Spring } from '../motion'
import { artwork, put, see, size, stage } from './geometry'
import { grab, hasMoved, wheelNotches } from './pointer'

/** Hauteur d'une ligne. (la même dans lists.css) */
export const ROW = 5.9
/** De la place sous la dernière. */
const FOOT = 5

export interface TrackListHandle {
  scroll: Spring
  /** `drop` : de combien elle est descendue en ce moment (elle arrive, ou repart) ; `cut` : de combien son bas est caché ; `x` : de
   * combien elle est poussée de côté ; `live` : on peut y cliquer. */
  frame: (dt: number, strength: number, at: { drop?: number; cut?: number; x?: number; live?: boolean }) => void
  /** Garde une ligne bien en vue, jamais collée au bord. */
  follow: (row: number, instant?: boolean) => void
  wheel: (event: WheelEvent) => void
  /** Combien de lignes tiennent à l'écran. */
  page: () => number
}

interface Props {
  handle: MutableRefObject<TrackListHandle | null>
  /** Sa place (cqh), et la hauteur de ce qui est au-dessus des lignes. */
  place: { x: number; y: number; w: number; h: number; header: number }
  /** La playlist : on en change, les lignes arrivent. */
  id: string
  tracks: MusicTrack[]
  /** Ce qui est au-dessus des lignes, et défile avec elles. */
  header?: ReactNode
  /** En bas, après la dernière (« Un instant… », un problème). */
  footer?: ReactNode
  /** La ligne choisie (-1 : le choix est ailleurs), et celle qui joue. */
  chosen: number
  playing: number
  still: boolean
  onRow: (row: number) => void
  onPick: (row: number) => void
}

export function TrackList({ handle, place, id, tracks, header, footer, chosen, playing, still, onRow, onPick }: Props): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLElement>(null)
  const [shown, setShown] = useState({ first: 0, last: 11 })
  const move = useRef({ scroll: new Spring(0, 13), moving: new Spring(0, 9), notches: wheelNotches(), grabbed: 0 }).current
  const { scroll } = move

  const max = Math.max(0, tracks.length * ROW + place.header + FOOT - place.h)
  const stay = (v: number): number => clamp(v, 0, max)
  // (au bout, la liste résiste, puis revient)
  const soft = (v: number): number => (v < 0 ? v * 0.3 : v > max ? max + (v - max) * 0.3 : v)
  const thumbAt = (): { track: number; length: number; at: number } => {
    const track = place.h - 3 - FOOT
    const length = Math.max(5, track * (place.h / (max + place.h)))
    return { track, length, at: max > 0 ? (scroll.value / max) * (track - length) : 0 }
  }

  // Les lignes arrivent l'une après l'autre, une seule fois, quand les premiers morceaux sont là
  const ready = tracks.length > 0
  const [settled, setSettled] = useState<string | null>(null)
  useEffect(() => {
    if (!ready || settled === id) return
    const timer = setTimeout(() => setSettled(id), 1_000)
    return () => clearTimeout(timer)
  }, [id, ready, settled])

  handle.current = {
    scroll,
    frame: (dt, strength, { drop = 0, cut = 0, x = 0, live = strength > 0.5 }) => {
      if (scroll.speed < 8 && scroll.velocity === 0) scroll.speed = 13
      const y = scroll.step(dt)
      if (!see(box.current, strength, live)) return
      put(box.current, place.x + x, place.y + drop)
      size(box.current, place.w, Math.max(0, place.h - drop - cut))
      // (un fondu en haut seulement quand il y a des lignes au-dessus)
      setStyle(box.current, '--above', `${(3 * clamp(y / 3)).toFixed(2)}cqh`)
      put(inner.current, 0, -y)
      const first = Math.max(0, Math.floor((y - place.header) / ROW / 2) * 2 - 2)
      const last = Math.ceil((y - place.header + place.h) / ROW / 2) * 2 + 2
      // (dessinées tout de suite, avant que l'image ne parte à l'écran : jamais une ligne vide)
      if (first !== shown.first || last !== shown.last) flushSync(() => setShown({ first, last }))
      const moving = move.moving.to(Math.abs(scroll.velocity) > 2 ? 1 : 0).step(dt)
      if (see(thumb.current, max > 1 && cut < 1 ? 0.25 + 0.6 * moving : 0, live)) {
        const { length, at } = thumbAt()
        put(thumb.current, place.w - 0.5, 3 + at)
        size(thumb.current, 0.34, length)
      }
    },
    follow: (row, instant = false) => {
      const y = place.header + row * ROW
      const room = Math.min(ROW * 2.2, place.h * 0.28)
      let to = scroll.target
      if (y - room < to) to = y - room
      if (y + ROW + room > to + place.h - FOOT / 2) to = y + ROW + room - place.h + FOOT / 2
      // (premier morceau : tout en haut, avec la pochette de la playlist)
      if (row <= 0) to = 0
      to = stay(to)
      if (instant) scroll.jump(to)
      else if (to !== scroll.target) scroll.to(to).speed = 13
    },
    wheel: (event) => void (scroll.to(stay(scroll.target + move.notches(event) * 3 * ROW)).speed = 13),
    page: () => Math.max(1, Math.floor(place.h / ROW) - 2)
  }

  const rowOf = (target: EventTarget): number => Number((target as HTMLElement).closest<HTMLElement>('[data-row]')?.dataset.row ?? -1)
  const entering = settled !== id
  return (
    <div
      ref={box}
      className={`mp-tracks${entering ? ' is-entering' : ''}`}
      onPointerMove={(event) => {
        const row = hasMoved(event) ? rowOf(event.target) : -1
        if (row >= 0 && row !== chosen) onRow(row)
      }}
      onClick={(event) => {
        const row = rowOf(event.target)
        if (row >= 0) onPick(row)
      }}
      onPointerDown={(event) =>
        grab(event, 'y', {
          start: () => (move.grabbed = scroll.value),
          move: (distance) => void (scroll.to(soft(move.grabbed - distance)).speed = 40),
          drop: (speed) => void (scroll.to(stay(scroll.value - speed * 0.36)).speed = 5.5)
        })
      }
    >
      <div ref={inner} className="mp-tracks-in">
        {header}
        {tracks.slice(shown.first, shown.last + 1).map((track, i) => {
          const row = shown.first + i
          return <Row key={row} row={row} top={place.header + row * ROW} late={entering ? Math.min(i, 11) : 0} track={track} chosen={row === chosen} now={row === playing} still={still} />
        })}
        {footer && (
          <p className="mp-foot" style={{ top: `${place.header + tracks.length * ROW + 0.8}cqh` }}>
            {footer}
          </p>
        )}
      </div>
      <i
        ref={thumb}
        className="mp-thumb"
        onClick={(event) => event.stopPropagation()}
        onPointerDown={(event) => {
          event.stopPropagation()
          event.currentTarget.setPointerCapture(event.pointerId)
          const [y, from] = [event.clientY, scroll.value]
          const node = event.currentTarget
          const pull = (one: PointerEvent): void => {
            const { track, length } = thumbAt()
            scroll.to(stay(from + ((one.clientY - y) / stage.unit / Math.max(1, track - length)) * max)).speed = 40
          }
          const drop = (): void => {
            node.removeEventListener('pointermove', pull)
            node.removeEventListener('lostpointercapture', drop)
          }
          node.addEventListener('pointermove', pull)
          node.addEventListener('lostpointercapture', drop)
        }}
      />
    </div>
  )
}

interface RowProps {
  row: number
  top: number
  late: number
  track: MusicTrack
  chosen: boolean
  now: boolean
  still: boolean
}

const Row = memo(function Row({ row, top, late, track, chosen, now, still }: RowProps): ReactElement {
  return (
    <div className={`mp-track${chosen ? ' is-on' : ''}${now ? ' is-now' : ''}`} data-row={row} style={{ top: `${Math.round(top * 100) / 100}cqh`, ['--late' as string]: late }}>
      <span className="mp-number">{now ? <Bars still={still} /> : row + 1}</span>
      <TrackWords track={track} />
    </div>
  )
})

/** Une ligne d'une liste : la petite pochette, le titre, l'artiste et la durée. (aussi dans « Ensuite » et la recherche) */
export function TrackWords({ track }: { track: MusicTrack }): ReactElement {
  const image = artwork(track.image, 120)
  return (
    <>
      <Cover src={image} className="" lazy instead={<i className="mp-blank" />} />
      <span className="mp-words">
        <b>{track.title}</b>
        <small>{track.artist}</small>
      </span>
      <span className="mp-long">{track.durationMs > 0 ? formatTime(track.durationMs) : ''}</span>
    </>
  )
}
