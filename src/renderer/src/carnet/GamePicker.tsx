// « Noter un jeu » : choisir un jeu de notre bibliothèque pour ouvrir sa fiche du carnet. Les derniers joués d'abord ;
// un champ pour chercher par le nom (A dessus à la manette : le clavier virtuel).
import { useMemo, useState } from 'react'
import type { Game } from '@shared/types'
import { carnetKey, type CarnetState } from '@shared/carnet'
import { gameKey } from '@shared/duplicates'
import { GameCover, Stars } from './Stars'
import { coverOf, refFromGame, type CarnetGameRef } from './carnetView'

interface Props {
  games: Game[]
  state: CarnetState
  onChoose: (game: CarnetGameRef) => void
}

/** Au plus tant de jeux affichés (la recherche trouve les autres). */
const SHOWN_MAX = 60

export default function GamePicker({ games, state, onChoose }: Props) {
  const [query, setQuery] = useState('')
  const ratings = useMemo(() => new Map(state.mine.map((e) => [e.key, e.rating])), [state.mine])

  // Un seul exemplaire par jeu (le même sur Steam et Epic), les derniers joués d'abord, puis par nom
  const list = useMemo(() => {
    const unique = new Map<string, Game>()
    for (const game of games) {
      const key = carnetKey(game.name)
      const known = unique.get(key)
      if (!known || (!coverOf(known) && coverOf(game))) unique.set(key, game)
    }
    const wanted = gameKey(query)
    return [...unique.values()]
      .filter((game) => !wanted || gameKey(game.name).includes(wanted))
      .sort(
        (a, b) =>
          (b.lastPlayedAt ? Date.parse(b.lastPlayedAt) : 0) - (a.lastPlayedAt ? Date.parse(a.lastPlayedAt) : 0) ||
          a.name.localeCompare(b.name, 'fr')
      )
      .slice(0, SHOWN_MAX)
  }, [games, query])

  return (
    <div className="cn-page-inner">
      <input
        className="cn-search"
        type="search"
        value={query}
        placeholder="Chercher un jeu de ta bibliothèque…"
        aria-label="Chercher un jeu"
        data-vk-next
        onChange={(e) => setQuery(e.target.value)}
      />
      {list.length === 0 ? (
        <p className="cn-hint">Aucun jeu ne correspond.</p>
      ) : (
        <div className="cn-shelf is-grid">
          {list.map((game) => {
            const rating = ratings.get(carnetKey(game.name)) ?? null
            return (
              <button key={game.id} className="cn-shelf-item" onClick={() => onChoose(refFromGame(game))}>
                <GameCover cover={coverOf(game)} name={game.name} />
                <span className="cn-shelf-name">{game.name}</span>
                {rating ? <Stars rating={rating} size={12} /> : <span className="cn-shelf-sub">Pas encore noté</span>}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
