// LES RÉGLAGES D'UN JEU, en plein écran : sa jaquette à gauche, ce qui se règle à droite (les mêmes que dans le menu sur le côté,
// panels/GameSettings.tsx).
import type { ReactElement } from 'react'
import { t } from '@shared/i18n'
import { formatPlaytime, totalPlaytimeSeconds } from '@shared/playtime'
import { useMenuData } from '../gamemenu/data/menuData'
import { coverUrl } from '../home/useShowcase'
import { useFrameOf } from '../panels/frame'
import GameSettings, { useAskedGame } from '../panels/GameSettings'
import { PageHead } from './parts'

export default function GamePage(): ReactElement {
  const { detail } = useFrameOf()
  const { games } = useMenuData()
  const id = useAskedGame(detail.game)
  const game = games.find((one) => one.id === id)
  const cover = game && coverUrl(game)
  const time = game && formatPlaytime(totalPlaytimeSeconds(game))
  return (
    <>
      <PageHead title={t('Réglages du jeu')} />
      <div className="fp-two fp-game">
        <aside className="fp-side">
          {cover && <img className="fp-game-cover" src={cover} alt="" draggable={false} />}
          {game && (
            <p className="fp-game-name">
              <b>{game.name}</b>
              <small>{time ? t('{duration} de jeu', { duration: time }) : game.lastPlayedAt ? t("Moins d'une minute") : t('Jamais lancé')}</small>
            </p>
          )}
        </aside>
        <div className="fp-main">
          <GameSettings />
        </div>
      </div>
    </>
  )
}
