// Le dessin de la ligne des BIBLIOTHÈQUES (libraryLine.tsx) : un éventail de jaquettes, tenues comme des cartes en main.
// Il s'ouvre quand on le choisit. C'est la ligne qu'Isaac trouvait déjà belle : elle n'a pas changé.
import { TILE_ICON_PATHS } from '../home/TileIcon'
import Picture from './Picture'

/** `covers` : trois jaquettes (null = le jeu n'en a pas : une carte vide) ; `plus` : « Ajouter des jeux ». */
export function Fan({ covers, label, sub, plus = false }: { covers: (string | null)[]; label: string; sub?: string; plus?: boolean }) {
  const cards = plus ? [null, null, null] : covers.slice(0, 3)
  return (
    <span className="floor-fan-piece">
      <span className="floor-fan">
        {cards.map((cover, n) =>
          cover ? (
            <Picture key={n} className="floor-fan-cover" src={cover} lazy instead={<span className="floor-fan-cover floor-fan-blank" />} />
          ) : (
            <span key={n} className="floor-fan-cover floor-fan-blank">
              {plus && n === 0 && (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={TILE_ICON_PATHS.plus} />
                </svg>
              )}
            </span>
          )
        )}
      </span>
      <span className="floor-label">
        <span className="floor-underline">{label}</span>
      </span>
      {sub && <span className="floor-sub">{sub}</span>}
    </span>
  )
}
