// Une LIGNE du menu sous le hub (HubFloors.tsx) : son titre, et ce qu'elle montre.
//
// Les lignes sont posées sur un TAMBOUR : celle qu'on quitte bascule vers le haut et s'efface, celle d'après attend dessous,
// penchée et plus pâle. C'est l'impression de rotation qu'aime Isaac (maquette « Ton mélange », 24/12/2026). Tout est compté en
// % de la hauteur de l'écran (motion.ts).
import { useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { lineName, type LineId } from './hubLines'
import { BouncySpring, clamp, css, LINE_RIGHT, lineLeft, see, Spring, stage, useFrame } from './motion'

/** Haut de la ligne choisie (sous la petite pile de jaquettes) ; son titre ; l'espace avant la ligne d'après. */
export const LINE_TOP = 31
const HEAD = 5.4
const BETWEEN = 5
/** (sa hauteur, tant qu'elle n'est pas mesurée) */
const GUESS = 26
/** De combien une ligne bascule (en degrés) : `up` celle qu'on quitte vers le haut, `next` celle d'après, `far` les
 *  suivantes, `shut` tout le menu quand il est fermé. `small` : de combien elle rapetisse. */
const TURN = { up: 24, next: 9, far: 16, shut: 14, small: 0.06 }

/** Le haut de chaque ligne, quand on est sur celle de rang `at`. */
export function lineTops(lines: readonly LineId[], at: number, heights: Partial<Record<LineId, number>>): number[] {
  const room = (id: LineId): number => HEAD + (heights[id] ?? GUESS) + BETWEEN
  return lines.map((_, n) => {
    let y = LINE_TOP
    for (let k = at; k < n; k++) y += room(lines[k])
    for (let k = n; k < at; k++) y -= room(lines[k])
    return y
  })
}

interface Props {
  id: LineId
  /** Place par rapport à la ligne où l'on est : 0 = c'est elle, 1 = la suivante, -1 = celle du dessus… */
  away: number
  /** Son haut, une fois tout en place. */
  y: number
  height: number | undefined
  /** Le menu est ouvert, et comment il s'ouvre (0 → 1, HubFloors.tsx). */
  open: boolean
  opening: Spring
  /** Elle va d'un bord de l'écran à l'autre (la rangée du jeu glisse toute seule, GameRow.tsx). */
  wide: boolean
  /** Un clic sur elle, quand elle attend dessous. */
  onGo: () => void
  onHeight: (height: number) => void
  children: ReactNode
}

export default function MenuLine({ id, away, y, height = GUESS, open, opening, wide, onGo, onHeight, children }: Props): ReactElement {
  const box = useRef<HTMLElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const [hovered, setHovered] = useState(false)
  const m = useRef({
    y: new BouncySpring(y),
    turn: new BouncySpring(clamp(away, 0, 2)),
    alpha: new Spring(away === 0 ? 1 : 0, 12)
  }).current
  m.y.to(y)
  m.turn.to(clamp(away, 0, 2))
  // (au-dessus : c'est sa place qui l'efface, pas ce réglage, pour qu'on la voie basculer)
  const waiting = away === 1 ? 0.42 : away === 2 ? 0.17 : 0
  m.alpha.to(away === 0 || away === -1 ? 1 : waiting + (hovered && away > 0 ? 0.3 : 0))

  const tell = useRef(onHeight)
  tell.current = onHeight
  useLayoutEffect(() => {
    const node = body.current
    if (!node) return
    const watch = new ResizeObserver(() => tell.current(node.offsetHeight / stage.u))
    watch.observe(node)
    return () => watch.disconnect()
  }, [])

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
    css(box.current, 'transform', `translate3d(0,${(m.y.value + (1 - shown) * 18).toFixed(3)}vh,0) rotateX(${angle.toFixed(3)}deg) scale(${scale.toFixed(4)})`)
    see(box.current, m.alpha.value * clamp(shown * 2 - 1) * clamp(1 - over / 11.5))
    // (celle qui attend dessous s'efface en douceur au bord de l'écran : ni texte coupé net, ni liseré d'images)
    const soft = 11 * clamp(m.turn.value)
    const room = 100 - m.y.value - HEAD
    const whole = soft < 0.3 || room - soft > height
    if (body.current) css(body.current, 'mask-image', whole ? 'none' : `linear-gradient(#000 ${(room - soft).toFixed(2)}vh, transparent ${(room - soft * 0.16).toFixed(2)}vh)`)
    css(box.current, 'pointer-events', shown > 0.5 && m.alpha.value > 0.1 ? 'auto' : 'none')
    return a || b || c
  })

  const on = open && away === 0
  const place = on ? 'is-on' : away === 1 ? 'is-next' : away < 0 ? 'is-above' : 'is-far'
  const left = lineLeft()
  return (
    <section
      ref={box}
      data-line={id}
      className={`floor-line hm-line ${place}`}
      aria-hidden={!on}
      onClick={on ? undefined : onGo}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
    >
      <h3 className="hm-line-name" style={{ left: `${left}vh` }}>
        {lineName(id)}
      </h3>
      <div
        ref={body}
        className="hm-content"
        inert={!on}
        style={{ marginTop: `${HEAD}vh`, ...(wide ? {} : { marginLeft: `${left}vh`, width: `${stage.W - left - LINE_RIGHT}vh` }) }}
      >
        {children}
      </div>
    </section>
  )
}
