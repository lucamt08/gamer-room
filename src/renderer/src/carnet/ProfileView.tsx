// Le haut d'un profil du carnet, pour nous ou pour un ami : ses 4 jeux de chevet, ses chiffres (jeux notés, moyenne,
// coups de cœur, terminés), l'histogramme de ses notes (comme sur Letterboxd) et ses humeurs préférées.
// En plein écran (pages/CarnetPage.tsx), ces morceaux sont à deux endroits : les chiffres, les notes et les humeurs
// sur notre carte, à gauche ; les jeux de chevet dans l'onglet Mon profil (`parts`).
import { MAX_FAVORITES, averageRating, moodLabel, ratingHistogram, ratingNumber, type CarnetCard } from '@shared/carnet'
import { GameCover, Heart, Stars } from './Stars'
import { plural } from './carnetView'

interface Props {
  entries: CarnetCard[]
  favorites: string[]
  /** Nous (textes « tu ») ou un ami (son pseudo). */
  who: 'me' | string
  onOpen: (card: CarnetCard) => void
  /** Ce qu'on montre : tout (par défaut), seulement les jeux de chevet, ou seulement les chiffres, notes et humeurs. */
  parts?: 'all' | 'favorites' | 'stats'
}

export default function ProfileView({ entries, favorites, who, onOpen, parts = 'all' }: Props) {
  const me = who === 'me'
  // (ces blocs se choisissent à la manette pour faire défiler la page jusqu'à eux ; sur notre carte du plein écran,
  // toujours visible, ce serait un arrêt pour rien)
  const stop = parts === 'stats' ? undefined : 0
  const favoriteCards = favorites
    .map((key) => entries.find((e) => e.key === key))
    .filter((card): card is CarnetCard => !!card)
  const rated = entries.filter((e) => e.rating)
  const average = averageRating(entries)
  const bars = ratingHistogram(entries)
  const highest = Math.max(1, ...bars)
  const liked = entries.filter((e) => e.liked).length
  const finished = entries.filter((e) => e.status === 'finished' || e.status === 'completed').length
  const reviews = entries.filter((e) => e.review).length

  // Les humeurs qui reviennent le plus
  const moodCounts = new Map<string, number>()
  for (const entry of entries) for (const mood of entry.moods) moodCounts.set(mood, (moodCounts.get(mood) ?? 0) + 1)
  const topMoods = [...moodCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)

  return (
    <div className="cn-profile">
      {parts !== 'stats' && (
      <section>
        <p className="cn-label">{me ? 'Mes jeux de chevet' : `Les jeux de chevet de ${who}`}</p>
        <div className="cn-favorites">
          {Array.from({ length: MAX_FAVORITES }, (_, index) => {
            const card = favoriteCards[index]
            return card ? (
              <button key={card.key} className="cn-favorite" onClick={() => onOpen(card)} aria-label={card.name}>
                <GameCover cover={card.cover} name={card.name} />
                <span className="cn-favorite-name">{card.name}</span>
                <Stars rating={card.rating} size={12} />
              </button>
            ) : (
              <div key={`empty-${index}`} className="cn-favorite is-empty" aria-hidden="true">
                <span className="cn-favorite-slot" />
              </div>
            )
          })}
        </div>
        {me && favoriteCards.length < MAX_FAVORITES && (
          <p className="cn-hint">Un coup de cœur y va tout seul ; ou choisis-le dans la fiche du jeu (« Mettre dans mes jeux de chevet »).</p>
        )}
      </section>
      )}

      {parts !== 'favorites' && (
      <>
      <section className="cn-numbers" tabIndex={stop} aria-label="Mes chiffres">
        <div className="cn-number">
          <strong>{rated.length}</strong>
          <span>{rated.length > 1 ? 'jeux notés' : 'jeu noté'}</span>
        </div>
        <div className="cn-number">
          <strong>{average ? ratingNumber(Math.round(average)) : '–'}</strong>
          <span>de moyenne</span>
        </div>
        <div className="cn-number">
          <strong>
            {liked} <Heart filled size={16} />
          </strong>
          <span>{liked > 1 ? 'coups de cœur' : 'coup de cœur'}</span>
        </div>
        <div className="cn-number">
          <strong>{finished}</strong>
          <span>{finished > 1 ? 'terminés' : 'terminé'}</span>
        </div>
        <div className="cn-number">
          <strong>{reviews}</strong>
          <span>{reviews > 1 ? 'avis écrits' : 'avis écrit'}</span>
        </div>
      </section>

      <section
        className="cn-histogram-box"
        tabIndex={stop}
        aria-label={`Répartition des notes : ${plural(rated.length, 'note')}${average ? `, ${ratingNumber(Math.round(average))} de moyenne` : ''}`}
      >
        <p className="cn-label">{me ? 'Mes notes' : 'Ses notes'}</p>
        <div className="cn-histogram">
          <span className="cn-histogram-end">
            <Stars rating={1} size={11} />
          </span>
          <div className="cn-histogram-bars">
            {bars.map((count, index) => (
              <span
                key={index}
                className={`cn-bar${count === highest && count > 0 ? ' is-top' : ''}`}
                style={{ height: `${Math.max(4, (count / highest) * 100)}%` }}
                title={`${ratingNumber(index + 1)} étoile${index > 1 ? 's' : ''} : ${plural(count, 'jeu', 'jeux')}`}
              />
            ))}
          </div>
          <span className="cn-histogram-end">
            <Stars rating={10} size={11} />
          </span>
        </div>
      </section>

      {topMoods.length > 0 && (
        <section className="cn-top-moods" tabIndex={stop} aria-label="Humeurs préférées">
          <p className="cn-label">{me ? 'Mes humeurs de joueur' : 'Ses humeurs de joueur'}</p>
          <div className="cn-chips">
            {topMoods.map(([mood, count], index) => (
              <span key={mood} className={`cn-chip is-static${index === 0 ? ' is-on' : ''}`}>
                {moodLabel(mood)} <span className="cn-chip-count">{count}</span>
              </span>
            ))}
          </div>
        </section>
      )}
      </>
      )}
    </div>
  )
}
