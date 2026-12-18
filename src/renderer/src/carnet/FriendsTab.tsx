// Onglet « Amis » du carnet : nos amis (avec notre compatibilité de goûts) et le FIL de ce qu'ils ont noté, du plus
// récent au plus ancien. Leurs carnets arrivent par le réseau des amis (main/carnet/friendCarnets.ts) : ils doivent
// avoir Gamer Room ouverte en même temps que nous au moins une fois depuis leur dernier changement.
import { useEffect, useRef } from 'react'
import { sharedRatings, tasteMatch, type CarnetCard, type CarnetState, type FriendCarnetView } from '@shared/carnet'
import { useSocialState } from '../social/useSocialState'
import { Avatar } from './Stars'
import FeedCard from './FeedCard'
import { plural } from './carnetView'

interface Props {
  state: CarnetState
  onOpenFriend: (friendId: string) => void
  onCheer: (friend: FriendCarnetView, card: CarnetCard) => void
  onAddToPile: (card: CarnetCard) => void
  onOpenMine: (card: CarnetCard) => void
}

/** Au plus tant de cartes dans le fil. */
const FEED_MAX = 60

export default function FriendsTab({ state, onOpenFriend, onCheer, onAddToPile, onOpenMine }: Props) {
  const social = useSocialState()
  // « Nouveau » : plus récent que notre visite d'AVANT (on la note tout de suite, mais l'étiquette reste cette fois-ci)
  const seenBefore = useRef(state.feedSeenAt)
  useEffect(() => {
    void window.api.markCarnetFeedSeen()
  }, [])

  const okFriends = (social?.friends ?? []).filter((f) => f.status === 'ok')
  const waiting = okFriends.filter((f) => !state.friends.some((c) => c.id === f.id))

  if (okFriends.length === 0 && state.friends.length === 0) {
    return (
      <div className="cn-empty">
        <p className="cn-empty-title">Pas encore d'amis ici</p>
        <p>
          Ajoute un ami (en haut du hub : Amis → Partie vocale → « Ajouter un ami ») : tu verras ses notes et ses avis ici, et lui les
          tiens.
        </p>
      </div>
    )
  }

  const feed = state.friends
    .flatMap((friend) => friend.entries.map((card) => ({ friend, card })))
    .sort((a, b) => b.card.updatedAt - a.card.updatedAt)
    .slice(0, FEED_MAX)

  return (
    <div className="cn-page-inner">
      <div className="cn-friend-row">
        {state.friends.map((friend) => {
          const match = tasteMatch(sharedRatings(state.mine, friend.entries))
          return (
            <button key={friend.id} className="cn-friend-chip" onClick={() => onOpenFriend(friend.id)}>
              <Avatar name={friend.name} size={40} />
              <span className="cn-friend-chip-text">
                <strong>{friend.name}</strong>
                <span>{match !== null ? `${match} % de goûts en commun` : plural(friend.entries.length, 'jeu', 'jeux')}</span>
              </span>
            </button>
          )
        })}
        {waiting.map((friend) => (
          <div key={friend.id} className="cn-friend-chip is-waiting" tabIndex={0}>
            <Avatar name={friend.name} size={40} />
            <span className="cn-friend-chip-text">
              <strong>{friend.name}</strong>
              <span>{friend.online ? 'Son carnet arrive…' : 'Carnet pas encore reçu'}</span>
            </span>
          </div>
        ))}
      </div>

      {feed.length === 0 ? (
        <div className="cn-empty">
          <p className="cn-empty-title">Rien de neuf pour l'instant</p>
          <p>Quand tes amis notent un jeu, ça s'affiche ici. Il faut qu'ils aient la version de Gamer Room avec le carnet.</p>
        </div>
      ) : (
        <div className="cn-feed">
          {feed.map(({ friend, card }) => (
            <FeedCard
              key={`${friend.id}-${card.key}`}
              friend={friend}
              card={card}
              mine={state.mine.find((e) => e.key === card.key)}
              fresh={seenBefore.current > 0 && card.updatedAt > seenBefore.current}
              onCheer={() => onCheer(friend, card)}
              onAddToPile={() => onAddToPile(card)}
              onOpenMine={() => onOpenMine(card)}
            />
          ))}
        </div>
      )}
    </div>
  )
}
