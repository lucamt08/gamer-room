// Le VISAGE d'une personne dans le carnet : un morceau de la jaquette de son premier jeu de chevet (à défaut, de son
// jeu préféré), dans un rond. Plus parlant qu'une lettre sur un fond de couleur, et chacun a le sien (choix d'Isaac
// dans la maquette du Carnet, piste « Visages »). Sans jeu, ou si l'image ne charge pas : l'initiale de son pseudo.
import { useState, type CSSProperties } from 'react'
import type { CarnetCard } from '@shared/carnet'

/** Une personne du carnet : nous (`id` = 'me') ou un ami (sa clé publique). */
export interface Person {
  id: string
  name: string
  /** La jaquette d'où vient son visage (null : l'initiale). */
  face: string | null
  /** En ligne en ce moment (le petit point vert). */
  online?: boolean
}

/** La jaquette du visage : le 1er jeu de chevet, sinon le jeu le mieux noté (coup de cœur d'abord). */
export function faceCover(entries: CarnetCard[], favorites: string[]): string | null {
  for (const key of favorites) {
    const cover = entries.find((entry) => entry.key === key)?.cover
    if (cover) return cover
  }
  const best = entries
    .filter((entry) => entry.cover && entry.rating)
    .sort((a, b) => Number(b.liked) - Number(a.liked) || (b.rating ?? 0) - (a.rating ?? 0) || b.updatedAt - a.updatedAt)[0]
  return best?.cover ?? null
}

interface Props {
  person: Person
  className?: string
  /** Taille en px (sinon : celle de l'endroit où il est posé, dans carnet.css). */
  size?: number
  /** Montrer le point vert s'il est en ligne. */
  showOnline?: boolean
}

export default function Face({ person, className, size, showOnline = false }: Props) {
  const [broken, setBroken] = useState<string | null>(null)
  const art = person.face && broken !== person.face ? person.face : null
  // (sans image : une teinte par personne, tirée de son pseudo, mais toujours dans la palette)
  let hash = 0
  for (const char of person.name) hash = (hash * 31 + char.charCodeAt(0)) % 997
  const style: CSSProperties = { ['--face-mix' as string]: `${28 + (hash % 40)}%` }
  if (size) Object.assign(style, { width: size, height: size, fontSize: size * 0.42 })
  return (
    <span className={`ck-face${art ? ' is-art' : ''}${className ? ` ${className}` : ''}`} style={style} aria-hidden="true">
      {art ? (
        // (l'image est coupée par son propre rond : le point vert, lui, déborde du visage)
        <span className="ck-face-art">
          <img src={art} alt="" draggable={false} onError={() => setBroken(art)} />
        </span>
      ) : (
        person.name.trim().charAt(0).toUpperCase() || '?'
      )}
      {showOnline && person.online && <span className="ck-online" />}
    </span>
  )
}
