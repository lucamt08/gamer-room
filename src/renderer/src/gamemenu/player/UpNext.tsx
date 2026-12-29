// Le LECTEUR du menu en jeu : « Ensuite », les morceaux d'après, sous « En écoute ». Quand un morceau passe, les suivants
// montent d'un rang, celui qui part aussi.
import { useRef, type MutableRefObject, type ReactElement } from 'react'
import { t } from '@shared/i18n'
import { clamp, setStyle, Spring } from '../motion'
import { put, see, type Geometry } from './geometry'
import { hasMoved } from './pointer'
import type { Queue } from './queue'
import { TrackWords } from './TrackList'

export interface UpNextHandle {
  /** `deep` : de combien il est déplié. */
  frame: (dt: number, x: number, deep: number) => void
}

interface Props {
  handle: MutableRefObject<UpNextHandle | null>
  g: Geometry
  queue: Queue
  /** Le morceau visé (0 : le prochain ; -1 : le choix est ailleurs). */
  chosen: number
  onChoose: (index: number) => void
  onPick: (index: number) => void
}

export function UpNext({ handle, g, queue, chosen, onChoose, onPick }: Props): ReactElement {
  const root = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const name = useRef<HTMLHeadingElement>(null)
  const rows = useRef(new Map<number, HTMLDivElement>())
  const move = useRef({ slide: new Spring(0, 11), at: queue.at }).current
  const { row, count } = g.queue
  // (celui qui vient de passer aussi : on le voit partir)
  const list = queue.list.filter((one) => one.rank > queue.at - 4 && one.rank <= queue.at + count + 3)

  handle.current = {
    frame: (dt, x, deep) => {
      const further = queue.at - move.at
      move.at = queue.at
      if (!see(root.current, deep, false)) return void move.slide.jump(0)
      if (Math.abs(further) <= count) move.slide.value += further
      const slide = move.slide.to(0).step(dt)
      put(name.current, x + g.edge, g.tall + 1.3 + (1 - deep) * 3)
      put(box.current, x, g.queue.y + (1 - deep) * 5)
      for (const [rank, node] of rows.current) {
        const y = rank - queue.at - 1 + slide
        const seen = y > -1 && y < count
        setStyle(node, 'display', seen ? 'flex' : 'none')
        if (!seen) continue
        put(node, 0, y * row)
        setStyle(node, 'opacity', (clamp(1 + y * 1.6) * clamp((count - y) * 1.6)).toFixed(3))
      }
    }
  }

  const indexOf = (target: EventTarget): number => {
    const node = (target as HTMLElement).closest<HTMLElement>('[data-rank]')
    return node ? Number(node.dataset.rank) - queue.at - 1 : -1
  }
  return (
    <div ref={root} className="mp-next">
      <h3 ref={name} className={`mp-name${chosen >= 0 ? ' is-here' : ''}`}>
        {list.some((one) => one.rank > queue.at) ? t('Ensuite') : ''}
      </h3>
      <div
        ref={box}
        className="mp-queue"
        onPointerMove={(event) => {
          const index = hasMoved(event) ? indexOf(event.target) : -1
          if (index >= 0 && index !== chosen) onChoose(index)
        }}
        onClick={(event) => {
          const index = indexOf(event.target)
          if (index >= 0) onPick(index)
        }}
      >
        {list.map((one) => (
          <div
            key={one.key}
            ref={(node) => void (node ? rows.current.set(one.rank, node) : rows.current.delete(one.rank))}
            className={`mp-track${chosen === one.rank - queue.at - 1 ? ' is-on' : ''}`}
            data-rank={one.rank}
          >
            <TrackWords track={one.track} />
          </div>
        ))}
      </div>
    </div>
  )
}
