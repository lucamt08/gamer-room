// Mur de jaquettes (vue d'ensemble) : la colonne des lettres sur la droite, # puis A → Z.
// Un clic sur une lettre (ou RT / stick droit à la manette, ou la lettre tapée au clavier, voir App.tsx)
// va au premier jeu qui commence par elle. Les lettres sans aucun jeu sont grisées.
import { gameKey } from '@shared/duplicates'
import { t } from '@shared/i18n'

/** Toutes les lettres de la colonne, dans l'ordre. '#' = jeux qui commencent par un chiffre ou un symbole. */
export const LETTERS = ['#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']

/** La lettre d'un jeu : la 1re lettre de son nom, sans accent ("Émile" → "E"), ou '#'. */
export function gridLetter(name: string): string {
  const first = gameKey(name).charAt(0).toUpperCase()
  return first >= 'A' && first <= 'Z' ? first : '#'
}

interface Props {
  /** Lettres qui ont au moins un jeu. */
  available: Set<string>
  /** Lettre du jeu choisi (mise en avant). */
  current: string
  onPick: (letter: string) => void
}

export default function GridLetters({ available, current, onPick }: Props) {
  return (
    <nav className="grid-letters" aria-label={t('Aller à la lettre')}>
      {LETTERS.map((letter) => (
        <button
          key={letter}
          type="button"
          tabIndex={-1}
          className={`grid-letter${letter === current ? ' grid-letter-current' : ''}`}
          disabled={!available.has(letter)}
          onClick={() => onPick(letter)}
        >
          {letter}
        </button>
      ))}
    </nav>
  )
}
