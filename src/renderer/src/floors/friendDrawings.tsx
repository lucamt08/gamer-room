// Un ami dans le menu sous le hub (FriendsRow.tsx) : le jeu où il est, en panneau penché, comme quand on choisit son
// personnage. (Pas de jeu : son initiale.) Allure : floorDrawings.css.
import { useState } from 'react'
import { SwapImage } from './Swap'

export function Player({ images, name, off }: { images: string[]; name: string; off: boolean }) {
  // (une image qui n'existe pas chez Steam : la suivante)
  const [broken, setBroken] = useState<string[]>([])
  const image = images.find((src) => !broken.includes(src))
  return (
    <span className={`floor-player${off ? ' is-off' : ''}`}>
      <span>{image ? <SwapImage src={image} onBroken={(src) => setBroken((all) => [...all, src])} /> : <span className="floor-letter">{[...name][0]?.toUpperCase()}</span>}</span>
      <b>{name}</b>
    </span>
  )
}
