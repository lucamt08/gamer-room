// Le LECTEUR du menu en jeu : en haut ce qui joue, en dessous les playlists par famille ; on entre dans une playlist pour
// voir tous ses morceaux ; « En écoute » montre ce qui passe ensuite. Le même dans les deux menus :
//  - « Un seul trait » : il sort de la ligne « Musique » dans un panneau de verre, et LE trait devient la barre du morceau ;
//  - « Le volet » : il sort du bouton « Musique » et prend la place d'une page. Pas de verre à lui.
//
// En option, il passe en PLEIN ÉCRAN (full/Full.tsx) : le même, avec de la place. C'est aussi la page « Musique » du hub, où il est
// tout de suite en grand (PlayerBox.tsx).
//
// Ce fichier : ce qu'on peut y faire, et ce qui est montré. Le mouvement : movement.ts (c'est le menu qui donne le rythme : il
// appelle `frame` à chaque image, une fois ses propres choses posées, car le lecteur part de là où elles sont). Où on en est :
// where.ts. Les touches : keys.ts. Les mesures : geometry.ts et places.ts. Les pièces : Song.tsx (ce qui joue), Shelves.tsx (les
// familles), ListHead.tsx et TrackList.tsx (une playlist ouverte), UpNext.tsx (« Ensuite »), Search.tsx (la recherche),
// Corner.tsx (les petits mots), Seek.tsx (avancer dans le morceau).
import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject, type ReactElement, type WheelEvent } from 'react'
import { createPortal } from 'react-dom'
import type { MusicPlaylist } from '@shared/types'
import { t } from '@shared/i18n'
import ControlHints from '../../components/ControlHints'
import type { NavAction } from '../../input/actions'
import { useMenuData } from '../data/menuData'
import { isRadio } from '../data/useRadio'
import { useShelves } from '../data/useShelves'
import { useTracks } from '../data/useTracks'
import { clamp } from '../motion'
import { Picture } from '../parts'
import { Back, Corner, serviceWord, type Word } from './Corner'
import { Full } from './full/Full'
import { hintsInFull, moveInFull } from './full/keys'
import { artwork, GLASS, LEFT, type Geometry, type Key } from './geometry'
import { hintsInSmall, moveInSmall, type PlayerTools } from './keys'
import { ListHead } from './ListHead'
import { movePlayer, newMove, newParts, type Cradle, type PlayerState } from './movement'
import { useQueue } from './queue'
import { Search } from './Search'
import { Seek } from './Seek'
import { coverPixels, Shelves } from './Shelves'
import { keysFor, Song } from './Song'
import { TrackList } from './TrackList'
import { UpNext } from './UpNext'
import { START, type Place, type Where } from './where'

export interface PlayerHandle {
  frame: (dt: number, cradle: Cradle) => PlayerState
  open: () => void
  /** Où en est le morceau (0 à 1), et si on est en train de tirer sa barre. */
  part: () => number
  pulled: () => boolean
  act: (action: NavAction, key?: string) => boolean | void
  wheel: (event: WheelEvent) => void
}

interface Props {
  handle: MutableRefObject<PlayerHandle | null>
  /** On est dedans. */
  open: boolean
  /** « Un seul trait » : dans son verre, et ce qui joue reste sur la ligne quand il est fermé. */
  glass: boolean
  /** « Le volet » : la hauteur de sa place, et si la page montrée est (encore) la sienne. */
  height?: number
  mine?: boolean
  byMouse: MutableRefObject<boolean>
  onOpen: () => void
  onClose: () => void
  /** « Le volet » : la page d'avant, ou d'après. */
  onHop?: (step: 1 | -1) => void
  /** Posé dans une page du hub (PlayerBox.tsx) : tout de suite en grand. « Plein écran » donne alors tout l'écran à sa boîte. */
  box?: { large: boolean; change: () => void }
}

/** La même touche répétée (on la garde enfoncée) : elle ne fait pas sortir de la liste sans le vouloir. */
const REPEAT_MS = 400
/** En plein écran, on s'arrête sur une playlist : ses morceaux se montrent au bout de ce temps. */
const REST_MS = 280

