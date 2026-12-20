// Onglet « Fil » du carnet (le premier) : ce qu'on vient voir en ouvrant le carnet, parce que ça change à chaque fois.
// De haut en bas :
//  - nos AMIS en rangée ; un anneau de la couleur de la palette autour de ceux qui ont du nouveau depuis notre
//    dernière visite (choisir un ami ouvre son carnet) ;
//  - « Depuis ta dernière visite » : les amis qui ont aimé nos avis et nos clips ;
//  - nos CLIPS pas encore publiés (enregistrés depuis le menu en jeu) : un geste pour les publier ;
//  - le FIL : ce que les amis ont noté, écrit ou publié, et nos propres clips, du plus récent au plus ancien
//    (feed.ts). On peut tout aimer d'un geste.
// Les carnets des amis arrivent par le réseau des amis (main/carnet/friendCarnets.ts) : ils doivent avoir Gamer
// Room ouverte en même temps que nous au moins une fois depuis leur dernier changement.
import { useEffect, useRef } from 'react'
import { postCheerKey, sharedRatings, tasteMatch, type CarnetCard, type CarnetState, type FriendCarnetView } from '@shared/carnet'
import { useSocialState } from '../social/useSocialState'
import type { CarnetBook } from './useCarnetBook'
import { Avatar, Heart } from './Stars'
import FeedCard from './FeedCard'
import ClipCard from './ClipCard'
import { buildFeed, clipItems, friendHasNews, sameClip } from './feed'
import { plural, relativeTime } from './carnetView'

interface Props {
  state: CarnetState
  onOpenFriend: (friendId: string) => void
  onCheer: (friend: FriendCarnetView, card: CarnetCard) => void
  onAddToPile: (card: CarnetCard) => void
  onOpenMine: (card: CarnetCard) => void
  book: CarnetBook
}

/** Au plus tant de « J'aime » reçus montrés en haut du fil. */
const NEWS_MAX = 4

