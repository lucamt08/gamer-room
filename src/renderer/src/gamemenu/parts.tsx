// Les petites pièces du menu en jeu, communes au volet et au trait : un visage, un anneau, une jauge, des étoiles, une
// pochette, un contenu qui en remplace un autre… Leur allure : game-menu.css.
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import type { MusicPlaylist } from '@shared/types'
import { t } from '@shared/i18n'
import Cover from '../floors/Picture'
import { Icon, type IconName } from './icons'
import { clamp, setStyle, useFrame } from './motion'
import { useMenuData } from './data/menuData'

/**
 * Un contenu qui en remplace un autre à la même place : l'ancien s'en va D'ABORD, le nouveau n'arrive qu'une fois la
 * place libre (jamais deux textes l'un sur l'autre). Passer vite sur plusieurs choix : seul le dernier est montré.
 * `id` change = le contenu change ; à `id` égal, le contenu vit sa vie (un chiffre qui bouge ne refait pas de fondu).
 */
export function Swap({ id, out = 110, className = '', children }: { id: string; out?: number; className?: string; children: ReactNode }): ReactElement {
  /** Le contenu affiché. `first` : il était là dès le début, il n'arrive pas en fondu. */
  const [shown, setShown] = useState({ id, first: true })
  /** Son dernier dessin : il reste affiché tel quel pendant qu'il s'en va. */
  const last = useRef<ReactNode>(children)
  const here = id === shown.id
  if (here) last.current = children
  useEffect(() => {
    if (here) return
    const timer = setTimeout(() => setShown({ id, first: false }), out)
    return () => clearTimeout(timer)
  }, [id, here, out])
  return (
    <div key={shown.id} className={`gm-swap${here ? (shown.first ? '' : ' is-in') : ' is-out'}${className ? ` ${className}` : ''}`}>
      {last.current}
    </div>
  )
}

/** Rond avec l'initiale d'un ami (sa teinte dépend de lui, comme dans la partie vocale). Halo quand il parle. */
export function Face({ id, name, speaking = false, off = false }: { id: string; name: string; speaking?: boolean; off?: boolean }): ReactElement {
  const share = (parseInt(id.slice(0, 4) || '0', 16) % 5) * 25
  return (
    <span
      className={`gm-face${speaking ? ' is-speaking' : ''}${off ? ' is-off' : ''}`}
      style={{ background: `color-mix(in srgb, var(--c-social) ${share}%, var(--c-social-2))` }}
      aria-hidden="true"
    >
      <b>{(name.trim().charAt(0) || '?').toUpperCase()}</b>
    </span>
  )
}

const RADIUS = 45
const AROUND = 2 * Math.PI * RADIUS

/** Un anneau qui se remplit (0 à 1). `gap` : ouvert en bas, comme un compteur. */
export function Ring({ value, gap = 0 }: { value: number; gap?: number }): ReactElement {
  const length = AROUND * (1 - gap)
  const filled = clamp(value)
  return (
    <svg className="gm-ring" viewBox="0 0 100 100" fill="none" strokeWidth="7" strokeLinecap="round" aria-hidden="true">
      <g transform={`rotate(${gap ? 90 + 180 * gap : -90} 50 50)`}>
        <circle className="gm-ring-back" cx="50" cy="50" r={RADIUS} strokeDasharray={`${length} ${AROUND}`} />
        <circle
          className="gm-ring-fill"
          cx="50"
          cy="50"
          r={RADIUS}
          style={{ strokeDasharray: `${filled * length} ${AROUND + 1}`, opacity: filled > 0.002 ? 1 : 0 }}
        />
      </g>
    </svg>
  )
}

/** Trois barres qui dansent quand la musique joue. */
export function Bars({ still = false }: { still?: boolean }): ReactElement {
  return (
    <span className={`gm-bars${still ? ' is-still' : ''}`} aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  )
}

/** Une jauge qu'on tire à la souris ; gauche / droite la règlent quand elle est choisie. De 0 à 100. */
export function Range(props: { value: number; label: string; onChange: (value: number) => void; tabIndex?: number; disabled?: boolean }): ReactElement {
  const { value, label, onChange, tabIndex = 0, disabled } = props
  return (
    <input
      className="gm-range"
      type="range"
      min={0}
      max={100}
      step={5}
      value={value}
      style={{ ['--at' as string]: value / 100 }}
      aria-label={label}
      tabIndex={tabIndex}
      disabled={disabled}
      onChange={(event) => onChange(Number(event.target.value))}
      // (posée dans un bouton du volet : la tirer ne « clique » pas sur lui)
      onClick={(event) => event.stopPropagation()}
    />
  )
}

/** Où on en est dans le morceau : la barre avance toute seule, image par image. */
export function TrackLine(): ReactElement {
  const { music } = useMenuData()
  const fill = useRef<HTMLElement>(null)
  useFrame(() => setStyle(fill.current, 'width', `${((music.progress() ?? 0) * 100).toFixed(2)}%`))
  return (
    <span className="gm-line" aria-hidden="true">
      <i ref={fill} />
    </span>
  )
}

