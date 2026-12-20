// La JAQUETTE d'un jeu dans le carnet, avec sous elle une lueur douce de la couleur du jeu (glow.ts). Si l'image ne
// charge pas (jeu d'un ami qu'on n'a pas, sans jaquette connue) : une petite affiche faite de son nom.
// Avec `onClick`, c'est un bouton (choisissable à la manette) ; sinon une simple image.
import { useState, type CSSProperties } from 'react'
import { useGlow } from './glow'

interface Props {
  cover: string | null
  name: string
  onClick?: () => void
  className?: string
  /** Le premier élément choisi quand l'écran s'ouvre. */
  first?: boolean
}

export default function Cover({ cover, name, onClick, className, first }: Props) {
  const [broken, setBroken] = useState<string | null>(null)
  const ok = !!cover && broken !== cover
  const glow = useGlow(ok ? cover : null)
  const style = glow ? ({ ['--gc' as string]: glow } as CSSProperties) : undefined
  const inside = ok ? (
    <img src={cover} alt="" loading="lazy" draggable={false} onError={() => setBroken(cover)} />
  ) : (
    <span className="ck-cover-name">{name}</span>
  )
  const classes = `ck-cover${ok ? '' : ' is-blank'}${className ? ` ${className}` : ''}`
  if (!onClick) {
    return (
      <span className={classes} style={style}>
        {inside}
      </span>
    )
  }
  return (
    <button type="button" className={classes} style={style} onClick={onClick} aria-label={name} data-first={first || undefined}>
      {inside}
    </button>
  )
}
