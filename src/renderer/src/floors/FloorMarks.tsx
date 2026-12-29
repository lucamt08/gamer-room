// Les REPÈRES, à droite du menu sous le carrousel : un petit trait par ligne, celui de la ligne où l'on est s'allonge. Leurs
// noms se lisent en passant la souris dessus, et un clic y mène.
import { t } from '@shared/i18n'

interface Props {
  /** Les noms, de haut en bas (le premier : les jeux du carrousel). */
  labels: string[]
  at: number
  open: boolean
  onPick: (n: number) => void
}

export default function FloorMarks({ labels, at, open, onPick }: Props) {
  return (
    <nav className={`floor-marks${open ? ' is-in' : ''}`} aria-label={t('Menu')}>
      {labels.map((label, n) => (
        <button key={n} type="button" tabIndex={-1} className={`floor-mark${n === at ? ' is-on' : ''}`} onClick={() => onPick(n)}>
          <span>{label}</span>
          <i />
        </button>
      ))}
    </nav>
  )
}
