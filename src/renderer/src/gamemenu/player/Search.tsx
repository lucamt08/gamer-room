// Le LECTEUR du menu en jeu : la RECHERCHE. Elle s'écrit à la place du lecteur, qui s'efface d'abord : le trait vient sous le
// champ (c'est la ligne sur laquelle on écrit), les morceaux trouvés en dessous, puis quelques pochettes (playlists, albums).
// Les mêmes réponses que la recherche du Lecteur du hub (components/useMusicSearch.ts) : tout le catalogue d'Apple Music.
// À la manette, on écrit avec le clavier virtuel, comme partout dans Gamer Room.
import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject, type ReactElement } from 'react'
import type { MusicPlaylist, MusicSearchItem } from '@shared/types'
import { t } from '@shared/i18n'
import type { ControlHint } from '../../components/ControlHints'
import { MIN_SEARCH_LENGTH, useMusicSearch } from '../../components/useMusicSearch'
import Cover from '../../floors/Picture'
import type { NavAction } from '../../input/actions'
import { getInputMode } from '../../input/inputMode'
import { keyboardTarget, onKeyboardChange, openVirtualKeyboard } from '../../input/virtualKeyboard'
import { useMenuData } from '../data/menuData'
import { Icon } from '../icons'
import { clamp, ease } from '../motion'
import { artwork, put, see, size, stage, widthOf, type Bar } from './geometry'
import { hasMoved } from './pointer'
import { ROW, TrackWords } from './TrackList'

export interface SearchHandle {
  /** `shown` : de combien elle est là. Renvoie la ligne sur laquelle on écrit (LE trait y vient). */
  frame: (dt: number, shown: number, place: { x: number; y: number; width: number; height: number }) => Bar
  act: (action: NavAction, key?: string) => boolean | void
  hints: ControlHint[]
}

interface Props {
  handle: MutableRefObject<SearchHandle | null>
  open: boolean
  onClose: () => void
  /** Une playlist ou un album trouvé : on l'ouvre, avec tous ses morceaux. */
  onOpenList: (playlist: MusicPlaylist) => void
}

/** Le champ, puis l'écart avec ce qu'on trouve ; les pochettes, côte à côte. */
const FIELD = 8.6
const CARDS = 4
const CARD_GAP = 1.8

