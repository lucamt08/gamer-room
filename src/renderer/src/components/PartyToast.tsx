// Une nouvelle de la partie vocale par-dessus le jeu (main/social/partyToast.ts) : une petite carte de verre en haut à droite.
// Une invitation rappelle comment répondre : maintenir le bouton Xbox / PS (le menu sur le côté s'ouvre alors directement
// sur la partie vocale), ou cliquer sur la carte. Sa fenêtre, et le petit son : ToastWindow.tsx.
import type { PartyToastContent } from '@shared/types'
import { t } from '@shared/i18n'
import { useInputMode } from '../input/inputMode'
import ControlHints from './ControlHints'
import { ICON_PARTY } from '../party/partyIcons'

export default function PartyToast({ content, onClick }: { content: PartyToastContent; onClick: () => void }) {
  const padUi = useInputMode() === 'pad'
  return (
    <button
      className={`party-toast${content.kind === 'invite' ? ' invite' : ''}${content.leaving ? ' leaving' : ''}`}
      tabIndex={-1}
      onClick={onClick}
    >
      <span className="party-toast-icon">{ICON_PARTY}</span>
      <span className="party-toast-text">
        {content.text}
        {content.kind === 'invite' &&
          (padUi ? (
            <ControlHints placement="inline" hints={[{ pad: 'guide', label: t('Maintenir : répondre') }]} />
          ) : (
            <span className="party-toast-how">{t('Clique ici pour répondre')}</span>
          ))}
      </span>
    </button>
  )
}
