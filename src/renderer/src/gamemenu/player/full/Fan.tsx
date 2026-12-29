// Le LECTEUR en plein écran : les playlists, sur UNE seule rangée, une famille après l'autre. Celle qu'on choisit est en grand,
// à gauche, sous son nom ; les suivantes attendent à sa droite.
//
// Une playlist ouverte : les autres se rangent DERRIÈRE elle. On en voit dépasser deux : cliquer dessus les fait toutes revenir.
// En passant du petit lecteur au plein écran, c'est cette pochette-ci qui part de là où elle était dans le petit : jamais deux.
import { memo, useMemo, useRef, useState, type MutableRefObject, type ReactElement } from 'react'
import type { MusicPlaylist } from '@shared/types'
import { t } from '@shared/i18n'
import Cover from '../../../floors/Picture'
import type { Shelf } from '../../data/useShelves'
import { Icon } from '../../icons'
import { clamp, ease, mix, setStyle, Spring } from '../../motion'
import { artwork, put, see, stage } from '../geometry'
import { grab, hasMoved } from '../pointer'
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
  /** `alpha` : de combien la page est là ; `p` : une playlist est ouverte ; `gone` : autre chose a pris toute la place (en grand, la
   * recherche) ; `big` : du petit lecteur (0) au plein écran (1) ; `from` : où était la pochette dans le petit (null : on ne l'y
   * voyait pas). */
  frame: (dt: number, at: { alpha: number; p: number; gone: number; big: number; from: Origin | null }) => void
}

interface Props {
  handle: MutableRefObject<FanHandle | null>
  shelves: Shelf[]
  chosen: Place
  /** Le choix de la manette (ou du clavier) est sur les pochettes : la grande est cerclée. */
  ringed: boolean
  /** Une playlist ou un album ouvert depuis la recherche, qui n'est pas dans la rangée : sa pochette prend la place. */
  guest: MusicPlaylist | null
  /** Une playlist est ouverte : la rangée ne se parcourt plus. */
  still: boolean
  /** L'adresse de la playlist qui joue. */
  playing: string | null
  onChoose: (place: Place) => void
  onOpen: (place: Place) => void
  onBack: () => void
}

const STEP = SMALL + GAP
/** Très loin (une autre famille) : on ne fait pas défiler toute la rangée, seulement les dernières pochettes. */
const FURTHEST = 9
/** En arrivant à la grande place, une pochette y glisse d'abord, petite ; elle n'y grandit que sur la fin. (en grandissant plus tôt,
 * elle passait sur le nom des familles, écrit juste au-dessus des pochettes) */
const HOLD = 0.35
const GROWS = 0.5
/** De combien dépasse chaque pochette rangée derrière celle qui est ouverte (et de combien en plus sous la souris). */
const PEEK = [0, 1.5, 2.8]
const MORE = [0, 1.5, 2.9]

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

