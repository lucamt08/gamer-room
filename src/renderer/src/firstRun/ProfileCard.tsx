// Premier démarrage : la carte du profil, à droite de l'étape Compte (elle se remplit à mesure : adresse, pseudo,
// « protégé par ton code de secours »). Pas de verre flouté (backdrop-filter) : l'écran arrive en fondu, et un
// verre ne floute plus pendant un fondu (CLAUDE.md, « Fenêtres qui naissent de leur bouton »).
import type { ReactElement } from 'react'
import { t } from '@shared/i18n'

const PERSON = (
  <svg viewBox="0 0 24 24" width="64" height="64" aria-hidden="true">
    <circle cx="12" cy="8.2" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.3" />
    <path d="M4.8 20c.9-3.9 3.8-6 7.2-6s6.3 2.1 7.2 6" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
)

export default function ProfileCard({ name, sub, badge }: { name?: string; sub: string; badge?: string }): ReactElement {
  const initial = name?.trim().charAt(0).toUpperCase()
  return (
    <div className="fr-profile" aria-hidden="true">
      <div className="fr-profile-avatar">{initial ? <span>{initial}</span> : PERSON}</div>
      <div className="fr-profile-name">{name || t('Ton compte')}</div>
      <div className="fr-profile-sub">{sub}</div>
      {badge && <div className="fr-profile-badge">{badge}</div>}
    </div>
  )
}
