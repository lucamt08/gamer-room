// « NOTER UN JEU » (clic du stick gauche, Ctrl+F) et « Choisir un jeu de chevet » : choisir un jeu de notre
// bibliothèque, les derniers joués d'abord ; un champ pour chercher par le nom (A dessus à la manette : le clavier
// virtuel). Pour le noter : le calque devient « Ton avis » sur ce jeu. De chevet : il y entre.
import { useMemo, useState } from 'react'
import type { Game } from '@shared/types'
import { compareNames, t } from '@shared/i18n'
import { carnetKey } from '@shared/carnet'
import { gameKey } from '@shared/duplicates'
import type { CarnetBook } from './useCarnetBook'
import { Icon } from './carnetIcons'
import { Stars } from './Stars'
import Cover from './Cover'
import { coverOf, refFromGame } from './carnetView'

/** Au plus tant de jeux affichés (la recherche trouve les autres). */
const SHOWN_MAX = 60

export default function PickerSheet({ book, purpose }: { book: CarnetBook; purpose: 'rate' | 'favorite' }) {
  const state = book.state!
  const [query, setQuery] = useState('')
  const ratings = useMemo(() => new Map(state.mine.map((e) => [e.key, e.rating])), [state.mine])

  // Un seul exemplaire par jeu (le même sur Steam et Epic), les derniers joués d'abord, puis par nom
  const list = useMemo(() => {
    const unique = new Map<string, Game>()
    for (const game of book.games) {
      const key = carnetKey(game.name)
      const known = unique.get(key)
      if (!known || (!coverOf(known) && coverOf(game))) unique.set(key, game)
    }
    const wanted = gameKey(query)
    return [...unique.values()]
      .filter((game) => !wanted || gameKey(game.name).includes(wanted))
      .filter((game) => purpose === 'rate' || !state.favorites.includes(carnetKey(game.name)))
      .sort(
        (a, b) =>
          (b.lastPlayedAt ? Date.parse(b.lastPlayedAt) : 0) - (a.lastPlayedAt ? Date.parse(a.lastPlayedAt) : 0) ||
          compareNames(a.name, b.name)
      )
      .slice(0, SHOWN_MAX)
  }, [book.games, query, purpose, state.favorites])

  const choose = (game: Game): void => {
    const ref = refFromGame(game)
    if (purpose === 'rate') return book.swapModal({ kind: 'compose', game: ref })
    book.closeModal(() => void book.toggleFavorite(ref), true)
  }

  return (
    <div className="ck-sheet ck-picker" role="dialog" aria-label={purpose === 'rate' ? t('Noter un jeu') : t('Choisir un jeu de chevet')}>
      <div className="ck-sheet-head">
        <h2>{purpose === 'rate' ? t('Noter un jeu') : t('Un jeu de chevet')}</h2>
        <button type="button" className="ck-icon-btn ck-close" aria-label={t('Fermer')} onClick={() => book.closeModal()}>
          <Icon name="close" />
        </button>
      </div>
      <label className="ck-search">
        <Icon name="search" />
        <input
          type="search"
          value={query}
          placeholder={t('Chercher dans tes jeux')}
          aria-label={t('Chercher un jeu')}
          data-vk-label={t('Chercher un jeu')}
          data-vk-next
          data-first
          spellCheck={false}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      {list.length === 0 ? (
        <p className="ck-hint">{t('Aucun jeu ne correspond.')}</p>
      ) : (
        <div className="ck-grid ck-picker-grid">
          {list.map((game) => {
            const rating = ratings.get(carnetKey(game.name)) ?? null
            return (
              <div className="ck-tile" key={game.id}>
                <Cover cover={coverOf(game)} name={game.name} onClick={() => choose(game)} />
                <div className="ck-under">{rating ? <Stars rating={rating} size={13} /> : null}</div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
