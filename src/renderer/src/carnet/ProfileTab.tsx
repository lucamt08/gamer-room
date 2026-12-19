// Onglet « Mon profil » du carnet : notre carte (pseudo, partage avec les amis), nos jeux de chevet et nos chiffres
// (ProfileView.tsx), les amis qui ont aimé nos avis, un souvenir du journal, et les petits trophées du carnet.
// En plein écran (pages/CarnetPage.tsx, `layout` « page »), notre carte et nos chiffres sont déjà sur le côté : ici,
// seulement nos jeux de chevet (en grand), puis nos derniers jeux notés.
import type { CarnetCard, CarnetState } from '@shared/carnet'
import { starsText } from '@shared/carnet'
import { applyCarnetState } from './useCarnet'
import { Avatar, GameCover, Stars } from './Stars'
import ProfileView from './ProfileView'
import { carnetBadges } from './carnetBadges'
import { plural, relativeDay } from './carnetView'

interface Props {
  state: CarnetState
  myName: string
  onOpen: (card: CarnetCard) => void
  layout?: 'window' | 'page'
}

const DAY = 86_400_000
/** Plein écran : nombre de « derniers jeux notés » montrés */
const RECENT = 8

/** Un souvenir du journal : il y a un an jour pour jour (à 3 jours près), sinon notre toute première ligne. */
function memory(state: CarnetState): string | null {
  const now = Date.now()
  const yearAgo = state.diary.find((item) => Math.abs(now - item.at - 365 * DAY) < 3 * DAY)
  if (yearAgo) return `Il y a un an : ${yearAgo.what.toLowerCase()} — ${yearAgo.name}${yearAgo.rating ? ` ${starsText(yearAgo.rating)}` : ''}.`
  const first = state.diary[state.diary.length - 1]
  if (first && now - first.at > 7 * DAY) return `Ta toute première ligne du journal : ${first.name}, ${relativeDay(first.at)}.`
  return null
}

export default function ProfileTab({ state, myName, onOpen, layout = 'window' }: Props) {
  const page = layout === 'page'
  // (les derniers jeux qu'on a notés ou sur lesquels on a écrit, le plus récent d'abord)
  const recent = page
    ? [...state.mine]
        .filter((entry) => entry.rating || entry.review)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, RECENT)
    : []
  const badges = carnetBadges(state)
  const won = badges.filter((badge) => badge.progress >= badge.goal).length
  const remembered = memory(state)
  const since = state.mine.reduce((min, entry) => Math.min(min, entry.createdAt), Date.now())

  return (
    <div className="cn-page-inner">
      {!page && (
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
      )}

      <ProfileView entries={state.mine} favorites={state.favorites} who="me" onOpen={onOpen} parts={page ? 'favorites' : 'all'} />

      {recent.length > 0 && (
        <section>
          <p className="cn-label">Mes derniers jeux notés</p>
          <div className="cnp-recent">
            {recent.map((card) => (
              <button key={card.key} className="cn-favorite" onClick={() => onOpen(card)} aria-label={card.name}>
                <GameCover cover={card.cover} name={card.name} />
                <span className="cn-favorite-name">{card.name}</span>
                <Stars rating={card.rating} size={12} />
              </button>
            ))}
          </div>
        </section>
      )}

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
