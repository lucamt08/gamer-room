// La ligne « JEU EN COURS » : elle passe devant toutes les autres quand on revient au hub pendant une partie (bouton
// Xbox / PS). Reprendre, mettre une copie de la partie de côté, ou forcer la fermeture.
import type { Game } from '@shared/types'
import { t } from '@shared/i18n'
import { coverOf } from '../carnet/carnetView'
import FloorPoster from './FloorPoster'
import type { FloorActions, FloorLineData, FloorPiece } from './floorTypes'
import type { GameData } from './useGameData'

export function playingLine(game: Game, data: GameData, copy: () => void, actions: { current: FloorActions }): FloorLineData {
  const image = data.art?.hero ?? coverOf(game)
  const card = (id: string, icon: 'resume' | 'save' | 'stop', role: FloorPiece['role'], label: string, line: string, run: () => void): FloorPiece => ({
    id,
    group: id,
    width: 32,
    form: 'card',
    role,
    label,
    draw: () => <FloorPoster image={image} icon={icon} label={label} line={line} />,
    run
  })
  return {
    id: 'playing',
    label: t('Jeu en cours'),
    aboutGame: true,
    pieces: [
      card('resume', 'resume', 'act', t('Reprendre'), game.name, () => actions.current.resumeGame()),
      ...(data.saves?.canCopy ? [card('copy', 'save', 'nav', t('Copier la sauvegarde'), t('Une copie de ta partie, tout de suite'), copy)] : []),
      card('kill', 'stop', 'nav', t('Forcer la fermeture'), t('Ce qui n’est pas sauvegardé est perdu'), () => actions.current.killGame())
    ]
  }
}
