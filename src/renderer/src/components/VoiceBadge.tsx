// Petite carte de verre en haut à droite du hub pendant une partie vocale (docs/fonctionnalites/amis-et-partie-vocale.md) :
//  - un ami nous invite : « Luca t'invite en partie vocale », Accepter / Refuser (à la souris) ; à la manette, le
//    bouton Menu ☰ ouvre la fenêtre « Amis et vocal » pour répondre (App.tsx, onAction) ;
//  - appel en cours : avec qui, voyant quand il parle, micro coupé ou non. Un clic ouvre « Amis et vocal ».

import type { VoiceCall } from '@shared/types'
import ControlHints from './ControlHints'

interface Props {
  call: VoiceCall
  /** Ouvre la fenêtre « Amis et vocal ». */
  onOpen: () => void
}

export default function VoiceBadge({ call, onOpen }: Props) {
  if (call.phase === 'ringing') {
    return (
      <div className="voice-badge voice-badge-ringing glass" role="alert">
        <span className="voice-badge-text">🎧 {call.friendName} t'invite en partie vocale</span>
        <div className="voice-badge-buttons">
          <button className="btn btn-primary" tabIndex={-1} onClick={() => void window.api.answerVoiceInvite(true)}>
            Accepter
          </button>
          <button className="btn btn-ghost" tabIndex={-1} onClick={() => void window.api.answerVoiceInvite(false)}>
            Refuser
          </button>
        </div>
        <ControlHints placement="inline" hints={[{ pad: 'menu', label: 'Répondre' }]} />
      </div>
    )
  }
  const text =
    call.phase === 'calling'
      ? `Invitation envoyée à ${call.friendName}…`
      : call.phase === 'connecting'
        ? `Connexion avec ${call.friendName}…`
        : call.friendName
  return (
    <button
      className={`voice-badge glass${call.friendSpeaking ? ' voice-speaking' : ''}`}
      tabIndex={-1}
      onClick={onOpen}
      title="Ouvrir « Amis et vocal »"
    >
      <span className="voice-badge-text">
        {call.muted ? '🔇' : '🎧'} {text}
      </span>
    </button>
  )
}
