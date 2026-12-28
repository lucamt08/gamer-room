// Une LIGNE du menu sous le carrousel (HubFloors.tsx) : son titre, sa rangée d'éléments, et sous l'élément choisi, son
// TIROIR (ses cartes) avec une ligne d'infos.
//
// Les lignes sont posées sur un TAMBOUR : celle qu'on quitte bascule vers le haut et s'efface, celle d'après attend
// dessous, penchée et plus pâle. C'est l'impression de rotation qu'aime Isaac (maquettes/sous-le-carrousel, « Ton
// mélange », 24/12/2026). Tout est compté en % de la hauteur de l'écran (motion.ts).
import { memo, useRef, type CSSProperties } from 'react'
import FloorCard from './FloorCard'
import PieceName from './PieceName'
import Rail from './Rail'
import { Caption } from './Caption'
import { Swap } from './Swap'
import { BouncySpring, clamp, css, see, Spring, stage, useFrame } from './motion'
import type { FloorLineData, FloorPiece } from './floorTypes'

/** Haut de la ligne choisie (sous la petite pile de jaquettes). */
export const LINE_TOP = 31
/** Son titre, puis la rangée ; et l'espace avant la ligne d'après. */
const HEAD = 4.9
const ROW_GAP = 2.4
/** Sous la rangée choisie : le tiroir et sa ligne d'infos, ou juste la place de ce que fait A. */
const DRAWER = { top: 2.2, small: 11.6, big: 14, all: 23 }
const VERB = 4.4
/** À droite, les rangées s'effacent avant les repères (HubFloors.tsx). */
const RIGHT = 13.5
/** Hauteur des dessins (les noms sont dessous) : c'est ce bas-là qui ne bouge pas quand un dessin grandit. */
const DRAWING_FOOT = 13.4
/**
 * De combien une ligne bascule (en degrés) : `up` celle qu'on quitte vers le haut, `next` celle d'après, `far` les
 * suivantes, `shut` tout le menu quand il est fermé. `small` : de combien elle rapetisse.
 */
const TURN = { up: 24, next: 9, far: 16, shut: 14, small: 0.06 }

/** À gauche, tout est aligné sur le carrousel, les onglets et les infos du jeu (6 % de la largeur). */
export const lineLeft = (): number => stage.W * 0.06
/** Un écran très large montre les dessins un peu plus grands. */
const zoom = (): { small: number; big: number } => (stage.W > 200 ? { small: 1, big: 1.13 } : { small: 0.9, big: 1.02 })
const onlyCards = (line: FloorLineData): boolean => line.pieces.every((piece) => piece.form === 'card')
/** La hauteur dans laquelle les éléments sont dessinés : 20 (un dessin et son nom), 18 pour de grandes cartes. */
const baseOf = (line: FloorLineData): number => (onlyCards(line) ? 18 : 20)
const hasDrawer = (piece: FloorPiece | undefined): boolean => !!piece?.drawer && piece.drawer.length > 0

/** La place que prend une ligne, jusqu'au haut de la suivante. */
export function lineHeight(line: FloorLineData, current: boolean, chosen: FloorPiece | undefined): number {
  const height = HEAD + baseOf(line) * zoom().big + ROW_GAP
  if (!current) return height + 1.4
  return height + (hasDrawer(chosen) ? DRAWER.all : VERB)
}

interface Props {
  line: FloorLineData
  /** Place par rapport à la ligne choisie : 0 = c'est elle, 1 = la suivante, -1 = celle du dessus… */
  away: number
  /** Son haut, une fois tout en place. */
  y: number
  /** Le menu est ouvert, et comment il s'ouvre (0 → 1, HubFloors.tsx). */
  open: boolean
  opening: Spring
  /** L'élément choisi, sa partie, la carte choisie de son tiroir ; `deep` : on est entré dans ce tiroir. */
  at: number
  part: number
  card: number
  deep: boolean
  hands: FloorHands
}

