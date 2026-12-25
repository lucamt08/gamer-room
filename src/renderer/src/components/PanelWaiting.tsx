// Dans le panneau des fenêtres (LauncherPanel.tsx), quand il n'y a rien à montrer : un message, au milieu du hub flouté.
//
//  - Le magasin était fermé au clic sur « Installer » : il met 5 à 20 secondes à démarrer. « Steam démarre… », ce qui va
//    arriver tout seul, et comment annuler. (Avant, rien ne bougeait à l'écran : on croyait que le clic n'avait pas marché.)
//  - Le magasin est ouvert mais lent (useLauncherPanel.ts) : pareil, « Ouverture de Steam… ». Aussi quand le joueur a demandé sa vraie
//    fenêtre depuis la carte « Installer », et qu'elle tarde.
//  - Il était figé, Gamer Room l'a redémarré (main/frozenStore.ts) : on le dit, sinon « Battle.net démarre… » étonne.
//  - Il s'est fermé pour se mettre à jour, on attend sa nouvelle fenêtre (main/launcherEmbed.ts) : pareil, « redémarre ».
//  - Entre deux fenêtres (après « Installer » : le contrat va peut-être suivre) : juste « Un instant… », et seulement s'il faut
//    attendre. Jamais « Ouverture de Steam… » : il est déjà ouvert, on vient de voir sa fenêtre.
import { useRef } from 'react'
import type { LauncherPanelState } from '@shared/types'
import { t } from '@shared/i18n'
import { ControlKey } from './ControlHints'
import { StoreIcon } from './PanelHead'
import { InstallIcon } from './PlayButton'
import { storeStatus } from './storeStatus'

interface Props {
  state: LauncherPanelState
  visible: boolean
}

export default function PanelWaiting({ state, visible }: Props) {
  // Pendant qu'il s'efface, il garde les mots qu'il disait
  const said = useRef(state)
  if (visible) said.current = state
  const { store, game, ready, starting, restarting, awaited, canClose } = said.current
  const long = !ready || starting || restarting || awaited
  return (
    <div className={`launcher-waiting${long ? ' long' : ''}${visible ? ' visible' : ''}`} role="status">
      {/* (la même flèche que sur le bouton « Installer ») */}
      <span className="launcher-waiting-icon">{long && game ? <InstallIcon /> : <StoreIcon />}</span>
      {long ? (
        <div className="launcher-waiting-words">
          <p className="launcher-waiting-title">{storeStatus(said.current) ?? t('Ouverture de {magasin}…', { magasin: store })}</p>
          <p className="launcher-waiting-note">
            {game
              ? t('La fenêtre pour installer {name} va s’ouvrir ici toute seule.', { name: game.name })
              : t('Sa fenêtre va s’ouvrir ici toute seule.')}
          </p>
          {canClose && (
            <button className="launcher-waiting-cancel" onClick={() => window.api.closeLauncherPanel()}>
              <ControlKey pad="face-right" keyName={t('Échap')} size={20} /> {t('Annuler')}
            </button>
          )}
        </div>
      ) : (
        <p className="hint">{t('Un instant…')}</p>
      )}
    </div>
  )
}
