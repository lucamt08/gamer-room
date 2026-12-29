// Le MÊME lecteur que dans le menu en jeu, posé dans une boîte : la page « Musique » du hub (fullpage/). « En grand » : la boîte prend
// tout l'écran, il est exactement celui du menu en jeu.
import { useLayoutEffect, useRef, useState, type MutableRefObject, type ReactElement } from 'react'
import { useFrame } from '../motion'
import { Player, type PlayerHandle } from './Player'
import { setStage } from './stageSize'

interface Props {
  player: MutableRefObject<PlayerHandle | null>
  byMouse: MutableRefObject<boolean>
  onClose: () => void
  onHop: (step: 1 | -1) => void
  onLarge: (large: boolean) => void
}

export function PlayerBox({ player, byMouse, onClose, onHop, onLarge }: Props): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  const [large, setLarge] = useState(false)
  useLayoutEffect(() => {
    setStage(box.current)
    return () => setStage(null)
  }, [])
  useFrame((dt) => {
    // (à la souris, le lecteur montre ses barres : le menu le dit sur sa boîte à lui)
    box.current?.classList.toggle('with-mouse', byMouse.current)
    player.current?.frame(dt, { menu: 1, button: { x: 0, y: 0, icon: { x: 0, y: 0, size: 5, round: 0.8 }, rail: 1, big: false } })
  })
  const change = (): void => {
    onLarge(!large)
    setLarge(!large)
  }
  return (
    <div ref={box} className={`gm gm-box is-open${large ? ' is-full' : ''}`} onWheel={(event) => player.current?.wheel(event)}>
      <Player handle={player} open glass={false} mine byMouse={byMouse} onOpen={() => {}} onClose={onClose} onHop={onHop} box={{ large, change }} />
    </div>
  )
}