/** Ce que fait la souris dans une ligne. (Toujours les mêmes fonctions : seule la ligne qui change est redessinée.) */
export interface FloorHands {
  /** Clic sur une autre ligne : y aller. */
  go: (line: string) => void
  piece: (line: string, n: number) => void
  part: (line: string, piece: number, n: number) => void
  /** Clic sur l'élément choisi (comme A). */
  run: () => void
  card: (n: number) => void
  runCard: (n: number) => void
}

function FloorLine(props: Props) {
  const { line, away, y, open, opening, at, part, card, deep, hands } = props
  const box = useRef<HTMLElement>(null)
  /** Où est l'élément choisi : son tiroir s'ouvre juste dessous. */
  const spot = useRef({ x: 11 }).current
  const m = useRef({
    y: new BouncySpring(y),
    turn: new BouncySpring(clamp(away, 0, 2)),
    alpha: new Spring(away === 0 ? 1 : 0, 12)
  }).current
  m.y.to(y)
  m.turn.to(clamp(away, 0, 2))
  // (au-dessus : c'est sa place qui l'efface, pas ce réglage, pour qu'on la voie basculer)
  m.alpha.to(away === 0 || away === -1 ? 1 : away === 1 ? 0.44 : away === 2 ? 0.18 : 0)

  useFrame((dt) => {
    const a = m.y.step(dt)
    const b = m.turn.step(dt)
    const c = m.alpha.step(dt)
    if (!box.current) return false
    const shown = opening.value
    const below = Math.max(0, m.turn.value)
    // Celle qu'on quitte vers le haut roule par-dessus le tambour, et s'efface avant d'arriver sur les jaquettes.
    // (les 2 premiers % ne comptent pas : c'est le petit rebond d'une ligne qui se pose)
    const over = Math.max(0, LINE_TOP - m.y.value - 2.2)
    const roll = clamp(over / 11)
    const back = below < 1 ? below * TURN.next : TURN.next + (below - 1) * (TURN.far - TURN.next)
    const angle = roll * TURN.up - back - (1 - shown) * TURN.shut
    const scale = 1 - roll * TURN.small * 1.6 - Math.min(below, 1.6) * TURN.small
    const top = m.y.value + (1 - shown) * 18
    css(box.current, 'transform', `translate3d(0,${top.toFixed(3)}vh,0) rotateX(${angle.toFixed(3)}deg) scale(${scale.toFixed(4)})`)
    see(box.current, m.alpha.value * clamp(shown * 2 - 1) * clamp(1 - over / 11.5))
    css(box.current, 'pointer-events', shown > 0.5 && m.alpha.value > 0.1 ? 'auto' : 'none')
    return a || b || c
  })

  const current = open && away === 0
  const chosen = line.pieces[at]
  const base = baseOf(line)
  const objects = !onlyCards(line)
  const { small, big } = zoom()
  const left = lineLeft()
  const place = current ? 'is-on' : away === 1 ? 'is-next' : away < 0 ? 'is-above' : 'is-far'
  return (
    <section className={`floor-line ${place}${current && deep ? ' is-deep' : ''}`} ref={box} aria-hidden={!current} onClick={current ? undefined : () => hands.go(line.id)}>
      <h3 className="floor-line-title" style={{ left: `${left}vh` }}>
        {line.label}
      </h3>
      <div className="floor-line-body" style={{ top: `${HEAD}vh` }}>
        <Rail
          items={line.pieces.map((piece) => ({ id: piece.id, ratio: piece.width / base, dim: piece.dim, piece }))}
          at={at}
          active={current}
          small={base * small}
          big={base * big}
          base={base}
          pivot={objects ? DRAWING_FOOT : base}
          air={objects ? 0.9 : 0}
          gap={objects ? 2.2 : 1.1}
          left={left}
          right={RIGHT}
          spot={spot}
          onPick={(n) => {
            if (!current || !deep || n !== at) hands.piece(line.id, n)
          }}
          onOpen={hands.run}
          render={({ piece }, on, n) => (
            <span className="floor-arrive" style={{ '--i': n } as CSSProperties}>
              <Piece
                piece={piece}
                on={on}
                part={n === at ? part : 0}
                onPart={(to) => hands.part(line.id, n, to)}
                onRunPart={hands.run}
              />
            </span>
          )}
        />
        <Drawer
          piece={chosen}
          show={current && hasDrawer(chosen)}
          deep={current && deep}
          at={card}
          top={base * big + DRAWER.top}
          spot={spot}
          onCard={hands.card}
          onRunCard={hands.runCard}
        />
      </div>
    </section>
  )
}

