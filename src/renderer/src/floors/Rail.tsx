// Une RANGÉE du menu sous le carrousel : des éléments côte à côte ; celui qui est choisi grandit, ses voisins s'écartent,
// et la rangée ne glisse que s'il le faut (jamais un élément à moitié dehors). Sert aux lignes et à leurs tiroirs
// (FloorLine.tsx). Les places sont calculées ici, image par image (motion.ts), en % de la hauteur de l'écran.
//
// Souris : la survoler choisit (seulement si elle bouge), un clic agit, et on peut attraper la rangée et la lancer.
import { useEffect, useRef, type ReactNode } from 'react'
import { clamp, css, ease, grab, mix, moved, put, see, Spring, stage, useFrame, wake } from './motion'

export interface RailItem {
  id: string
  /** Largeur ÷ hauteur. */
  ratio: number
  /** Un peu effacé (un ami hors ligne…). */
  dim?: boolean
  /** Place en plus avant lui (il commence un autre groupe). */
  space?: number
}

interface Props<T extends RailItem> {
  items: T[]
  /** Le rang de l'élément choisi. */
  at: number
  /** C'est dans cette rangée qu'on est (sinon aucun élément n'est agrandi). */
  active: boolean
  /** Hauteur d'un élément, et de celui qui est choisi. */
  small: number
  big: number
  gap: number
  left: number
  right: number
  /** Hauteur qui ne bouge pas quand un élément grandit : le bas des dessins (les noms sont dessous). Sinon, `align`. */
  pivot?: number
  align?: 'top' | 'bottom'
  /** Hauteur dans laquelle les éléments sont dessinés, si ce n'est pas `big` : ils sont alors mis à l'échelle. */
  base?: number
  /** Place en plus de chaque côté de l'élément choisi. */
  air?: number
  /** La rangée y note où sera l'élément choisi, une fois tout en place (depuis le bord gauche de l'écran). */
  spot?: { x: number }
  onPick: (n: number) => void
  onOpen: (n: number) => void
  render: (item: T, on: boolean, n: number) => ReactNode
  className?: string
}

/** Un élément qui arrive au milieu des autres : le temps qu'ils s'écartent, puis son fondu (secondes). */
const ROOM_S = 0.3
const FADE_S = 0.28

