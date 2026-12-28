// Le LECTEUR en plein écran : les playlists, sur UNE seule rangée, une famille après l'autre. Celle qu'on choisit est en grand,
// à gauche ; les suivantes attendent à sa droite. On en ouvre une : les autres se rangent derrière elle.
//
// En passant du petit lecteur au plein écran, c'est cette pochette-ci qui part de là où elle était dans le petit : jamais deux.
import { memo, useMemo, useRef, useState, type MutableRefObject, type ReactElement } from 'react'
import type { MusicPlaylist } from '@shared/types'
import type { Shelf } from '../../data/useShelves'
import { Icon } from '../../icons'
import { clamp, ease, mix, setStyle, Spring } from '../../motion'
import { artwork, put, see, stage } from '../geometry'
import { grab } from '../pointer'
import { samePlace, type Place } from '../where'
import { BIG, BREAK, FLOOR, GAP, pageLayout, SMALL } from './measures'

/** Une pochette du petit lecteur, sur l'écran : son coin, son côté, son arrondi, et l'anneau clair de celle qu'on choisit. */
export interface Origin {
  x: number
  y: number
  size: number
  round: number
  halo: number
}

export interface FanHandle {
  /** `alpha` : de combien la page est là ; `p` : une playlist est ouverte ; `gone` : « En écoute » a pris toute la place ; `big` :
   * du petit lecteur (0) au plein écran (1) ; `from` : où était la pochette dans le petit (null : on ne l'y voyait pas). */
  frame: (dt: number, at: { alpha: number; p: number; gone: number; big: number; from: Origin | null }) => void
}

interface Props {
  handle: MutableRefObject<FanHandle | null>
  shelves: Shelf[]
  chosen: Place
  /** Une playlist ou un album ouvert depuis la recherche, qui n'est pas dans la rangée : sa pochette prend la place. */
  guest: MusicPlaylist | null
  /** Une playlist est ouverte : la rangée ne se parcourt plus. */
  still: boolean
  /** L'adresse de la playlist qui joue. */
  playing: string | null
  onChoose: (place: Place) => void
  onOpen: (place: Place) => void
}

const STEP = SMALL + GAP
/** Très loin (une autre famille) : on ne fait pas défiler toute la rangée, seulement les dernières pochettes. */
const FURTHEST = 9

interface Item {
  playlist: MusicPlaylist
  place: Place
  /** Où elle commence, depuis la première. */
  start: number
}

function inOneRow(shelves: Shelf[]): Item[] {
  const items: Item[] = []
  let start = 0
  shelves.forEach((shelf, i) => {
    if (i > 0) start += BREAK
    shelf.playlists.forEach((playlist, col) => {
      items.push({ playlist, place: { shelf: i, col }, start })
      start += STEP
    })
  })
  return items
}

