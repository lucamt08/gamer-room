// La photo du jeu figé, sous le menu (main/gamePhoto.ts). C'est la même image que le jeu, au point près : on ne la voit pas arriver. Elle est
// là avant que le menu entre, et le vrai jeu, dessous, ne compte plus (main/curtainBacking.ts). À la fermeture, elle cache ce que fait le
// jeu en reprenant la main, puis elle s'efface sur lui.

import { useLayoutEffect, useRef, type ReactElement } from 'react'
import { fitShot } from '../readShot'
import './game-shot.css'

export default function GameShot({ image }: { image: HTMLImageElement | null }): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!image) return
    fitShot(image)
    box.current?.replaceChildren(image)
  }, [image])

  return <div ref={box} className="gm-shot" />
}
