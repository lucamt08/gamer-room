// Premier démarrage, l'accueil : le nom, une phrase, et « [A] pour commencer » ou « Clique pour commencer »
// (FirstRun.tsx).
// Tout le milieu est un seul bouton : A, Entrée ou un clic commencent. Dessous, la langue : Gamer Room a pris celle de
// Windows, le joueur peut en choisir une autre avant de lire quoi que ce soit.
import { useEffect, useState, type ReactElement } from 'react'
import { languageInfo, language, t } from '@shared/i18n'
import LanguageSettings from '../components/LanguageSettings'
import PadGlyph from '../components/PadGlyph'
import TileIcon from '../home/TileIcon'
import { useInputMode } from '../input/inputMode'
import type { StepProps } from './FirstRun'

export default function WelcomeScreen({ next, backRef, focusFirst, settings, save }: StepProps): ReactElement {
  const [choosing, setChoosing] = useState(false)
  const padUi = useInputMode() === 'pad'

  const show = (on: boolean): void => {
    setChoosing(on)
    focusFirst()
  }
  // B / Échap sur la liste des langues : retour à l'accueil
  useEffect(() => {
    backRef.current = choosing ? () => (show(false), true) : null
    return () => {
      backRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choosing])

  if (choosing)
    return (
      <div className="fr-language">
        <h1 className="fr-title">{t('Choisis ta langue')}</h1>
        <LanguageSettings choice={settings.language} onChange={(choice) => void save({ language: choice })} />
        <button type="button" className="fr-btn fr-btn-main" onClick={() => show(false)} data-autofocus>
          {t('Continuer')}
        </button>
      </div>
    )

  return (
    <div className="fr-welcome-page">
      <button type="button" className="fr-welcome" onClick={next} data-autofocus>
        <span className="fr-welcome-title">Gamer Room</span>
        <span className="fr-welcome-line" aria-hidden="true" />
        <span className="fr-welcome-text">{t('Tous tes jeux, au même endroit. Comme sur une console.')}</span>
        <span className="fr-welcome-start">
          {padUi ? (
            <>
              <PadGlyph name="face-down" size={20} /> {t('pour commencer')}
            </>
          ) : (
            t('Clique pour commencer')
          )}
        </span>
      </button>
      {/* (le nom de la langue, un globe et « Language » : clair pour tout le monde, même dans la mauvaise langue) */}
      <button type="button" className="fr-btn fr-welcome-language" onClick={() => show(true)}>
        <TileIcon name="globe" size={22} />
        {languageInfo(language()).name}
        {language() !== 'en' && <span lang="en">Language</span>}
      </button>
    </div>
  )
}
