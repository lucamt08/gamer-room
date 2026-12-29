// Le LECTEUR du menu en jeu : LE MOUVEMENT, quand il est en petit. À chaque image, le menu dit d'où il sort (`Cradle`), et tout
// est posé à sa place : le verre, ce qui joue, la barre du morceau, les playlists, la playlist ouverte. Il ne décide de rien :
// ce qu'on peut faire et ce qui est montré est dans Player.tsx, les mesures dans geometry.ts et places.ts. En plein écran, c'est
// full/Full.tsx qui bouge ; ce fichier lui dit d'où part chaque chose.
import { createRef } from 'react'
import type { NavAction } from '../../input/actions'
import { clamp, ease, mix, setStyle, Spring } from '../motion'
import type { Origin } from './full/Fan'
import type { FullHandle } from './full/Full'
import { COVER, FLOOR, LEFT_X, LINE_Y, measureStage, mixBar, put, see, size, widthOf, type Bar, type Geometry } from './geometry'
import { barAt, barFromButton, fromButton, standAt, type Button, type Moment } from './places'
import type { SearchHandle } from './Search'
import type { ShelvesHandle } from './Shelves'
import type { SongHandle } from './Song'
import type { TrackListHandle } from './TrackList'
import type { UpNextHandle } from './UpNext'
import type { Where } from './where'

/** Ce que le menu dit au lecteur à chaque image : d'où il sort. `menu` : de combien le menu est là (0 : il se referme). */
export interface Cradle {
  menu: number
  /** « Un seul trait » : où commence la ligne à l'écran, et sa longueur (cqh) ; où est LE trait, et de combien on voit ce qui n'en
   * est pas allumé ; si « Musique » est le mot choisi, et s'il est arrivé au niveau du trait. */
  line?: { left: number; length: number; bar: Bar; rest: number; on: boolean; settled: boolean }
  /** « Le volet » : le bouton « Musique ». */
  button?: Button
}

/** Ce qu'il répond : de combien il est sorti, s'il reste quelque chose de lui sur la ligne (0 à 1), où est la barre du morceau
 * (c'est là que va LE trait), de combien on voit ce qui n'en est pas allumé, et s'il a pris la pochette et les mots du bouton
 * (« Le volet » : le bouton cache alors les siens, jamais deux à l'écran). En plein écran, il emporte aussi la barre (`gone`),
 * puis il cache tout le menu (`covers`). */
export interface PlayerState {
  out: number
  there: number
  bar: Bar
  rest: number
  lent: boolean
  gone: boolean
  covers: boolean
}

/** Ses morceaux, à l'écran. */
export const newParts = () => ({
  root: createRef<HTMLDivElement>(),
  panel: createRef<HTMLDivElement>(),
  photo: createRef<HTMLElement>(),
  low: createRef<HTMLDivElement>(),
  over: createRef<HTMLDivElement>(),
  back: createRef<HTMLButtonElement>(),
  less: createRef<HTMLButtonElement>(),
  corner: createRef<HTMLDivElement>(),
  hit: createRef<HTMLButtonElement>(),
  head: createRef<HTMLDivElement>(),
  headBack: createRef<HTMLButtonElement>(),
  headCorner: createRef<HTMLDivElement>(),
  headCover: createRef<HTMLSpanElement>(),
  headWords: createRef<HTMLDivElement>(),
  fly: createRef<HTMLImageElement>(),
  nothing: createRef<HTMLParagraphElement>(),
  bar: createRef<HTMLDivElement>(),
  seek: createRef<HTMLDivElement>(),
  song: createRef<SongHandle>(),
  shelf: createRef<ShelvesHandle>(),
  list: createRef<TrackListHandle>(),
  next: createRef<UpNextHandle>(),
  search: createRef<SearchHandle>(),
  full: createRef<FullHandle>()
})
export type Parts = ReturnType<typeof newParts>

