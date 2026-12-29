// Les dessins de la ligne du JEU (gameLine.tsx) : chacun a sa forme, faite avec ce qu'il contient vraiment.
// Allure : floorDrawings.css.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { t } from '@shared/i18n'
import { fitText } from './fitText'
import Picture from './Picture'
import { Stars } from './Stars'

/** Les succès : un petit trait chacun, en rond. Ceux qu'on a sont allumés. */
export function Ring({ done, all }: { done: number; all: number }) {
  const part = Math.min(1, done / Math.max(1, all))
  const end = part * 2 * Math.PI - Math.PI / 2
  // (beaucoup de succès : les traits se touchent, on dessine un anneau plein)
  const cut = all > 1 && all <= 90 ? '.62 .38' : undefined
  const units = cut ? all : undefined
  return (
    <span className="floor-ring">
      <svg viewBox="0 0 128 128" aria-hidden="true">
        <circle className="floor-ring-rest" cx="64" cy="64" r="57" pathLength={units} strokeDasharray={cut} transform="rotate(-90 64 64)" />
        <g className="floor-ring-done">
          {part >= 1 ? (
            <circle cx="64" cy="64" r="57" pathLength={units} strokeDasharray={cut} transform="rotate(-90 64 64)" />
          ) : part > 0 ? (
            <path
              d={`M64 7A57 57 0 ${part > 0.5 ? 1 : 0} 1 ${(64 + 57 * Math.cos(end)).toFixed(2)} ${(64 + 57 * Math.sin(end)).toFixed(2)}`}
              pathLength={cut ? done : undefined}
              strokeDasharray={cut}
            />
          ) : null}
        </g>
      </svg>
      <b style={{ fontSize: `${fitText(String(done), 4.5, 8.4, 300, -0.07)}vh` }}>{done}</b>
      <i>{t('sur {n}', { n: all })}</i>
    </span>
  )
}

export interface PhotoClip {
  image: string | null
  length: string
  /** La vidéo du dernier clip (elle joue quand on est dessus, sans le son) et le morceau gardé. */
  video?: { url: string; start: number; end: number }
}

/** Les clips : trois photos étalées ; celle de devant est le dernier, et il joue quand on est dessus. */
export function Photos({ clips, on }: { clips: PhotoClip[]; on: boolean }) {
  return (
    <span className="floor-photos">
      {[2, 1, 0].map((n) => {
        const clip = clips[n]
        if (!clip) return null
        return (
          <span key={n} className={`is-${n}`}>
            <Picture src={clip.image} />
            {n === 0 && on && clip.video && <Film video={clip.video} />}
            {n === 0 && <em>{clip.length}</em>}
          </span>
        )
      })}
    </span>
  )
}

/** Le clip qui joue, sans le son, en boucle sur son morceau. (Il attend un peu : on ne fait peut-être que passer.) */
function Film({ video }: { video: NonNullable<PhotoClip['video']> }) {
  const box = useRef<HTMLVideoElement>(null)
  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 420)
    return () => clearTimeout(timer)
  }, [])
  if (!ready) return null
  return (
    <video
      ref={box}
      className={`floor-film${playing ? ' is-playing' : ''}`}
      src={video.url}
      muted
      playsInline
      autoPlay
      onLoadedMetadata={(e) => (e.currentTarget.currentTime = video.start)}
      onPlaying={() => setPlaying(true)}
      onTimeUpdate={(e) => {
        if (e.currentTarget.currentTime >= video.end) e.currentTarget.currentTime = video.start
      }}
      onEnded={(e) => {
        e.currentTarget.currentTime = video.start
        void e.currentTarget.play().catch(() => undefined)
      }}
    />
  )
}

/** Les copies de la partie, l'une derrière l'autre : plus c'est loin, plus c'est vieux. */
export function Copies({ image, count, time }: { image: string | null; count: number; time: string }) {
  const shown = Math.max(1, Math.min(3, count))
  return (
    <span className={`floor-copies${count === 0 ? ' is-none' : ''}`}>
      {Array.from({ length: shown }, (_, k) => shown - 1 - k).map((n) => (
        <span key={n} style={{ '--n': n, zIndex: 9 - n } as CSSProperties}>
          <Picture src={image} />
          {n === 0 && <b style={{ fontSize: `${fitText(time, 2.7, 15.6, 300, -0.065)}vh` }}>{time}</b>}
        </span>
      ))}
    </span>
  )
}

/** Ce qu'on a écrit du jeu, et les étoiles (noté sans rien écrire : les étoiles toutes seules, en grand). */
export function Review({ text, rating, by }: { text: string; rating: number | null; by?: string }) {
  if (!text)
    return (
      <span className="floor-review is-alone">
        <Stars rating={rating ?? 0} />
      </span>
    )
  return (
    <span className="floor-review">
      <q className={text.length > 46 ? 'is-long' : undefined}>
        <span>{text}</span>
      </q>
      <Stars rating={rating ?? 0} />
      {by && <i>{by}</i>}
    </span>
  )
}

/** Les prénoms de ceux qui ont ce jeu. */
export function Names({ friends }: { friends: { id: string; name: string; note: string; live: boolean }[] }) {
  return (
    <span className="floor-names">
      {friends.slice(0, 4).map((friend) => (
        <span key={friend.id} className={friend.live ? 'is-live' : undefined}>
          <b>{friend.name}</b>
          <i>{friend.note}</i>
        </span>
      ))}
    </span>
  )
}

/** La une : le dernier article sur ce jeu. */
export function Headline({ image, date, title }: { image: string | null; date: string; title: string }) {
  return (
    <span className="floor-headline">
      <span>
        <Picture src={image} />
      </span>
      <i>{date}</i>
      <b>{title}</b>
    </span>
  )
}

/** Le temps passé dessus, en très grand. */
export function Hours({ big, unit }: { big: string; unit: string }) {
  return (
    <span className="floor-hours">
      <b style={{ fontSize: `${fitText(big, 9, 15.4, 200, -0.08)}vh` }}>{big}</b>
      <i>{unit}</i>
    </span>
  )
}

/** Les réglages du jeu, comme ils sont mis en ce moment. À la souris, chaque interrupteur se bascule d'un clic. */
export function Switches({ items }: { items: { id: string; label: string; yes: boolean; flip: () => void }[] }) {
  return (
    <span className="floor-switches">
      {items.map((item) => (
        <span
          key={item.id}
          className={item.yes ? 'is-yes' : undefined}
          onClick={(event) => {
            event.stopPropagation()
            item.flip()
          }}
        >
          <u>
            <s />
          </u>
          <i>{item.label}</i>
        </span>
      ))}
    </span>
  )
}
