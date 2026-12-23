// Le PROFIL d'une personne dans le carnet : le nôtre (écran « Profil » du rail), celui d'un ami, ou celui de quelqu'un
// d'autre dont le carnet est public (posés par-dessus, en choisissant son visage ou son nom). En haut : son visage, son
// pseudo, ses chiffres ; pour les autres, ce que vous pensez des mêmes jeux, en phrases (Phrases.tsx). Puis ses 4 jeux
// de chevet, et des onglets :
//  - le nôtre : Jeux, Journal, Avis, Stats (en phrases, avec nos trophées) ;
//  - un autre : Jeux, Avis, À jouer (sa pile).
// Le carnet public d'un autre est relu sur les relais à l'ouverture (même celui d'un ami : il peut être plus récent que
// sa copie). Quelqu'un qui n'est pas notre ami : « Ajouter en ami » et « Masquer ».
import { useEffect, useState, type ReactNode } from 'react'
import { diaryText, type CarnetCard } from '@shared/carnet'
import { locale, t } from '@shared/i18n'
import type { CarnetBook, FriendTab, ProfileTab } from './useCarnetBook'
import { Icon } from './carnetIcons'
import { Heart, Stars } from './Stars'
import Cover from './Cover'
import Face from './Face'
import { ActionRow, LikeButton, LikeCount, ReactSummary, myReaction } from './Reactions'
import { DuoPhrases, StatsPhrases } from './Phrases'
import { MAX_FAVORITES } from '@shared/carnet'
import { richn } from '../i18n/rich'
import { when } from './carnetView'

/** « Décembre 2026 ». */
function monthTitle(date: Date): string {
  const text = date.toLocaleDateString(locale(), { month: 'long', year: 'numeric' })
  return text.charAt(0).toLocaleUpperCase(locale()) + text.slice(1)
}

/** Un petit compteur : le nombre en gros, son mot dessous. */
const strong = (children: ReactNode): ReactNode => <strong>{children}</strong>

/** Un jeu joué (pas seulement mis dans la pile). */
const played = (card: CarnetCard): boolean => (!!card.status && card.status !== 'wishlist') || !!card.rating || !!card.review

interface Props {
  book: CarnetBook
  /** 'me' : notre profil ; sinon la clé publique de l'ami. */
  id: string
}

