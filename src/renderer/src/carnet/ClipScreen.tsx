// Un CLIP en grand, dans le carnet : la vidéo joue toute seule, en boucle ; à côté, de qui il est, de quel jeu,
// ses quelques mots, et ce qu'on peut en faire. Haut / bas passent au clip voisin, comme on fait défiler des
// vidéos sur un téléphone (c'est pages/CarnetPage.tsx et CarnetPanel.tsx qui le font : useCarnetBook.stepClip).
//  - notre clip pas encore publié : « Publier dans mon carnet » (avec quelques mots si on veut) ;
//  - notre clip publié : combien d'amis l'ont aimé, changer les quelques mots, le retirer du carnet ;
//  - le clip d'un ami : « J'aime », mettre le jeu dans notre pile. Sa vidéo reste sur SON PC (trop lourde pour les
//    messages des amis) : on en voit l'image.
import { useState } from 'react'
import type { CarnetState } from '@shared/carnet'
import { MAX_CAPTION } from '@shared/carnet'
import type { CarnetBook } from './useCarnetBook'
import { clipCheers, type ClipItem } from './feed'
import { Avatar, Heart } from './Stars'
import ClipPlayer from './ClipPlayer'
import { clipLength, plural, relativeTime } from './carnetView'

interface Props {
  book: CarnetBook
  clip: ClipItem
  state: CarnetState
}

export default function ClipScreen({ book, clip, state }: Props) {
  const [caption, setCaption] = useState(clip.caption)
  const mine = !clip.owner
  const cheers = clipCheers(state, clip)
  const index = book.clips.indexOf(clip)
  const inMyCarnet = state.mine.some((entry) => entry.key === clip.key)
  const who = clip.owner?.name ?? book.myName

  return (
    <div className="cn-clip-view">
      <div className="cn-clip-stage">
        {clip.video ? (
          <ClipPlayer video={clip.video} poster={clip.poster} />
        ) : clip.poster ? (
          <img className="cn-clip-still" src={clip.poster} alt="" draggable={false} />
        ) : (
          <p className="cn-hint">L'image de ce clip n'est pas arrivée.</p>
        )}
      </div>

      <div className="cn-clip-side">
        <p className="cn-clip-who">
          <Avatar name={who} size={30} />
          <strong>{who}</strong>
          <span className="cn-when">{relativeTime(clip.at)}</span>
        </p>
        <h3 className="cn-clip-game">{clip.name}</h3>
        <p className="cn-clip-meta">
          {clipLength(clip.seconds)}
          {clip.draft ? ' · pas encore publié' : ''}
          {book.clips.length > 1 ? ` · clip ${index + 1} sur ${book.clips.length}` : ''}
        </p>

        {mine ? (
          <input
            type="text"
            className="cn-clip-caption-input"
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
          clip.caption && <p className="cn-clip-caption">{clip.caption}</p>
        )}

        <div className="cn-clip-actions">
          {mine && clip.draft && (
            <button type="button" className="cn-clip-publish" onClick={() => book.publishClip(clip.id, caption)}>
              Publier dans mon carnet
            </button>
          )}
          {mine && !clip.draft && (
            <p className="cn-clip-liked">
              <Heart filled={cheers.count > 0} size={16} />
              {cheers.count > 0 ? `Aimé par ${plural(cheers.count, 'ami')}` : "Pas encore de « J'aime »"}
            </p>
          )}
          {!mine && (
            <button type="button" className={`cn-cheer${cheers.mine ? ' is-on' : ''}`} aria-pressed={cheers.mine} onClick={() => book.cheerClip(clip)}>
              <Heart filled={cheers.mine} size={15} />
              J'aime{cheers.count ? ` · ${cheers.count}` : ''}
            </button>
          )}
          {!mine && !inMyCarnet && (
            <button
              type="button"
              className="cn-cheer"
              onClick={() => book.addToPile({ ...emptyCard(clip), cover: clip.cover, gameId: null })}
            >
              + À jouer
            </button>
          )}
          {mine && !clip.draft && (
            <button type="button" className="cn-cheer" onClick={() => book.unpublishClip(clip.id)}>
              Retirer du carnet
            </button>
          )}
          {mine && (
            <button
              type="button"
              className="cn-cheer"
              onClick={() => {
                book.deleteClip(clip.id)
                void book.back()
              }}
            >
              Effacer le clip
            </button>
          )}
        </div>

        {!clip.video && clip.owner && (
          <p className="cn-hint">
            Pour l'instant, la vidéo reste sur le PC de {clip.owner.name} : entre amis, on voit l'image du clip et ses quelques mots.
          </p>
        )}
      </div>
    </div>
  )
}

/** Une fiche vide pour ce jeu (de quoi le mettre dans notre pile « À jouer »). */
function emptyCard(clip: ClipItem) {
  return {
    key: clip.key,
    name: clip.name,
    steamAppId: clip.steamAppId,
    rating: null,
    liked: false,
    status: null,
    moods: [],
    review: '',
    spoiler: false,
    playtimeMinutes: null,
    createdAt: 0,
    updatedAt: 0
  }
}
