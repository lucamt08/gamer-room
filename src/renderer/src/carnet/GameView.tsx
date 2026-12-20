// La FICHE d'un jeu dans le carnet, posée par-dessus l'écran du rail (B revient d'où l'on était parti) :
//  - en haut, la grande image du jeu, fondue dans le fond, et sa jaquette ;
//  - ce qu'on en dit : la note (étoiles, demi-étoiles comprises), le coup de cœur, où on en est, jeu de chevet,
//    « Conseiller à un ami » ;
//  - notre avis (« Écrire un avis » ouvre « Ton avis », ComposeSheet.tsx) ;
//  - ce qu'en pensent nos amis : leurs visages avec leur note, puis leurs avis, avec J'aime et les réactions ;
//  - ce qu'en pensent les AUTRES joueurs (leur carnet public, lu sur les relais en ouvrant la fiche) : même chose.
// Pas de bouton « Enregistrer » : la fiche s'enregistre quand on la quitte (useCarnetBook.ts, flushDraft).
import { useEffect, useState } from 'react'
import { moodLabel, statusLabel, steamHero } from '@shared/carnet'
import type { CarnetBook } from './useCarnetBook'
import type { CarnetGameRef } from './carnetView'
import { Icon } from './carnetIcons'
import { Heart, StarPicker, Stars } from './Stars'
import Cover from './Cover'
import Face from './Face'
import { ActionRow, LikeButton, ReactSummary, myReaction } from './Reactions'
import { ReviewText } from './ProfileView'
import { carnetSounds } from './carnetSounds'
import { heartFx } from './fx'
import { andList, hoursText, oneDecimal, plural, when } from './carnetView'

/** Au plus tant de visages des autres joueurs (leurs avis, eux, sont tous là). */
const OTHER_FACES_MAX = 14

