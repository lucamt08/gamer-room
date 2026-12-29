// Le LECTEUR du menu en jeu : CE QUI JOUE. La pochette, le titre, le temps et les commandes. Dans « Un seul trait », c'est la
// ligne « Musique » : la pochette posée sur le trait, celles d'après qui attendent au bout. Le lecteur ouvert (Player.tsx)
// leur PRÊTE une autre place (Stand, geometry.ts) : le haut du volet, ou une petite barre quand on défile.
//
// Ce sont toujours les mêmes objets qui bougent, d'une place à l'autre : jamais deux pochettes, jamais deux titres. React
// dessine ce qu'on montre ; où ça se trouve, et le titre qui laisse sa place au suivant, c'est écrit à chaque image.
import { useRef, type MutableRefObject, type ReactElement } from 'react'
import { t } from '@shared/i18n'
import { formatTime } from '../../components/useSpotify'
import Cover from '../../floors/Picture'
import { Icon, type IconName } from '../icons'
import { clamp, ease, mix, setStyle, Spring, useFrame } from '../motion'
import { Picture, Range } from '../parts'
import { useMenuData } from '../data/menuData'
import { APART, type Queue } from './queue'
import { artwork, COVER, FLOOR, KEYS, LINE_Y, put, see, size, stage, widthOf, type Key, type Spot, type Stand } from './geometry'

/** Sur la ligne : la taille du titre (et la plus petite, s'il est long) et de l'artiste, le milieu des commandes, et où est chacune (depuis le début de la ligne). */
const TITLE = 5.2
const TITLE_LEAST = 3
const ARTIST = 2.35
const ROW = LINE_Y + 9.3
const REST: Record<Key, number> = { previous: 1, play: 7.8, next: 14.5, like: 21, shuffle: 28.2, repeat: 34.8 }
/** Celles qui ne viennent qu'avec le lecteur ouvert. */
const ONLY_OPEN = new Set<Key>(['shuffle', 'repeat'])
/** Celles qui glissent d'une place à l'autre (les autres s'éteignent ici et s'allument là-bas). */
const SLIDING = new Set<Key>(['previous', 'play', 'next'])
/** Une pochette qui attend : sa taille (la grande : 1), et la place qu'elle prend au bout du trait. */
const SMALL = 0.348
const PITCH = 12.4

export interface SongPlace {
  /** Où commence la ligne, et sa longueur (là où finit le trait). */
  x: number
  reach: number
  /** Il est là (sur la ligne, il sort du trait en arrivant et y rentre en partant), et de combien on le voit. */
  on: boolean
  alpha: number
  stand: Stand | null
}
export interface SongHandle {
  frame: (dt: number, place: SongPlace) => void
  /** Où en est le morceau (0 à 1) ; il glisse quand on en change. */
  part: () => number
  /** De combien il est là (0 : rentré dans le trait). */
  there: () => number
  /** La taille du titre en ce moment (il s'écrit plus petit quand il est long). */
  size: () => number
}

interface Props {
  handle: MutableRefObject<SongHandle | null>
  queue: Queue
  /** Les commandes qui marchent avec ce service. */
  keys: Key[]
  /** Celle qu'on a choisie (manette, clavier). */
  focus: Key | 'volume' | null
  /** Il est sur la ligne du menu (sinon, il n'existe que dans le lecteur). */
  onLine: boolean
  /** On tire la barre du morceau : où (0 à 1). */
  dragged: MutableRefObject<number | null>
  onCover: () => void
  onKey: (key: Key) => void
  /** Ce que fait un clic sur la pochette, en mots et en dessin. */
  coverName?: string
  sign?: IconName
}

interface Card {
  x: Spring
  s: Spring
  o: Spring
}

