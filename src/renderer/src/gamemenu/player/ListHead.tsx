// Le LECTEUR du menu en jeu : le haut d'une playlist ouverte. Sa pochette, son nom, ce qu'elle contient, la phrase d'Apple Music
// sur elle, et ses deux boutons (« Écouter », « Aléatoire »). Il défile avec ses morceaux : c'est le début de leur liste
// (TrackList.tsx). Sa pochette arrive en volant depuis sa rangée : movement.ts.
import { useLayoutEffect, useRef, type ReactElement } from 'react'
import type { MusicPlaylist } from '@shared/types'
import { t } from '@shared/i18n'
import Cover from '../../floors/Picture'
import { factsOf, type Tracks } from '../data/useTracks'
import { Icon } from '../icons'
import { Back, Corner, type Word } from './Corner'
import { glued, stage } from './geometry'
import type { Parts } from './movement'

interface Props {
  parts: Parts
  glass: boolean
  one: MusicPlaylist | null
  /** Sa pochette, déjà à la bonne taille. */
  cover: string | null
  tracks: Tracks
  words: Word[]
  /** Le petit mot choisi, le bouton choisi (-1 : aucun). */
  word: number
  button: number
  onBack: () => void
  onListen: (one: MusicPlaylist, mixed: boolean) => void
}

export function ListHead({ parts, glass, one, cover, tracks, words, word, button, onBack, onListen }: Props): ReactElement {
  const { head, headBack, headCorner, headCover, headWords } = parts
  const about = useRef<HTMLParagraphElement>(null)

  // La phrase d'Apple sur la playlist prend les lignes qui restent sous son nom (jamais une ligne coupée en deux)
  useLayoutEffect(() => {
    const node = about.current
    const box = headWords.current
    if (!node || !box) return
    node.style.display = 'none'
    const others = [...box.children].filter((part): part is HTMLElement => part !== node && part instanceof HTMLElement)
    const used = others.reduce((sum, part) => {
      const { marginTop, marginBottom } = getComputedStyle(part)
      // (les boutons sont poussés tout en bas : leur marge est la place qui reste)
      return sum + part.offsetHeight + (part.classList.contains('mp-acts') ? 0 : parseFloat(marginTop) + parseFloat(marginBottom))
    }, 0)
    const lines = Math.floor((box.clientHeight - used - stage.unit) / parseFloat(getComputedStyle(node).lineHeight))
    if (lines < 1 || !one?.about) return
    node.style.display = ''
    node.style.webkitLineClamp = String(lines)
  }, [headWords, one, tracks.done, glass])

  return (
    <div ref={head} className="mp-head">
      <Back ref={headBack} onBack={onBack} />
      <Corner ref={headCorner} words={words} chosen={word} />
      {/* (cliquer sur sa pochette la range : toutes les autres reviennent) */}
      <span ref={headCover} className="mp-head-cover is-back" role="button" title={t('Revenir aux playlists')} aria-label={t('Revenir aux playlists')} onClick={(event) => { event.stopPropagation(); onBack() }}>
        <i className="mp-sign">
          <Icon name="left" />
        </i>
        <Cover
          src={cover}
          className=""
          instead={
            <i className="mp-blank">
              <Icon name="music" />
            </i>
          }
        />
      </span>
      <div ref={headWords} className="mp-head-words">
        <h2 className={(one?.name.length ?? 0) > (glass ? 22 : 15) ? 'is-long' : ''}>{glued(one?.name)}</h2>
        <p className="mp-facts">{factsOf(tracks)}</p>
        <p ref={about} className="mp-about">
          {one?.about}
        </p>
        <div className="mp-acts">
          {[false, true].map((mixed, i) => (
            <button
              key={i}
              type="button"
              tabIndex={-1}
              className={`${i === 0 ? 'is-main' : ''}${button === i ? ' is-on' : ''}`}
              onClick={(event) => {
                event.stopPropagation()
                if (one) onListen(one, mixed)
              }}
            >
              <Icon name={mixed ? 'shuffle' : 'play'} />
              {mixed ? t('Aléatoire¦écouter une playlist mélangée') : t('Écouter')}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