export function Search({ handle, open, onClose, onOpenList }: Props): ReactElement {
  const { music } = useMenuData()
  const [query, setQuery] = useState('')
  const { result, resultFor, loading, error } = useMusicSearch(query, open)
  const [zone, setZone] = useState<'field' | 'tracks' | 'cards'>('field')
  const [at, setAt] = useState(0)
  /** Combien de morceaux tiennent (dans « Le volet », la place est comptée). */
  const [room, setRoom] = useState(8)
  const root = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const ghost = useRef<HTMLSpanElement>(null)

  const written = query.trim().length >= MIN_SEARCH_LENGTH
  const tracks = written ? (result?.songs ?? []).slice(0, room) : []
  const cards = written ? mostly(result?.playlists ?? [], result?.albums ?? []) : []

  // Elle s'ouvre : le champ est vide, et on peut écrire tout de suite
  useLayoutEffect(() => {
    if (!open) return input.current?.blur()
    setQuery('')
    setZone('field')
    setAt(0)
    if (!input.current) return
    // (un champ caché ne peut pas prendre la main : il est là tout de suite, à peine visible)
    see(root.current, 0.005, true)
    if (getInputMode() === 'pad') openVirtualKeyboard(input.current)
    else input.current.focus({ preventScroll: true })
  }, [open])

  const toField = (): void => {
    setZone('field')
    input.current?.focus({ preventScroll: true })
  }
  const to = (zoned: 'tracks' | 'cards', index: number): void => {
    // (dans le champ, les flèches et Entrée restent au champ)
    input.current?.blur()
    setZone(zoned)
    setAt(index)
  }
  const toFirst = (): void => (tracks.length > 0 ? to('tracks', 0) : cards.length > 0 ? to('cards', 0) : toField())

  // Le clavier de la manette vient d'être fermé : on va droit à ce qui a été trouvé
  const first = useRef(toFirst)
  first.current = toFirst
  /** Le clavier de la manette est ouvert (il a ses propres légendes : les nôtres s'effacent). */
  const [writing, setWriting] = useState(false)
  const wrote = useRef(false)
  useEffect(
    () =>
      onKeyboardChange(() => {
        const now = keyboardTarget() !== null && keyboardTarget() === input.current
        if (wrote.current && !now) first.current()
        wrote.current = now
        setWriting(now)
      }),
    []
  )
  // (d'autres résultats arrivent : le choix reste sur quelque chose)
  useEffect(() => {
    if (zone === 'field') return
    const many = zone === 'tracks' ? tracks.length : cards.length
    if (many === 0) toField()
    else if (at >= many) setAt(many - 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracks.length, cards.length])

  const pick = (item: MusicSearchItem | undefined): void => {
    if (!item) return
    if (item.kind === 'song') {
      const songs = result?.songs ?? []
      music.playFound(item, songs.slice(songs.indexOf(item) + 1))
      return onClose()
    }
    onOpenList({ uri: item.id, name: item.title, image: item.image, count: null, about: null })
  }
  const act = (action: NavAction, key?: string): boolean | void => {
    if (action === 'back') return onClose()
    // Une lettre tapée hors du champ (certaines ont un rôle ailleurs dans Gamer Room : ici, on écrit)
    if (key?.length === 1) {
      setQuery((old) => old + key)
      return toField()
    }
    if (action === 'cover') return music.press('playPause')
    if (zone === 'field') {
      if (action === 'down') return toFirst()
      if (action === 'confirm' && input.current) return openVirtualKeyboard(input.current)
      return
    }
    if (action === 'confirm') return pick(zone === 'tracks' ? tracks[at] : cards[at])
    if (zone === 'tracks') {
      if (action === 'up') return at === 0 ? toField() : setAt(at - 1)
      if (action === 'down') return at < tracks.length - 1 ? setAt(at + 1) : cards.length > 0 ? to('cards', 0) : undefined
      return
    }
    if (action === 'left') setAt(Math.max(0, at - 1))
    if (action === 'right') setAt(Math.min(cards.length - 1, at + 1))
    if (action === 'up') return tracks.length > 0 ? to('tracks', tracks.length - 1) : toField()
  }

  handle.current = {
    act,
    hints: writing
      ? []
      : [
          { pad: 'face-down', label: zone === 'field' ? t('Écrire') : zone === 'tracks' ? t('Écouter') : t('Ouvrir') },
          { pad: 'face-left', label: music.track?.playing ? t('Pause') : t('Lecture') },
          { pad: 'face-right', label: t('Fermer') }
        ],
    frame: (_dt, shown, { x, y, width, height }) => {
      const e = ease(0.46, 1, shown)
      // (dès qu'elle est ouverte, les lettres vont au champ, même s'il n'est pas encore arrivé à l'écran : aucune n'est perdue)
      see(root.current, open ? Math.max(e, 0.005) : e, open)
      if (open || e > 0) {
        put(root.current, x, y + (1 - e) * 3)
        size(root.current, width)
        const side = (width - (CARDS - 1) * CARD_GAP) / CARDS
        const fits = Math.max(3, Math.floor((height - FIELD - 2.4 - side - 4.4) / ROW))
        if (fits !== room) setRoom(fits)
      }
      return { left: x, lit: query ? Math.min(x + width, x + 4.4 + widthOf(ghost.current)) : x, end: x + width, y: y + 5.7 }
    }
  }

  const nothing = !written || tracks.length + cards.length > 0 ? null : (error ?? (loading || resultFor !== query.trim() ? t('Un instant…') : t('Rien trouvé pour « {resultFor} »', { resultFor })))
  return (
    <div
      ref={root}
      className="mp-search"
      onClick={(event) => event.stopPropagation()}
      onPointerMove={(event) => {
        const node = hasMoved(event) ? (event.target as HTMLElement).closest<HTMLElement>('[data-found]') : null
        if (!node) return
        const [kind, index] = [node.dataset.found as 'tracks' | 'cards', Number(node.dataset.at)]
        if (kind !== zone) setZone(kind)
        if (index !== at) setAt(index)
      }}
    >
      <div className="mp-field">
        <Icon name="search" />
        <input
          ref={input}
          type="text"
          value={query}
          placeholder={t('Un titre, un artiste…')}
          data-vk-label={t('Rechercher une musique')}
          aria-label={t('Rechercher une musique')}
          autoComplete="off"
          spellCheck={false}
          tabIndex={-1}
          onChange={(event) => {
            setQuery(event.target.value)
            setZone('field')
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            pick(tracks[0] ?? cards[0])
          }}
        />
        <span ref={ghost} className="mp-ghost">
          {query}
        </span>
        <button type="button" tabIndex={-1} className="mp-word mp-shut" onClick={onClose}>
          {t('Fermer')}
        </button>
      </div>
      {nothing && <p className="mp-say">{nothing}</p>}
      <div className="mp-found">
        {tracks.map((one, i) => (
          <div key={one.id} className={`mp-track${zone === 'tracks' && at === i ? ' is-on' : ''}${one.id === music.track?.itemId ? ' is-now' : ''}`} data-found="tracks" data-at={i} onClick={() => pick(one)}>
            <TrackWords track={{ id: one.id, title: one.title, artist: one.subtitle, image: one.image, durationMs: one.durationMs ?? 0 }} />
          </div>
        ))}
      </div>
      <div className="mp-found-cards">
        {cards.map((one, i) => {
          const image = artwork(one.image, clamp(Math.ceil((12 * stage.unit * window.devicePixelRatio) / 60) * 60, 120, 600))
          return (
            <button key={one.id} type="button" tabIndex={-1} className={`mp-card${zone === 'cards' && at === i ? ' is-on' : ''}`} data-found="cards" data-at={i} onClick={() => pick(one)}>
              <Cover
                src={image}
                className=""
                instead={
                  <i className="mp-blank">
                    <Icon name="music" />
                  </i>
                }
              />
              <span>{one.title}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Quatre pochettes : deux playlists et deux albums, ou plus de l'un quand il manque de l'autre. */
function mostly(playlists: MusicSearchItem[], albums: MusicSearchItem[]): MusicSearchItem[] {
  const lists = playlists.slice(0, Math.max(2, CARDS - albums.length))
  return [...lists, ...albums.slice(0, CARDS - lists.length)].slice(0, CARDS)
}