export function Song({ handle, queue, keys, focus, onLine, dragged, onCover, onKey, coverName, sign }: Props): ReactElement {
  const { music, sound } = useMenuData()
  const { track } = music
  const image = artwork(track?.image, pixels())
  const nothing = (
    <span className="mp-nothing">
      <Icon name="music" />
    </span>
  )
  const words = track?.title
    ? { title: track.title, artist: track.artist }
    : music.connected
      ? { title: t('Rien ne joue'), artist: t('Choisis une playlist') }
      : { title: t('Ta musique'), artist: t('Spotify, Apple Music, la radio…') }
  const following = queue.list.filter((one) => one.rank > queue.at)

  const root = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const artist = useRef<HTMLSpanElement>(null)
  const box = useRef<HTMLButtonElement>(null)
  const from = useRef<HTMLSpanElement>(null)
  const to = useRef<HTMLSpanElement>(null)
  const after = useRef<HTMLParagraphElement>(null)
  const volume = useRef<HTMLDivElement>(null)
  const buttons = useRef(new Map<Key, HTMLButtonElement>())
  const covers = useRef(new Map<string, HTMLButtonElement>())
  const cards = useRef(new Map<string, Card>())
  const move = useRef({
    /** Il arrive : tout sort du trait. */
    on: new Spring(onLine ? 0 : 1, 14),
    /** Pas d'image (Windows ne donne que le titre) : le titre prend sa place. */
    bare: new Spring(image ? 0 : 1, 12),
    part: new Spring(music.progress() ?? 0, 11),
    timed: new Spring(music.progress() === null ? 0 : 1, 12),
    say: new Spring(1, 11),
    /** Le petit mot sous le titre, tout seul. */
    below: new Spring(1, 11),
    /** Ce qui est écrit en ce moment, et sa largeur à la taille 1. */
    wrote: '',
    wide: 7,
    size: TITLE,
    seenEnd: 0
  }).current

  const now = `${words.title}\n${words.artist}`
  const write = (): void => {
    if (!title.current || !artist.current) return
    move.wrote = now
    title.current.textContent = words.title
    artist.current.textContent = words.artist
    measure()
  }
  const measure = (): void => {
    setStyle(title.current, 'max-width', 'none')
    move.wide = Math.max(1, widthOf(title.current) / TITLE)
  }

  handle.current = {
    part: () => move.part.value,
    there: () => move.on.value,
    size: () => move.size,
    frame: (dt, place) => {
      move.on.speed = place.on ? 14 : 26
      const on = move.on.to(place.on ? 1 : 0).step(dt)
      const { stand } = place
      const progress = dragged.current ?? music.progress()
      move.part.speed = dragged.current !== null ? 44 : 11
      const part = move.part.to(progress ?? 0).step(dt)
      const timed = move.timed.to(progress === null ? 0 : 1).step(dt)
      const bare = move.bare.to(image ? 0 : 1).step(dt)
      const seen = on * place.alpha
      if (move.wrote === '') write()
      if (!see(root.current, seen > 0.004 ? 1 : 0, false)) {
        if (move.wrote !== now) write()
        move.seenEnd = place.reach
        return
      }
      const [wide, tall] = stand ? [stand.wide, stand.tall] : [0, 0]
      const away = Math.max(wide, tall)
      const x0 = place.x
      const start = mix(COVER + 4, 0, bare)
      // (ce qui est au-dessus du trait en descend, ce qui est dessous y remonte : tout vient du trait)
      const over = (1 - on) * 1.6
      const under = (1 - on) * -1

      // --- Les pochettes qui attendent au bout du trait ---
      const waiting = clamp(Math.floor((place.reach - 77) / PITCH), 0, Math.min(3, following.length))
      const room = place.reach - start - 3 - waiting * PITCH
      const goal = (k: number): [number, number, number] => {
        if (k < 0) return [-14, 0.86, 0]
        if (k === 0) return [0, 1, 1 - bare]
        return k <= waiting ? [place.reach - (waiting + 1 - k) * PITCH + 1.6, SMALL, 0.95 - k * 0.2] : [place.reach + (waiting === 3 ? 5 : -10.8), SMALL, 0]
      }
      const shortened = place.reach - (move.seenEnd || place.reach)
      move.seenEnd = place.reach
      let free = true
      if (onLine) {
        const first = cards.current.size === 0
        const current = queue.list.find((one) => one.rank === queue.at)
        const newest = current ? cards.current.get(current.key) : undefined
        for (const one of queue.list) {
          const k = one.rank - queue.at
          const node = covers.current.get(one.key)
          if (!node) continue
          let card = cards.current.get(one.key)
          const [x, s, o] = goal(k)
          if (!card) cards.current.set(one.key, (card = { x: new Spring(x, 10), s: new Spring(s, 10), o: new Spring(first ? o : 0, 12) }))
          if (k <= -APART + 6 && k < -6) {
            // (une tout autre file : l'ancienne pochette s'efface sur place, une fois couverte par la nouvelle)
            card.o.to((newest?.o.value ?? 1) > 0.96 ? 0 : card.o.target)
          } else {
            // (le trait raccourcit : celles qui attendent restent accrochées à son bout)
            if (k > 0) card.x.value += shortened
            card.x.to(x)
            card.s.to(s)
            card.o.to(o)
          }
          card.x.step(dt)
          card.s.step(dt)
          card.o.step(dt)
          put(node, x0 + card.x.value, FLOOR - COVER + over, ` scale(${card.s.value.toFixed(4)})`)
          const alpha = (k === 0 ? (away > 0.002 ? 0 : card.o.value) : card.o.value * (1 - ease(0, 0.36, away))) * seen
          see(node, alpha, alpha > 0.25)
          setStyle(node, 'z-index', k === 0 ? '2' : '1')
          // (une pochette qui traverse la place du titre : il attend qu'elle soit passée)
          const crosses = card.x.value + COVER * card.s.value > start + 0.6 && card.x.value < start + room
          if (away < 0.1 && crosses && card.o.value > 0.05 && Math.abs(card.x.value - x) > 0.6) free = false
        }
        for (const key of cards.current.keys()) if (!covers.current.has(key)) cards.current.delete(key)
      }

      // --- Le titre : l'ancien s'en va d'abord, le nouveau arrive quand la place est libre ---
      if (move.wrote !== now && move.wrote.split('\n')[0] === words.title && move.say.target > 0) {
        // (la même radio qui se connecte, ou en pause : son nom ne bouge pas, seul le petit mot dessous change)
        move.below.speed = 30
        move.below.to(0)
        if (move.below.value < 0.04) {
          write()
          move.below.jump(0).to(1)
          move.below.speed = 11
        }
      } else if (move.wrote !== now) {
        move.below.to(1)
        move.say.speed = 30
        move.say.to(0)
        if (move.say.value < 0.04 && free) {
          write()
          move.say.jump(0).to(1)
          move.say.speed = 11
        }
      }
      const below = move.below.step(dt)
      const say = move.say.step(dt)
      const rise = (1 - say) * (move.say.target > 0 ? 1.2 : 0) + over
      const fit = (space: number, least: number, most: number): number => clamp(space / move.wide, least, most)
      const onRow = fit(room, TITLE_LEAST, TITLE)
      const big = mix(onRow, stand ? fit(stand.title.room, stand.title.least, stand.title.most) : onRow, wide)
      const seenWords = say * (stand?.text ?? 1) * seen
      move.size = big
      put(title.current, mix(x0 + start, stand?.title.x ?? 0, wide), mix(LINE_Y - 6.56, stand?.title.base ?? 0, tall) - 1.08 * big + rise, ` scale(${(big / TITLE).toFixed(4)})`)
      see(title.current, seenWords, false)
      // (encore trop long, même écrit plus petit : il finit par « … »)
      const space = mix(room, stand?.title.room ?? 0, wide)
      const tooLong = move.wide * big > space + 0.05
      setStyle(title.current, 'max-width', tooLong ? `${((space * TITLE) / big).toFixed(1)}cqh` : 'none')
      setStyle(title.current, 'overflow-x', tooLong ? 'clip' : 'visible')
      const small = mix(ARTIST, stand?.artist.s ?? 0, wide)
      put(artist.current, mix(x0 + start + 0.1, stand?.artist.x ?? 0, wide), mix(LINE_Y - 5.56, stand?.artist.y ?? 0, tall) + rise, ` scale(${(small / ARTIST).toFixed(4)})`)
      // (son nom ne dépasse pas la place du titre)
      setStyle(artist.current, 'max-width', `${(((space || 1) * ARTIST) / small).toFixed(1)}cqh`)
      see(artist.current, seenWords * 0.86 * below, false)

      // --- La grande pochette, quand le lecteur lui prête une place ---
      if (stand && away > 0.002) {
        const p = stand.picture
        // (elle part de là où elle était, même si le morceau venait de changer)
        const card = onLine ? cards.current.get(queue.list.find((one) => one.rank === queue.at)?.key ?? '') : undefined
        const side = COVER * (card?.s.value ?? 1)
        if (see(box.current, mix(1 - bare, p.a, away) * seen)) {
          put(box.current, mix(x0 + (card?.x.value ?? 0), p.x, wide), mix(FLOOR - side, p.y, tall) + over * (1 - tall))
          size(box.current, Math.max(0, mix(side, p.w, wide)), Math.max(0, mix(side, p.h, tall)))
          const [top, low] = [mix(0.9, p.top, tall), mix(0.9, p.low, tall)].map((v) => `${v.toFixed(2)}cqh`)
          setStyle(box.current, 'border-radius', `${top} ${top} ${low} ${low}`)
          setStyle(box.current, '--dark', (p.dark * tall).toFixed(3))
          setStyle(box.current, '--deep', (1 - wide).toFixed(3))
        }
      } else see(box.current, 0)

      // --- Le temps, les commandes, le morceau d'après ---
      const length = track?.durationMs ?? 0
      const elapsed = dragged.current !== null ? dragged.current * length : (music.elapsed() ?? 0)
      text(from.current, formatTime(elapsed))
      text(to.current, formatTime(length))
      const y = mix(LINE_Y + 2.05, stand?.times.y ?? 0, tall) + under
      const seenTime = 0.72 * seen * (stand?.rest ?? 1) * timed
      put(from.current, mix(x0, stand?.times.left ?? 0, wide), y)
      put(to.current, mix(x0 + place.reach, stand?.times.right ?? 0, wide) - widthOf(to.current), y)
      for (const node of [from.current, to.current]) see(node, seenTime, false)
      for (const key of keys) {
        const line = { x: x0 + REST[key], y: ROW + under, a: ONLY_OPEN.has(key) ? 0 : 1 }
        settle(buttons.current.get(key) ?? null, line, stand ? (stand.keys[key] ?? null) : undefined, wide, tall, seen, SLIDING.has(key))
      }
      settle(volume.current, { x: x0 + 51, y: ROW + under, a: 0 }, stand ? (stand.volume ?? null) : undefined, wide, tall, seen, false)
      const width = widthOf(after.current)
      put(after.current, x0 + place.reach - width, ROW - 1.35 + under)
      see(after.current, 0.84 * seen * (1 - ease(0, 0.3, away)) * (onLine && following.length > 0 && place.reach - 30 - width > 0 ? 1 : 0), false)
      setStyle(root.current, '--part', part.toFixed(4))
    }
  }

  // (la police est arrivée, ou l'écran a changé de taille : la largeur du titre aussi)
  const seenWidth = useRef(0)
  useFrame(() => {
    if (seenWidth.current === window.innerWidth) return
    seenWidth.current = window.innerWidth
    void document.fonts.ready.then(measure)
  })

  return (
    <div ref={root} className={`mp-song${focus ? ' has-focus' : ''}`}>
      {onLine &&
        queue.list
          .filter((one) => one.rank <= queue.at + 4)
          .map((one) => (
            <button
              key={one.key}
              ref={(node) => void (node ? covers.current.set(one.key, node) : covers.current.delete(one.key))}
              type="button"
              tabIndex={-1}
              className="mp-waiting"
              aria-label={one.rank === queue.at ? t('Ouvrir le lecteur') : one.track.title}
              onClick={() => (one.rank > queue.at ? music.hop(one.rank - queue.at) : onCover())}
            >
              <Cover src={artwork(one.track.image, pixels())} className="" />
            </button>
          ))}
      <button ref={box} type="button" tabIndex={-1} className="mp-cover" aria-label={coverName ?? t('En écoute')} onClick={onCover}>
        {image ? <Picture src={image} instead={nothing} /> : nothing}
        <i className="mp-dark" />
        {sign && (
          <i className="mp-sign">
            <Icon name={sign} />
          </i>
        )}
      </button>
      <h2 ref={title} className="mp-title" />
      <span ref={artist} className="mp-artist" />
      <span ref={from} className="mp-time" />
      <span ref={to} className="mp-time" />
      {keys.map((key) => {
        const lit = key === 'shuffle' ? !!track?.shuffle : key === 'repeat' ? track?.repeat !== 'off' : key === 'like' ? !!track?.liked : false
        return (
          <button
            key={key}
            ref={(node) => void (node ? buttons.current.set(key, node) : buttons.current.delete(key))}
            type="button"
            tabIndex={-1}
            className={`mp-key is-${key}${focus === key ? ' is-on' : ''}${lit ? ' is-lit' : ''}`}
            data-role={key === 'like' ? 'heart' : 'on'}
            aria-label={keyName(key, !!track?.playing)}
            aria-pressed={lit}
            onClick={(event) => {
              event.stopPropagation()
              onKey(key)
            }}
          >
            <Icon name={keyIcon(key, !!track?.playing, track?.repeat === 'one', !!track?.liked)} />
          </button>
        )
      })}
      <div ref={volume} className={`mp-volume${focus === 'volume' ? ' is-on' : ''}`} data-role="on" onClick={(event) => event.stopPropagation()}>
        {sound.music !== null && (
          <>
            <Icon name="volume" />
            <Range value={sound.music} label={t('Volume de la musique')} onChange={sound.setMusic} tabIndex={-1} />
          </>
        )}
      </div>
      <p ref={after} className="mp-after">
        {t('Ensuite')}
        <b>{following[0]?.track.title}</b>
      </p>
    </div>
  )
}

