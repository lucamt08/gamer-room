// Le programme montré dans le panneau demande un dossier (changer l'emplacement d'un jeu dans Battle.net, Riot…) : au lieu de la
// fenêtre de Windows, le joueur choisit ici, à la souris, au clavier ou à la manette. Gamer Room écrit ensuite son choix dans la
// vraie fenêtre, cachée derrière le hub (main/folderWindow.ts), et la fenêtre du programme revient à la même place.
//
// Même allure que la carte « Installer » (InstallCard.tsx, installCard.css), et même choix de dossier (FolderPicker.tsx).

import { useRef, useState } from 'react'
import type { Game } from '@shared/types'
import { t } from '@shared/i18n'
import { playBack, playConfirm } from '../uiSounds'
import ActionRow from './ActionRow'
import FolderPicker from './FolderPicker'
import type { PanelActionRef } from './InstallCard'
import './installCard.css'

interface Props {
  /** Le jeu qu'on installe (sa jaquette), s'il y en a un */
  game: Game | undefined
  visible: boolean
  actionRef?: PanelActionRef
}

export default function FolderCard({ game, visible, actionRef }: Props) {
  // Répondu : la carte s'éteint, et reste là jusqu'au retour de la fenêtre du programme (moins d'une seconde)
  const [answered, setAnswered] = useState(false)
  /** Le bouton sous la liste est-il choisi (manette, clavier) ? Il a alors son trait (ActionRow.tsx) */
  const [onReal, setOnReal] = useState(false)
  const unused = useRef<PanelActionRef['current']>(null)

  const answer = (folder: string | null): void => {
    if (answered) return
    setAnswered(true)
    if (folder !== null) playConfirm()
    void window.api.answerFolder(folder)
  }
  const showReal = (): void => {
    if (answered) return
    setAnswered(true)
    playBack()
    void window.api.showFolderWindow()
  }

  const cover = game?.coverFile ? `cover://img/${encodeURIComponent(game.coverFile)}` : null
  return (
    <div
      className={`launcher-card install-card folder-card glass${visible ? ' visible' : ''}${answered ? ' is-sending' : ''}`}
      role="dialog"
      aria-label={t('Choisis un dossier')}
    >
      {game && (
        <div className="install-cover">{cover ? <img src={cover} alt="" draggable={false} /> : <span>{game.name.charAt(0)}</span>}</div>
      )}
      <div className="install-pages">
        <FolderPicker visible={visible} actionRef={actionRef ?? unused} onPick={answer} onBack={() => answer(null)}>
          {/* Un dossier à créer, un endroit du réseau… : rare, donc à l'écart (comme « Voir la fenêtre de Steam ») */}
          <ActionRow className="install-actions" active={onReal ? 0 : null}>
            <button className="btn action-word install-real" onClick={showReal} onFocus={() => setOnReal(true)} onBlur={() => setOnReal(false)}>
              {t('Voir la fenêtre de Windows')}
            </button>
          </ActionRow>
        </FolderPicker>
      </div>
    </div>
  )
}