/** Un élément : son dessin, et son nom dessous. */
function Piece({
  piece,
  on,
  part,
  onPart,
  onRunPart
}: {
  piece: FloorPiece
  on: boolean
  part: number
  onPart: (n: number) => void
  onRunPart: () => void
}) {
  // (un disque : le nom du jeu choisi dessus, seulement quand on y est ; sinon son nom à lui)
  const inside = on ? piece.parts?.[part] : undefined
  return (
    <span className={`floor-piece is-${piece.form} floor-role-${piece.role}${on ? ' is-on' : ''}`}>
      <span className="floor-drawing">{piece.draw({ on, part, pickPart: onPart, runPart: onRunPart })}</span>
      {inside ? (
        <PieceName
          icon={piece.icon}
          label={inside.label}
          line={inside.line}
          verb={inside.verb}
          fresh={inside.id}
          style={{ left: `${clamp(inside.x, 0, piece.width - 26)}vh`, right: 'auto', width: '30vh' }}
        />
      ) : piece.form === 'object' && !piece.ownName ? (
        <PieceName icon={piece.icon} label={piece.label} line={piece.line} verb={piece.verb} play={piece.play} fresh={piece.fresh} />
      ) : null}
    </span>
  )
}

/** Ce qu'il y a dans l'élément choisi. Il s'ouvre juste dessous : on n'a qu'à descendre les yeux, ou la souris. */
function Drawer({
  piece,
  show,
  deep,
  at,
  top,
  spot,
  onCard,
  onRunCard
}: {
  piece: FloorPiece | undefined
  show: boolean
  deep: boolean
  at: number
  top: number
  spot: { x: number }
  onCard: (n: number) => void
  onRunCard: (n: number) => void
}) {
  const cards = piece?.drawer ?? []
  const gap = 1.1
  const widest = Math.max(0, ...cards.map((card) => card.ratio))
  const width = cards.reduce((sum, card) => sum + DRAWER.small * card.ratio + gap, -gap) + (DRAWER.big - DRAWER.small) * widest
  // (trop long pour tenir à droite : il recule vers la gauche)
  const edge = lineLeft()
  const left = clamp(spot.x, edge, Math.max(edge, stage.W - RIGHT - width))
  const card = cards[at]
  return (
    <div className={`floor-drawer${deep ? ' is-in' : ''}`} style={{ top: `${top}vh` }}>
      <Swap id={show && piece ? piece.id : null} kind="rise">
        {show && (
          <Rail
            items={cards}
            at={at}
            active={deep}
            small={DRAWER.small}
            big={DRAWER.big}
            gap={gap}
            left={left}
            right={RIGHT}
            align="bottom"
            onPick={onCard}
            onOpen={onRunCard}
            render={(item, on) => <FloorCard card={item} on={on} named={deep} />}
          />
        )}
      </Swap>
      <div className="floor-caption" style={{ top: `${DRAWER.big + 1.5}vh`, left: `${edge}vh`, '--shift': `${left - edge}vh` } as CSSProperties}>
        <Swap id={show && deep && card ? 'caption' : null} kind="fade">
          {card && <Caption card={card} id={`${piece?.id}/${card.id}`} onRun={() => onRunCard(at)} />}
        </Swap>
      </div>
    </div>
  )
}

export default memo(FloorLine)
