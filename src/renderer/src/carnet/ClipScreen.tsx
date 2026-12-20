// Un CLIP en grand, dans le carnet : la vidéo joue toute seule, en boucle ; dessous, de qui il est, de quel jeu, ses
// quelques mots, et ce qu'on peut en faire. Haut / bas passent au clip voisin, comme on fait défiler des vidéos sur
// un téléphone (useCarnetBook.ts : stepClip).
//  - notre clip pas encore publié : « Publier » (avec quelques mots si on veut) ;
//  - notre clip publié : ses « J'aime » et réactions, changer les quelques mots, le retirer du carnet ;
//  - le clip d'un ami : « J'aime », réagir, mettre le jeu dans notre pile. Sa vidéo reste sur SON PC (trop lourde
//    pour les messages des amis) : on en voit l'image.
import { useState } from 'react'
import { MAX_CAPTION, postCheerKey } from '@shared/carnet'
import type { CarnetBook } from './useCarnetBook'
import { clipCheers, type ClipItem } from './feed'
import Face from './Face'
import ClipPlayer from './ClipPlayer'
import { ActButton, ActionRow, LikeButton, LikeCount, ReactSummary, myReaction } from './Reactions'
import { clipLength, when } from './carnetView'

export default function ClipScreen({ book, clip }: { book: CarnetBook; clip: ClipItem }) {
  const state = book.state!
  const [caption, setCaption] = useState(clip.caption)
  const mine = !clip.owner
  const cheers = clipCheers(state, clip)
  const key = postCheerKey(clip.id)
  const index = book.clips.indexOf(clip)
  const inMyCarnet = state.mine.find((entry) => entry.key === clip.key)
  const person = clip.owner ? book.personOf(clip.owner.id) : book.me
  const reactions = clip.owner ? clip.owner.reactions[key] : state.myReactions?.[key]

  return (
    <div className="ck-clip-view">
      <div className="ck-clip-stage">
        {clip.video ? (
          <ClipPlayer video={clip.video} poster={clip.poster} />
        ) : clip.poster ? (
          <img className="ck-clip-still" src={clip.poster} alt="" draggable={false} />
        ) : (
          <p className="ck-hint">L'image de ce clip n'est pas arrivée.</p>
        )}
      </div>

      <div className="ck-clip-bar">
        <Face person={person} />
        <div className="ck-clip-text">
          {mine ? (
            <input
              type="text"
              className="ck-caption-input"
              value={caption}
              maxLength={MAX_CAPTION}
              placeholder="Quelques mots sur ce clip (si tu veux)…"
              aria-label="Quelques mots sur ce clip"
              data-vk-label="Quelques mots sur ce clip"
              spellCheck={false}
              onChange={(event) => setCaption(event.target.value)}
              // (clip déjà publié : les mots s'enregistrent quand on quitte le champ, comme le reste du carnet)
              onBlur={() => !clip.draft && caption.trim() !== clip.caption && book.captionClip(clip.id, caption)}
            />
          ) : (
            clip.caption && <div className="ck-cap">{clip.caption}</div>
          )}
          <div className="ck-muted">
            {person.name} · {clip.name} · {when(clip.at)} · {clipLength(clip.seconds)}
            {clip.draft ? ' · pas encore publié' : ''}
            {book.clips.length > 1 ? ` · ${index + 1} sur ${book.clips.length}` : ''}
          </div>
          <ReactSummary book={book} owner={clip.owner?.id ?? 'me'} keyId={key} list={reactions} />
        </div>

        {clip.owner ? (
          <ActionRow book={book} owner={clip.owner.id} keyId={key} mine={myReaction(reactions)}>
            <LikeButton book={book} owner={clip.owner.id} keyId={key} cheers={cheers} />
            {!inMyCarnet && (
              <ActButton icon="pile" label="À jouer" onClick={(button) => book.togglePile(clip, button)} />
            )}
          </ActionRow>
        ) : (
          <div className="ck-actions">
            {clip.draft ? (
              <button type="button" className="ck-btn-main" data-first onClick={() => book.publishClip(clip.id, caption)}>
                Publier
              </button>
            ) : (
              <>
                <LikeCount count={cheers.count} />
                <ActButton icon="hide" label="Retirer du carnet" onClick={() => book.unpublishClip(clip.id)} />
              </>
            )}
            <ActButton
              icon="trash"
              label="Effacer le clip"
              onClick={() => {
                book.deleteClip(clip.id)
                book.back()
              }}
            />
          </div>
        )}
      </div>

      {!clip.video && clip.owner && (
        <p className="ck-hint ck-clip-note">
          Pour l'instant, la vidéo reste sur le PC de {clip.owner.name} : entre amis, on voit l'image du clip et ses quelques mots.
        </p>
      )}
    </div>
  )
}
