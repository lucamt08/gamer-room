// Une ligne du fil pour un CLIP publié : « Luca a publié un clip de Hades », ses quelques mots, et l'image du clip
// (un clic ou A l'ouvre en grand : ClipScreen.tsx). Dessous : « J'aime » pour le clip d'un ami, ou combien d'amis
// ont aimé le nôtre.
import type { PostCard } from '@shared/carnet'
import { Avatar, GameCover, Heart } from './Stars'
import { clipLength, plural, relativeTime } from './carnetView'

interface Props {
  /** Qui l'a publié (notre pseudo si c'est le nôtre). */
  who: string
  /** C'est notre clip. */
  mine: boolean
  post: PostCard
  cheers: { count: number; mine: boolean }
  /** Plus récent que notre dernière visite du fil. */
  fresh?: boolean
  onOpen: () => void
  onCheer: () => void
}

export default function ClipCard({ who, mine, post, cheers, fresh, onOpen, onCheer }: Props) {
  return (
    <article className={`cn-feed-card cn-feed-clip${fresh ? ' is-fresh' : ''}`}>
      <GameCover cover={post.cover} name={post.name} className="cn-feed-cover" />
      <div className="cn-feed-body">
        <p className="cn-feed-head">
          <Avatar name={who} size={24} />
          <span>
            <strong>{mine ? 'Toi' : who}</strong> {mine ? ', un clip de' : 'a publié un clip de'} <strong>{post.name}</strong>
          </span>
          {fresh && <span className="cn-new">Nouveau</span>}
          <span className="cn-when">{relativeTime(post.at)}</span>
        </p>
        {post.caption && <p className="cn-feed-review">{post.caption}</p>}
        <button type="button" className="cn-clip-thumb" onClick={onOpen} aria-label={`Regarder le clip de ${post.name}`}>
          {post.poster ? <img src={post.poster} alt="" loading="lazy" draggable={false} /> : <span className="cn-clip-thumb-empty" />}
          <span className="cn-clip-play" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M8.5 5.5v13l10.5-6.5z" fill="currentColor" />
            </svg>
          </span>
          <span className="cn-clip-length">{clipLength(post.seconds)}</span>
        </button>
        <div className="cn-feed-actions">
          {mine ? (
            <span className="cn-clip-liked">
              <Heart filled={cheers.count > 0} size={15} />
              {cheers.count > 0 ? `Aimé par ${plural(cheers.count, 'ami')}` : "Pas encore de « J'aime »"}
            </span>
          ) : (
            <button type="button" className={`cn-cheer${cheers.mine ? ' is-on' : ''}`} aria-pressed={cheers.mine} onClick={onCheer}>
              <Heart filled={cheers.mine} size={15} />
              J'aime{cheers.count ? ` · ${cheers.count}` : ''}
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
