// Le logo du jeu choisi, à côté de la petite pile de jaquettes : SEULEMENT sur la ligne qui parle de lui (demande d'Isaac :
// les autres lignes ne parlent pas du jeu). Il part vers le haut avec sa ligne, et revient avec elle.
import { useRef, useState } from 'react'
import { PILE } from '../shelf3d/pile'
import { clamp, put, see, Spring, useFrame } from './motion'
import { lineLeft } from './FloorLine'

/** Où commence le logo, après la pile de jaquettes. */
const AFTER_PILE = 19.6

interface Props {
  name: string
  logo: string | null
  /** On est sur la ligne du jeu. */
  shown: boolean
  /** Le menu qui s'ouvre (0 → 1). */
  opening: Spring
}

export default function GameTitle({ name, logo, shown, opening }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [broken, setBroken] = useState('')
  const rise = useRef(new Spring(shown ? 1 : 0, 13)).current
  rise.to(shown ? 1 : 0)
  useFrame((dt) => {
    const go = rise.step(dt)
    if (!box.current) return false
    const open = opening.value
    // (il n'arrive que quand sa place est libre : les jaquettes ont fini de se ranger dans la pile)
    see(box.current, clamp((open - 0.88) * 9) * clamp(rise.value * 1.6 - 0.6))
    put(box.current, lineLeft() + AFTER_PILE + (1 - open) * 3, PILE.top - (1 - rise.value) * 7)
    return go
  })
  return (
    <div className="floor-game" ref={box} style={{ height: `${PILE.height}vh` }}>
      {logo && logo !== broken ? (
        <img className="floor-game-logo" src={logo} alt={name} draggable={false} onError={() => setBroken(logo)} />
      ) : (
        <span className="floor-game-name">{name}</span>
      )}
    </div>
  )
}
