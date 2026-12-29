// Petite carte de verre en haut à droite du hub pour la partie vocale (docs/fonctionnalites/amis-et-partie-vocale.md) :
//  - un ami nous appelle : « Luca t’appelle », Répondre / Pas maintenant (à la souris) ; à la manette, le bouton Menu ☰ ouvre
//    le menu sur le côté, directement sur la partie vocale, pour répondre (App.tsx, onAction) ;
//  - partie en cours : avec qui, halo quand quelqu'un parle, micro coupé ou non. Un clic ouvre la partie vocale. (DA de test
//    seulement : dans la DA principale, c'est « Amis », en haut, qui le montre, floors/HubBand.tsx.)

import type { PartyInvite, VoiceParty } from '@shared/types'
import { t } from '@shared/i18n'
import ControlHints from './ControlHints'
import { ICON_MIC_OFF, ICON_PARTY } from '../party/partyIcons'

interface Props {
  party: VoiceParty | null
  invite: PartyInvite | null
  /** Ouvre le menu sur le côté, sur la partie vocale. */
  onOpen: () => void
}

export default function VoiceBadge({ party, invite, onOpen }: Props) {
  if (invite) {
    return (
      <div className="voice-badge voice-badge-ringing glass" role="alert">
        <span className="voice-badge-text">
          <span className="voice-badge-icon">{ICON_PARTY}</span>
          {t('{name} t’appelle', { name: invite.fromName })}
        </span>
        <div className="voice-badge-buttons">
          <button className="btn btn-primary" tabIndex={-1} onClick={() => void window.api.answerVoiceInvite(true)}>
            {t('Répondre')}
          </button>
          <button className="btn btn-ghost" tabIndex={-1} onClick={() => void window.api.answerVoiceInvite(false)}>
            {t('Pas maintenant')}
          </button>
        </div>
        <ControlHints placement="inline" hints={[{ pad: 'menu', label: t('Répondre') }]} />
      </div>
    )
  }
  if (!party) return null
  const connected = party.members.filter((m) => m.state === 'connected')
  const text =
    connected.length > 0
      ? connected.map((m) => m.name).join(', ')
      : party.invited.length > 0
        ? t('Invitation envoyée à {name}…', { name: party.invited[0].name })
        : t('Connexion à la partie vocale…')
  const speaking = connected.some((m) => m.speaking)
  return (
    <button
      className={`voice-badge glass${speaking ? ' voice-speaking' : ''}`}
      tabIndex={-1}
      onClick={onOpen}
      title={t('Ouvrir la partie vocale')}
    >
      <span className="voice-badge-text">
        <span className="voice-badge-icon">{party.muted ? ICON_MIC_OFF : ICON_PARTY}</span>
        {text}
      </span>
    </button>
  )
}
