// Une carte du fil des amis : « Luca a terminé Hades ★★★★½ », ses humeurs, son avis (caché s'il dévoile des secrets),
// et ce qu'on peut en faire : « J'aime », l'ajouter à notre pile « À jouer », ou ouvrir notre propre fiche du jeu.
import { useState } from 'react'
import { moodLabel, type CarnetCard, type CarnetEntry, type FriendCarnetView } from '@shared/carnet'
import { Avatar, GameCover, Heart, Stars } from './Stars'
import { hoursText, relativeTime } from './carnetView'

interface Props {
  friend: FriendCarnetView
  card: CarnetCard
  /** Notre fiche du même jeu, si on en a une (« Toi : ★★★ »). */
  mine: CarnetEntry | undefined
  /** Plus récent que notre dernière visite du fil. */
  fresh?: boolean
  /** Sans pseudo devant (dans le profil de l'ami : on sait déjà de qui c'est). */
  compact?: boolean
  onCheer: () => void
  onAddToPile: () => void
  onOpenMine: () => void
}

/** Ce que l'ami a fait, en quelques mots (« a terminé », « a noté »…), écrits avant le nom du jeu. */
function doneText(card: CarnetCard): string {
  switch (card.status) {
    case 'finished':
      return 'a terminé'
    case 'completed':
      return 'a fini'
    case 'playing':
      return card.rating ? 'joue à' : 'a commencé'
    case 'dropped':
      return 'a abandonné'
    case 'wishlist':
      if (!card.rating && !card.review) return 'veut jouer à'
  }
  if (card.rating) return 'a noté'
  if (card.review) return 'a donné son avis sur'
  return 'a eu un coup de cœur pour'
}

export default function FeedCard({ friend, card, mine, fresh, compact, onCheer, onAddToPile, onOpenMine }: Props) {
  const [revealed, setRevealed] = useState(false)
  const cheers = friend.cheers[card.key]
  const hidden = card.spoiler && !revealed

  return (
    <article className={`cn-feed-card${fresh ? ' is-fresh' : ''}`}>
      <GameCover cover={card.cover} name={card.name} className="cn-feed-cover" />
      <div className="cn-feed-body">
        <p className="cn-feed-head">
          {!compact && <Avatar name={friend.name} size={24} />}
          <span>
            {!compact && <strong>{friend.name} </strong>}
            {doneText(card)} <strong>{card.name}</strong>
            {card.status === 'completed' && ' à 100 %'}
          </span>
          {fresh && <span className="cn-new">Nouveau</span>}
          <span className="cn-when">{relativeTime(card.updatedAt)}</span>
        </p>
        <p className="cn-feed-rating">
          <Stars rating={card.rating} size={17} />
          {card.liked && <Heart filled size={17} />}
          {card.playtimeMinutes ? <span className="cn-feed-hours">après {hoursText(card.playtimeMinutes)}</span> : null}
          {mine?.rating ? (
            <span className="cn-feed-mine">
              Toi : <Stars rating={mine.rating} size={12} />
            </span>
          ) : null}
        </p>
        {card.moods.length > 0 && (
          <p className="cn-chips is-small">
            {card.moods.map((mood) => (
              <span key={mood} className="cn-chip is-static">
                {moodLabel(mood)}
              </span>
            ))}
          </p>
        )}
        {card.review &&
          (hidden ? (
            <button className="cn-spoiler-veil" onClick={() => setRevealed(true)}>
              Cet avis dévoile des secrets du jeu. Le lire quand même ?
            </button>
          ) : (
            <p className="cn-feed-review">{card.review}</p>
          ))}
        <div className="cn-feed-actions">
          {/* (on peut aimer une simple note aussi : un geste, et l'ami le voit dans son fil) */}
          <button className={`cn-cheer${cheers?.mine ? ' is-on' : ''}`} aria-pressed={!!cheers?.mine} onClick={onCheer}>
            <Heart filled={!!cheers?.mine} size={15} />
            J'aime{cheers?.count ? ` · ${cheers.count}` : ''}
          </button>
          {!mine && (
            <button className="cn-cheer" onClick={onAddToPile}>
              + À jouer
            </button>
          )}
          <button className="cn-cheer" onClick={onOpenMine}>
            {mine ? 'Ma fiche' : 'Le noter moi aussi'}
          </button>
        </div>
      </div>
    </article>
  )
}