/** Ses ressorts, et ce qu'il retient d'une image à l'autre. */
export const newMove = () => ({
  /** Il est sorti de sa ligne (« Un seul trait »). */
  open: new Spring(0, 9.5),
  /** La page du volet est la sienne (0 à 1) : une autre page qui était ouverte s'efface d'abord. */
  share: 0,
  wait: 0,
  mine: false,
  rail: 0,
  lent: false,
  /** Ce qui a défilé dans les familles ; une playlist est ouverte ; « En écoute » est déplié ; la recherche est là. */
  scroll: new Spring(0, 11),
  list: new Spring(0, 9.5),
  now: new Spring(0, 8.5),
  search: new Spring(0, 15),
  /** Il est en plein écran. En passant de l'un à l'autre : si c'était « En écoute », et si la pochette choisie avait son anneau. */
  big: new Spring(0, 7.6),
  asNow: false,
  halo: 0,
  /** À la manette et au clavier, pas de petite flèche : ce qui joue reprend sa place. */
  pad: new Spring(1, 14),
  grabbed: 0,
  turned: 0,
  /** La playlist vient d'être ouverte : dès que ses morceaux sont là, on se pose sur celui qui joue. */
  landing: false,
  last: { action: '' as NavAction | '', at: 0 }
})
export type Move = ReturnType<typeof newMove>

/** Ce qu'il faut savoir pour le poser. */
export interface Scene {
  g: Geometry
  glass: boolean
  open: boolean
  mine: boolean
  where: Where
  /** Tout l'écran du menu (les légendes en ont besoin). */
  place: HTMLElement | null
  /** À la souris. */
  mouse: boolean
  /** On peut tirer la barre du morceau ; on sait où en est le morceau. */
  apple: boolean
  timed: boolean
  parts: Parts
  move: Move
}

