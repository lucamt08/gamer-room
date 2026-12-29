// Le LECTEUR en PLEIN ÉCRAN : la page « Musique » du hub, et l'option « Plein écran » du petit lecteur en jeu. Les playlists sur une
// rangée (Fan.tsx), celle qu'on regarde en grand avec son nom, et un APERÇU de ses morceaux à droite. Ce qui joue est EN HAUT À GAUCHE,
// avec un gros bouton « Pause » : il n'en bouge pas quand on ouvre une playlist ou qu'on cherche. Un clic sur sa pochette (ou A) le
// montre en grand, avec toutes ses commandes ; un autre le ramène.
//
// Du petit lecteur à celui-ci, on ne voit jamais rien en double : ce qui joue, la pochette de la playlist et la barre du morceau
// PARTENT de leur place dans le petit lecteur, qui s'efface.
// C'est Player.tsx qui donne le rythme (`frame`) ; les touches : keys.ts ; les mesures : measures.ts.
import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject, type ReactElement, type WheelEvent } from 'react'
import { t } from '@shared/i18n'
import Cover from '../../../floors/Picture'
import { isRadio } from '../../data/useRadio'
import { factsOf, type Tracks } from '../../data/useTracks'
import { ease, mix, setStyle, Spring } from '../../motion'
import { Swap } from '../../parts'
import { Back, serviceWord } from '../Corner'
import { Backdrop, type BackdropHandle } from './Backdrop'
import { Words } from './Words'
import { artwork, glued, put, see, size, widthOf, type Bar, type Stand } from '../geometry'
import type { PlayerTools } from '../keys'
import type { Queue } from '../queue'
import { Search, type SearchHandle } from '../Search'
import { Seek } from '../Seek'
import { Song, type SongHandle } from '../Song'
import { TrackList, type TrackListHandle } from '../TrackList'
import { Fan, fanPixels, type FanHandle, type Origin } from './Fan'
import { beside } from './keys'
import { around, FLOOR, freed, HIGH, lateIn, mixStand, pageBar, pageLayout, pageStand, UNDER, BIG } from './measures'

/** Ce que le petit lecteur montre au moment où on l'agrandit (ou où on y revient). */
export interface Small {
  /** La pochette de la playlist choisie, ou ouverte (null : on ne la voit pas). */
  card: Origin | null
  /** Ce qui joue : tout part de là. */
  stand: Stand | null
  /** Où il commence, sur l'écran. */
  x: number
  bar: Bar
}

export interface FullHandle {
  /** `big` : du petit (0) au plein écran (1) ; `p` : une playlist est ouverte ; `q` : ce qui joue est en grand ; `pads` : à la manette. */
  frame: (dt: number, at: { menu: number; big: number; p: number; q: number; searching: number; pads: number; small: Small }) => void
  list: MutableRefObject<TrackListHandle | null>
  search: MutableRefObject<SearchHandle | null>
  wheel: (event: WheelEvent) => void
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
  const large = screen === 'now'
  const listed = screen === 'list' || (large && where.before === 'list')
  /** La playlist qu'on regarde : celle de la rangée, ou celle qu'on a ouverte. */
  const subject = listed ? where.list : playlist
  const following = queue.list.find((one) => one.rank === queue.at + 1)
  /** Aucun service relié, et rien en écoute : à la place des commandes, un seul geste à faire. */
  const pick = !track && !music.connected ? serviceWord().go : null
  // D'où vient ce qui joue : la playlist, et sa place dans la rangée
  const from = ((): { name: string; open: () => void } | null => {
    // (une radio : c'est son nom à elle, déjà écrit en grand)
    if (!track?.contextUri || isRadio(track.contextUri)) return null
    for (let shelf = 0; shelf < shelves.length; shelf++) {
      const col = shelves[shelf].playlists.findIndex((one) => one.uri === track.contextUri)
      if (col >= 0) return { name: shelves[shelf].playlists[col].name, open: () => tools.openList(shelves[shelf].playlists[col], { shelf, col }) }
    }
    const opened = where.list
    return opened?.uri === track.contextUri ? { name: opened.name, open: () => tools.openList(opened, null) } : null
  })()