export function Fan({ handle, shelves, chosen, guest, still, playing, onChoose, onOpen }: Props): ReactElement {
  const root = useRef<HTMLDivElement>(null)
  /** Les pochettes, par rang ; -1 : celle qui vient de la recherche. */
  const [nodes] = useState(() => new Map<number, HTMLElement>())
  const [keep] = useState(() => (rank: number, node: HTMLElement | null) => void (node ? nodes.set(rank, node) : nodes.delete(rank)))
  const items = useMemo(() => inOneRow(shelves), [shelves])
  const last = items.length - 1
  const at = Math.max(0, items.findIndex((one) => samePlace(one.place, chosen)))
  const move = useRef({ f: new Spring(at, 11), guest: new Spring(0, 12), grabbed: 0, held: null as number | null }).current
  // (elle reste celle qu'on montre pendant qu'elle s'en va)
  const visitor = useRef(guest)
  if (guest) visitor.current = guest

  handle.current = {
    frame: (dt, { alpha, p, gone, big, from }) => {
      const { f } = move
      f.to(move.held ?? at)
      if (Math.abs(f.target - f.value) > FURTHEST) f.value = f.target - Math.sign(f.target - f.value) * FURTHEST
      const now = f.step(dt)
      if (f.velocity === 0) f.speed = 11
      const visited = move.guest.to(guest ? 1 : 0).step(dt)
      if (!see(root.current, items.length > 0 ? 1 - gone : 0, false)) return
      const { margin, width } = pageLayout()
      const low = clamp(Math.floor(now), 0, Math.max(0, last - 1))
      const scroll = last > 0 ? mix(items[low].start, items[low + 1].start, now - low) : 0
      const flight = from ? ease(0, 1, big) : 1
      const origin = flight < 1 ? from : null
      const growOf = (i: number): number => {
        const near = 1 - Math.min(1, Math.abs(i - now))
        return near * near * (3 - 2 * near)
      }
      const restOf = (i: number): number => margin + (items[i]?.start ?? 0) - scroll + (BIG - SMALL) * clamp(i - now)
      // Celle qu'on choisit, là où elle en est
      const size = mix(SMALL, BIG, growOf(at))
      const top = origin
        ? { x: mix(origin.x, restOf(at), flight), y: mix(origin.y, FLOOR - size, flight), z: mix(origin.size, size, flight) }
        : { x: restOf(at), y: FLOOR - size, z: size }
      // (rangées derrière elle, comme un paquet de cartes : une playlist est ouverte, ou la page arrive à peine)
      const fold = Math.max(ease(0, 0.74, p), 1 - ease(0.36, 1, big))
      items.forEach((_, i) => {
        const node = nodes.get(i)
        if (!node) return
        const d = i - now
        const mine = i === at
        const grow = growOf(i)
        const rest = mix(SMALL, BIG, grow)
        const z = mine ? top.z : mix(rest, Math.min(rest, top.z * 0.94), fold)
        const x = mine ? top.x : mix(restOf(i), top.x + (top.z - z) * (i > at ? 0.94 : 0.06), fold)
        const y = mine ? top.y : mix(FLOOR, top.y + top.z, fold) - z
        const past = d < 0 ? 1 - clamp(-d * 0.62) : 1
        const seen = (from ? 1 : alpha) * (mine ? 1 - visited : fold > 0.995 ? 0 : past)
        const there = seen > 0.004 && x < width + 1 && x + BIG > 0
        setStyle(node, 'display', there ? 'block' : 'none')
        if (!there) return
        put(node, x, y - BIG + z)
        setStyle(node, 'opacity', seen >= 0.997 ? '1' : seen.toFixed(3))
        setStyle(node, 'z-index', String(mine ? 60 : 50 - Math.min(49, Math.round(Math.abs(d)))))
        setStyle(node, '--z', (z / BIG).toFixed(4))
        setStyle(node, '--lit', (mine && origin ? 1 : grow).toFixed(3))
        setStyle(node, '--ring', (mine && origin ? flight : 1).toFixed(3))
        setStyle(node, '--halo', (mine && origin ? origin.halo * (1 - ease(0, 0.3, flight)) : 0).toFixed(3))
        setStyle(node, '--round', `${(mine && origin ? (mix(origin.round, 1.5, flight) * BIG) / z : 1.5).toFixed(2)}cqh`)
        // (en paquet, chacune ne garde pas son ombre : elles s'ajouteraient)
        setStyle(node, '--shadow', (mine ? 1 : 1 - fold).toFixed(3))
        setStyle(node, '--name', ((1 - grow) * (1 - ease(0, 0.2, p)) * ease(0.86, 0.99, big)).toFixed(3))
      })
      const visitorNode = nodes.get(-1) ?? null
      if (see(visitorNode, visited * alpha)) put(visitorNode, margin, FLOOR - BIG)
    }
  }

  const rankOf = (target: EventTarget): number => Number((target as HTMLElement).closest<HTMLElement>('[data-rank]')?.dataset.rank ?? -1)
  return (
    <div
      ref={root}
      className="mf-fan"
      onClick={(event) => {
        const rank = rankOf(event.target)
        if (still || rank < 0) return
        if (rank === at) onOpen(items[rank].place)
        else onChoose(items[rank].place)
      }}
      onPointerDown={(event) =>
        !still &&
        grab(event, 'x', {
          start: () => (move.grabbed = move.f.value),
          move: (distance) => {
            move.held = clamp(move.grabbed - distance / STEP, -0.4, last + 0.4)
            move.f.speed = 40
          },
          drop: (speed) => {
            move.held = null
            move.f.speed = 7
            onChoose(items[clamp(Math.round(move.f.value - (speed * 0.3) / STEP), 0, last)].place)
          }
        })
      }
    >
      {items.map(({ playlist, place }, i) => (
        <Card key={`${place.shelf} ${playlist.uri}`} keep={keep} rank={i} playlist={playlist} first={i === at} now={playlist.uri === playing} />
      ))}
      <Card keep={keep} rank={-1} playlist={visitor.current} first now={false} />
    </div>
  )
}

/** La taille demandée pour ces pochettes, sur cet écran. */
export const fanPixels = (): number => Math.ceil((BIG * stage.unit * window.devicePixelRatio) / 60) * 60

interface CardProps {
  keep: (rank: number, node: HTMLElement | null) => void
  rank: number
  playlist: MusicPlaylist | null
  /** Celle qu'on choisit : en attendant sa grande image, une petite (celle du petit lecteur, déjà là). */
  first: boolean
  now: boolean
}

const Card = memo(function Card({ keep, rank, playlist, first, now }: CardProps): ReactElement {
  const image = artwork(playlist?.image, fanPixels())
  return (
    <button ref={(node) => keep(rank, node)} type="button" tabIndex={-1} className={`mf-card${now ? ' is-now' : ''}`} data-rank={rank}>
      <span className="mf-picture" style={first && image ? { backgroundImage: `url("${artwork(playlist?.image, 300)}")` } : undefined}>
        {image ? (
          <img src={image} alt="" draggable={false} loading="lazy" />
        ) : (
          <i className="mp-blank">
            <Icon name={playlist?.uri === 'liked' ? 'heartFull' : 'music'} />
          </i>
        )}
      </span>
      <span className="mf-name">{playlist?.name}</span>
    </button>
  )
})
