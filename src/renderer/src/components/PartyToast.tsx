// La notification de la partie vocale par-dessus le jeu (fenêtre « #toast », voir main/social/partyToast.ts) :
// une petite carte de verre en haut à droite, qui ne prend jamais la main au jeu.
// Une invitation joue un petit son et rappelle comment répondre : maintenir le bouton Xbox / PS (le menu sur le
// côté s'ouvre alors directement sur la partie vocale), ou cliquer sur la carte.
import { useEffect, useState } from 'react'
import type { PartyToastContent } from '@shared/types'
import { t } from '@shared/i18n'
import ControlHints from './ControlHints'
import { ICON_PARTY } from '../party/partyIcons'
import { playInviteChime } from '../party/chime'

export default function PartyToast() {
  const [content, setContent] = useState<PartyToastContent | null>(null)
  useEffect(
    () =>
      window.api.onPartyToast((next) => {
        setContent(next)
        if (next.kind === 'invite' && !next.leaving) playInviteChime()
      }),
    []
  )
  if (!content) return null
  return (
    <button
      // (la clé change à chaque nouveau message : l'animation d'arrivée rejoue)
      key={content.id}
      className={`party-toast${content.kind === 'invite' ? ' invite' : ''}${content.leaving ? ' leaving' : ''}`}
      tabIndex={-1}
      onClick={() => window.api.partyToastClick()}
    >
      <span className="party-toast-icon">{ICON_PARTY}</span>
      <span className="party-toast-text">
        {content.text}
        {content.kind === 'invite' && (
          <ControlHints
            placement="inline"
            hints={[{ pad: 'guide', keys: ['clic'], label: t('Maintenir : répondre'), keyLabel: t('Répondre') }]}
          />
        )}
      </span>
    </button>
  )
}
