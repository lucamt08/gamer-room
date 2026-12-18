// Le carnet d'UN ami : notre compatibilité de goûts (en %), les jeux qu'on adore tous les deux, notre plus gros
// désaccord, puis son profil (jeux de chevet, chiffres, notes) et tout ce qu'il a noté.
import { MIN_SHARED, sharedRatings, tasteMatch, type CarnetCard, type CarnetState, type FriendCarnetView } from '@shared/carnet'
import { Avatar, Stars } from './Stars'
import ProfileView from './ProfileView'
import FeedCard from './FeedCard'
import { plural, relativeDay } from './carnetView'

interface Props {
  friend: FriendCarnetView
  state: CarnetState
  onCheer: (card: CarnetCard) => void
  onAddToPile: (card: CarnetCard) => void
  onOpenMine: (card: CarnetCard) => void
}

/** Petit mot selon la compatibilité. */
function matchWord(match: number): string {
  if (match >= 90) return 'Âmes sœurs du jeu vidéo'
  if (match >= 75) return 'Vous vous entendez très bien'
  if (match >= 55) return 'Des goûts assez proches'
  if (match >= 35) return 'Vous ne voyez pas toujours les choses pareil'
  return 'Le jour et la nuit'
}

export default function FriendProfile({ friend, state, onCheer, onAddToPile, onOpenMine }: Props) {
  const shared = sharedRatings(state.mine, friend.entries)
  const match = tasteMatch(shared)
  const bothLove = shared.filter((s) => s.me >= 8 && s.them >= 8).slice(0, 4)
  const disagreement = [...shared].sort((a, b) => Math.abs(b.me - b.them) - Math.abs(a.me - a.them))[0]
  const entries = [...friend.entries].sort((a, b) => b.updatedAt - a.updatedAt)

  return (
    <div className="cn-page-inner">
      <section className="cn-me">
        <Avatar name={friend.name} size={64} />
        <div className="cn-me-text">
          <h3>{friend.name}</h3>
          <p>
            {plural(friend.entries.length, 'jeu', 'jeux')} dans son carnet · reçu {relativeDay(friend.syncedAt)}
          </p>
        </div>
      </section>

      <section className="cn-match" tabIndex={0}>
        {match !== null ? (
          <>
            <span className="cn-match-ring" style={{ ['--match' as string]: `${match}%` }}>
              <strong>{match} %</strong>
            </span>
            <span className="cn-match-text">
              <strong>{matchWord(match)}</strong>
              <span>
                Sur {plural(shared.length, 'jeu', 'jeux')} que vous avez notés tous les deux.
                {bothLove.length > 0 && <> Vous adorez tous les deux : {bothLove.map((s) => s.name).join(', ')}.</>}
              </span>
              {disagreement && Math.abs(disagreement.me - disagreement.them) >= 4 && (
                <span className="cn-match-fight">
                  Plus gros désaccord : <strong>{disagreement.name}</strong> — toi <Stars rating={disagreement.me} size={12} />, {friend.name}{' '}
                  <Stars rating={disagreement.them} size={12} />
                </span>
              )}
            </span>
          </>
        ) : (
          <span className="cn-match-text">
            <strong>Compatibilité de goûts</strong>
            <span>
              Notez au moins {MIN_SHARED} mêmes jeux pour la découvrir ({shared.length} sur {MIN_SHARED} pour l'instant).
            </span>
          </span>
        )}
      </section>

      <ProfileView entries={friend.entries} favorites={friend.favorites} who={friend.name} onOpen={onOpenMine} />

      <section>
        <p className="cn-label">Tout son carnet</p>
        <div className="cn-feed">
          {entries.map((card) => (
            <FeedCard
              key={card.key}
              friend={friend}
              card={card}
              compact
              mine={state.mine.find((e) => e.key === card.key)}
              onCheer={() => onCheer(card)}
              onAddToPile={() => onAddToPile(card)}
              onOpenMine={() => onOpenMine(card)}
            />
          ))}
        </div>
      </section>
    </div>
  )
}