export default function GameView({ book, game }: { book: CarnetBook; game: CarnetGameRef }) {
  const state = book.state!
  const draft = book.draftFor(game)
  const [heroBroken, setHeroBroken] = useState(false)
  const hero = heroBroken ? null : steamHero(game.steamAppId)
  const isFavorite = state.favorites.includes(game.key)
  const sentTo = (state.recosOut ?? []).filter((r) => r.key === game.key).map((r) => r.toName)
  const theirs = state.friends
    .map((friend) => ({ friend, entry: friend.entries.find((e) => e.key === game.key && (e.rating || e.review)) }))
    .filter((o): o is { friend: (typeof state.friends)[number]; entry: NonNullable<typeof o.entry> } => !!o.entry)
  const rated = theirs.filter((o) => o.entry.rating)
  const average = rated.length ? rated.reduce((sum, o) => sum + (o.entry.rating ?? 0), 0) / rated.length / 2 : null
  // Les autres joueurs : lus sur les relais à l'ouverture de la fiche
  useEffect(() => {
    book.loadGamePublic(game.key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.key])
  const others = (state.publicSeen?.games[game.key] ?? []).filter((o) => o.card.rating || o.card.review)
  const othersLoad = book.publicLoad[`game:${game.key}`]
  const othersRated = others.filter((o) => o.card.rating)
  const othersAverage = othersRated.length ? othersRated.reduce((sum, o) => sum + (o.card.rating ?? 0), 0) / othersRated.length / 2 : null

  return (
    <div className="ck-game-page">
      {hero ? (
        <img className="ck-game-hero" src={hero} alt="" draggable={false} onError={() => setHeroBroken(true)} />
      ) : (
        game.cover && <img className="ck-game-hero is-cover" src={game.cover} alt="" draggable={false} />
      )}
      <div className="ck-scroll">
        <div className="ck-game-inner">
          <div className="ck-game-top">
            <Cover cover={game.cover} name={game.name} />
            <div>
              <h1 className="ck-game-name">{game.name}</h1>
              <div className="ck-meta">
                {game.playtimeMinutes ? `${hoursText(game.playtimeMinutes)} de jeu` : game.gameId ? 'Dans ta bibliothèque, jamais lancé' : 'Pas dans ta bibliothèque'}
              </div>
              <div className="ck-my-take">
                <div>
                  <div className="ck-label">Ta note</div>
                  <StarPicker value={draft.rating} size={40} first onChange={(rating) => book.edit(game, { rating })} />
                </div>
                <button
                  type="button"
                  className={`ck-heart-btn${draft.liked ? ' is-on' : ''}`}
                  aria-pressed={draft.liked}
                  aria-label="Coup de cœur"
                  onClick={(event) => {
                    book.edit(game, { liked: !draft.liked })
                    if (draft.liked) carnetSounds.unlike()
                    else {
                      carnetSounds.like()
                      heartFx(event.currentTarget)
                    }
                  }}
                >
                  <Icon name={draft.liked ? 'heartOn' : 'heart'} />
                </button>
                <button type="button" className="ck-pill" onClick={() => book.openModal({ kind: 'status', game })}>
                  {draft.status ? statusLabel(draft.status) : 'Où tu en es'}
                  <Icon name="down" />
                </button>
                <button
                  type="button"
                  className={`ck-icon-btn${isFavorite ? ' is-on' : ''}`}
                  aria-pressed={isFavorite}
                  title={isFavorite ? 'Dans tes jeux de chevet' : 'Mettre dans tes jeux de chevet'}
                  aria-label={isFavorite ? 'Retirer de tes jeux de chevet' : 'Mettre dans tes jeux de chevet'}
                  onClick={() => void book.toggleFavorite(game)}
                >
                  <Icon name="pin" />
                </button>
                {book.okFriends.length > 0 && (
                  <button type="button" className="ck-pill" onClick={() => book.openModal({ kind: 'reco', game })}>
                    <Icon name="send" />
                    {sentTo.length ? `Conseillé à ${andList(sentTo)}` : 'Conseiller à un ami'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {draft.review ? (
            <div className="ck-my-review">
              <p>{draft.review}</p>
              <div className="ck-foot">
                <span className="ck-moods">{draft.moods.map(moodLabel).join(' · ')}</span>
                <button type="button" className="ck-link" onClick={() => book.openModal({ kind: 'compose', game })}>
                  Modifier
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="ck-btn-soft ck-write" onClick={() => book.openModal({ kind: 'compose', game })}>
              <Icon name="pen" />
              Écrire un avis
            </button>
          )}

          {theirs.length > 0 && (
            <section className="ck-friends-take">
              <h4 className="ck-section-title">
                Tes amis
                {average !== null && <span className="ck-avg">{oneDecimal(average)} de moyenne</span>}
              </h4>
              <div className="ck-faces-row">
                {theirs.map(({ friend, entry }) => (
                  <button key={friend.id} type="button" className="ck-face-rate" onClick={() => book.openFriend(friend.id)} aria-label={`Le carnet de ${friend.name}`}>
                    <Face person={book.personOf(friend.id)} />
                    <Stars rating={entry.rating} size={14} />
                  </button>
                ))}
              </div>
              {theirs
                .filter((o) => o.entry.review)
                .map(({ friend, entry }) => (
                  <div className="ck-fr-review" key={friend.id}>
                    <Face person={book.personOf(friend.id)} />
                    <div>
                      <div className="ck-head">
                        <strong>{friend.name}</strong>
                        <Stars rating={entry.rating} size={16} />
                        {entry.liked && <Heart size={16} />}
                        <span className="ck-time">· {when(entry.updatedAt)}</span>
                      </div>
                      <ReviewText text={entry.review} spoiler={entry.spoiler} />
                      <ReactSummary book={book} owner={friend.id} keyId={entry.key} list={friend.reactions[entry.key]} />
                      <ActionRow book={book} owner={friend.id} keyId={entry.key} mine={myReaction(friend.reactions[entry.key])}>
                        <LikeButton book={book} owner={friend.id} keyId={entry.key} cheers={friend.cheers[entry.key] ?? { count: 0, mine: false }} />
                      </ActionRow>
                    </div>
                  </div>
                ))}
            </section>
          )}

          {(others.length > 0 || (othersLoad === 'loading' && theirs.length === 0)) && (
            <section className="ck-friends-take ck-others-take">
              <h4 className="ck-section-title">
                Les autres joueurs
                {othersAverage !== null && (
                  <span className="ck-avg">
                    {oneDecimal(othersAverage)} de moyenne · {plural(othersRated.length, 'note')}
                  </span>
                )}
              </h4>
              {others.length === 0 && <p className="ck-hint">Lecture des avis publics…</p>}
              <div className="ck-faces-row">
                {others.slice(0, OTHER_FACES_MAX).map((review) => (
                  <button
                    key={review.owner}
                    type="button"
                    className="ck-face-rate"
                    onClick={() => book.openFriend(review.owner)}
                    aria-label={`Le carnet de ${book.personOf(review.owner).name}`}
                  >
                    <Face person={book.personOf(review.owner)} />
                    <Stars rating={review.card.rating} size={14} />
                  </button>
                ))}
              </div>
              {others
                .filter((review) => review.card.review)
                .map((review) => (
                  <div className="ck-fr-review" key={review.owner}>
                    <Face person={book.personOf(review.owner)} />
                    <div>
                      <div className="ck-head">
                        <strong>{book.personOf(review.owner).name}</strong>
                        <Stars rating={review.card.rating} size={16} />
                        {review.card.liked && <Heart size={16} />}
                        <span className="ck-time">· {when(review.card.updatedAt)}</span>
                      </div>
                      <ReviewText text={review.card.review} spoiler={review.card.spoiler} />
                      <ReactSummary book={book} owner={review.owner} keyId={review.card.key} list={review.reactions} />
                      <ActionRow book={book} owner={review.owner} keyId={review.card.key} mine={myReaction(review.reactions)}>
                        <LikeButton book={book} owner={review.owner} keyId={review.card.key} cheers={review.cheers} />
                      </ActionRow>
                    </div>
                  </div>
                ))}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
