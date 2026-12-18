// Onglet « Mon profil » du carnet : notre carte (pseudo, partage avec les amis), nos jeux de chevet et nos chiffres
// (ProfileView.tsx), les amis qui ont aimé nos avis, un souvenir du journal, et les petits trophées du carnet.
import type { CarnetCard, CarnetState } from '@shared/carnet'
import { starsText } from '@shared/carnet'
import { applyCarnetState } from './useCarnet'
import { Avatar } from './Stars'
import ProfileView from './ProfileView'
import { carnetBadges } from './carnetBadges'
import { plural, relativeDay } from './carnetView'

interface Props {
  state: CarnetState
  myName: string
  onOpen: (card: CarnetCard) => void
}

const DAY = 86_400_000

/** Un souvenir du journal : il y a un an jour pour jour (à 3 jours près), sinon notre toute première ligne. */
function memory(state: CarnetState): string | null {
  const now = Date.now()
  const yearAgo = state.diary.find((item) => Math.abs(now - item.at - 365 * DAY) < 3 * DAY)
  if (yearAgo) return `Il y a un an : ${yearAgo.what.toLowerCase()} — ${yearAgo.name}${yearAgo.rating ? ` ${starsText(yearAgo.rating)}` : ''}.`
  const first = state.diary[state.diary.length - 1]
  if (first && now - first.at > 7 * DAY) return `Ta toute première ligne du journal : ${first.name}, ${relativeDay(first.at)}.`
  return null
}

export default function ProfileTab({ state, myName, onOpen }: Props) {
  const badges = carnetBadges(state)
  const won = badges.filter((badge) => badge.progress >= badge.goal).length
  const remembered = memory(state)
  const since = state.mine.reduce((min, entry) => Math.min(min, entry.createdAt), Date.now())

  return (
    <div className="cn-page-inner">
      <section className="cn-me">
        <Avatar name={myName} size={64} />
        <div className="cn-me-text">
          <h3>{myName}</h3>
          <p>
            {state.mine.length > 0
              ? `${plural(state.mine.length, 'jeu', 'jeux')} dans le carnet · commencé ${relativeDay(since)}`
              : 'Ton carnet est encore vide : note un jeu pour commencer.'}
          </p>
        </div>
        <label className="checkbox cn-share">
          <input
            type="checkbox"
            checked={state.share}
            onChange={(e) => void window.api.setCarnetSharing(e.target.checked).then(applyCarnetState)}
          />
          Mes amis voient mon carnet
        </label>
      </section>

      <ProfileView entries={state.mine} favorites={state.favorites} who="me" onOpen={onOpen} />

      {state.received.length > 0 && (
        <section className="cn-received" tabIndex={0} aria-label="Ils ont aimé tes avis">
          <p className="cn-label">Ils ont aimé tes avis</p>
          {state.received.slice(0, 4).map((cheer) => (
            <p key={`${cheer.friendId}-${cheer.key}`} className="cn-received-line">
              <Avatar name={cheer.friendName} size={22} />
              <span>
                <strong>{cheer.friendName}</strong> aime ton avis sur <strong>{cheer.gameName}</strong>
              </span>
              <span className="cn-when">{relativeDay(cheer.at)}</span>
            </p>
          ))}
        </section>
      )}

      {remembered && (
        <section className="cn-memory" tabIndex={0}>
          <p className="cn-label">Souvenir</p>
          <p>{remembered}</p>
        </section>
      )}

      <section>
        <p className="cn-label">
          Trophées du carnet <span className="cn-label-hint">{won} sur {badges.length}</span>
        </p>
        <div className="cn-badges">
          {badges.map((badge) => {
            const done = badge.progress >= badge.goal
            return (
              <div key={badge.id} className={`cn-badge${done ? ' is-won' : ''}`} tabIndex={0}>
                <span className="cn-badge-medal" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="M8 3h8l-1.5 5h-5zM12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 12.2l1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z" />
                  </svg>
                </span>
                <span className="cn-badge-text">
                  <strong>{badge.label}</strong>
                  <span>{badge.how}</span>
                </span>
                {!done && badge.goal > 1 && (
                  <span className="cn-badge-progress">
                    {badge.progress} / {badge.goal}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
