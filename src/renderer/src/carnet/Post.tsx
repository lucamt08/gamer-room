// Une PUBLICATION du fil (feed.ts). Elles ne se ressemblent pas toutes, comme sur un vrai réseau social (choix
// d'Isaac, maquette du Carnet, piste « Formats ») :
//  - un long avis : grand format, sur la grande image du jeu ;
//  - un avis court : une citation en grand ;
//  - une note sans avis : une seule ligne ; plusieurs d'affilée : une rangée de jaquettes ;
//  - un clip : son image en grand ; un conseil d'un ami : le jeu, son petit mot, « Merci ! ».
// Le verbe (« a noté », « a donné son avis ») est tu quand il se voit déjà (piste « Lignes grises ») ; on le dit
// quand il apprend quelque chose (« a terminé », « a commencé, sur ton conseil »).
import { useState } from 'react'
import { postCheerKey, type CarnetCard, type FriendCarnetView } from '@shared/carnet'
import { t, tn } from '@shared/i18n'
import type { CarnetBook } from './useCarnetBook'
import type { FeedItem } from './feed'
import { sameClip } from './feed'
import { Icon } from './carnetIcons'
import { Heart, Stars } from './Stars'
import Cover from './Cover'
import Face from './Face'
import { ActButton, ActionRow, LikeButton, LikeCount, ReactSummary, myReaction } from './Reactions'
import { clipLength, refFromCard, when } from './carnetView'

/** Un avis plus long que ça : grand format. Plus court que ça (sans secret) : une citation. */
const BIG_REVIEW = 110
const SHORT_REVIEW = 60

/** Ce que l'ami a fait, quand ça apprend quelque chose ('' : rien à dire, la note ou l'avis se voient). */
function verb(card: CarnetCard, onOurAdvice: boolean): string {
  if (onOurAdvice && card.status === 'playing') return t('a commencé, sur ton conseil')
  if (card.status === 'finished') return t('a terminé')
  if (card.status === 'completed') return t('a fini à 100 %')
  if (card.status === 'dropped') return t('a abandonné')
  if (card.review || card.rating) return ''
  return t('a commencé')
}

interface Props {
  book: CarnetBook
  item: FeedItem
}

