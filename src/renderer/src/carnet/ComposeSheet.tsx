// « TON AVIS » : le calque où l'on écrit sur un jeu, comme on écrit un message sur un réseau social. Tout ce qui sert
// est là, sans chercher : la note et le coup de cœur en grand, la zone de texte (A dessus à la manette : le clavier
// virtuel), puis en petit dessous « Où tu en es », les humeurs, « Spoilers ? » et « Publier ».
// La fiche est la même que celle de la page du jeu (useCarnetBook.ts : draftFor / edit) ; elle s'enregistre en
// refermant le calque, ou tout de suite avec « Publier ».
import { useState } from 'react'
import { MAX_REVIEW, MOODS, moodLabel, statusLabel } from '@shared/carnet'
import { t } from '@shared/i18n'
import type { CarnetBook } from './useCarnetBook'
import type { CarnetGameRef } from './carnetView'
import { Icon } from './carnetIcons'
import { StarPicker } from './Stars'
import Cover from './Cover'
import { carnetSounds } from './carnetSounds'
import { heartFx } from './fx'

/** Au plus tant d'humeurs par jeu. */
const MAX_MOODS = 6

export default function ComposeSheet({ book, game }: { book: CarnetBook; game: CarnetGameRef }) {
  const draft = book.draftFor(game)
  const [moodsOpen, setMoodsOpen] = useState(false)
  const toggleMood = (id: string): void => {
    if (draft.moods.includes(id)) book.edit(game, { moods: draft.moods.filter((m) => m !== id) })
    else if (draft.moods.length < MAX_MOODS) book.edit(game, { moods: [...draft.moods, id] })
  }

  return (
    <div className="ck-sheet" role="dialog" aria-label={t('Ton avis sur {name}', { name: game.name })}>
      <div className="ck-sheet-head">
        <Cover cover={game.cover} name={game.name} />
        <div>
          <h2>{game.name}</h2>
          <div className="ck-sub">{t('Ton avis')}</div>
        </div>
        <button type="button" className="ck-icon-btn ck-close" aria-label={t('Fermer')} onClick={() => book.closeModal()}>
          <Icon name="close" />
        </button>
      </div>

      <div className="ck-compose-rate">
        <StarPicker value={draft.rating} size={48} first onChange={(rating) => book.edit(game, { rating })} />
        <button
          type="button"
          className={`ck-heart-btn${draft.liked ? ' is-on' : ''}`}
          aria-pressed={draft.liked}
          aria-label={t('Coup de cœur')}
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
      </div>

      <textarea
        className="ck-write-area"
        value={draft.review}
        maxLength={MAX_REVIEW}
        tabIndex={0}
        data-vk-label={t('Ton avis sur {name}', { name: game.name })}
        placeholder={t("Qu'est-ce que tu en as pensé ?")}
        onChange={(event) => book.edit(game, { review: event.target.value })}
      />

      {moodsOpen && (
        <div className="ck-mood-pick">
          {MOODS.map((mood) => {
            const on = draft.moods.includes(mood.id)
            return (
              <button
                key={mood.id}
                type="button"
                className={`ck-chip${on ? ' is-on' : ''}`}
                aria-pressed={on}
                disabled={!on && draft.moods.length >= MAX_MOODS}
                onClick={() => toggleMood(mood.id)}
              >
                {mood.label}
              </button>
            )
          })}
        </div>
      )}

      <div className="ck-compose-options">
        <button type="button" className="ck-opt" onClick={() => book.openModal({ kind: 'status', game })}>
          {draft.status ? statusLabel(draft.status) : t('Où tu en es')}
          <Icon name="down" />
        </button>
        <button type="button" className={`ck-opt${draft.moods.length ? ' is-on' : ''}`} aria-expanded={moodsOpen} onClick={() => setMoodsOpen(!moodsOpen)}>
          <Icon name="moods" />
          {draft.moods.length ? draft.moods.map(moodLabel).join(', ') : t('Humeurs')}
        </button>
        <button
          type="button"
          className={`ck-opt${draft.spoiler ? ' is-on' : ''}`}
          aria-pressed={draft.spoiler}
          title={t("Ton avis reste caché chez tes amis tant qu'ils ne demandent pas à le lire")}
          onClick={() => book.edit(game, { spoiler: !draft.spoiler })}
        >
          <Icon name="eye" />
          {draft.spoiler ? t('Contient des spoilers') : t('Spoilers ?')}
        </button>
        <button type="button" className="ck-btn-main" onClick={() => book.publish(game)}>
          {t('Publier')}
        </button>
      </div>
      {draft.review.length > MAX_REVIEW - 100 && (
        <p className="ck-count">
          {draft.review.length} / {MAX_REVIEW}
        </p>
      )}
    </div>
  )
}