export default function ProfileView({ book, id }: Props) {
  const state = book.state!
  const isMe = id === 'me'
  const person = book.personOf(id)
  const friend = isMe ? null : book.carnetOf(id)
  const status = isMe ? null : book.friendStatus(id)
  const load = book.publicLoad[`person:${id}`]
  useEffect(() => {
    if (!isMe) book.loadPerson(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])
  const entries = isMe ? state.mine : (friend?.entries ?? [])
  const favorites = isMe ? state.favorites : (friend?.favorites ?? [])
  // (les jeux de chevet qu'on retrouve dans le carnet, dans l'ordre choisi)
  const chevet = favorites.map((key) => entries.find((e) => e.key === key)).filter((card): card is CarnetCard => !!card).slice(0, MAX_FAVORITES)
  const done = entries.filter(played).sort((a, b) => b.updatedAt - a.updatedAt)
  const reviews = entries.filter((e) => e.review).sort((a, b) => b.updatedAt - a.updatedAt)
  const pile = entries.filter((e) => e.status === 'wishlist').sort((a, b) => b.updatedAt - a.updatedAt)
  const tab = isMe ? book.profileTab : book.friendTab
  const tabs: [ProfileTab | FriendTab, string, number | undefined][] = isMe
    ? [
        ['games', t('Jeux'), done.length],
        ['diary', t('Journal'), undefined],
        ['reviews', t('Avis'), reviews.length],
        ['stats', t('Stats'), undefined]
      ]
    : [
        ['games', t('Jeux'), done.length],
        ['reviews', t('Avis'), reviews.length],
        ['pile', t('À jouer'), pile.length]
      ]
  const setTab = (next: ProfileTab | FriendTab): void => (isMe ? book.setProfileTab(next as ProfileTab) : book.setFriendTab(next as FriendTab))

  return (
    <div className="ck-scroll">
      <div className="ck-page">
        <div className="ck-profile-head">
          <Face person={person} showOnline={!isMe} className="ck-face-big" />
          <div>
            <h2 className="ck-page-name">{person.name}</h2>
            <div className="ck-counts">
              <span>{richn(done.length, '<b>{n}</b>jeu', '<b>{n}</b>jeux', { b: strong })}</span>
              <span>{richn(reviews.length, '<b>{n}</b>avis', '<b>{n}</b>avis¦plusieurs', { b: strong })}</span>
              {isMe ? (
                <span>{richn(book.okFriends.length, '<b>{n}</b>ami', '<b>{n}</b>amis', { b: strong })}</span>
              ) : (
                <span>{richn(chevet.length, '<b>{n}</b>de chevet', '<b>{n}</b>de chevet¦plusieurs', { b: strong })}</span>
              )}
            </div>
          </div>
          {isMe && (
            <div className="ck-profile-side">
              {state.public && (
                <span className="ck-public-badge" title={t('Tout le monde peut lire ton carnet')}>
                  <Icon name="globe" />
                  {t('Public')}
                </span>
              )}
              <button type="button" className="ck-icon-btn" aria-label={t('Réglages du carnet')} onClick={() => book.openModal({ kind: 'more' })}>
                <Icon name="more" />
              </button>
            </div>
          )}
          {!isMe && status !== 'ok' && (
            <div className="ck-profile-side">
              {status === 'pending' ? (
                <span className="ck-public-badge">{t('Demande envoyée')}</span>
              ) : (
                <button type="button" className="ck-btn-soft" data-first onClick={() => book.askFriend(id)}>
                  <Icon name="plus" />
                  {status === 'request' ? t('Accepter en ami') : t('Ajouter en ami')}
                </button>
              )}
              <button type="button" className="ck-icon-btn" aria-label={t('Masquer {name}', { name: person.name })} title={t('Masquer (tu ne verras plus rien de cette personne)')} onClick={() => book.mute(id, true)}>
                <Icon name="hide" />
              </button>
            </div>
          )}
        </div>

        {!isMe && !friend && (
          <p className="ck-hint">
            {load === 'loading' || load === undefined
              ? t('Lecture de son carnet…')
              : status === 'ok'
                ? t("Son carnet n'est pas encore arrivé : il faut que {name} ait Gamer Room ouverte en même temps que toi, ou que son carnet soit public (et qu'il le partage).", { name: person.name })
                : load === 'offline'
                  ? t('Les relais ne répondent pas : vérifie ta connexion à Internet.')
                  : t("Son carnet n'est pas public (ou n'existe plus).")}
          </p>
        )}
        {friend && <DuoPhrases state={state} friendName={person.name} entries={friend.entries} />}

        {(chevet.length > 0 || isMe) && (
          <>
            <h4 className="ck-section-title">{t('Jeux de chevet')}</h4>
            <div className="ck-chevet">
              {chevet.map((card, index) => (
                <Cover key={card.key} cover={card.cover} name={card.name} onClick={() => book.openCard(card)} first={index === 0} />
              ))}
              {/* (une seule place libre, pas 4 grands cadres vides) */}
              {isMe && chevet.length < MAX_FAVORITES && (
                <button
                  type="button"
                  className="ck-slot"
                  aria-label={t('Choisir un jeu de chevet')}
                  onClick={() => book.openModal({ kind: 'picker', purpose: 'favorite' })}
                  data-first={chevet.length === 0 || undefined}
                >
                  <Icon name="plus" />
                </button>
              )}
              {isMe && chevet.length === 0 && <p className="ck-chevet-hint">{t("Les jeux qui te ressemblent, jusqu'à quatre : tes amis les verront en premier.")}</p>}
            </div>
          </>
        )}

        <div className="ck-tabs">
          {tabs.map(([value, label, count], index) => (
            <button
              key={value}
              type="button"
              className={`ck-tab${tab === value ? ' is-on' : ''}`}
              aria-pressed={tab === value}
              onClick={() => setTab(value)}
              data-first={(index === 0 && chevet.length === 0 && status === 'ok') || undefined}
            >
              {label}
              {count !== undefined && <span className="ck-n">{count}</span>}
            </button>
          ))}
        </div>

        {tab === 'games' && <Grid book={book} cards={done} empty={isMe ? t('Note un jeu (« Noter un jeu », à gauche) : il arrivera ici.') : t('Rien de noté pour l’instant.')} />}
        {tab === 'pile' && <Grid book={book} cards={pile} empty={t('Sa pile est vide.')} />}
        {tab === 'reviews' && <Reviews book={book} owner={id} cards={reviews} />}
        {tab === 'diary' && <Diary book={book} />}
        {tab === 'stats' && <StatsPhrases state={state} />}
      </div>
    </div>
  )
}

/** Des jaquettes en grille, avec la note dessous. */
function Grid({ book, cards, empty }: { book: CarnetBook; cards: CarnetCard[]; empty: string }) {
  if (cards.length === 0) return <p className="ck-hint">{empty}</p>
  return (
    <div className="ck-grid">
      {cards.map((card) => (
        <div className="ck-tile" key={card.key}>
          <Cover cover={card.cover} name={card.name} onClick={() => book.openCard(card)} />
          <div className="ck-under">
            <Stars rating={card.rating} size={14} />
            {card.liked && <Heart size={14} />}
          </div>
        </div>
      ))}
    </div>
  )
}

/** Les avis d'une personne : les siens, avec ce que nos amis en pensent. */
function Reviews({ book, owner, cards }: { book: CarnetBook; owner: string; cards: CarnetCard[] }) {
  const state = book.state!
  const friend = owner === 'me' ? null : book.carnetOf(owner)
  if (cards.length === 0) return <p className="ck-hint">{owner === 'me' ? t('Pas encore d’avis : écris-en un depuis la fiche d’un jeu.') : t('Pas encore d’avis.')}</p>
  return (
    <div className="ck-review-list">
      {cards.map((card) => {
        const reactions = friend ? friend.reactions[card.key] : state.myReactions?.[card.key]
        return (
          <article className="ck-post ck-review-item" key={card.key}>
            <Cover cover={card.cover} name={card.name} onClick={() => book.openCard(card)} />
            <div className="ck-review-text">
              <h3 className="ck-title">{card.name}</h3>
              <div className="ck-rating-line">
                <Stars rating={card.rating} size={22} />
                {card.liked && <Heart size={21} />}
                <span className="ck-time">{when(card.updatedAt)}</span>
              </div>
              <ReviewText text={card.review} spoiler={!!friend && card.spoiler} />
              <ReactSummary book={book} owner={owner} keyId={card.key} list={reactions} />
              {friend ? (
                <ActionRow book={book} owner={friend.id} keyId={card.key} mine={myReaction(reactions)}>
                  <LikeButton book={book} owner={friend.id} keyId={card.key} cheers={friend.cheers[card.key] ?? { count: 0, mine: false }} />
                </ActionRow>
              ) : (
                <div className="ck-actions">
                  <LikeCount count={state.reviewCheers?.[card.key] ?? 0} />
                </div>
              )}
            </div>
          </article>
        )
      })}
    </div>
  )
}

/** Un avis, caché derrière « Spoilers » s'il dévoile des secrets (jusqu'à ce qu'on demande à le lire). */
export function ReviewText({ text, spoiler }: { text: string; spoiler: boolean }) {
  const [revealed, setRevealed] = useState(false)
  if (spoiler && !revealed) {
    return (
      <button type="button" className="ck-spoiler" onClick={() => setRevealed(true)}>
        <p>{text}</p>
        <span>{t('Spoilers · le lire quand même')}</span>
      </button>
    )
  }
  return <p>{text}</p>
}

/** Notre JOURNAL : ce qui s'est passé avec nos jeux, jour après jour, mois par mois. */
function Diary({ book }: { book: CarnetBook }) {
  const state = book.state!
  if (state.diary.length === 0) return <p className="ck-hint">{t('Ton journal se remplit tout seul quand tu notes un jeu, le termines ou publies un clip.')}</p>
  let month = ''
  return (
    <div className="ck-diary">
      {state.diary.map((line) => {
        const date = new Date(line.at)
        const label = monthTitle(date)
        const head = label !== month ? <h4 className="ck-month">{label}</h4> : null
        month = label
        const card = state.mine.find((e) => e.key === line.key)
        // (« Noté » se voit déjà aux étoiles, et « En cours » n'apprend rien : on les tait)
        const what = /^(Noté|En cours)$/.test(line.what) ? '' : diaryText(line.what)
        return (
          <div key={line.id}>
            {head}
            <button
              type="button"
              className="ck-diary-row"
              onClick={() => book.openCard(card ?? { key: line.key, name: line.name, steamAppId: line.steamAppId, cover: line.cover, gameId: null })}
            >
              <span className="ck-day">{date.getDate()}</span>
              <Cover cover={line.cover} name={line.name} />
              <span className="ck-name">{line.name}</span>
              <span>
                <Stars rating={line.rating} size={17} />
                {line.liked && <Heart size={17} />}
              </span>
              <span className="ck-what">{what}</span>
            </button>
          </div>
        )
      })}
    </div>
  )
}