  const root = useRef<HTMLDivElement>(null)
  const families = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLButtonElement>(null)
  const corner = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const line = useRef<HTMLDivElement>(null)
  const seek = useRef<HTMLDivElement>(null)
  const nothing = useRef<HTMLParagraphElement>(null)
  const choose = useRef<HTMLDivElement>(null)
  const backdrop = useRef<BackdropHandle | null>(null)
  const fan = useRef<FanHandle | null>(null)
  const list = useRef<TrackListHandle | null>(null)
  const song = useRef<SongHandle | null>(null)
  const search = useRef<SearchHandle | null>(null)
  const [move] = useState(() => ({
    /** On voit les morceaux de la playlist montrée (0 : on vient d'en choisir une autre). */
    rows: new Spring(0, 14),
    /** Le titre en grand : sa hauteur change avec sa longueur, la petite ligne du dessus suit. */
    title: new Spring(8.4, 12),
    /** Une playlist trouvée par la recherche : elle est tout de suite ouverte, sans refaire le chemin (`reach` 1 : comme d'habitude). */
    found: false,
    reach: 1,
    turned: 0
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
    wheel: (event) => {
      if (large) return
      // (sur les morceaux, ce sont eux qui défilent ; ailleurs, une playlist par cran)
      if (listed || (event.target as HTMLElement).closest('.mp-tracks')) return list.current?.wheel(event)
      const by = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
      move.turned = Math.sign(by) === Math.sign(move.turned) ? move.turned + by : by
      if (Math.abs(move.turned) < 60) return
      const to = beside(tools, move.turned > 0 ? 1 : -1)
      if (to) tools.choose(to)
      move.turned = 0
    },
    frame: (dt, { menu, big, p: opened, q, searching, small }) => {
      const active = big > 0.6 && menu > 0.6
      root.current?.classList.toggle('is-off', !active)
      if (!see(root.current, big > 0.002 ? menu : 0, active)) {
        // (caché, il suit quand même ce qui joue : en s'ouvrant, il n'écrit jamais le titre d'avant)
        song.current?.frame(dt, { x: 0, reach: 0, on: true, alpha: 0, stand: null })
        return void backdrop.current?.frame(0, 0)
      }
      const at = pageLayout()
      const { margin, width, now } = at
      const calm = 1 - ease(0, 0.5, searching)
      /** La page arrive ; ce qui y est écrit un peu après, et ça s'efface un peu avant (jamais des mots posés sur le jeu). */
      const come = ease(0.22, 0.86, big)
      const here = ease(0.5, 0.92, big) * calm
      const flight = ease(0, 1, big)
      const stand = pageStand(at, keys, q)
      /** On agrandit : ce qui est écrit à droite de la pochette, et dessous, arrive une fois qu'elle est passée. */
      const free = small.stand && flight < 1 ? freed(small.stand, stand, big, small.x) : { beside: 1, below: 1 }
      const words = small.stand ? free.beside : ease(0.5, 0.92, big)
      // (une playlist trouvée par la recherche est déjà ouverte quand la page revient : ni rangée, ni pliage à refaire)
      if (where.search) move.found = true
      else if (!listed || opened > 0.998) move.found = false
      if (listed && move.found) move.reach = Math.max(opened, 0.001)
      else if (opened < 0.002 || opened > 0.998) move.reach = 1
      const p = listed && move.found && !where.search ? 1 : Math.min(1, opened / move.reach)
      const down = ease(0.3, 1, p)
      const gone = ease(0, 0.42, q)
      const late = lateIn(q)
      backdrop.current?.frame(ease(0, 0.62, big), mix(0.5, 0.62, down * (1 - q)))

      // --- Les playlists, le nom de celle qu'on regarde, ses morceaux ---
      // (la recherche et « En grand » effacent la rangée d'un bloc : une pochette par une, on verrait celles de derrière à travers)
      fan.current?.frame(dt, { alpha: come, p, gone: Math.max(ease(0.02, 0.26, q), 1 - calm), big, from: small.card })
      put(head.current, margin - gone * 4, FLOOR - BIG - UNDER - at.head.height)
      see(head.current, (1 - gone) * Math.min(ease(0.66, 0.94, big), free.below) * calm, false)
      const rows = move.rows.to(shown !== null && shown === subject?.uri ? 1 : 0).step(dt)
      list.current?.frame(dt, mix(0.8, 1, down) * rows * (1 - gone) * here, { cut: (1 - down) * at.cut, x: gone * 5, live: rows > 0.5 && gone < 0.3 && calm > 0.9 && active })
      put(nothing.current, margin, FLOOR - BIG)
      see(nothing.current, here * (1 - gone))
      const wide = widthOf(families.current)
      const fit = Math.min(1, at.families.room / Math.max(1, wide))
      put(families.current, at.families.x, at.families.y, fit < 1 ? ` scale(${fit.toFixed(3)})` : '')
      // (avant que les pochettes ne se rangent derrière la grande : en grandissant, elles passeraient dessus)
      see(families.current, ease(0.76, 0.97, big) * calm * (1 - ease(0, 0.4, p)) * (1 - gone))

      // --- Tout en haut ---
      put(back.current, margin - 5.6, 2.9)
      see(back.current, here * Math.max(ease(0.5, 1, p), ease(0.5, 1, q)))
      put(corner.current, width - margin - widthOf(corner.current), HIGH)
      see(corner.current, here)

      // --- Ce qui joue, et la barre du morceau ---
      const part = song.current?.part() ?? 0
      put(choose.current, at.song.text, at.song.keys - 2.2)
      see(choose.current, words)
      song.current?.frame(dt, {
        x: 0,
        reach: 0,
        on: true,
        alpha: small.stand ? 1 : words,
        stand: small.stand && flight < 1 ? mixStand(small.stand, stand, big, small.x) : stand
      })
      root.current?.classList.toggle('is-flying', q > 0.02 && q < 0.98)
      const timed = music.progress() !== null
      // (du petit lecteur à celui-ci : comme les mots, elle s'efface puis revient à sa place. En route, elle dépasserait de la pochette)
      const leaving = flight < 1 && big < 0.5
      const rule = leaving ? { left: small.bar.left + small.x, lit: small.bar.lit + small.x, end: small.bar.end + small.x, y: small.bar.y } : pageBar(at, part, q)
      const shows = !small.stand || flight === 1 ? 1 : leaving ? 1 - ease(0, 0.24, big) : free.beside
      const draw = (node: HTMLElement | null, { left, lit, end, y }: Bar, alpha: number): void => {
        if (!see(node, alpha, false)) return
        put(node, left, y)
        size(node, end - left)
        setStyle(node, '--lit', `${Math.max(0, lit - left).toFixed(2)}cqh`)
      }
      draw(bar.current, rule, timed ? shows : 0)
      setStyle(seek.current, 'display', music.apple && timed && big > 0.9 ? 'block' : 'none')
      put(seek.current, rule.left, rule.y - 1.7)
      size(seek.current, Math.max(1, rule.end - rule.left))

      // --- La recherche : sous ce qui joue, avec sa ligne à elle ---
      const field = search.current?.frame(dt, searching, at.search)
      if (field) draw(line.current, field, ease(0.46, 1, searching))

      // --- D'où ça vient ; et en grand, ce qui suit ---
      const rise = (1 - late) * 1.2
      const title = move.title.to(q > 0.5 ? (song.current?.size() ?? 8.4) : 8.4).step(dt)
      if (q < 0.5) put(label.current, at.song.text + 0.1, at.song.label, ' scale(0.92)')
      else put(label.current, now.text + 0.3, now.title - title * 1.08 - 4 + rise)
      setStyle(label.current, 'max-width', `${(q < 0.5 ? (at.song.end - at.song.text) / 0.92 : now.end - now.text).toFixed(1)}cqh`)
      see(label.current, track ? around(q) * words : 0)
      put(next.current, now.text, now.next + rise)
      see(next.current, following ? late * words : 0)
    }
  }

  return (
    <div
      ref={root}
      className={`mp mf${listed ? ' is-list' : ''}${large ? ' is-large' : ''}${pick ? ' is-pick' : ''}${zone === 'head' ? ' on-cover' : ''}`}
      data-role="on"
      onClick={(event) => event.stopPropagation()}
    >
      <Backdrop handle={backdrop} image={large ? (track?.image ?? null) : (subject?.image ?? null)} />
      <Fan
        handle={fan}
        shelves={shelves}
        chosen={where.place}
        ringed={zone === 'cards' && screen === 'home'}
        guest={listed && where.list && where.list.uri !== playlist?.uri ? where.list : null}
        still={screen !== 'home'}
        playing={track?.contextUri ?? null}
        onChoose={tools.choose}
        onOpen={(place) => {
          const one = shelves[place.shelf]?.playlists[place.col]
          if (one) tools.openList(one, place)
        }}
        onBack={tools.goBack}
      />
      {shelves.length === 0 && (
        <p ref={nothing} className="mp-say">
          {music.connected ? t('Un instant…') : t('Choisis ton service de musique : tes playlists seront ici.')}
        </p>
      )}
      <div ref={head} className="mf-head" style={{ width: `${at.head.width}cqh`, height: `${at.head.height}cqh` }}>
        {subject && (
          <>
            <Swap id={subject.uri}>
              <Title text={subject.name} />
              {subject.about && <p className="mf-about">{subject.about}</p>}
              {!isRadio(subject.uri) && <p className="mf-facts">{shown === subject.uri ? factsOf(tracks) : ''}</p>}
            </Swap>
            <Words
              className="mf-acts"
              chosen={zone === 'acts' ? where.at : -1}
              words={[
                { id: 'listen', label: t('Écouter'), icon: 'play', go: () => tools.listen(subject, false) },
                ...(isRadio(subject.uri) ? [] : [{ id: 'mix', label: t('Aléatoire¦écouter une playlist mélangée'), go: () => tools.listen(subject, true) }])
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
      <Song
        handle={song}
        queue={queue}
        keys={keys}
        focus={where.search ? null : zone === 'transport' ? (keys[where.at] ?? null) : zone === 'volume' ? 'volume' : null}
        onLine={false}
        dragged={dragged}
        coverName={large ? t('Revenir aux playlists') : pick ? t('Choisir mon service') : t('Voir en grand')}
        sign={large ? 'less' : 'full'}
        onCover={() => (large ? tools.goBack() : pick ? pick() : tools.toNow())}
        onKey={tools.press}
      />
      {pick && <Words ref={choose} className="mf-acts mf-pick" chosen={zone === 'transport' ? 0 : -1} words={[{ id: 'pick', label: t('Choisir mon service'), go: pick }]} />}
      <div ref={label} className="mf-label">
        <Swap id={from?.name ?? ''}>
          <b className={track?.playing ? undefined : 'is-paused'}>{track?.playing ? t('En écoute') : t('En pause')}</b>
          {from && (
            <button type="button" tabIndex={-1} title={t('Voir cette playlist')} onClick={from.open}>
              {from.name}
            </button>
          )}
        </Swap>
      </div>
      <button ref={next} type="button" tabIndex={-1} className={`mf-next${zone === 'queue' ? ' is-on' : ''}`} title={t('Passer à ce morceau')} onClick={() => tools.hop(0)}>
        <Swap id={following?.key ?? ''}>
          <span>{t('Ensuite')}</span>
          <Cover src={artwork(following?.track.image, 120)} className="" />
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
      <Back ref={back} small onBack={tools.goBack} />
      <Words ref={corner} className="mf-corner" words={tools.words} chosen={zone === 'corner' && !where.search ? where.at : -1} />
      <div ref={line} className="mp-bar">
        <i />
        <i />
      </div>
      <Search handle={search} open={where.search && where.big} onClose={() => go({ search: false })} onOpenList={(one) => tools.openList(one, null)} />
    </div>
  )
}

/** Le nom de la playlist : le plus grand possible, sur deux lignes au plus, et sans jamais dépasser sa place en hauteur. */
const SIZES = [5.8, 5.3, 4.8, 4.3, 3.8, 3.4]
function Title({ text }: { text: string }): ReactElement {
  const node = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    const one = node.current
    const [mine, box] = [one?.closest<HTMLElement>('.gm-swap'), one?.closest<HTMLElement>('.mf-head')]
    if (!one) return
    const acts = box?.querySelector<HTMLElement>('.mf-acts')
    for (const size of SIZES) {
      one.style.fontSize = `${size}cqh`
      const high = !mine || !box || !acts || mine.offsetHeight + acts.offsetHeight + parseFloat(getComputedStyle(acts).marginTop) <= box.clientHeight + 1
      if (high && one.scrollHeight <= one.clientHeight + 2 && one.scrollWidth <= one.clientWidth) return
    }
  }, [text])
  return <h2 ref={node}>{glued(text)}</h2>
}