export function Player(props: Props): ReactElement {
  const { handle, open, glass, height, mine = true, byMouse, onOpen, onClose, onHop, box } = props
  const g: Geometry = glass ? GLASS : height ? { ...LEFT, height } : LEFT
  const { music, sound } = useMenuData()
  const { track } = music
  const queue = useQueue(track)
  const shelves = useShelves(music.service)
  const keys = keysFor(music)
  const [where, setWhere] = useState<Where>(START)
  const go = (next: Partial<Where>): void => setWhere((old) => ({ ...old, ...next }))
  const some = shelves.length > 0
  const playlist = shelves[where.place.shelf]?.playlists[where.place.col] ?? null
  /** La playlist dont on montre les morceaux : celle qui est ouverte ; en plein écran, déjà celle sur laquelle on s'arrête. */
  const [rested, setRested] = useState<MusicPlaylist | null>(null)
  // (ce qui joue passe en grand : l'aperçu des morceaux s'efface avec le reste, il ne se vide pas d'un coup)
  const passing = where.big && (where.screen === 'home' || (where.screen === 'now' && where.before === 'home'))
  useEffect(() => {
    if (!passing) return setRested(where.big ? where.list : null)
    const timer = setTimeout(() => setRested(playlist), REST_MS)
    return () => clearTimeout(timer)
  }, [passing, where.big, where.list, playlist])
  const asked = passing ? rested : where.list
  // (une radio n'a pas de morceaux à montrer)
  const shown = !music.apple || isRadio(asked?.uri) ? null : asked
  const tracks = useTracks(shown, where.screen !== 'home' && !passing)
  /** La ligne qui joue, dans cette playlist. */
  const playing = ((): number => {
    if (!shown || !track?.title) return -1
    const same = track.itemId ? tracks.list.findIndex((one) => one.id === track.itemId) : -1
    if (same >= 0 || track.contextUri !== shown.uri) return track.contextUri && track.contextUri !== shown.uri ? -1 : same
    return tracks.list.findIndex((one) => one.title === track.title && one.artist === track.artist)
  })()

  // (les playlists ne sont dessinées qu'une fois le menu ouvert : son arrivée reste légère)
  const [awake, setAwake] = useState(open)
  if (open && !awake) setAwake(true)
  useEffect(() => {
    const timer = setTimeout(() => setAwake(true), 700)
    return () => clearTimeout(timer)
  }, [])
  // (le plein écran se prépare une fois le lecteur ouvert et posé)
  const [ample, setAmple] = useState(false)
  /** Tout l'écran du menu : le plein écran et les légendes y sont posés. */
  const [place, setPlace] = useState<HTMLElement | null>(null)
  useEffect(() => setPlace(root.current?.closest<HTMLElement>('.gm') ?? null), [])
  if (where.big && !ample) setAmple(true)
  useEffect(() => {
    if (!open || ample) return
    const timer = setTimeout(() => setAmple(true), 1_100)
    return () => clearTimeout(timer)
  }, [open, ample])

  const [parts] = useState(newParts)
  const { root, shelf, list, search, full } = parts
  const [move] = useState(newMove)
  const dragged = useRef<number | null>(null)

  // ----- Se déplacer -----
  /** Jusqu'où les familles défilent. */
  const most = Math.max(0, g.tall + g.air + shelves.length * g.block + 1.3 - g.height)
  /** Amène une pochette bien en vue ; `null` : on est sur les commandes, le haut se déplie. */
  const reveal = (place: Place | null, instant = false): void => {
    const to = !place || place.shelf === 0 ? 0 : clamp(g.tall - g.flat + place.shelf * g.block, 0, most)
    if (instant) move.scroll.jump(to)
    else move.scroll.to(to).speed = 10
    if (place) shelf.current?.reveal(place, instant)
  }
  const playKey = Math.max(0, keys.indexOf('play'))
  const toTransport = (more: Partial<Where> = {}): void => {
    go({ zone: 'transport', at: playKey, ...more })
    if ((more.screen ?? where.screen) === 'home') reveal(null)
  }
  const toCards = (): void => {
    if (shelves.length === 0) return
    go({ zone: 'cards', screen: 'home' })
    reveal(where.place)
  }
  const choose = (place: Place): void => {
    go({ zone: 'cards', place })
    reveal(place)
  }
  /** Où est sa pochette : une playlist trouvée par la recherche est souvent déjà dans une rangée (c'est elle qui s'ouvre, pas une deuxième). */
  const placeOf = (one: MusicPlaylist): Place | null => {
    if (shelves[where.place.shelf]?.playlists[where.place.col]?.uri === one.uri) return where.place
    for (let shelf = 0; shelf < shelves.length; shelf++) {
      const col = shelves[shelf].playlists.findIndex((other) => other.uri === one.uri)
      if (col >= 0) return { shelf, col }
    }
    return null
  }
  const openList = (one: MusicPlaylist, from: Place | null): void => {
    if (!music.apple || isRadio(one.uri)) return music.play(one)
    const place = from ?? placeOf(one)
    if (one.uri !== where.list?.uri) {
      list.current?.scroll.jump(0)
      if (where.screen !== 'home') full.current?.list.current?.scroll.jump(0)
    }
    move.landing = true
    go({ screen: 'list', before: 'home', list: one, from, zone: 'rows', row: 0, search: false, ...(place ? { place } : {}) })
  }
  const toNow = (): void => go({ screen: 'now', before: where.screen === 'list' ? 'list' : 'home', zone: 'transport', at: playKey, search: false })
  /** Dans une page du hub : de tout l'écran, on revient d'abord à la page ; puis on la quitte. */
  const quit = (): void => (box?.large ? box.change() : onClose())
  const goBack = (): void => {
    if (where.search) return go({ search: false })
    if (where.screen === 'now') {
      // (en grand, « Retour » ramène d'où l'on vient : sur la pochette de ce qui joue)
      if (where.big && (some || where.before === 'list')) return go({ screen: where.before, zone: 'head' })
      if (where.before === 'list') return go({ screen: 'list', zone: 'rows' })
      if (some) return toCards()
      return box ? quit() : where.big ? resize(false) : go({ screen: 'home', zone: 'transport' })
    }
    if (where.screen === 'list') return some ? toCards() : go({ screen: 'home', zone: 'transport', at: playKey })
    if (box) return quit()
    if (where.big) return resize(false)
    onClose()
  }
  /** Du petit lecteur au plein écran, et retour : au même endroit. */
  const resize = (big: boolean): void => {
    if (box) return box.change()
    if (big === where.big || !open || !(some || track)) return
    const { screen } = where
    move.asNow = screen === 'now'
    move.halo = !glass && screen === 'home' && where.zone === 'cards' && !byMouse.current ? 1 : 0
    if (screen === 'list' && ready && !big) list.current?.follow(where.row, true)
    if (screen === 'now') go({ big, zone: 'transport', at: playKey })
    else if (screen === 'list') go({ big, zone: ready ? 'rows' : 'acts', at: 0 })
    else if (some && where.zone === 'cards') {
      // (en repartant, les morceaux qu'il montrait s'effacent avec lui)
      go({ big, zone: 'cards', ...(big ? {} : { list: rested, from: null }) })
      reveal(where.place, true)
    } else {
      go({ big, zone: 'transport', at: playKey, ...(big ? {} : { list: rested, from: null }) })
      reveal(null, true)
    }
  }

  // La musique joue : il s'ouvre sur « Pause », pour l'arrêter d'un seul geste. Sinon sur les playlists, haut déplié : la première
  useLayoutEffect(() => {
    if (!open) return
    const col = track?.contextUri ? (shelves[0]?.playlists.findIndex((one) => one.uri === track.contextUri) ?? -1) : -1
    const place = { shelf: 0, col: Math.max(0, col) }
    setWhere({ ...START, big: !!box, place, zone: shelves.length > 0 && !track ? 'cards' : 'transport', at: playKey })
    move.list.jump(0)
    move.now.jump(0)
    move.big.jump(box ? 1 : 0)
    reveal(place, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  // (les playlists arrivent après lui : le choix y va)
  useEffect(() => {
    if (open && some && !track && where.screen === 'home' && where.zone === 'transport') go({ zone: 'cards' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [some])

  // Les morceaux arrivent : on se pose sur celui qui joue, déjà en vue
  const ready = tracks.list.length > 0
  useLayoutEffect(() => {
    if (!move.landing || !ready || where.screen !== 'list') return
    move.landing = false
    const row = Math.max(0, playing)
    go({ row })
    list.current?.follow(row, true)
    // (en plein écran, on en voyait déjà le début : elle y va en glissant, sauf si c'est très loin)
    full.current?.list.current?.follow(row, row > 40)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, where.list?.uri, where.screen])

  // ----- Écouter -----
  const listen = (one: MusicPlaylist, mixed: boolean): void => {
    if (!music.apple || isRadio(one.uri)) return music.play(one)
    const known = one.uri === shown?.uri ? tracks.list : []
    music.playFrom(one.uri, known, mixed ? Math.floor(Math.random() * Math.max(known.length, one.count ?? 1)) : 0, mixed)
  }
  const press = (key: Key): void => {
    if (key === 'like') return music.like()
    if (key !== 'play') return music.press(key)
    // (rien n'a encore joué : « Lecture » lance la playlist choisie, au lieu de ne rien faire)
    if (!track && music.apple && playlist) return listen(playlist, false)
    music.press('playPause')
  }
  const pick = (row: number): void => {
    if (!shown) return
    if (row !== playing) {
      go({ zone: 'rows', row })
      return music.playFrom(shown.uri, tracks.list, row, null)
    }
    if (track?.playing && !where.big) toNow()
    else music.press('playPause')
  }
  const hop = (index: number): void => {
    toTransport()
    music.hop(index + 1)
  }

  // ----- Les petits mots du coin -----
  const wordsOf = (big: boolean): Word[] => [
    ...(music.apple ? [{ id: 'search', label: t('Rechercher'), icon: 'search', go: () => go({ search: true }) } as const] : []),
    serviceWord(),
    // (rien ne joue, et rien à écouter : le plein écran serait vide)
    ...(some || track ? [big && box?.large !== false ? ({ id: 'full', label: t('Réduire'), icon: 'less', go: () => resize(false) } as const) : ({ id: 'full', label: t('Plein écran'), icon: 'full', go: () => resize(true) } as const)] : [])
  ]
  const words = wordsOf(false)
  const chosenWord = where.zone === 'corner' && !where.search ? where.at : -1

  // ----- Les touches -----
  const tools: PlayerTools = {
    where, go, music, sound, shelves, playlist, keys, playing,
    words: wordsOf(true),
    rows: tracks.list.length,
    waiting: queue.list.some((one) => one.rank > queue.at),
    choose, toCards, openList, toNow, goBack, listen, pick, hop, press
  }
  const act = (action: NavAction, key?: string): boolean | void => {
    const time = performance.now()
    const repeated = move.last.action === action && time - move.last.at < REPEAT_MS
    move.last = { action, at: time }
    if (where.search) return (where.big ? full.current?.search : search)?.current?.act(action, key)
    switch (action) {
      case 'letter':
        return key === 'f' ? resize(!where.big) : false
      case 'menu':
        return resize(!where.big)
      case 'back':
        if (where.screen === 'now' && where.zone === 'corner') return toTransport()
        return goBack()
      case 'cover':
        return music.press('playPause')
      case 'pagePrev':
        return music.press('previous')
      case 'pageNext':
        return music.press('next')
      case 'search':
        return music.apple ? go({ search: true }) : undefined
      case 'edit':
        if (where.screen === 'now') return music.press('shuffle')
        if (where.screen === 'list') return where.list ? listen(where.list, true) : undefined
        return playlist && (where.zone === 'cards' || where.zone === 'acts') ? listen(playlist, false) : undefined
      case 'prevLibrary':
      case 'nextLibrary':
        // (dans « Le volet », ces boutons passent d'une page à l'autre, comme partout dans ce menu)
        if (onHop && (!where.big || box)) return onHop(action === 'nextLibrary' ? 1 : -1)
    }
    if (where.big) return moveInFull(action, repeated, tools, full.current)
    const across = (other: number): number => shelf.current?.across(where.place, other) ?? 0
    const ahead = Math.min(g.queue.count, queue.list.filter((one) => one.rank > queue.at).length)
    return moveInSmall(action, repeated, { ...tools, words }, { toTransport, across, leave: glass ? null : onClose, ahead, list: list.current })
  }

  const wheel = (event: WheelEvent): void => {
    if (where.search || !open) return
    if (where.big) return full.current?.wheel(event)
    if (where.screen === 'list') return list.current?.wheel(event)
    if (where.screen !== 'home') return
    const d = Math.abs(event.deltaY) < 40 ? event.deltaY / 6 : Math.sign(event.deltaY) * Math.max(1, Math.abs(event.deltaY) / 120) * 13
    const fold = Math.min(g.tall - g.flat, most)
    const to = clamp(move.scroll.target + d, 0, most)
    // (le haut est déplié ou replié : il ne s'arrête jamais entre les deux)
    move.scroll.to(to > 0 && to < fold ? (d > 0 ? fold : 0) : to).speed = 11
  }

  // ----- Chaque image -----
  const frame = (dt: number, cradle: Cradle): PlayerState =>
    movePlayer(dt, cradle, { g, glass, open, mine, where, place, mouse: byMouse.current, apple: music.apple, timed: music.progress() !== null, parts, move })
  handle.current = { frame, act, wheel, open: onOpen, part: () => parts.song.current?.part() ?? 0, pulled: () => dragged.current !== null }

  // ----- Les légendes de la manette -----
  const hints = where.search
    ? ((where.big ? full.current?.search : search)?.current?.hints ?? [])
    : where.big
      ? hintsInFull(tools)
      : hintsInSmall(tools, !!onHop)

  const cover = artwork(where.list?.image, coverPixels(g))
  const opened = where.list
  return (
    <div ref={root} className={`mp ${glass ? 'is-glass' : 'is-left'}${where.zone === 'head' ? ' on-head' : ''}`} data-role="on">
      <div ref={parts.panel} className="mp-panel" onClick={(event) => event.stopPropagation()}>
        {glass && (
          <>
            <i ref={parts.photo} className="mp-photo" />
            <div className="mp-tint">{track?.image && <Picture src={artwork(track.image, 60) ?? ''} />}</div>
          </>
        )}
        <div ref={parts.low} className="mp-low" style={{ width: `${g.box}cqh`, height: `${g.height}cqh` }}>
          {awake && (
            <>
              <Shelves
                handle={shelf}
                g={g}
                glass={glass}
                shelves={shelves}
                chosen={where.zone === 'cards' && where.screen === 'home' ? where.place : null}
                playing={track?.contextUri ?? null}
                onChoose={(at) => go({ zone: 'cards', place: at })}
                onOpen={(at) => {
                  const one = shelves[at.shelf]?.playlists[at.col]
                  if (one) openList(one, at)
                }}
                onGrab={{
                  start: () => (move.grabbed = move.scroll.value),
                  move: (distance) => void (move.scroll.to(clamp(move.grabbed - distance, -4, most + 4)).speed = 40),
                  drop: (speed) => void (move.scroll.to(clamp(move.scroll.value - speed * 0.34, 0, most)).speed = 5.5)
                }}
              />
              {shelves.length === 0 && (
                <p ref={parts.nothing} className="mp-say">
                  {music.connected ? t('Un instant…') : t('Choisis ton service de musique : tes playlists seront ici.')}
                </p>
              )}
              <TrackList
                handle={list}
                // (dans son verre, un peu plus large que ses mots : la ligne choisie dépasse des deux côtés)
                place={{ x: glass ? 1.6 : g.edge, y: g.flat, w: g.width - (glass ? 2.4 : 0.8), h: g.height - g.flat, header: g.header }}
                id={opened?.uri ?? ''}
                tracks={tracks.list}
                chosen={where.zone === 'rows' && where.screen === 'list' ? where.row : -1}
                playing={playing}
                still={!track?.playing}
                onRow={(row) => go({ zone: 'rows', row })}
                onPick={pick}
                footer={tracks.problem ?? (opened && !tracks.done ? t('Un instant…') : null)}
                header={
                  <ListHead
                    parts={parts}
                    glass={glass}
                    one={opened}
                    cover={cover}
                    tracks={tracks}
                    words={words}
                    word={where.screen === 'list' ? chosenWord : -1}
                    button={where.zone === 'acts' ? where.at : -1}
                    onBack={goBack}
                    onListen={listen}
                  />
                }
              />
              <UpNext handle={parts.next} g={g} queue={queue} chosen={where.zone === 'queue' ? where.at : -1} onChoose={(at) => go({ zone: 'queue', at })} onPick={hop} />
              {/* (elle n'arrive pas ? rien ne vole, plutôt qu'une image cassée) */}
              {cover && <img ref={parts.fly} className="mp-fly" src={cover} alt="" draggable={false} onError={(event) => (event.currentTarget.style.visibility = 'hidden')} onLoad={(event) => (event.currentTarget.style.visibility = '')} />}
              <button ref={parts.hit} type="button" tabIndex={-1} className={`mp-hit${where.zone === 'head' ? ' is-on' : ''}`} aria-label={t('En écoute')} onClick={toNow} />
            </>
          )}
        </div>
      </div>
      <Song
        handle={parts.song}
        queue={queue}
        keys={keys}
        focus={!open || where.search ? null : where.zone === 'transport' ? (keys[where.at] ?? null) : where.zone === 'volume' ? 'volume' : null}
        onLine={glass}
        dragged={dragged}
        onCover={() => (!open ? onOpen() : where.screen === 'now' ? goBack() : toNow())}
        onKey={press}
      />
      {!glass && (
        <div ref={parts.bar} className="mp-bar">
          <i />
          <i />
        </div>
      )}
      <Seek ref={parts.seek} dragged={dragged} onSeek={music.seek} />
      <div ref={parts.over} className="mp-over">
        <Back ref={parts.back} onBack={goBack} />
        <Back ref={parts.less} small onBack={goBack} />
        <Corner ref={parts.corner} words={words} chosen={where.screen !== 'list' ? chosenWord : -1} />
      </div>
      <Search handle={search} open={where.search && open && !where.big} onClose={() => go({ search: false })} onOpenList={(one) => openList(one, null)} />
      {place && ample && createPortal(<Full handle={full} tools={tools} tracks={tracks} shown={shown?.uri ?? null} queue={queue} dragged={dragged} />, place)}
      {place && open && createPortal(<ControlHints hints={hints} />, place)}
    </div>
  )
}
