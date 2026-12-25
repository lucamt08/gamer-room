// Une jaquette plate (accueil et page « Tous les jeux ») : l'image du jeu, un petit badge du magasin en bas à
// droite, et un cadre aux couleurs de la palette quand elle est choisie (manette, clavier ou souris).
// Jeu sans jaquette : son nom écrit sur une carte de verre. Jeu pas installé : un peu éteint, avec ⬇.

import type { Game } from '@shared/types'
import type { Download } from '@shared/downloads'
import { t } from '@shared/i18n'
import { originLabel } from '@shared/duplicates'
import { downloadBadge } from '../downloads/downloadTexts'
import { coverUrl } from './useShowcase'

interface Props {
  game: Game
  focused: boolean
  /** Le jeu en cours de partie (hub ouvert avec le bouton Xbox / PS). */
  playing?: boolean
  /** Son téléchargement, s'il est en cours. */
  download?: Download
  onClick: () => void
}

export default function CoverCard({ game, focused, playing, download, onClick }: Props) {
  const url = coverUrl(game)
  const notInstalled = game.installed === false
  return (
    <button
      type="button"
      tabIndex={-1}
      className={`cover-card${focused ? ' cover-card-focus pad-focus' : ''}${notInstalled ? ' cover-card-missing' : ''}`}
      onClick={onClick}
      title={game.name}
      data-game-id={game.id}
    >
      {url ? (
        <img className="cover-card-image" src={url} alt="" loading="lazy" draggable={false} />
      ) : (
        <span className="cover-card-name">{game.name}</span>
      )}
      <span className="cover-card-badge">{originLabel(game)}</span>
      {playing && <span className="cover-card-state">{t('En cours')}</span>}
      {!playing && notInstalled && (
        <span className="cover-card-state">{download ? downloadBadge(download) : '⬇'}</span>
      )}
    </button>
  )
}
