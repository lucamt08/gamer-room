// Une image du menu sous le carrousel. Si elle n'arrive pas (plus d'Internet, adresse qui n'existe plus), on montre autre
// chose à sa place, ou rien : jamais le petit dessin « image cassée » du navigateur.
import { useState, type ReactNode } from 'react'

interface Props {
  src?: string | null
  className?: string
  /** Chargée seulement quand elle s'approche de l'écran (les longues rangées). */
  lazy?: boolean
  /** Ce qu'on montre sans image. */
  instead?: ReactNode
}

export default function Picture({ src, className = 'floor-img', lazy = false, instead = null }: Props) {
  const [broken, setBroken] = useState('')
  if (!src || src === broken) return <>{instead}</>
  return <img className={className} src={src} alt="" loading={lazy ? 'lazy' : undefined} draggable={false} onError={() => setBroken(src)} />
}
