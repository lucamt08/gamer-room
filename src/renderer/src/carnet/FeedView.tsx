// Le FIL, premier écran du carnet : ce qu'on vient voir en l'ouvrant, parce que ça change à chaque fois.
//  - tout en haut, deux onglets : « Amis » (ce qui suit) et « Tout le monde » (les derniers avis publics des gens qui ne
//    sont pas nos amis, lus sur les relais : PublicBits.tsx, main/carnet/publicReader.ts) ;
//  - en haut, nos AMIS en rangée ; un anneau de la couleur de la palette autour de ceux qui ont du nouveau depuis
//    notre dernière visite (choisir un ami ouvre son carnet) ;
//  - les PUBLICATIONS (Post.tsx), de la plus récente à la plus ancienne ; « Tu es à jour » marque où commence ce
//    qu'on a déjà vu ;
//  - à droite : « Tu en as pensé quoi ? » (les jeux joués ces derniers temps, à noter d'un geste), nos clips pas
//    encore publiés, et nos amis (en ligne, à quoi ils jouent).
// Les carnets des amis arrivent par le réseau des amis (main/carnet/friendCarnets.ts) : ils doivent avoir Gamer
// Room ouverte en même temps que nous au moins une fois depuis leur dernier changement… sauf si leur carnet est public
// (il est alors lu sur les relais, même quand leur PC est éteint).
import { Fragment, useEffect, useRef, useState } from 'react'
import { carnetKey, type CarnetState } from '@shared/carnet'
import { t } from '@shared/i18n'
import type { Game } from '@shared/types'
import type { CarnetBook } from './useCarnetBook'
import { buildFeed, friendHasNews, publicItem } from './feed'
import { PublicInvite } from './PublicBits'
import { openPage } from '../panels/openPage'
import { friendCover } from '../party/friendCover'
import { StarPicker, Stars } from './Stars'
import Cover from './Cover'
import Face from './Face'
import Post from './Post'
import { Icon } from './carnetIcons'
import { coverOf, hoursText, refFromGame, relativeDay } from './carnetView'
import { totalPlaytimeSeconds } from '@shared/playtime'

/** « Tu en as pensé quoi ? » : joués depuis moins de tant de jours, et pas encore notés. */
const RECENT_DAYS = 45
const TO_RATE_MAX = 3

/** Les jeux joués ces derniers temps qu'on n'a pas encore notés (et ceux qu'on vient de noter ici, pour les garder). */
function toRate(games: Game[], state: CarnetState, ratedNow: Map<string, number>): Game[] {
  const byKey = new Map(state.mine.map((e) => [e.key, e]))
  const seen = new Set<string>()
  return games
    .filter((game) => game.lastPlayedAt && Date.now() - Date.parse(game.lastPlayedAt) < RECENT_DAYS * 86_400_000)
    .sort((a, b) => Date.parse(b.lastPlayedAt!) - Date.parse(a.lastPlayedAt!))
    .filter((game) => {
      const key = carnetKey(game.name)
      if (seen.has(key)) return false
      seen.add(key)
      return ratedNow.has(key) || !byKey.get(key)?.rating
    })
    .slice(0, TO_RATE_MAX)
}