export default function Rail<T extends RailItem>(props: Props<T>) {
  const { items, at, active, small, big, gap, left, right, pivot, align = 'top', base = big, air = 0, render, className = '' } = props
  const box = useRef<HTMLDivElement>(null)
  const latest = useRef(props)
  latest.current = props
  const m = useRef({
    pos: new Spring(at, 13),
    grow: new Spring(active ? 1 : 0, 12),
    scroll: new Spring(0, 11),
    left: new Spring(left, 13),
    drag: null as null | { scroll: number },
    ids: [] as string[],
    /** Où chaque élément a été dessiné, et ce qu'il lui reste à glisser quand la liste a changé. */
    drawn: new Map<string, number>(),
    slides: new Map<string, Spring>(),
    /** Ceux qui arrivent au milieu des autres : depuis combien de temps (en secondes). */
    coming: new Map<string, number>(),
    max: 0
  }).current

  /** Les places des éléments quand la rangée est à `p` (entre deux éléments, pendant le mouvement). */
  const layout = (p: number, grow: number): { x: number; w: number; h: number }[] => {
    let x = 0
    return items.map((item, n) => {
      const near = ease(0, 1, clamp(1 - Math.abs(n - p))) * grow
      const h = mix(small, big, near)
      x += (item.space ?? 0) + (n > 0 ? air * near : 0)
      const spot = { x, w: h * item.ratio, h }
      x += spot.w + gap + air * near
      return spot
    })
  }

  // La liste a changé. Un élément arrive ou s'en va (les succès qu'on vient de lire, un ami qui se connecte…) : les autres
  // glissent jusqu'à leur nouvelle place. Une tout autre liste : on repart à sa place, sans traverser l'ancienne.
  const ids = items.map((item) => item.id)
  if (ids.join('|') !== m.ids.join('|')) {
    const was = Math.round(m.pos.value)
    const now = ids.indexOf(m.ids[was])
    m.ids = ids
    m.slides.clear()
    if (active && now >= 0) {
      m.pos.value += now - was
      layout(m.pos.value, m.grow.value).forEach((spot, n) => {
        const from = m.drawn.get(ids[n])
        if (from === undefined || Math.abs(from - spot.x) < 0.01) return
        const slide = new Spring(from - spot.x, 11)
        slide.to(0)
        m.slides.set(ids[n], slide)
      })
      // (un nouveau n'apparaît que quand les autres lui ont laissé la place)
      if (m.slides.size > 0) for (const id of ids) if (!m.drawn.has(id)) m.coming.set(id, 0)
    } else {
      m.pos.jump(at)
      m.scroll.jump(0)
      m.coming.clear()
    }
    m.drawn.clear()
  }
  m.pos.to(at)
  m.grow.to(active ? 1 : 0)
  m.left.to(left)

  // De combien la rangée doit glisser pour que l'élément choisi soit bien visible (avec un bout de ses voisins)
  const rest = layout(at, active ? 1 : 0)
  const total = rest.length > 0 ? rest[rest.length - 1].x + rest[rest.length - 1].w : 0
  const room = stage.W - left - right
  m.max = Math.max(0, total - room)
  if (!m.drag) {
    const me = rest[at]
    let s = clamp(m.scroll.target, 0, m.max)
    if (me) {
      const margin = Math.min(6, room * 0.06)
      const after = at < items.length - 1 ? margin : 0
      const before = at > 0 ? margin : 0
      if (me.x + me.w - s > room - after) s = me.x + me.w - room + after
      if (me.x - s < before) s = me.x - before
    }
    m.scroll.to(clamp(s, 0, m.max))
    if (props.spot && me) props.spot.x = left + me.x - m.scroll.target
  }

  useFrame((dt) => {
    const node = box.current
    if (!node) return false
    let go = m.pos.step(dt)
    go = m.grow.step(dt) || go
    go = m.scroll.step(dt) || go
    go = m.left.step(dt) || go
    const p = m.pos.value
    const spots = layout(p, m.grow.value)
    for (let n = 0; n < node.children.length; n++) {
      const card = node.children[n] as HTMLElement
      const spot = spots[n]
      if (!spot) continue
      const slide = m.slides.get(items[n].id)
      if (slide) go = slide.step(dt) || go
      const at = spot.x + (slide?.value ?? 0)
      m.drawn.set(items[n].id, at)
      const x = at + m.left.value - m.scroll.value
      const y = pivot !== undefined ? pivot * ((big - spot.h) / base) : align === 'bottom' ? big - spot.h : 0
      const k = spot.h / base
      const seen = x < stage.W + 2 && x + base * items[n].ratio * k > -2
      const since = m.coming.get(items[n].id)
      if (since !== undefined) {
        go = true
        if (since > ROOM_S + FADE_S) m.coming.delete(items[n].id)
        else m.coming.set(items[n].id, since + dt)
      }
      see(card, !seen ? 0 : since === undefined ? 1 : clamp((since - ROOM_S) / FADE_S))
      if (seen) put(card, x, y, k)
      css(card, 'z-index', String(200 - Math.round(Math.abs(n - p) * 2)))
    }
    return go
  })

  // La souris attrape la rangée et la lance
  useEffect(
    () =>
      grab(box.current!, {
        start: () => {
          m.drag = { scroll: m.scroll.value }
        },
        move: (d) => {
          let s = m.drag!.scroll - d
          if (s < 0) s *= 0.3
          if (s > m.max) s = m.max + (s - m.max) * 0.3
          m.scroll.jump(s)
          wake()
        },
        drop: (speed) => {
          m.drag = null
          m.scroll.velocity = -speed
          m.scroll.to(clamp(m.scroll.value - speed * 0.3, 0, m.max))
          wake()
        }
      }),
    []
  )

  return (
    <div className={`floor-rail ${className}`} ref={box} style={{ height: `${big}vh` }}>
      {items.map((item, n) => {
        const on = n === at && active
        return (
          <div
            key={item.id}
            className={`floor-rail-item${on ? ' is-on' : ''}${item.dim ? ' is-dim' : ''}`}
            style={{ width: `${base * item.ratio}vh`, height: `${base}vh` }}
            onClick={(e) => {
              e.stopPropagation()
              if (on) props.onOpen(n)
              else props.onPick(n)
            }}
            onMouseMove={(e) => {
              if (moved(e) && !on && !m.drag) props.onPick(n)
            }}
          >
            {render(item, on, n)}
          </div>
        )
      })}
    </div>
  )
}
