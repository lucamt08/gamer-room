// Les étoiles du carnet (demi-étoiles comprises), le cœur, et la jaquette d'un jeu du carnet.
//  - <Stars rating={7} /> : ★★★½ dessinées (5 étoiles vides, et par-dessus les pleines coupées à la bonne largeur) ;
//  - <StarPicker> : pour CHOISIR une note. C'est une vraie jauge (<input type="range">, de 0 à 10) posée, invisible,
//    sur les étoiles : la manette la règle avec gauche / droite (input/focusNav.ts le fait pour toutes les jauges),
//    le clavier avec les flèches, la souris d'un clic à l'endroit voulu (la moitié gauche d'une étoile = ½) ;
//  - <Heart> : le coup de cœur ;
//  - <GameCover> : la jaquette, ou à défaut une affiche faite de son nom (jeu d'un ami qu'on n'a pas).
import { useState } from 'react'

const STAR_PATH = 'M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9z'

function StarRow({ className }: { className: string }) {
  return (
    <span className={className} aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} viewBox="0 0 24 24">
          <path d={STAR_PATH} />
        </svg>
      ))}
    </span>
  )
}

/** Une note en étoiles (null ou 0 : rien n'est affiché, sauf `showEmpty`). */
export function Stars({ rating, size = 16, showEmpty = false }: { rating: number | null; size?: number; showEmpty?: boolean }) {
  if (!rating && !showEmpty) return null
  const label = rating ? `${(rating / 2).toLocaleString('fr-FR')} étoile${rating > 2 ? 's' : ''} sur 5` : 'Pas de note'
  return (
    <span className="cn-stars" style={{ ['--star-size' as string]: `${size}px` }} role="img" aria-label={label}>
      <StarRow className="cn-stars-empty" />
      <span className="cn-stars-fill" style={{ width: `${((rating ?? 0) / 10) * 100}%` }}>
        <StarRow className="cn-stars-full" />
      </span>
    </span>
  )
}

/** Choisir une note : une jauge invisible sur les étoiles (voir en haut du fichier). */
export function StarPicker({ value, onChange, size = 40 }: { value: number | null; onChange: (rating: number | null) => void; size?: number }) {
  // Survol à la souris : les étoiles montrent la note qu'un clic donnerait
  const [hover, setHover] = useState<number | null>(null)
  const shown = hover ?? value ?? 0
  return (
    <span className={`cn-star-picker${hover !== null ? ' is-hovering' : ''}`} style={{ ['--star-size' as string]: `${size}px` }}>
      <Stars rating={shown} size={size} showEmpty />
      <input
        type="range"
        min={0}
        max={10}
        step={1}
        value={value ?? 0}
        aria-label="Ma note"
        aria-valuetext={value ? `${(value / 2).toLocaleString('fr-FR')} sur 5` : 'Pas de note'}
        onChange={(e) => {
          const next = Number(e.target.value)
          onChange(next > 0 ? next : null)
        }}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          setHover(Math.max(0, Math.min(10, Math.ceil(((e.clientX - rect.left) / rect.width) * 10))))
        }}
        onPointerLeave={() => setHover(null)}
      />
    </span>
  )
}

export function Heart({ filled, size = 18 }: { filled: boolean; size?: number }) {
  return (
    <svg className={`cn-heart${filled ? ' is-filled' : ''}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 20.5s-7.5-4.6-9.3-9.3C1.4 7.8 3.6 4.5 7 4.5c2.1 0 3.6 1.1 5 3 1.4-1.9 2.9-3 5-3 3.4 0 5.6 3.3 4.3 6.7-1.8 4.7-9.3 9.3-9.3 9.3z" />
    </svg>
  )
}

/** La jaquette d'un jeu du carnet (si l'image ne charge pas : une affiche avec son nom). */
export function GameCover({ cover, name, className }: { cover: string | null; name: string; className?: string }) {
  const [broken, setBroken] = useState<string | null>(null)
  const ok = cover && broken !== cover
  return (
    <span className={`cn-cover${ok ? '' : ' is-blank'}${className ? ` ${className}` : ''}`}>
      {ok ? (
        <img src={cover} alt="" loading="lazy" draggable={false} onError={() => setBroken(cover)} />
      ) : (
        <span className="cn-cover-name">{name}</span>
      )}
    </span>
  )
}

/** La pastille d'une personne : l'initiale de son pseudo dans un rond. */
export function Avatar({ name, size = 34 }: { name: string; size?: number }) {
  // (une teinte par personne, tirée de son pseudo, mais toujours dans la palette : on décale juste le mélange)
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) % 997
  return (
    <span className="cn-avatar" style={{ width: size, height: size, fontSize: size * 0.44, ['--avatar-mix' as string]: `${30 + (hash % 50)}%` }} aria-hidden="true">
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  )
}