/** « Tout le monde » : les derniers avis publics (lus sur les relais quand on ouvre l'onglet). */
function Everyone({ book }: { book: CarnetBook }) {
  const state = book.state!
  const load = book.publicLoad['discover']
  // (revenu sur le Fil avec « Tout le monde » déjà choisi : on relit)
  useEffect(() => {
    if (!load) book.loadDiscover()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const items = (state.publicSeen?.discover ?? []).map((review) => publicItem(review, book.personOf(review.owner).name))
  return (
    <>
      {!state.public && <PublicInvite book={book} />}
      {load === 'loading' && items.length === 0 && <p className="ck-hint">{t('Lecture des avis de tout le monde…')}</p>}
      {load === 'offline' && <p className="ck-hint">{t('Les relais ne répondent pas : vérifie ta connexion à Internet.')}</p>}
      {load === 'done' && items.length === 0 && (
        <div className="ck-empty">
          <p className="ck-empty-title">{t("Personne pour l'instant")}</p>
          <p>{t("Aucun autre joueur n'a encore publié d'avis public. Rends ton carnet public : ce sont tes avis qu'ils verront en premier.")}</p>
        </div>
      )}
      {items.map((item) => (
        <Post key={item.id} book={book} item={item} />
      ))}
    </>
  )
}

export default function FeedView({ book }: { book: CarnetBook }) {
  const state = book.state!
  // « Nouveau » : plus récent que notre visite d'AVANT (on la note tout de suite, mais la limite reste cette fois-ci)
  const seenBefore = useRef(state.feedSeenAt)
  useEffect(() => {
    void window.api.markCarnetFeedSeen()
  }, [])
  /** Les notes données ici (le jeu reste affiché, avec « Écrire un avis »), et celles en cours de choix. */
  const [ratedNow, setRatedNow] = useState(new Map<string, number>())
  const [pending, setPending] = useState(new Map<string, number>())

  const items = buildFeed(state)
  const seen = seenBefore.current
  // (« Tu es à jour » : seulement s'il y a du nouveau au-dessus)
  const firstOld = seen > 0 ? items.findIndex((item) => item.at <= seen) : -1
  const friends = [...book.okFriends].sort(
    (a, b) => Number(friendHasNews(state, b.id, seen)) - Number(friendHasNews(state, a.id, seen)) || Number(b.online) - Number(a.online)
  )
  const rateList = toRate(book.games, state, ratedNow)
  const drafts = book.clips.filter((clip) => clip.draft).slice(0, 3)
  const everyone = book.feedSource === 'everyone'

  return (
    <div className="ck-feed-wrap">
      <div className="ck-scroll">
        <div className="ck-feed-col" data-nav-zone>
          <div className="ck-tabs ck-feed-tabs">
            <button type="button" className={`ck-tab${everyone ? '' : ' is-on'}`} aria-pressed={!everyone} onClick={() => book.setFeedSource('friends')}>
              {t('Amis')}
            </button>
            <button type="button" className={`ck-tab${everyone ? ' is-on' : ''}`} aria-pressed={everyone} onClick={() => book.setFeedSource('everyone')}>
              {t('Tout le monde')}
            </button>
          </div>

          {everyone && <Everyone book={book} />}

          {!everyone && friends.length > 0 && (
            <div className="ck-stories">
              {friends.map((friend, index) => (
                <button
                  key={friend.id}
                  type="button"
                  className={`ck-story${friendHasNews(state, friend.id, seen) ? ' is-new' : ''}`}
                  onClick={() => book.openFriend(friend.id)}
                  data-first={index === 0 || undefined}
                >
                  <span className="ck-ring">
                    <Face person={book.personOf(friend.id)} showOnline />
                  </span>
                  <span>{friend.name}</span>
                </button>
              ))}
            </div>
          )}

          {!everyone && items.length === 0 && (
            <div className="ck-empty">
              {book.okFriends.length === 0 ? (
                <>
                  <p className="ck-empty-title">{t("Pas encore d'amis ici")}</p>
                  <p>
                    {t('Les notes, les avis et les clips de tes amis arriveront ici, et les tiens chez eux. En attendant, regarde ce que pensent les autres joueurs.')}
                  </p>
                  <button type="button" className="ck-btn-soft ck-empty-btn" onClick={() => openPage('friends', { add: true })}>
                    {t('Ajouter un ami')}
                  </button>
                </>
              ) : (
                <>
                  <p className="ck-empty-title">{t("Rien de neuf pour l'instant")}</p>
                  <p>
                    {t('Les notes et les avis de tes amis arriveront ici : tout de suite si leur carnet est public, sinon dès que vous aurez Gamer Room ouverte en même temps.')}
                  </p>
                </>
              )}
              <button type="button" className="ck-btn-soft ck-empty-btn" onClick={() => book.setFeedSource('everyone')}>
                {t('Voir les avis de tout le monde')}
              </button>
            </div>
          )}

          {!everyone && items.map((item, index) => (
            <Fragment key={item.id}>
              {index === firstOld && index > 0 && <div className="ck-caught-up">{t('Tu es à jour')}</div>}
              <Post book={book} item={item} />
            </Fragment>
          ))}
        </div>
      </div>

      <aside className="ck-aside" data-nav-zone>
        {rateList.length > 0 && (
          <section>
            <h4 className="ck-section-title">{t('Tu en as pensé quoi ?')}</h4>
            {rateList.map((game) => {
              const ref = refFromGame(game)
              const done = ratedNow.get(ref.key)
              const entry = state.mine.find((e) => e.key === ref.key)
              const hours = hoursText(Math.round(totalPlaytimeSeconds(game) / 60))
              return (
                <div className="ck-rate-card" key={game.id} data-rate-card={ref.key}>
                  <Cover cover={coverOf(game)} name={game.name} onClick={() => book.openGame(ref)} />
                  <div>
                    <div className="ck-name">{game.name}</div>
                    <div className="ck-sub">
                      {hours ? `${hours} · ` : ''}
                      {t('joué {quand}', { quand: relativeDay(Date.parse(game.lastPlayedAt!)) })}
                    </div>
                    {done ? (
                      <div className="ck-done">
                        <Stars rating={done} size={20} />
                        <button type="button" className="ck-link" onClick={() => book.openModal({ kind: 'compose', game: ref })}>
                          {entry?.review ? t('Ton avis') : t('Écrire un avis')}
                        </button>
                      </div>
                    ) : (
                      <StarPicker
                        value={pending.get(ref.key) ?? null}
                        size={30}
                        label={t('Ta note pour {name}', { name: game.name })}
                        onChange={(rating) => setPending((map) => new Map(map).set(ref.key, rating ?? 0))}
                        onSettle={(rating) => {
                          if (!rating) return
                          book.rateQuick(ref, rating)
                          setRatedNow((map) => new Map(map).set(ref.key, rating))
                          // (la manette reste sur cette carte : sur son « Écrire un avis » tout neuf)
                          book.focusLater(() => book.stageRef.current?.querySelector<HTMLElement>(`[data-rate-card="${CSS.escape(ref.key)}"] .ck-link`) ?? null)
                        }}
                      />
                    )}
                  </div>
                </div>
              )
            })}
          </section>
        )}

        {drafts.length > 0 && (
          <section>
            <h4 className="ck-section-title">{t('Tes nouveaux clips')}</h4>
            <div className="ck-drafts">
              {drafts.map((clip) => (
                <button key={clip.id} type="button" className="ck-clip is-small" onClick={() => book.openClip(clip)} aria-label={t('Voir ton clip de {name}', { name: clip.name })}>
                  {clip.poster ? <img src={clip.poster} alt="" draggable={false} loading="lazy" /> : <span className="ck-clip-empty" />}
                  <span className="ck-play">
                    <Icon name="play" />
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {book.okFriends.length > 0 && (
          <section>
            <h4 className="ck-section-title">{t('Amis')}</h4>
            {book.okFriends.map((friend) => {
              const playing = friendCover(friend, book.games)
              return (
                <button key={friend.id} type="button" className="ck-friend-line" onClick={() => book.openFriend(friend.id)}>
                  <Face person={book.personOf(friend.id)} showOnline />
                  <span className="ck-name">{friend.name}</span>
                  {friend.playing && (
                    <span className="ck-playing" title={t('Joue à {playing}', { playing: friend.playing })}>
                      {playing ? <Cover cover={playing} name={friend.playing} /> : <span className="ck-playing-name">{friend.playing}</span>}
                    </span>
                  )}
                </button>
              )
            })}
          </section>
        )}
      </aside>
    </div>
  )
}
