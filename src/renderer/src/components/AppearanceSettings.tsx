// Onglet « Apparence » des Paramètres : style du hub (DA d'origine ou nouvelle DA), palette de couleurs et
// fond lampe à lave (normal, ralenti, fixe).
// La palette s'applique tout de suite pour la voir en vrai ; elle n'est gardée qu'avec « Enregistrer »
// (sinon SettingsPanel remet l'ancienne en se fermant).
import type { Settings } from '@shared/types'
import { PALETTES } from '../theme/palettes'
import { applyPalette } from '../theme/theme'

interface Props {
  palette: string
  motion: Settings['backgroundMotion']
  homeStyle: Settings['homeStyle']
  onChange: (patch: Partial<Settings>) => void
}

const MOTIONS: { id: Settings['backgroundMotion']; label: string; hint: string }[] = [
  { id: 'normal', label: 'Animé', hint: 'La lave bouge en continu.' },
  { id: 'slow', label: 'Ralenti', hint: 'Plus lent et plus léger pour la carte graphique.' },
  { id: 'still', label: 'Fixe', hint: 'Une image immobile : le plus économe.' }
]

const STYLES: { id: Settings['homeStyle']; label: string; hint: string }[] = [
  { id: 'classic', label: 'Gamer Room (original)', hint: "L'étagère en 3D, la lampe à lave et le menu rapide." },
  { id: 'console', label: 'Nouvelle DA (test)', hint: 'Un accueil de console : jaquettes plates, sections, fiche en carte.' }
]

export default function AppearanceSettings({ palette, motion, homeStyle, onChange }: Props) {
  return (
    <>
      <h3 className="form-section">Style du hub</h3>
      <div className="tabs" role="radiogroup" aria-label="Style du hub">
        {STYLES.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={homeStyle === s.id}
            className={`tab${homeStyle === s.id ? ' tab-active' : ''}`}
            onClick={() => onChange({ homeStyle: s.id })}
          >
            {s.label}
          </button>
        ))}
      </div>
      <p className="hint">{STYLES.find((s) => s.id === homeStyle)?.hint} Le hub se recharge quand tu enregistres.</p>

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
