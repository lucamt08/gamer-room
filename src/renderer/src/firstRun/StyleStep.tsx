// Premier démarrage, étape « Style » : les couleurs (components/ColorChoice.tsx) et le dessin du fond animé
// (lava/backgroundStyles.ts). Tout change en direct : le fond derrière cet écran EST celui du hub.
// Les mêmes choix que Paramètres › Allure (panels/settings/groups.tsx), un réglage à la fois (save(morceau)).
import { useEffect, useState, type ReactElement } from 'react'
import { t } from '@shared/i18n'
import { GAME_BACKGROUND } from '@shared/palettes'
import ColorChoice from '../components/ColorChoice'
import { showDemoColors } from '../lava/demoColors'
import type { Rgb } from '../lava/lavaColors'
import { BACKGROUND_STYLES } from '../lava/backgroundStyles'
import type { StepProps } from './FirstRun'

const CHECK = (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
    <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export default function StyleStep({ next, settings, save }: StepProps): ReactElement {
  const background = BACKGROUND_STYLES.find((b) => b.id === settings.classicBackground) ?? BACKGROUND_STYLES[0]
  // « Couleurs du jeu » : aucun jeu n'est choisi ici, alors le vrai fond prend les couleurs de la jaquette qui passe
  // dans sa pastille. On voit tout de suite ce que ce choix veut dire.
  const [cover, setCover] = useState<Rgb[] | null>(null)
  const followsGame = settings.backgroundColor === GAME_BACKGROUND
  useEffect(() => {
    showDemoColors(followsGame ? cover : null)
    return () => showDemoColors(null)
  }, [followsGame, cover])

  return (
    <div className="fr-split">
      <div className="fr-left">
        <div className="fr-form fr-form-style">
          <h1 className="fr-title">{t('Ton style')}</h1>
          <p className="fr-text">{t('Tes couleurs et ton fond animé. Tout change en direct.')}</p>

          <ColorChoice settings={settings} onChange={(patch) => void save(patch)} onCover={setCover} autoFocus />

          <p className="color-row-head fr-backgrounds-head">{t('Dessin du fond')}</p>
          <div className="fr-backgrounds" role="radiogroup" aria-label={t('Dessin du fond animé')}>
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