/** Un trait qui se remplit (un téléchargement). `value` : de 0 à 1. */
export function Line({ value }: { value: number }): ReactElement {
  return (
    <span className="gm-line" aria-hidden="true">
      <i style={{ width: `${clamp(value) * 100}%` }} />
    </span>
  )
}

/** Un bouton rond avec une icône. */
export function Tool(props: { icon: IconName; label: string; onPress: () => void; className?: string; lit?: boolean; tabIndex?: number }): ReactElement {
  const { icon, label, onPress, className = '', lit, tabIndex = 0 } = props
  return (
    <button
      type="button"
      className={`gm-tool ${className}${lit ? ' is-lit' : ''}`}
      aria-label={label}
      title={label}
      tabIndex={tabIndex}
      onClick={(event) => {
        event.stopPropagation()
        onPress()
      }}
    >
      <Icon name={icon} />
    </button>
  )
}

/** Précédent, lecture / pause, suivant. `tabIndex` -1 : dans une carte du volet (la manette règle avec gauche / droite). */
export function Transport({ tabIndex = 0, shuffle = false }: { tabIndex?: number; shuffle?: boolean }): ReactElement {
  const { music } = useMenuData()
  const playing = !!music.track?.playing
  return (
    <div className="gm-transport">
      {shuffle && music.track?.controlled && (
        <Tool icon="shuffle" label={t('Aléatoire')} lit={music.track.shuffle} onPress={() => music.press('shuffle')} tabIndex={tabIndex} />
      )}
      <Tool icon="previous" label={t('Morceau précédent')} onPress={() => music.press('previous')} tabIndex={tabIndex} />
      <Tool icon={playing ? 'pause' : 'play'} label={playing ? t('Pause') : t('Lecture')} className="is-main is-first" onPress={() => music.press('playPause')} tabIndex={tabIndex} />
      <Tool icon="next" label={t('Morceau suivant')} onPress={() => music.press('next')} tabIndex={tabIndex} />
      {/* (l'aléatoire est à gauche : une place vide à droite garde « lecture » bien au milieu) */}
      {shuffle && music.track?.controlled && <span className="gm-tool" aria-hidden="true" />}
    </div>
  )
}

/** Cinq étoiles, demi-étoiles comprises (de 1 à 10). La souris note directement. */
export function Stars({ rating, onRate }: { rating: number | null; onRate?: (rating: number) => void }): ReactElement {
  return (
    <span className="gm-stars">
      {Array.from({ length: 5 }, (_, i) => (
        <span
          key={i}
          className="gm-star"
          onClick={
            onRate &&
            ((event) => {
              event.stopPropagation()
              const box = event.currentTarget.getBoundingClientRect()
              const half = event.clientX - box.left < box.width / 2
              onRate(i * 2 + (half ? 1 : 2))
            })
          }
        >
          <Icon name="star" />
          <span style={{ width: `${clamp((rating ?? 0) / 2 - i) * 100}%` }}>
            <Icon name="star" />
          </span>
        </span>
      ))}
    </span>
  )
}

/**
 * Une image qui en remplace une autre sans jamais laisser de trou : la nouvelle est chargée d'abord, puis elle apparaît
 * par-dessus l'ancienne (la pochette du morceau suivant). Celle qui n'arrive pas : `instead` à sa place.
 */
export function Picture({ src, className = '', instead = null }: { src: string; className?: string; instead?: ReactNode }): ReactElement {
  const [images, setImages] = useState<string[]>([src])
  const [broken, setBroken] = useState('')
  useLayoutEffect(() => {
    if (images[images.length - 1] === src) return
    let here = true
    const image = new Image()
    image.src = src
    image
      .decode()
      .catch(() => {})
      .finally(() => here && setImages((list) => [list[list.length - 1], src]))
    return () => {
      here = false
    }
  }, [src, images])
  /** (et celle d'avant est oubliée : elle ne reviendra pas le temps que la suivante arrive) */
  const forget = (one: string): void => {
    setBroken(one)
    setImages([one])
  }
  if (src === broken) return <>{instead}</>
  return (
    <span className={`gm-picture ${className}`}>
      {images.map((one, i) => one !== broken && <img key={one} className={i > 0 ? 'is-new' : ''} src={one} alt="" draggable={false} onError={() => forget(one)} />)}
    </span>
  )
}

/** La pochette d'une playlist (« Titres likés » : un cœur). */
export function PlaylistCover({ playlist }: { playlist: MusicPlaylist }): ReactElement {
  return <Cover src={playlist.image} className="gm-cover" instead={<span className="gm-cover gm-cover-empty">{playlist.uri === 'liked' ? '♥' : <Icon name="music" />}</span>} />
}
