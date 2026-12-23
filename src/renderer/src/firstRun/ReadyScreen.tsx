// Premier démarrage, la fin : « C'est prêt, … ! », le résumé (jeux, compte, style, amis), le temps de jeu compté hors de
// Gamer Room (il démarre alors avec Windows, près de l'horloge : main/background.ts), puis « Entrer dans Gamer Room ».
import { useEffect, useState, type ReactElement } from 'react'
import type { AccountStatus, SocialState } from '@shared/types'
import { t, tn } from '@shared/i18n'
import { backgroundColorName, buttonColorName } from '@shared/palettes'
import { BACKGROUND_STYLES } from '../lava/backgroundStyles'
import type { StepProps } from './FirstRun'

export default function ReadyScreen({ settings, save, finish }: StepProps & { finish: () => void }): ReactElement {
  const [account, setAccount] = useState<AccountStatus | null>(null)
  const [social, setSocial] = useState<SocialState | null>(null)
  const [gameCount, setGameCount] = useState<number | null>(null)

  useEffect(() => {
    void window.api.accountStatus().then(setAccount)
    void window.api.socialState().then(setSocial)
    void window.api.getGames().then((list) => setGameCount(list.length))
  }, [])

  const name = account?.state === 'signed-in' ? account.pseudo : (social?.myName ?? '')
  const friends = social?.friends.length ?? 0
  const background = BACKGROUND_STYLES.find((b) => b.id === settings.classicBackground)?.label ?? ''
  const chips = [
    gameCount === null ? '' : gameCount === 0 ? t('Pas encore de jeu') : tn(gameCount, '{n} jeu', '{n} jeux'),
    account?.state === 'signed-in' ? t('Compte Gamer Room') : t('Sans compte (pour l’instant)'),
    `${buttonColorName(settings.buttonColor)} · ${background} · ${backgroundColorName(settings.backgroundColor)}`,
    friends === 0 ? t('Pas encore d’ami') : tn(friends, '{n} ami', '{n} amis')
  ]
  const on = settings.trackOutsideApp

  return (
    <div className="fr-ready">
      <div className="fr-profile-avatar fr-ready-avatar" aria-hidden="true">
        <span>{name.charAt(0).toUpperCase() || '★'}</span>
      </div>
      <h1 className="fr-title fr-center">{name ? t('C’est prêt, {pseudo} !', { pseudo: name }) : t('C’est prêt !')}</h1>
      <div className="fr-ready-chips">
        {chips.filter(Boolean).map((chip) => (
          <span key={chip} className="fr-ready-chip">
            {chip}
          </span>
        ))}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        className={`fr-toggle settings-switch${on ? ' is-on' : ''}`}
        onClick={() => void save({ trackOutsideApp: !on })}
      >
        <span className="fr-toggle-text">
          <span className="fr-toggle-title">{t('Compter le temps de jeu, même hors de Gamer Room')}</span>
          <span className="fr-note">{t('Gamer Room démarre alors avec Windows, discrètement près de l’horloge.')}</span>
        </span>
        <span className="settings-switch-track" aria-hidden="true">
          <span />
        </span>
      </button>
      <button type="button" className="fr-btn fr-btn-main fr-btn-big" onClick={finish} data-autofocus>
        {t('Entrer dans Gamer Room')}
      </button>
    </div>
  )
}
