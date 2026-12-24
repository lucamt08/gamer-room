// Les dessins de la ligne des AMIS (friendsLine.tsx). Allure : floorDrawings.css.
import { useState } from 'react'
import { TILE_ICON_PATHS } from '../home/TileIcon'
import Picture from './Picture'
import { SwapImage } from './Swap'
import { Stars } from './Stars'

/** Un ami : le jeu où il est, en panneau penché, comme quand on choisit son personnage. (Pas de jeu : son initiale.) */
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

/** « Ajouter un ami » : le même panneau, vide. */
export function NewPlayer() {
  return (
    <span className="floor-player is-off">
      <span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={TILE_ICON_PATHS.plus} />
        </svg>
      </span>
    </span>
  )
}

/** La voix : une onde (toujours la même forme). Elle bouge quand on se parle. */
const WAVE = Array.from({ length: 30 }, (_, n) => {
  const swell = Math.pow(Math.sin((Math.PI * n) / 29), 1.2)
  return 0.16 + 0.84 * swell * Math.abs(Math.sin(n * 1.27) * 0.62 + Math.sin(n * 0.53 + 1) * 0.38)
})
export function Wave({ live }: { live: boolean }) {
  return (
    <span className={`floor-wave${live ? ' is-live' : ''}`}>
      {WAVE.map((height, n) => (
        <i
          key={n}
          style={{
            height: `${(height * 100).toFixed(1)}%`,
            animationDelay: `${(-((n * 0.37) % 1.1)).toFixed(2)}s`,
            animationDuration: `${(0.7 + ((n * 7) % 5) * 0.11).toFixed(2)}s`
          }}
        />
      ))}
    </span>
  )
}

/** L'avis d'un ami, à côté de la jaquette du jeu dont il parle. */
export function Quote({ image, who, text, rating }: { image: string | null; who: string; text: string; rating: number | null }) {
  return (
    <span className="floor-quote">
      <span><Picture src={image} /></span>
      <i>{who}</i>
      <q>{text}</q>
      <Stars rating={rating ?? 0} />
    </span>
  )
}
