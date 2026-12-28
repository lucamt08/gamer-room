// « Hollow Knight · Installé, prêt à jouer » : la petite carte quand un jeu finit de s'installer, ou de se mettre à jour. La même dans
// le hub (HubNotices.tsx) et par-dessus un jeu (components/ToastWindow.tsx). Sa jaquette, son nom, et le trait de la palette qui finit de se remplir :
// celui qu'on a vu avancer sous « Installation 42 % ».
import type { Game } from '@shared/types'
import { t } from '@shared/i18n'
import { coverUrl } from '../home/useShowcase'
import './installedToast.css'

interface Props {
  game: Game
  /** C'est sa mise à jour qui est finie (sinon : son installation) */
  update: boolean
  leaving?: boolean
  onClick: () => void
}

export default function InstalledToast({ game, update, leaving, onClick }: Props) {
  const cover = coverUrl(game)
  return (
    <button className={`installed-toast${leaving ? ' leaving' : ''}`} tabIndex={-1} onClick={onClick}>
      {cover ? <img className="installed-toast-cover" src={cover} alt="" /> : <span className="installed-toast-cover">{game.name.charAt(0)}</span>}
      <span className="installed-toast-text">
        <span className="installed-toast-name">{game.name}</span>
        <span className="installed-toast-state">{update ? t('À jour, prêt à jouer') : t('Installé, prêt à jouer')}</span>
        <i className="installed-toast-line" aria-hidden="true" />
      </span>
    </button>
  )
}
