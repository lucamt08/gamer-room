// « Mon avis » : la fiche d'un jeu dans le carnet. On y choisit sa note (étoiles, demi-étoiles comprises), un coup de
// cœur, où on en est (à jouer, en cours, terminé…), des humeurs, et on écrit son avis (au clavier virtuel à la
// manette : A sur la zone de texte). Ce qu'en pensent nos amis est en dessous.
//
// Pas de bouton « Enregistrer » : la fiche s'enregistre toute seule quand on la quitte (B, la flèche, « OK »), comme
// les Paramètres (docs/decisions/0038-…). Sinon, un B de trop à la manette aurait effacé un avis tout juste écrit.
// Une fiche vidée de tout (ni note, ni cœur, ni avis…) est retirée du carnet.
import { useEffect, useRef, useState } from 'react'
import {
  MAX_FAVORITES,
  MAX_REVIEW,
  MOODS,
  STATUSES,
  isEmptyEntry,
  ratingNumber,
  starsText,
  type CarnetEntryInput,
  type CarnetState,
  type CarnetStatus
} from '@shared/carnet'
import { applyCarnetState } from './useCarnet'
import { Avatar, GameCover, Heart, StarPicker, Stars } from './Stars'
import { hoursText, relativeDay, type CarnetGameRef } from './carnetView'

interface Props {
  game: CarnetGameRef
  state: CarnetState
  /** Revenir en arrière (la fiche s'enregistre toute seule en partant). */
  onBack: () => void
  /** Petit message une fois enregistré (« Hades est dans ton carnet ★★★★ »). */
  onSaved: (text: string) => void
}

interface Draft {
  rating: number | null
  liked: boolean
  status: CarnetStatus | null
  moods: string[]
  review: string
  spoiler: boolean
}

/** Au plus tant d'humeurs par jeu. */
const MAX_MOODS = 6

