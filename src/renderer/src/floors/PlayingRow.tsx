// La ligne « TA PARTIE » du menu sous le hub : elle passe devant toutes les autres quand on revient au hub pendant une partie
// (bouton Xbox / PS). Reprendre, ou fermer le jeu.
import type { ReactElement } from 'react'
import { t } from '@shared/i18n'
import { Choice, Underlined } from './Choice'
import { useMenuContent } from './menuContent'

export default function PlayingRow(): ReactElement {
  const { actions, playing } = useMenuContent()
  return (
    <div className="hm-game-on">
      <Choice k="resume" role="act" verb={t('Reprendre')} first onPress={() => actions.current.resumeGame()} className="is-big">
        <Underlined>{t('Reprendre')}</Underlined>
      </Choice>
      <Choice k="close" verb={t('Fermer le jeu')} onPress={() => actions.current.killGame()} className="is-big is-pale">
        <Underlined>{t('Fermer le jeu')}</Underlined>
      </Choice>
      {playing && <p>{t('{jeu} est en pause.', { jeu: playing.name })}</p>}
    </div>
  )
}
