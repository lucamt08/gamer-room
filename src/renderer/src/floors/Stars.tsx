// Cinq étoiles, avec les demies (une note du carnet va de 1 à 10). Allumées une par une quand l'élément est choisi
// (floorDrawings.css).
import type { CSSProperties } from 'react'

const STAR = 'M12 3.1l2.7 5.6 6.1.85-4.45 4.3 1.08 6.1L12 17l-5.43 2.95 1.08-6.1L3.2 9.55l6.1-.85z'

export function Stars({ rating }: { rating: number }) {
  return (
    <span className="floor-stars" aria-label={`${rating / 2} / 5`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const lit = Math.max(0, Math.min(1, rating / 2 - (n - 1)))
        return (
          <svg key={n} viewBox="0 0 24 24" className={lit > 0 ? 'is-lit' : undefined} style={{ '--k': n } as CSSProperties} aria-hidden="true">
            <path d={STAR} />
            {lit > 0 && <path className="floor-star-lit" d={STAR} style={lit < 1 ? { clipPath: 'inset(0 50% 0 0)' } : undefined} />}
          </svg>
        )
      })}
    </span>
  )
}
