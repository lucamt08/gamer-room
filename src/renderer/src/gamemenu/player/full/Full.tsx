// Le LECTEUR en PLEIN ÉCRAN : une option (« Plein écran » dans le petit lecteur, ou le bouton ☰). Les mêmes choses qu'en petit,
// avec de la place : les playlists sur une rangée (Fan.tsx), les morceaux de celle qu'on regarde à droite, ce qui joue tout en
// bas, et « En écoute » en grand. Rien n'y est à part : on en est au même endroit dans les deux tailles (../where.ts).
//
// On passe de l'une à l'autre sans jamais rien voir en double : la pochette de la playlist (ou, dans « En écoute », tout ce qui
// joue) et la barre du morceau PARTENT de leur place dans le petit lecteur, qui s'efface.
// C'est Player.tsx qui donne le rythme (`frame`) ; les touches : keys.ts ; les mesures : measures.ts.
import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject, type ReactElement } from 'react'
import { t } from '@shared/i18n'
import { factsOf, type Tracks } from '../../data/useTracks'
import { ease, mix, setStyle, Spring } from '../../motion'
import { Swap } from '../../parts'
import { Back } from '../Corner'
import { artwork, glued, mixBar, put, see, size, widthOf, type Bar, type Stand } from '../geometry'
import type { Queue } from '../queue'
import { Search, type SearchHandle } from '../Search'
import { Seek } from '../Seek'
import { Song, type SongHandle } from '../Song'
import { TrackList, type TrackListHandle } from '../TrackList'
import { Backdrop, type BackdropHandle } from './Backdrop'
import { Fan, fanPixels, type FanHandle, type Origin } from './Fan'
import type { PlayerTools } from '../keys'
import { BIG, FLOOR, HIGH, lateIn, mixStand, pageBar, pageLayout, pageStand } from './measures'
import { Words } from './Words'

/** Ce que le petit lecteur montre au moment où on l'agrandit (ou où on y revient). */
export interface Small {
  /** La pochette de la playlist choisie, ou ouverte (null : on ne la voit pas). */
  card: Origin | null
  /** « En écoute » : tout ce qui joue part de là (null : dans les autres pages, il s'efface). */
  stand: Stand | null
  /** Où il commence, sur l'écran. */
  x: number
  bar: Bar
}

export interface FullHandle {
  /** `big` : du petit (0) au plein écran (1) ; `p` : une playlist est ouverte ; `q` : « En écoute » ; `pads` : à la manette. */
  frame: (dt: number, at: { menu: number; big: number; p: number; q: number; searching: number; pads: number; small: Small }) => void
  list: MutableRefObject<TrackListHandle | null>
  search: MutableRefObject<SearchHandle | null>
}

interface Props {
  handle: MutableRefObject<FullHandle | null>
  tools: PlayerTools
  /** Les morceaux de la playlist montrée (`shown` : son adresse). En passant de l'une à l'autre, ils attendent qu'on s'arrête. */
  tracks: Tracks
  shown: string | null
  queue: Queue
  dragged: MutableRefObject<number | null>
}