export function Fan({ handle, shelves, chosen, ringed, guest, still, playing, onChoose, onOpen, onBack }: Props): ReactElement {
  const root = useRef<HTMLDivElement>(null)
  /** Les pochettes, par rang ; -1 : celle qui vient de la recherche. */
  const [nodes] = useState(() => new Map<number, HTMLElement>())
  const [keep] = useState(() => (rank: number, node: HTMLElement | null) => void (node ? nodes.set(rank, node) : nodes.delete(rank)))
  const items = useMemo(() => inOneRow(shelves), [shelves])
  const last = items.length - 1
  const at = Math.max(0, items.findIndex((one) => samePlace(one.place, chosen)))
  const move = useRef({
    f: new Spring(at, 11),
    guest: new Spring(0, 12),
    spread: new Spring(0, 13),
    grabbed: 0,
    held: null as number | null,
    /** Celles qui grandissent, et de combien : celle qu'on choisit, et celle qu'on quitte. (celles qui ne font que passer restent petites) */
    grown: new Map([[at, 1]]),
    /** La souris bouge sur les pochettes. Elles glissent sous une souris immobile : aucune ne s'éclaire. */
    over: false
  }).current
  // (elle reste celle qu'on montre pendant qu'elle s'en va)
  const visitor = useRef(guest)
  if (guest) visitor.current = guest

  handle.current = {
    frame: (dt, { alpha, p: opened, gone, big, from }) => {
      const { f } = move
      f.to(move.held ?? at)
      if (Math.abs(f.target - f.value) > FURTHEST) f.value = f.target - Math.sign(f.target - f.value) * FURTHEST
      // (on ne la voit pas : elle est tout de suite à sa place)
      if (gone > 0.96 || alpha < 0.04) f.jump(f.target)
      const now = f.step(dt)
      if (f.velocity === 0) f.speed = 11
      else move.over = false
      // L'invitée (un album trouvé par la recherche) n'est pas dans la rangée. Jamais deux pochettes l'une à travers l'autre : ce
      // qu'il y avait s'efface d'abord, d'un bloc, puis le reste arrive à la place libre. (derrière la recherche, c'est déjà fait)
      if (gone > 0.96 || alpha < 0.04) move.guest.jump(guest ? 1 : 0)
      const visit = move.guest.to(guest ? 1 : 0).step(dt)
      const visited = visit >= 0.5
      const p = visited ? 1 : guest ? 0 : opened
      // (ouverte, et la souris vient dessus : les autres dépassent un peu plus, et une flèche dit ce que fait un clic)
      const near = still && move.over && p > 0.94
      const spread = move.spread.to(near ? 1 : 0).step(dt)
      root.current?.classList.toggle('is-near', near)
      root.current?.classList.toggle('is-over', !still && move.over)
      if (!see(root.current, items.length > 0 || visit > 0 ? (1 - gone) * ease(0, 1, Math.abs(2 * visit - 1)) : 0, false)) return
      const { margin, width } = pageLayout()
      const low = clamp(Math.floor(now), 0, Math.max(0, last - 1))
      const scroll = last > 0 ? mix(items[low].start, items[low + 1].start, now - low) : 0
      const flight = from ? ease(0, 1, big) : 1
      const origin = flight < 1 ? from : null
      const { grown } = move
      items.forEach((_, i) => {
        if (Math.abs(i - now) >= GROWS) return i === at ? grown.set(i, 1) : grown.delete(i)
        const had = grown.get(i) ?? 0
        const want = i === at || had > 0.5 || move.held !== null ? 1 : 0
        grown.set(i, had + (want - had) * (1 - Math.exp(-20 * dt)))
      })
      const growOf = (i: number): number => ease(0, GROWS, GROWS - Math.min(GROWS, Math.abs(i - now))) * (grown.get(i) ?? 0)
      const restOf = (i: number): number => {
        const d = i - now
        const along = (items[i]?.start ?? 0) - scroll
        if (Math.abs(d) >= 1 || d === 0) return margin + along + (d > 0 ? BIG - SMALL : 0)
        // (de la grande place à celle d'à côté)
        const whole = along / d + (d > 0 ? BIG - SMALL : 0)
        return margin + (d > 0 ? whole * clamp((d - HOLD) / (1 - HOLD)) : -whole * clamp(-d / (1 - HOLD)))
      }
      // Celle qu'on choisit, là où elle en est
      const size = mix(SMALL, BIG, growOf(at))
      const top = origin
        ? { x: mix(origin.x, restOf(at), flight), y: mix(origin.y, FLOOR - size, flight), z: mix(origin.size, size, flight) }
        : { x: restOf(at), y: FLOOR - size, z: size }
      /** Leur bas à toutes : celui de la grande, même en route. (posées trop tôt à leur place, elles dépassaient dessous) */
      const floor = top.y + top.z
      // (rangées derrière elle, comme un paquet de cartes : une playlist est ouverte, ou la page arrive à peine)
      const inside = ease(0, 1, p)
      const fold = Math.max(ease(0, 0.84, p), 1 - ease(0.36, 1, big))
      const after = last - at
      items.forEach((_, i) => {
        const node = nodes.get(i)
        if (!node) return
        const d = i - now
        const mine = i === at
        const grow = growOf(i)
        const rest = mix(SMALL, BIG, grow)
        // (les deux qui dépassent : celles qui la suivent ; à la fin de la rangée, celles d'avant, qui sortent de derrière elle)
        const rank = i > at ? i - at : after + at - i
        const peeks = !mine && rank <= 2
        const mineFold = peeks && i < at && p > 0.002 ? 1 : fold
        const behind = top.z * (1 - 0.07 * Math.min(rank, 2))
        const out = peeks ? (PEEK[rank] + MORE[rank] * spread) * inside : 0
        const z = mine ? top.z : mix(rest, behind, mineFold)
        const x = mine ? top.x : mix(restOf(i), top.x + top.z - behind + out, mineFold)
        const y = mine ? top.y : mix(floor - rest, top.y + (top.z - behind) / 2, mineFold)
        const past = d < 0 ? 1 - clamp(-d * 0.62) : 1
        // (elles se glissent derrière elle sans devenir transparentes : on verrait les unes à travers les autres)
        const seen = (from ? 1 : alpha) * (mine ? (visited ? 0 : 1) : mineFold > 0.995 && !(peeks && p > 0.002) ? 0 : mineFold === 1 ? 1 : past)
        // (seules celles qu'on voyait se rangent derrière elle : les autres traversaient tout l'écran, une trentaine à la fois)
        const there = seen > 0.004 && x < width + 1 && x + z > -1 && (mine || restOf(i) < width + 1)
        setStyle(node, 'display', there ? 'block' : 'none')
        if (!there) return
        put(node, x, y)
        setStyle(node, 'opacity', seen >= 0.997 ? '1' : seen.toFixed(3))
        setStyle(node, 'z-index', String(mine ? 60 : p > 0.002 ? 50 - Math.min(49, rank) : 50 - Math.min(49, Math.round(Math.abs(d)))))
        setStyle(node, '--z', (z / BIG).toFixed(4))
        setStyle(node, '--ring', (mine && origin ? flight : 1).toFixed(3))
        setStyle(node, '--lit', (mine && origin ? 1 : grow).toFixed(3))
        setStyle(node, '--halo', (mine && origin ? origin.halo * (1 - ease(0, 0.3, flight)) : 0).toFixed(3))
        setStyle(node, '--round', `${(((mine && origin ? mix(origin.round, 1.5, flight) : 1.4) * BIG) / z).toFixed(2)}cqh`)
        // (celles qui attendent sont un peu dans l'ombre ; rangées derrière, elles sont dans la sienne, et ne gardent pas la leur)
        setStyle(node, '--dim', (mine ? 0 : mix(0.2 * (1 - grow), 0.46, mineFold)).toFixed(3))
        setStyle(node, '--shadow', (mine ? 1 : 1 - mineFold).toFixed(3))
        setStyle(node, '--name', ((1 - grow) * (1 - ease(0, 0.2, p)) * ease(0.86, 0.99, big)).toFixed(3))
      })
      const visitorNode = nodes.get(-1) ?? null
      if (see(visitorNode, visited ? alpha : 0)) {
        put(visitorNode, margin, FLOOR - BIG)
        // (devant celles qui dépassent)
        for (const [name, value] of [['z-index', '60'], ['--z', '1'], ['--round', '1.4cqh'], ['--dim', '0'], ['--lit', '1'], ['--shadow', '1'], ['--name', '0']]) setStyle(visitorNode, name, value)
      }
    }
  }

  const rankOf = (target: EventTarget): number => Number((target as HTMLElement).closest<HTMLElement>('[data-rank]')?.dataset.rank ?? -2)
  return (
    <div
      ref={root}
      className={`mf-fan${still ? ' is-still' : ''}`}
      onPointerMove={(event) => {
        if (hasMoved(event) && rankOf(event.target) >= -1) move.over = true
      }}
      onPointerOut={() => (move.over = false)}
      onClick={(event) => {
        const rank = rankOf(event.target)
        if (rank < -1) return
        if (still) onBack()
        else if (rank === at) onOpen(items[rank].place)
        else if (rank >= 0) onChoose(items[rank].place)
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
        <Card key={`${place.shelf} ${playlist.uri}`} keep={keep} rank={i} playlist={playlist} first={i === at} ringed={ringed && i === at} open={still && i === at} now={playlist.uri === playing} />
      ))}
      <Card keep={keep} rank={-1} playlist={visitor.current} first ringed={false} open={still} now={false} />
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
  ringed: boolean
  open: boolean
  now: boolean
}

const Card = memo(function Card({ keep, rank, playlist, first, ringed, open, now }: CardProps): ReactElement {
  const image = artwork(playlist?.image, fanPixels())
  return (
    <button
      ref={(node) => keep(rank, node)}
      type="button"
      tabIndex={-1}
      className={`mf-card${first ? ' is-first' : ''}${ringed ? ' is-on' : ''}${open ? ' is-open' : ''}${now ? ' is-now' : ''}`}
      data-rank={rank}
      aria-label={open ? t('Revenir aux playlists') : playlist?.name}
      title={open ? t('Revenir aux playlists') : undefined}
    >
      <span className="mf-picture" style={first && image ? { backgroundImage: `url("${artwork(playlist?.image, 300)}")` } : undefined}>
        <Cover
          src={image}
          className=""
          lazy
          instead={
            <i className="mp-blank">
              <Icon name={playlist?.uri === 'liked' ? 'heartFull' : 'music'} />
            </i>
          }
        />
        <i className="mf-sign">
          <Icon name="left" />
        </i>
      </span>
      <span className="mf-name">{playlist?.name}</span>
    </button>
  )
})
