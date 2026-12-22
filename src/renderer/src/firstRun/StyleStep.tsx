// Premier démarrage, étape « Style » : les couleurs (palettes, shared/palettes.ts) et le fond animé
// (lava/backgroundStyles.ts). Tout change en direct : le fond derrière cet écran EST celui du hub.
// Les mêmes choix que Paramètres › Apparence (AppearanceSettings.tsx), un réglage à la fois (save(morceau)).
import type { ReactElement } from 'react'
import { PALETTES } from '@shared/palettes'
import { t } from '@shared/i18n'
import { BACKGROUND_STYLES } from '../lava/backgroundStyles'
import { applyPalette } from '../theme/theme'
import type { StepProps } from './FirstRun'

const CHECK = (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
    <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export default function StyleStep({ next, settings, save }: StepProps): ReactElement {
  const background = BACKGROUND_STYLES.find((b) => b.id === settings.classicBackground) ?? BACKGROUND_STYLES[0]

  return (
    <div className="fr-split">
      <div className="fr-left">
        <div className="fr-form">
          <h1 className="fr-title">{t('Ton style')}</h1>
          <p className="fr-text">{t('Tes couleurs et ton fond animé. Tout change en direct : c’est le vrai fond de Gamer Room.')}</p>

          <span className="fr-label">{t('Couleurs')}</span>
          <div className="fr-swatches" role="radiogroup" aria-label={t('Couleurs')}>
            {PALETTES.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={settings.palette === p.id}
                className={`fr-swatch${settings.palette === p.id ? ' is-on' : ''}`}
                onClick={() => {
                  applyPalette(p.id)
                  void save({ palette: p.id })
                }}
                {...(settings.palette === p.id ? { 'data-autofocus': '' } : {})}
              >
                <span
                  className="fr-swatch-dot"
                  style={{ background: `conic-gradient(from 200deg, ${p.lava[0]}, ${p.lava[1]}, ${p.lava[2]}, ${p.lava[3]}, ${p.lava[0]})` }}
                />
                <span className="fr-swatch-name">{p.name}</span>
              </button>
            ))}
          </div>

          <span className="fr-label">{t('Fond animé')}</span>
          <div className="fr-backgrounds" role="radiogroup" aria-label={t('Fond animé')}>
            {BACKGROUND_STYLES.map((b) => (
              <button
                key={b.id}
                type="button"
                role="radio"
                aria-checked={background.id === b.id}
                className={`fr-chip${background.id === b.id ? ' is-on' : ''}`}
                onClick={() => void save({ classicBackground: b.id })}
              >
                {b.label}
                {background.id === b.id && CHECK}
              </button>
            ))}
          </div>
          <p className="fr-note">{background.hint}</p>

          <div className="fr-actions">
            <button type="button" className="fr-btn fr-btn-main" onClick={next}>
              {t('Continuer')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