export function Full({ handle, tools, tracks, shown, queue, dragged }: Props): ReactElement {
  const { where, go, music, shelves, playlist, keys } = tools
  const { track } = music
  const { zone, screen } = where
  const at = pageLayout()
  const listed = screen === 'list' || (screen === 'now' && where.before === 'list')
  /** La playlist qu'on regarde : celle de la rangée, ou celle qu'on a ouverte. */
  const subject = listed ? where.list : playlist
  const following = queue.list.find((one) => one.rank === queue.at + 1)
  const from = track?.contextUri ? [where.list, ...shelves.flatMap((one) => one.playlists)].find((one) => one?.uri === track.contextUri) : undefined

  const root = useRef<HTMLDivElement>(null)
  const families = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLButtonElement>(null)
  const corner = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLDivElement>(null)
  const hit = useRef<HTMLButtonElement>(null)
  const label = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const seek = useRef<HTMLDivElement>(null)
  const nothing = useRef<HTMLParagraphElement>(null)
  const backdrop = useRef<BackdropHandle | null>(null)
  const fan = useRef<FanHandle | null>(null)
  const list = useRef<TrackListHandle | null>(null)
  const song = useRef<SongHandle | null>(null)
  const search = useRef<SearchHandle | null>(null)
  const [move] = useState(() => ({
    /** On voit les morceaux de la playlist montrée (0 : on vient d'en choisir une autre). */
    rows: new Spring(0, 14),
    /** Le nom de ce qui joue : sa hauteur change avec sa longueur, la petite ligne du dessus suit. */
    title: new Spring(8.4, 12)
  }))

  // On agrandit une playlist ouverte : ses morceaux sont au même endroit. On en ressort : ils reviennent au début
  useLayoutEffect(() => {
    if (!listed) list.current?.scroll.to(0)
    else if (where.big) list.current?.follow(where.row, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [where.big, listed])
  // (une autre playlist : elle commence en haut)
  useLayoutEffect(() => {
    list.current?.scroll.jump(0)
  }, [shown])
  // (sa pochette est demandée en grand d'avance : quand on agrandit, elle est déjà là)
  const picture = artwork(subject?.image, fanPixels())
  useEffect(() => {
    if (!picture) return
    const timer = setTimeout(() => void (new Image().src = picture), 300)
    return () => clearTimeout(timer)
  }, [picture])

  handle.current = {
    list,
    search,
    frame: (dt, { menu, big, p, q, searching, pads, small }) => {
      const live = big > 0.6 && menu > 0.6
      root.current?.classList.toggle('is-off', !live)
      if (!see(root.current, big > 0.002 ? menu : 0, live)) return void backdrop.current?.frame(0, 0)
      const at = pageLayout()
      const { margin, width, now } = at
      const calm = 1 - ease(0, 0.5, searching)
      /** La page arrive ; ce qui y est écrit un peu après, et ça s'efface un peu avant (jamais des mots posés sur le jeu). */
      const come = ease(0.22, 0.86, big)
      const here = ease(0.5, 0.92, big) * calm
      const flight = ease(0, 1, big)
      const down = ease(0.3, 1, p)
      const gone = ease(0, 0.42, q)
      const late = lateIn(q)
      /** Ce qui joue, tout en bas, n'arrive qu'une fois la barre passée : elle n'en barre jamais les mots. */
      const landed = ease(0.86, 1, big) * calm
      /** Ce qui est écrit autour du titre arrive avec lui (on agrandit « En écoute » : une fois la pochette passée). */
      const around = small.stand ? ease(0.7, 1, big) * calm : here
      backdrop.current?.frame(ease(0, 0.62, big), mix(0.5, 0.62, down * (1 - q)))

      // --- Les playlists, le nom de celle qu'on regarde, ses morceaux ---
      fan.current?.frame(dt, { alpha: come * calm, p, gone: Math.max(ease(0.02, 0.26, q), 1 - calm), big, from: small.card })
      put(head.current, margin - gone * 4, 0)
      see(head.current, (1 - gone) * ease(0.66, 0.94, big) * calm, false)
      const rows = move.rows.to(shown !== null && shown === subject?.uri ? 1 : 0).step(dt)
      list.current?.frame(dt, mix(0.62, 1, down) * rows * (1 - gone) * here, { cut: (1 - down) * at.cut, x: gone * 5, live: rows > 0.5 && gone < 0.3 })
      put(nothing.current, margin, FLOOR - BIG)
      see(nothing.current, here * (1 - gone))

      // --- Tout en haut ---
      const top = here
      put(families.current, margin, HIGH)
      see(families.current, top * (1 - ease(0, 0.4, p)) * (1 - gone))
      put(back.current, margin - 0.7, HIGH)
      see(back.current, top * Math.max(ease(0.5, 1, p), late))
      put(corner.current, width - margin - widthOf(corner.current), HIGH)
      see(corner.current, top)

      // --- Ce qui joue, et la barre du morceau ---
      const part = song.current?.part() ?? 0
      const stand = pageStand(at, keys, { q, text: calm, mouse: 1 - pads })
      song.current?.frame(dt, {
        x: 0,
        reach: 0,
        on: true,
        alpha: small.stand ? 1 : landed,
        stand: small.stand && flight < 1 ? mixStand(small.stand, stand, big, small.x) : stand
      })
      put(hit.current, margin - 1, 91.4)
      see(hit.current, q < 0.1 ? landed : 0)
      const timed = music.progress() !== null
      let rule = pageBar(at, part, q)
      if (flight < 1) {
        // (elle descend d'abord, et ne s'allonge qu'ensuite : les mots du menu, à gauche, ont eu le temps de s'effacer)
        const before = { left: small.bar.left + small.x, lit: small.bar.lit + small.x, end: small.bar.end + small.x, y: small.bar.y }
        rule = { ...mixBar(before, rule, ease(0.34, 1, big)), y: mix(before.y, rule.y, flight) }
      }
      const field = search.current?.frame(dt, searching, at.search)
      if (field) rule = mixBar(rule, field, ease(0, 1, searching))
      if (see(bar.current, timed ? 1 : searching, false)) {
        put(bar.current, rule.left, rule.y)
        size(bar.current, rule.end - rule.left)
        setStyle(bar.current, '--lit', `${Math.max(0, rule.lit - rule.left).toFixed(2)}cqh`)
      }
      setStyle(seek.current, 'display', music.apple && timed && !where.search && big > 0.9 ? 'block' : 'none')
      put(seek.current, rule.left, rule.y - 1.7)
      size(seek.current, Math.max(1, rule.end - rule.left))

      // --- « En écoute » : d'où ça vient, et ce qui suit ---
      const rise = (1 - late) * 1.2
      const title = move.title.to(song.current?.size() ?? 8.4).step(dt)
      put(label.current, now.text + 0.3, now.title - title * 1.08 - 4 + rise)
      see(label.current, track ? late * around : 0)
      put(next.current, now.text, now.next + rise)
      see(next.current, following ? late * around : 0)
    }
  }

  return (
    <div ref={root} className="mp mf" data-role="on" onClick={(event) => event.stopPropagation()}>
      <Backdrop handle={backdrop} image={screen === 'now' ? (track?.image ?? null) : (subject?.image ?? null)} />
      <Fan
        handle={fan}
        shelves={shelves}
        chosen={where.place}
        guest={listed && where.list && where.list.uri !== playlist?.uri ? where.list : null}
        still={screen !== 'home'}
        playing={track?.contextUri ?? null}
        onChoose={tools.choose}
        onOpen={(place) => {
          const one = shelves[place.shelf]?.playlists[place.col]
          if (one) tools.openList(one, place)
        }}
      />
      {shelves.length === 0 && (
        <p ref={nothing} className="mp-say">
          {music.connected ? t('Un instant…') : t('Relie Spotify ou Apple Music dans le Lecteur du hub. Tes playlists seront ici.')}
        </p>
      )}
      <div ref={head} className="mf-head" style={{ width: `${at.head}cqh`, height: `${FLOOR - BIG - 4.2}cqh` }}>
        {subject && (
          <>
            <Swap id={subject.uri}>
              <Title text={subject.name} />
              {subject.about && <p className="mf-about">{subject.about}</p>}
              <p className="mf-facts">{shown === subject.uri ? factsOf(tracks) : ''}</p>
            </Swap>
            <Words
              className="mf-acts"
              chosen={zone === 'acts' ? where.at : -1}
              words={[
                { id: 'listen', label: t('Écouter'), icon: 'play', go: () => tools.listen(subject, false) },
                { id: 'mix', label: t('Aléatoire¦écouter une playlist mélangée'), go: () => tools.listen(subject, true) }
              ]}
            />
          </>
        )}
      </div>
      <TrackList
        handle={list}
        place={at.list}
        id={shown ?? ''}
        tracks={tracks.list}
        chosen={zone === 'rows' && screen === 'list' ? where.row : -1}
        playing={tools.playing}
        still={!track?.playing}
        onRow={(row) => screen === 'list' && go({ zone: 'rows', row })}
        onPick={(row) => {
          // (on n'en voyait que le début : elle s'ouvre, et joue ce morceau)
          if (screen === 'home' && playlist) tools.openList(playlist, where.place)
          if (screen !== 'home' || row !== tools.playing) tools.pick(row)
        }}
        footer={listed ? (tracks.problem ?? (tracks.done ? null : t('Un instant…'))) : null}
      />
      {/* (sous la pochette : quand elle grandit, elle passe devant la barre) */}
      <div ref={bar} className="mp-bar">
        <i />
        <i />
      </div>
      <button ref={hit} type="button" tabIndex={-1} className={`mf-hit${zone === 'head' ? ' is-on' : ''}`} aria-label={t('En écoute')} onClick={tools.toNow} />
      <Song
        handle={song}
        queue={queue}
        keys={keys}
        focus={where.search ? null : zone === 'transport' ? (keys[where.at] ?? null) : zone === 'volume' ? 'volume' : null}
        onLine={false}
        dragged={dragged}
        onCover={() => (screen === 'now' ? tools.goBack() : tools.toNow())}
        onKey={tools.press}
      />
      <div ref={label} className="mf-label">
        <Swap id={from?.name ?? ''}>
          <b>{t('En écoute')}</b>
          {from?.name}
        </Swap>
      </div>
      <button ref={next} type="button" tabIndex={-1} className={`mf-next${zone === 'queue' ? ' is-on' : ''}`} onClick={() => tools.hop(0)}>
        <Swap id={following?.key ?? ''}>
          <span>{t('Ensuite')}</span>
          {following?.track.image && <img src={artwork(following.track.image, 120) ?? ''} alt="" draggable={false} />}
          <b>{following?.track.title}</b>
          <small>{following?.track.artist}</small>
        </Swap>
      </button>
      <Seek ref={seek} dragged={dragged} onSeek={music.seek} />
      <Words
        ref={families}
        className="mf-families"
        words={shelves.map((one, shelf) => ({ id: one.id, label: one.name, go: () => tools.choose({ shelf, col: 0 }) }))}
        chosen={zone === 'cards' ? where.place.shelf : -1}
        here={where.place.shelf}
      />
      <Back ref={back} onBack={tools.goBack} />
      <Words ref={corner} className="mf-corner" words={tools.words} chosen={zone === 'corner' && !where.search ? where.at : -1} />
      <Search handle={search} open={where.search && where.big} onClose={() => go({ search: false })} onOpenList={(one) => tools.openList(one, null)} />
    </div>
  )
}

/** Le nom de la playlist : le plus grand possible, sur deux lignes au plus. */
const SIZES = [6.4, 5.7, 5, 4.4, 3.9, 3.5]
function Title({ text }: { text: string }): ReactElement {
  const node = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    const one = node.current
    if (!one) return
    for (const size of SIZES) {
      one.style.fontSize = `${size}cqh`
      if (one.scrollHeight <= one.clientHeight + 2 && one.scrollWidth <= one.clientWidth) return
    }
  }, [text])
  return <h2 ref={node}>{glued(text)}</h2>
}