export default function EntryEditor({ game, state, onBack, onSaved }: Props) {
  const existing = state.mine.find((entry) => entry.key === game.key)
  const [draft, setDraft] = useState<Draft>(() => ({
    rating: existing?.rating ?? null,
    liked: existing?.liked ?? false,
    status: existing?.status ?? null,
    moods: existing?.moods ?? [],
    review: existing?.review ?? '',
    spoiler: existing?.spoiler ?? false
  }))
  const [favoriteMessage, setFavoriteMessage] = useState('')
  // (la dernière version, pour l'enregistrement au départ : l'effet de fermeture ne voit que le 1er rendu)
  const dirty = useRef(false)
  const latest = useRef({ draft, existing, game, onSaved })
  latest.current = { draft, existing, game, onSaved }

  const update = (patch: Partial<Draft>): void => {
    dirty.current = true
    setDraft((current) => ({ ...current, ...patch }))
  }

  /** Ce qu'on envoie au main pour enregistrer la fiche. */
  const input = (): CarnetEntryInput => {
    const { draft: d, existing: before, game: g } = latest.current
    // Le temps de jeu retenu est celui du moment où on a noté ou écrit l'avis
    const opinionChanged = !before || before.rating !== d.rating || before.review !== d.review.trim()
    return {
      key: g.key,
      name: g.name,
      steamAppId: g.steamAppId,
      ...d,
      review: d.review.trim(),
      playtimeMinutes: opinionChanged ? g.playtimeMinutes : before.playtimeMinutes
    }
  }

  const save = async (): Promise<void> => {
    dirty.current = false
    const { draft: d, existing: before, game: g, onSaved: saved } = latest.current
    applyCarnetState(await window.api.saveCarnetEntry(input()))
    if (isEmptyEntry(d)) {
      if (before) saved(`${g.name} n'est plus dans ton carnet.`)
    } else {
      saved(`${g.name} est dans ton carnet${d.rating ? ` ${starsText(d.rating)}` : ''}.`)
    }
  }

  // On quitte la fiche (B, flèche retour, fenêtre fermée) : elle s'enregistre si on y a touché
  useEffect(
    () => () => {
      if (dirty.current) void save()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  const remove = async (): Promise<void> => {
    dirty.current = false
    applyCarnetState(await window.api.removeCarnetEntry(game.key))
    onSaved(`${game.name} n'est plus dans ton carnet.`)
    onBack()
  }

  const isFavorite = state.favorites.includes(game.key)
  const toggleFavorite = async (): Promise<void> => {
    // (un jeu de chevet doit être dans le carnet : on enregistre d'abord la fiche)
    if (dirty.current || !existing) await save()
    const result = await window.api.toggleCarnetFavorite(game.key)
    applyCarnetState(result.state)
    setFavoriteMessage(result.ok ? '' : `Tes ${MAX_FAVORITES} jeux de chevet sont déjà choisis : retires-en un d'abord.`)
  }

  const toggleMood = (id: string): void => {
    if (draft.moods.includes(id)) update({ moods: draft.moods.filter((m) => m !== id) })
    else if (draft.moods.length < MAX_MOODS) update({ moods: [...draft.moods, id] })
  }

  // Ce qu'en pensent nos amis
  const friendOpinions = state.friends
    .map((friend) => ({ friend, entry: friend.entries.find((e) => e.key === game.key) }))
    .filter((o): o is { friend: (typeof state.friends)[number]; entry: NonNullable<typeof o.entry> } => !!o.entry)

  const empty = isEmptyEntry(draft)

  return (
    <div className="cn-editor">
      <aside className="cn-editor-side">
        <GameCover cover={game.cover} name={game.name} className="cn-editor-cover" />
        {game.playtimeMinutes ? <p className="cn-side-line">{hoursText(game.playtimeMinutes)} de jeu</p> : null}
        {existing && <p className="cn-side-line">Ajouté à ton carnet {relativeDay(existing.createdAt)}</p>}
        {existing?.playtimeMinutes && existing.rating ? (
          <p className="cn-side-line">Noté après {hoursText(existing.playtimeMinutes)}</p>
        ) : null}
      </aside>

      <div className="cn-editor-main">
        <h3 className="cn-editor-title">{game.name}</h3>

        <div className="cn-rate-row">
          <StarPicker value={draft.rating} onChange={(rating) => update({ rating })} />
          <span className="cn-rate-value">{draft.rating ? `${ratingNumber(draft.rating)} / 5` : 'Pas encore noté'}</span>
          <button
            className={`cn-like${draft.liked ? ' is-on' : ''}`}
            aria-pressed={draft.liked}
            onClick={() => update({ liked: !draft.liked })}
          >
            <Heart filled={draft.liked} size={22} />
            Coup de cœur
          </button>
        </div>

        <p className="cn-label">Où j'en suis</p>
        <div className="cn-chips">
          {STATUSES.map((status) => (
            <button
              key={status.id}
              className={`cn-chip cn-status-${status.id}${draft.status === status.id ? ' is-on' : ''}`}
              aria-pressed={draft.status === status.id}
              onClick={() => update({ status: draft.status === status.id ? null : status.id })}
            >
              {status.label}
            </button>
          ))}
        </div>

        <p className="cn-label">
          Humeurs <span className="cn-label-hint">jusqu'à {MAX_MOODS}</span>
        </p>
        <div className="cn-chips">
          {MOODS.map((mood) => {
            const on = draft.moods.includes(mood.id)
            return (
              <button
                key={mood.id}
                className={`cn-chip cn-mood${on ? ' is-on' : ''}`}
                aria-pressed={on}
                disabled={!on && draft.moods.length >= MAX_MOODS}
                onClick={() => toggleMood(mood.id)}
              >
                {mood.label}
              </button>
            )
          })}
        </div>

        <label className="cn-review">
          <span className="cn-label">Mon avis</span>
          <textarea
            tabIndex={0}
            value={draft.review}
            maxLength={MAX_REVIEW}
            rows={4}
            data-vk-label={`Mon avis sur ${game.name}`}
            placeholder="Ce que tu en as pensé, en quelques mots…"
            onChange={(e) => update({ review: e.target.value })}
          />
          <span className="cn-review-count">
            {draft.review.length} / {MAX_REVIEW}
          </span>
        </label>
        <label className="checkbox cn-spoiler">
          <input type="checkbox" checked={draft.spoiler} onChange={(e) => update({ spoiler: e.target.checked })} />
          Mon avis dévoile des secrets : il est caché chez mes amis tant qu'ils ne demandent pas à le lire
        </label>

        <div className="cn-editor-actions">
          <button className="btn btn-primary" onClick={onBack}>
            OK
          </button>
          <button className="btn" disabled={empty && !isFavorite} onClick={() => void toggleFavorite()}>
            {isFavorite ? 'Retirer de mes jeux de chevet' : 'Mettre dans mes jeux de chevet'}
          </button>
          {existing && (
            <button className="btn btn-danger" onClick={() => void remove()}>
              Retirer du carnet
            </button>
          )}
        </div>
        {favoriteMessage && <p className="cn-warning">{favoriteMessage}</p>}
        <p className="cn-autosave">Tout est gardé automatiquement en quittant la fiche.</p>

        {friendOpinions.length > 0 && (
          <section className="cn-friend-opinions">
            <p className="cn-label">Ce qu'en pensent tes amis</p>
            {friendOpinions.map(({ friend, entry }) => (
              <div className="cn-opinion" key={friend.id} tabIndex={0}>
                <Avatar name={friend.name} size={30} />
                <div className="cn-opinion-text">
                  <span className="cn-opinion-head">
                    <strong>{friend.name}</strong>
                    <Stars rating={entry.rating} size={13} />
                    {entry.liked && <Heart filled size={13} />}
                  </span>
                  {entry.review && <span className="cn-opinion-review">{entry.spoiler ? 'Avis avec des secrets : lis-le dans l’onglet Amis.' : entry.review}</span>}
                </div>
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  )
}