/** Pose une commande : elle glisse d'une place à l'autre, ou s'éteint d'ici avant de s'allumer là-bas. `there` : undefined, le
 * lecteur est fermé ; null, il n'a pas de place pour elle. */
function settle(node: HTMLElement | null, line: Spot, there: Spot | null | undefined, wide: number, tall: number, seen: number, slides: boolean): void {
  let at = { ...line, s: 1 }
  if (there === null) at.a *= 1 - ease(0, 0.3, wide)
  else if (there && slides) at = { x: mix(line.x, there.x, wide), y: mix(line.y, there.y, tall), a: mix(line.a, there.a, wide), s: mix(1, there.s ?? 1, wide) }
  else if (there && wide >= 0.5) at = { x: there.x, y: there.y, a: there.a * ease(0.6, 1, wide), s: there.s ?? 1 }
  else if (there) at.a *= 1 - ease(0, 0.16, wide)
  if (see(node, at.a * seen)) put(node, at.x, at.y, ` translate(-50%, -50%) scale(${at.s.toFixed(3)})`)
}

function text(node: HTMLElement | null, value: string): void {
  if (node && node.textContent !== value) node.textContent = value
}

/** La taille à demander pour la grande pochette, sur cet écran (la même partout : elle ne se recharge jamais en route). */
const pixels = (): number => Math.min(1500, Math.ceil((56 * stage.unit * window.devicePixelRatio) / 100) * 100)

/** Les commandes que ce service comprend. */
export function keysFor(music: { apple: boolean; connected: boolean; track: { controlled: boolean; liked: boolean | null | undefined } | null }): Key[] {
  // (aucun service relié : rien à commander)
  if (!music.track && !music.connected) return []
  return KEYS.filter((key) => {
    if (key === 'shuffle') return !!music.track?.controlled
    if (key === 'repeat') return music.apple && !!music.track?.controlled
    if (key === 'like') return music.apple && !!music.track?.controlled && music.track.liked !== null
    return true
  })
}

function keyIcon(key: Key, playing: boolean, one: boolean, liked: boolean): IconName {
  if (key === 'play') return playing ? 'pause' : 'play'
  if (key === 'repeat') return one ? 'repeatOne' : 'repeat'
  if (key === 'like') return liked ? 'heartFull' : 'heart'
  return key
}

function keyName(key: Key, playing: boolean): string {
  switch (key) {
    case 'shuffle':
      return t('Aléatoire')
    case 'previous':
      return t('Morceau précédent')
    case 'play':
      return playing ? t('Pause') : t('Lecture')
    case 'next':
      return t('Morceau suivant')
    case 'repeat':
      return t('Répéter')
    case 'like':
      return t("J'aime")
  }
}