/** Pose tout, pour cette image. */
export function movePlayer(dt: number, { menu, line, button }: Cradle, scene: Scene): PlayerState {
  const { g, glass, open, mine, where, place, mouse, apple, timed, parts, move } = scene
  const { root, panel, photo, low, over, back, less, corner, hit, head, headBack, headCorner, headCover, headWords, fly, nothing, bar, seek, song, shelf, list, next, search, full } = parts
  measureStage()
  const x = button ? LEFT_X : 0
  // De combien il est sorti
  let out: number
  let ink = 1
  if (button) {
    const closed = move.rail < 0.02
    move.rail = button.rail
    // (une autre page était ouverte : elle s'efface d'abord)
    if (mine !== move.mine) {
      move.mine = mine
      move.wait = mine && !closed ? 0.07 : 0
    }
    if (closed) move.share = mine ? 1 : 0
    else if ((move.wait -= dt) <= 0) move.share = clamp(move.share + (mine ? dt / 0.33 : -dt / 0.14))
    out = button.rail * ease(0, 1, move.share)
    // (dès la première image, la pochette et les mots du bouton sont à nous ; au retour, on lui rend tout une fois posé)
    const lent = out > (open ? 0.004 : 0.04)
    if (lent && !move.lent && button.rail < 0.3 && button.big) darken(root.current)
    move.lent = lent
    ink = lent ? ease(0.4, 1, move.share) : 0
  } else {
    move.open.speed = open ? 9.5 : line?.on === false ? 16 : 12
    out = move.open.to(open && line?.settled !== false ? 1 : 0).step(dt)
    move.lent = true
  }
  const scroll = move.scroll.step(dt)
  // (on ressort d'une playlist plus vite qu'on y entre)
  move.list.speed = where.screen === 'home' ? 12 : 9.5
  const p = move.list.to(where.screen === 'list' || (where.screen === 'now' && where.before === 'list') ? 1 : 0).step(dt)
  const q = move.now.to(where.screen === 'now' ? 1 : 0).step(dt)
  const pads = move.pad.to(mouse ? 0 : 1).step(dt)
  const searching = move.search.to(where.search && open ? 1 : 0).step(dt)
  const big = move.big.to(where.big ? 1 : 0).step(dt)
  /** Le plein écran est là : il a pris la barre du morceau, et la pochette (ou, dans « En écoute », tout ce qui joue). */
  const taken = big > 0.002
  // (la recherche s'écrit à la place du lecteur : il s'efface d'abord. Pareil pour le plein écran)
  const quiet = Math.max(ease(0, 0.5, searching), ease(0, 0.3, big))
  setStyle(root.current, 'pointer-events', 'none')
  // (les légendes, en bas à droite, passent à la ligne plutôt que sur lui : game-menu.css)
  setStyle(place, '--mp-end', open && !where.big ? `${((line?.left ?? 0) + x + g.box).toFixed(1)}cqh` : '0cqh')

  // --- Le verre : il naît exactement de la pochette de la ligne, elle grandit d'abord, puis il se déroule sous le trait ---
  // (dans « Le volet », il n'a pas de verre : sa place l'attend, et c'est ce qui joue qui sort du bouton)
  const grow = glass ? ease(0, 0.8, out) : 1
  const fall = glass ? ease(0.16, 1, out) : 1
  // (le menu se referme : il se replie dans le trait, par le haut et par le bas)
  const flat = glass ? ease(0.3, 1, menu) : 1
  const top = mix(LINE_Y, mix(FLOOR - COVER, g.top, grow), flat)
  const end = mix(LINE_Y, mix(FLOOR, g.top + g.height, fall), flat)
  put(panel.current, x, top)
  size(panel.current, mix(COVER, g.box, grow), Math.max(0, end - top))
  setStyle(panel.current, 'visibility', out > 0.001 && end - top > 0.3 ? 'inherit' : 'hidden')
  if (glass) {
    setStyle(panel.current, 'opacity', (song.current?.there() ?? 1).toFixed(3))
    setStyle(panel.current, 'border-radius', `${mix(0.9, 2.4, grow).toFixed(2)}cqh`)
    // (l'image floue du jeu, derrière le verre, ne bouge pas)
    put(photo.current, -(line?.left ?? 0) - x, -top)
  }
  // (ce qu'il contient ne bouge pas pendant qu'il s'ouvre : c'est lui qui le découvre. Dans « Le volet », il arrive comme ses autres pages)
  const inside = glass ? ease(0.42, 0.96, out) : ease(0.66, 1, out)
  const calm = (glass ? ease(0.55, 1, menu) : 1) * (1 - quiet)
  put(low.current, glass ? 0 : (1 - inside) * 1.6, g.top - top)
  see(low.current, inside * calm, false)
  const off = !open || out < 0.7 || menu < 0.6 || quiet > 0.3
  panel.current?.classList.toggle('is-off', off)
  over.current?.classList.toggle('is-off', off)
  put(over.current, x, g.top)
  see(over.current, ease(glass ? 0.5 : 0.72, 1, out) * calm, false)

  // --- Le haut : déplié (0) ou replié (1) ---
  const listed = ease(0, 1, p)
  const deepen = ease(0, 1, q)
  const byScroll = clamp(scroll / (g.tall - g.flat))
  const a = Math.max(byScroll, listed)
  const folded = a * (1 - deepen)
  const H0 = mix(g.tall - clamp(scroll, 0, g.tall - g.flat), g.flat, listed)
  const H = mix(H0, g.tall, deepen)
  const deep = ease(0.5, 1, q)
  const down = list.current?.scroll.value ?? 0
  // (la petite flèche arrive quand « Retour » s'en va : ce qui joue se pousse un peu pour elle)
  const tuck = mix(ease(0.72, 1, byScroll), glass ? ease(1.5, 6, down) : 1, listed) * (1 - deepen) * (1 - pads)
  put(less.current, glass ? 1.1 : 0.2, g.mini.y + 0.5)
  see(less.current, ease(0.4, 1, tuck))
  see(hit.current, a > 0.9 && q < 0.1 ? 1 : 0)
  put(hit.current, 9, 0)
  size(hit.current, g.width - 24, g.flat)

  // --- Ce qui joue, et la barre du morceau ---
  // (« En écoute » qui passe en plein écran ne s'efface pas ici : c'est là-bas que tout part de sa place)
  // (du petit au grand : la pochette et le titre de ce qui joue partent toujours de leur place dans le petit)
  const hush = taken ? 0 : quiet
  const at: Moment = { x, grow, flat, folded, deep, text: (glass ? ease(0.55, 1, menu) : 1) * (1 - hush), slip: 3 * tuck }
  let stand = standAt(g, at)
  stand.picture.a *= 1 - hush
  let rule = barAt(g, at, song.current?.part() ?? 0)
  if (button) {
    stand = fromButton(stand, button, out, ink)
    rule = barFromButton(rule, button)
  }
  if (line) rule = mixBar(line.bar, rule, grow)
  // (un autre mot est choisi : le lecteur se replie d'abord vers sa ligne, puis tout rentre dans le trait)
  const lit = line ? mix(ease(0.2, 0.95, menu), ease(0, 0.3, menu), grow) : move.lent ? 1 : 0
  song.current?.frame(dt, {
    x: 0,
    reach: line?.length ?? 0,
    on: line ? line.on || out > 0.3 : true,
    alpha: taken ? 0 : lit,
    stand: out > 0.001 ? stand : null
  })
  if (root.current) root.current.classList.toggle('is-flat', !!button && out < 0.2)
  // (la recherche : la barre vient sous le champ, c'est la ligne sur laquelle on écrit)
  const field = search.current?.frame(dt, taken ? 0 : searching, { x: x + g.edge, y: g.top + (glass ? 2.8 : 1.2), width: g.width - 2 * g.edge, height: g.height - (glass ? 2.8 : 1.2) })
  if (field) rule = mixBar(rule, field, ease(0, 1, searching))
  const alpha = button && move.lent && !taken ? (button.big ? 1 : ease(0.5, 1, out)) * ease(0.2, 1, move.share) : 0
  if (see(bar.current, alpha * (timed ? 1 : searching), false)) {
    put(bar.current, rule.left, rule.y)
    size(bar.current, rule.end - rule.left)
    setStyle(bar.current, '--lit', `${Math.max(0, rule.lit - rule.left).toFixed(2)}cqh`)
  }
  const draggable = apple && timed && !where.search && menu > 0.6 && move.lent && !taken
  // (sur la ligne, elle s'attrape à partir de la pochette : plus à gauche, ce sont les mots)
  const from = line ? Math.max(0, rule.left) : rule.left
  setStyle(seek.current, 'display', draggable && (line ? line.on : out > 0.7) ? 'block' : 'none')
  put(seek.current, from, rule.y - 1.7)
  size(seek.current, Math.max(1, rule.end - from))

  // --- Les petits mots du coin ---
  const up = 1 - ease(0, 0.3, folded)
  put(corner.current, g.width - Math.max(2.8, g.inset + 1.8) - widthOf(corner.current), 1.5)
  see(corner.current, up)
  put(back.current, Math.max(2.2, g.inset + 1.2), 1.5)
  see(back.current, up)

  // --- Les playlists ---
  const gone = ease(0, 0.45, p)
  const under = 1 - ease(0, 0.4, q)
  // (« En écoute » : le haut se déplie et pousse tout vers le bas)
  const push = H - H0 + deepen * 5
  const cut = H + (byScroll > 0.02 || deepen > 0 ? 0.4 : -1)
  // (sa pochette vole de l'une à l'autre. Presque arrivée, elle est à sa place à un cheveu près : la vraie reprend)
  const flying = !!where.from && p > (where.screen === 'home' ? 0.04 : 0.003) && p < 0.997
  // (le plein écran : elle part d'ici, et y revient)
  const left = (line?.left ?? 0) + x
  let card: Origin | null = null
  if (taken && !move.asNow) {
    if (p > 0.5) {
      const y = g.cover.y - down
      if (y > -2) card = { x: left + g.cover.x, y: g.top + g.flat + y, size: g.cover.size, round: 1.1, halo: 0 }
    } else {
      const spot = shelf.current?.spot(where.place)
      const y = spot ? spot.y - scroll : -1
      if (spot && y > g.flat - 1 && y < g.height - 6 && spot.x < g.width - 3) card = { x: left + spot.x, y: g.top + y, size: g.card, round: 1, halo: move.halo }
    }
  }
  // (elles s'effacent en glissant ; dans « Le volet », à peine : juste à gauche, il y a les icônes)
  shelf.current?.frame(dt, { alpha: (1 - gone) * under, x: -gone * (glass ? 5 : 1.2), scroll, push, cut, away: card && p <= 0.5 ? where.place : flying ? where.from : null })
  put(nothing.current, g.edge, g.tall + 2.4 + push)
  see(nothing.current, (1 - gone) * under)

  // --- Une playlist ouverte ---
  const come = ease(0.35, 1, p)
  list.current?.frame(dt, come * under, { drop: (1 - come) * 7 + push })
  // (elle s'éteint avant que ses derniers mots ne soient coupés par le trait)
  setStyle(head.current, 'opacity', (1 - ease(18.4, 23, down)).toFixed(3))
  setStyle(head.current, 'pointer-events', down < 21 ? 'auto' : 'none')
  // (« Retour » et les petits mots arrivent quand la grande pochette du haut a fini de se replier)
  const arrived = ease(0.76, 0.96, p)
  see(headBack.current, glass ? arrived : 0)
  see(headCorner.current, arrived)
  put(headCorner.current, g.width - (glass ? 4.4 : 2.8) - widthOf(headCorner.current), 1.5)
  // (le nom arrive quand la pochette lui a laissé la place)
  setStyle(headWords.current, 'opacity', ease(0.62, 0.94, p).toFixed(3))
  setStyle(fly.current, 'display', flying && under > 0.5 ? 'block' : 'none')
  if (flying && where.from) {
    const from = shelf.current?.spot(where.from) ?? { x: g.edge, y: g.tall }
    const e = ease(0, 0.8, p)
    const side = mix(g.card, g.cover.size, e)
    // (la liste s'ouvre plus bas, sur le morceau qui joue : la pochette s'éteint en chemin, sans jamais passer sur la barre)
    const lost = ease(6, 16, down)
    const y = Math.max(mix(from.y - scroll, g.flat + g.cover.y - Math.min(down, 40), e), (rule.y - g.top + 0.8) * lost)
    put(fly.current, mix(from.x, g.cover.x, e), y)
    size(fly.current, side, side)
    setStyle(fly.current, 'opacity', (1 - lost * ease(0.04, 0.42, p)).toFixed(3))
  }

  // --- « En écoute » : les morceaux d'après ---
  next.current?.frame(dt, 0, deep)

  // --- Le plein écran : tout ce qu'il montre part de sa place dans le petit ---
  setStyle(headCover.current, 'visibility', flying || (card && p > 0.5) ? 'hidden' : 'inherit')
  full.current?.frame(dt, { menu, big, p, q, searching, pads, small: { card, stand, x: line?.left ?? 0, bar: rule } })
  return {
    out,
    there: Math.max(ease(0, 0.2, out), song.current?.there() ?? 0),
    bar: rule,
    rest: mix(line?.rest ?? 1, timed ? 1 : searching, grow),
    lent: move.lent,
    gone: taken,
    covers: big > 0.985
  }
}

/** Le titre part de la couleur foncée qu'il avait sur le bouton allumé, et s'éclaircit en route (left.css). */
function darken(node: HTMLElement | null): void {
  if (!node) return
  node.classList.add('is-ink')
  void getComputedStyle(node).getPropertyValue('--gm-text')
  node.classList.remove('is-ink')
}