export default function Post({ book, item }: Props) {
  const state = book.state!
  const [revealed, setRevealed] = useState(false)
  const author = item.friend ? book.personOf(item.friend.id) : book.me
  const ownerId = item.friend?.id ?? null

  const name = item.friend ? (
    <button type="button" className="ck-who" tabIndex={-1} onClick={() => book.openFriend(item.friend!.id)}>
      {author.name}
    </button>
  ) : (
    <span className="ck-who">{author.name}</span>
  )
  const time = <span className="ck-time">{when(item.at)}</span>
  const head = (what: string) => (
    <div className="ck-post-head">
      {name}
      {what && <span>{what}</span>}
      {time}
    </div>
  )
  const ref = (card: Pick<CarnetCard, 'key' | 'name' | 'steamAppId' | 'cover' | 'gameId'>) => refFromCard(card, book.games)
  const openGame = (card: Pick<CarnetCard, 'key' | 'name' | 'steamAppId' | 'cover' | 'gameId'>) => () => book.openCard(card)
  const title = (card: CarnetCard) => (
    <h3 className="ck-title">
      <button type="button" tabIndex={-1} onClick={openGame(card)}>
        {card.name}
      </button>
    </h3>
  )
  const rating = (card: CarnetCard, size = 22) =>
    card.rating || card.liked ? (
      <div className="ck-rating-line">
        <Stars rating={card.rating} size={size} />
        {card.liked && <Heart size={size - 1} />}
      </div>
    ) : null

  // ---------- Un clip ----------
  if (item.kind === 'clip') {
    const post = item.post
    const clip = book.clips.find((c) => sameClip(c, ownerId, post.id))
    const key = postCheerKey(post.id)
    const friend = item.friend
    return (
      <article className="ck-post">
        <Face person={author} className="ck-post-face" />
        {head(t('a partagé un clip'))}
        <div className="ck-post-body">
          {post.caption && <p className="ck-clip-caption">{post.caption}</p>}
          <button type="button" className="ck-clip" onClick={() => clip && book.openClip(clip)} aria-label={t('Voir le clip de {name}', { name: post.name })}>
            {post.poster ? <img src={post.poster} alt="" draggable={false} loading="lazy" /> : <span className="ck-clip-empty" />}
            <span className="ck-play">
              <Icon name="play" />
            </span>
            <span className="ck-len">{clipLength(post.seconds)}</span>
          </button>
          <button type="button" className="ck-game-tag" tabIndex={-1} onClick={openGame(post)}>
            {post.cover && <img src={post.cover} alt="" draggable={false} />}
            {post.name}
          </button>
        </div>
        {friend ? (
          <>
            <ReactSummary book={book} owner={friend.id} keyId={key} list={friend.reactions[key]} />
            <ActionRow book={book} owner={friend.id} keyId={key} mine={myReaction(friend.reactions[key])}>
              <LikeButton book={book} owner={friend.id} keyId={key} cheers={friend.cheers[key] ?? { count: 0, mine: false }} />
            </ActionRow>
          </>
        ) : (
          <>
            <ReactSummary book={book} owner="me" keyId={key} list={state.myReactions?.[key]} />
            <div className="ck-actions">
              <LikeCount count={state.postCheers?.[post.id] ?? 0} />
            </div>
          </>
        )}
      </article>
    )
  }

  // ---------- Un conseil qu'un ami nous fait ----------
  if (item.kind === 'reco') {
    const reco = item.reco
    const mine = state.mine.find((e) => e.key === reco.key)
    const inPile = mine?.status === 'wishlist'
    const theirs = item.friend?.entries.find((e) => e.key === reco.key)
    return (
      <article className="ck-post is-reco">
        <Face person={author} className="ck-post-face" />
        {head(t('te conseille un jeu'))}
        <div className="ck-post-body ck-review">
          <Cover cover={reco.cover} name={reco.name} onClick={openGame(reco)} />
          <div className="ck-review-text">
            <h3 className="ck-title">
              <button type="button" tabIndex={-1} onClick={openGame(reco)}>
                {reco.name}
              </button>
            </h3>
            {theirs && rating(theirs)}
            {reco.word && <p className="ck-reco-word">{t('« {texte} »', { texte: t(reco.word) })}</p>}
          </div>
        </div>
        <div className="ck-actions">
          {mine && !inPile ? (
            <ActButton icon="pen" label={t('Ta fiche')} on labelled onClick={() => book.openCard(reco)} />
          ) : (
            <ActButton
              icon={inPile ? 'pileOn' : 'pile'}
              label={inPile ? t('Dans ta pile') : t('Ajouter à ma pile')}
              on={inPile}
              labelled
              onClick={(button) => book.togglePile(reco, button)}
            />
          )}
          <ActButton
            icon={reco.thanked ? 'check' : 'react'}
            label={reco.thanked ? t('Merci envoyé') : t('Merci !')}
            on={reco.thanked}
            labelled
            onClick={(button) => book.thank(reco, button)}
          />
        </div>
      </article>
    )
  }

  const friend = item.friend as FriendCarnetView
  const onOurAdvice = (card: CarnetCard) => (state.recosOut ?? []).some((r) => r.to === friend.id && r.key === card.key)

  // ---------- Plusieurs notes d'un coup : une rangée de jaquettes ----------
  if (item.kind === 'batch' && item.cards.length > 1) {
    return (
      <article className="ck-post">
        <Face person={author} className="ck-post-face" />
        {head(tn(item.cards.length, 'a noté {n} jeu', 'a noté {n} jeux'))}
        <div className="ck-post-body">
          <div className="ck-batch">
            {item.cards.map((card) => (
              <div className="ck-batch-item" key={card.key}>
                <Cover cover={card.cover} name={card.name} onClick={openGame(card)} />
                <span>
                  <Stars rating={card.rating} size={15} />
                  {card.liked && <Heart size={15} />}
                </span>
              </div>
            ))}
          </div>
        </div>
      </article>
    )
  }

  const card = item.kind === 'batch' ? item.cards[0] : item.card

  // ---------- Une note sans avis : une ligne ----------
  if (!card.review) {
    return (
      <article className="ck-post is-line">
        <Face person={author} className="ck-post-face" />
        <div className="ck-post-head">
          {name}
          {verb(card, onOurAdvice(card)) && <span>{verb(card, onOurAdvice(card))}</span>}
          <button type="button" className="ck-line-game" onClick={openGame(card)}>
            <Cover cover={card.cover} name={card.name} />
            <span>{card.name}</span>
          </button>
          <Stars rating={card.rating} size={18} />
          {card.liked && <Heart size={17} />}
          {time}
        </div>
      </article>
    )
  }

  // ---------- Un avis ----------
  const key = card.key
  const hidden = card.spoiler && !revealed
  const mineEntry = state.mine.find((e) => e.key === key)
  const mineDone = !!mineEntry && mineEntry.status !== 'wishlist'
  const text = hidden ? (
    <button type="button" className="ck-spoiler" onClick={() => setRevealed(true)}>
      <p>{card.review}</p>
      <span>{t('Spoilers · le lire quand même')}</span>
    </button>
  ) : (
    <p>{card.review}</p>
  )
  const format = card.review.length > BIG_REVIEW && card.hero ? 'big' : card.review.length <= SHORT_REVIEW && !card.spoiler ? 'quote' : 'normal'

  let body
  if (format === 'big') {
    body = (
      <div className="ck-post-body ck-big">
        <button type="button" className="ck-big-hero" onClick={openGame(card)} aria-label={card.name}>
          <img src={card.hero!} alt="" draggable={false} loading="lazy" />
          <span className="ck-big-title">
            <Cover cover={card.cover} name={card.name} />
            <span>
              <span className="ck-h3">{card.name}</span>
              {rating(card)}
            </span>
          </span>
        </button>
        <div className="ck-review-text ck-big-text">{text}</div>
      </div>
    )
  } else if (format === 'quote') {
    body = (
      <div className="ck-post-body ck-quote">
        <p className="ck-pull">{card.review}</p>
        <div className="ck-quote-game">
          <Cover cover={card.cover} name={card.name} onClick={openGame(card)} />
          <div>
            {title(card)}
            {rating(card)}
          </div>
        </div>
      </div>
    )
  } else {
    body = (
      <div className="ck-post-body ck-review">
        <Cover cover={card.cover} name={card.name} onClick={openGame(card)} />
        <div className="ck-review-text">
          {title(card)}
          {rating(card)}
          {text}
        </div>
      </div>
    )
  }

  return (
    <article className={`ck-post${format !== 'normal' ? ` is-${format}` : ''}`}>
      <Face person={author} className="ck-post-face" />
      {head(verb(card, onOurAdvice(card)))}
      {body}
      <ReactSummary book={book} owner={friend.id} keyId={key} list={friend.reactions[key]} />
      <ActionRow book={book} owner={friend.id} keyId={key} mine={myReaction(friend.reactions[key])}>
        <LikeButton book={book} owner={friend.id} keyId={key} cheers={friend.cheers[key] ?? { count: 0, mine: false }} />
        {mineDone ? (
          <ActButton icon="pen" label={mineEntry.rating ? t('Ta note') : t('Ta fiche')} onClick={openGame(card)}>
            {mineEntry.rating ? (
              <>
                <Face person={book.me} className="ck-face-mini" />
                <Stars rating={mineEntry.rating} size={16} />
              </>
            ) : undefined}
          </ActButton>
        ) : (
          <>
            <ActButton
              icon={mineEntry ? 'pileOn' : 'pile'}
              label={mineEntry ? t('Dans ta pile') : t('À jouer')}
              on={!!mineEntry}
              onClick={(button) => book.togglePile(card, button)}
            />
            <ActButton icon="pen" label={t('Le noter')} onClick={() => book.openModal({ kind: 'compose', game: ref(card) })} />
          </>
        )}
      </ActionRow>
    </article>
  )
}
