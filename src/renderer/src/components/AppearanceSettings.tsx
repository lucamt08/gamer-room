// Onglet « Apparence » des Paramètres : palette de couleurs et fond lampe à lave (normal, ralenti, fixe).
// La palette s'applique tout de suite pour la voir en vrai ; elle n'est gardée qu'avec « Enregistrer »
// (sinon SettingsPanel remet l'ancienne en se fermant).
import type { Settings } from '@shared/types'
import { PALETTES } from '../theme/palettes'
import { applyPalette } from '../theme/theme'

interface Props {
  palette: string
  motion: Settings['backgroundMotion']
  onChange: (patch: Partial<Settings>) => void
}

const MOTIONS: { id: Settings['backgroundMotion']; label: string; hint: string }[] = [
  { id: 'normal', label: 'Animé', hint: 'La lave bouge en continu.' },
  { id: 'slow', label: 'Ralenti', hint: 'Plus lent et plus léger pour la carte graphique.' },
  { id: 'still', label: 'Fixe', hint: 'Une image immobile : le plus économe.' }
]

export default function AppearanceSettings({ palette, motion, onChange }: Props) {
  return (
    <>
      <h3 className="form-section">Palette</h3>
      <div className="palette-list" role="radiogroup" aria-label="Palette">
        {PALETTES.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={palette === p.id}
            className={`palette-card${palette === p.id ? ' palette-card-active' : ''}`}
            onClick={() => {
              applyPalette(p.id)
              onChange({ palette: p.id })
            }}
          >
            <span className="palette-swatches" style={{ background: p.background }}>
              {p.lava.map((color) => (
                <span key={color} style={{ background: color }} />
              ))}
            </span>
            {p.name}
          </button>
        ))}
      </div>

      <h3 className="form-section">Fond lampe à lave</h3>
      <div className="tabs" role="radiogroup" aria-label="Fond lampe à lave">
        {MOTIONS.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={motion === m.id}
            className={`tab${motion === m.id ? ' tab-active' : ''}`}
            onClick={() => onChange({ backgroundMotion: m.id })}
          >
            {m.label}
          </button>
        ))}
      </div>
      <p className="hint">
        {MOTIONS.find((m) => m.id === motion)?.hint} La lave s'arrête toute seule pendant les parties.
      </p>
    </>
  )
}
