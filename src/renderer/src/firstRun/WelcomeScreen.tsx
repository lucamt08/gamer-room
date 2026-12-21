// Premier démarrage, l'accueil : le nom, une phrase, et « [A] ou [Entrée] pour commencer » (FirstRun.tsx).
// Tout l'écran est un seul bouton : A, Entrée ou un clic commencent.
import type { ReactElement } from 'react'
import { ControlKey } from '../components/ControlHints'
import type { StepProps } from './FirstRun'

export default function WelcomeScreen({ next }: StepProps): ReactElement {
  return (
    <button type="button" className="fr-welcome" onClick={next} data-autofocus>
      <span className="fr-welcome-title">Gamer Room</span>
      <span className="fr-welcome-line" aria-hidden="true" />
      <span className="fr-welcome-text">Tous tes jeux, au même endroit. Comme sur une console.</span>
      <span className="fr-welcome-start">
        <ControlKey pad="face-down" keyName="Entrée" size={20} /> pour commencer
      </span>
    </button>
  )
}
