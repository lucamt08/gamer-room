// En haut du volet : la jaquette du jeu, son nom, depuis quand on y joue, et l'heure. Sur le hub : la partie qui attend en
// pause, ou Gamer Room et la date.
import type { ReactElement } from 'react'
import { t } from '@shared/i18n'
import { today } from '../../panels/names'
import { useMenuData } from '../data/menuData'
import { clockText, formatDuration, useNow } from '../time'

export default function GameHeader(): ReactElement {
  const { game, startedAt, overHub } = useMenuData()
  const now = useNow()
  const cover = game?.coverFile ? `cover://img/${encodeURIComponent(game.coverFile)}` : null
  const name = game?.name ?? 'Gamer Room'
  const played = game && startedAt ? formatDuration(Math.max(0, now - startedAt)) : ''
  const since = !played ? '' : overHub ? t('En pause, lancé il y a {duration}', { duration: played }) : t('En jeu depuis {duration}', { duration: played })
  return (
    <>
      {/* (la jaquette, très floue, donne sa couleur au haut du volet) */}
      {cover && (
        <div className="gm-tint" aria-hidden="true">
          <img src={cover} alt="" />
        </div>
      )}
      <header className="gm-game">
        {cover && <img className="gm-jacket" src={cover} alt="" draggable={false} />}
        {game && !cover && <span className="gm-jacket gm-jacket-empty">{name.charAt(0)}</span>}
        <div className="gm-title">
          <h2 className={name.length > 15 ? 'is-long' : ''}>{name}</h2>
          <p>{game ? since : today()}</p>
        </div>
        <span className="gm-clock">{clockText(now)}</span>
      </header>
    </>
  )
}