export default function FriendsTab({ state, onOpenFriend, onCheer, onAddToPile, onOpenMine, book }: Props) {
  const social = useSocialState()
  // « Nouveau » : plus récent que notre visite d'AVANT (on la note tout de suite, mais l'étiquette reste cette fois-ci)
  const seenBefore = useRef(state.feedSeenAt)
  useEffect(() => {
    void window.api.markCarnetFeedSeen()
  }, [])

  const okFriends = (social?.friends ?? []).filter((f) => f.status === 'ok')
  const waiting = okFriends.filter((f) => !state.friends.some((c) => c.id === f.id))
  const feed = buildFeed(state)
  const clips = clipItems(state)
  const drafts = clips.filter((clip) => clip.draft)
  const seen = seenBefore.current
  const isFresh = (at: number): boolean => seen > 0 && at > seen
  // Les « J'aime » reçus depuis la dernière visite (la toute 1re fois : les derniers, pour ne pas ouvrir sur du vide)
  const news = (seen > 0 ? state.received.filter((cheer) => cheer.at > seen) : []).slice(0, NEWS_MAX)
  const noFriends = okFriends.length === 0 && state.friends.length === 0

  return (
    <div className="cn-page-inner cn-fil">
      {noFriends ? (
        <div className="cn-empty">
          <p className="cn-empty-title">Pas encore d'amis ici</p>
          <p>
            Ajoute un ami (en haut du hub : Amis → Partie vocale → « Ajouter un ami ») : tu verras ses notes, ses avis et ses clips ici, et
            lui les tiens.
          </p>
        </div>
      ) : (
        <div className="cn-friend-row">
          {state.friends.map((friend) => {
            const match = tasteMatch(sharedRatings(state.mine, friend.entries))
            const hasNews = friendHasNews(friend, seen)
            return (
              <button key={friend.id} className={`cn-friend-chip${hasNews ? ' has-news' : ''}`} onClick={() => onOpenFriend(friend.id)}>
                <span className="cn-friend-ring">
                  <Avatar name={friend.name} size={52} />
                </span>
                <span className="cn-friend-chip-text">
                  <strong>{friend.name}</strong>
                  <span>{hasNews ? 'Du nouveau' : match !== null ? `${match} % en commun` : plural(friend.entries.length, 'jeu', 'jeux')}</span>
                </span>
              </button>
            )
          })}
          {waiting.map((friend) => (
            <div key={friend.id} className="cn-friend-chip is-waiting" tabIndex={0}>
              <span className="cn-friend-ring">
                <Avatar name={friend.name} size={52} />
              </span>
              <span className="cn-friend-chip-text">
                <strong>{friend.name}</strong>
                <span>{friend.online ? 'Son carnet arrive…' : 'Carnet pas encore reçu'}</span>
              </span>
            </div>
          ))}
        </div>
      )}

      {news.length > 0 && (
        <section className="cn-news" tabIndex={0} aria-label="Depuis ta dernière visite">
          <h4 className="cn-label">Depuis ta dernière visite</h4>
          {news.map((cheer) => (
            <p key={`${cheer.friendId}-${cheer.key}`} className="cn-news-line">
              <Heart filled size={14} />
              <span>
                <strong>{cheer.friendName}</strong> aime ton {cheer.clip ? 'clip' : 'avis'} sur <strong>{cheer.gameName}</strong>
              </span>
              <span className="cn-when">{relativeTime(cheer.at)}</span>
            </p>
          ))}
        </section>
      )}

      {drafts.length > 0 && (
        <section className="cn-drafts" aria-label="Tes clips à publier">
          <h4 className="cn-label">
            Tes clips à publier
            <span className="cn-label-hint">Enregistrés depuis le menu en jeu. Tant qu'ils ne sont pas publiés, toi seul les vois.</span>
          </h4>
          <div className="cn-draft-row">
            {drafts.map((clip) => (
              <button key={clip.id} type="button" className="cn-draft" onClick={() => book.openClip(clip)}>
                <span className="cn-draft-image">{clip.poster && <img src={clip.poster} alt="" loading="lazy" draggable={false} />}</span>
                <span className="cn-draft-name">{clip.name}</span>
                <span className="cn-draft-when">{relativeTime(clip.at)}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {feed.length === 0 ? (
        !noFriends && (
          <div className="cn-empty">
            <p className="cn-empty-title">Rien de neuf pour l'instant</p>
            <p>Quand tes amis notent un jeu ou publient un clip, ça s'affiche ici. Il faut qu'ils aient la version de Gamer Room avec le carnet.</p>
          </div>
        )
      ) : (
        <div className="cn-feed">
          {feed.map((item) =>
            item.kind === 'entry' ? (
              <FeedCard
                key={item.id}
                friend={item.friend}
                card={item.card}
                mine={state.mine.find((e) => e.key === item.card.key)}
                fresh={isFresh(item.at)}
                onCheer={() => onCheer(item.friend, item.card)}
                onAddToPile={() => onAddToPile(item.card)}
                onOpenMine={() => onOpenMine(item.card)}
              />
            ) : (
              <ClipCard
                key={item.id}
                who={item.friend?.name ?? book.myName}
                mine={!item.friend}
                post={item.post}
                cheers={item.friend ? (item.friend.cheers[postCheerKey(item.post.id)] ?? { count: 0, mine: false }) : { count: state.postCheers?.[item.post.id] ?? 0, mine: false }}
                fresh={!!item.friend && isFresh(item.at)}
                onOpen={() => {
                  const clip = clips.find((c) => sameClip(c, item.friend?.id ?? null, item.post.id))
                  if (clip) book.openClip(clip)
                }}
                onCheer={() => {
                  const clip = clips.find((c) => sameClip(c, item.friend?.id ?? null, item.post.id))
                  if (clip) book.cheerClip(clip)
                }}
              />
            )
          )}
        </div>
      )}
    </div>
  )
}
