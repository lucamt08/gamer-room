// Barre de lecture de la bande-annonce, en mode « Voir l'extrait » de la fiche d'un jeu (GameDetails.tsx) :
// lecture / pause, temps écoulé, barre pour avancer ou reculer (cliquer ou faire glisser), durée totale.
// Elle apparaît en bas de l'écran, au-dessus de la barre de volume, seulement pendant l'extrait.
// À la manette (ou aux flèches) : gauche / droite reculent / avancent de 5 s, A met en pause (voir GameDetails.tsx).
import { useEffect, useState, type CSSProperties } from 'react'
import { t } from '@shared/i18n'

interface Props {
  /** La vidéo de la bande-annonce (TrailerBackground.tsx), ou null tant qu'elle n'existe pas. */
  video: HTMLVideoElement | null
  /** true pendant « Voir l'extrait ». */
  visible: boolean
}

/** 65 → « 1:05 » */
function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const s = Math.floor(seconds)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Avance (ou recule, si `seconds` est négatif) dans la vidéo, sans sortir du début ou de la fin. */
export function seekVideo(video: HTMLVideoElement | null, seconds: number): void {
  if (!video || !Number.isFinite(video.duration)) return
  video.currentTime = Math.max(0, Math.min(video.duration - 0.1, video.currentTime + seconds))
}

/** Lecture ↔ pause. */
export function togglePlay(video: HTMLVideoElement | null): void {
  if (!video) return
  if (video.paused) video.play().catch(() => undefined)
  else video.pause()
}

export default function TrailerTimeline({ video, visible }: Props) {
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [paused, setPaused] = useState(false)

  // Suit la vidéo : le temps est relu à chaque image (barre fluide) tant que la barre est à l'écran
  useEffect(() => {
    if (!video) return
    const sync = (): void => {
      setTime(video.currentTime)
      setDuration(Number.isFinite(video.duration) ? video.duration : 0)
      setPaused(video.paused)
    }
    sync()
    const events = ['durationchange', 'play', 'pause', 'seeked', 'timeupdate'] as const
    for (const name of events) video.addEventListener(name, sync)
    let frame = 0
    const loop = (): void => {
      sync()
      frame = requestAnimationFrame(loop)
    }
    if (visible) frame = requestAnimationFrame(loop)
    return () => {
      for (const name of events) video.removeEventListener(name, sync)
      cancelAnimationFrame(frame)
    }
  }, [video, visible])

  const progress = duration > 0 ? (time / duration) * 100 : 0

  return (
    <div className={`gd-timeline glass${visible ? ' visible' : ''}`} aria-hidden={!visible}>
      <button
        className="gd-timeline-play"
        tabIndex={-1}
        onClick={() => togglePlay(video)}
        aria-label={paused ? t('Lecture') : t('Pause')}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {paused ? (
            <path d="M7.4 5.5v13l10.5-6.5z" fill="currentColor" />
          ) : (
            <path d="M7.5 5.5h3v13h-3zm6 0h3v13h-3z" fill="currentColor" />
          )}
        </svg>
      </button>
      <span className="gd-timeline-time">{formatTime(time)}</span>
      <input
        type="range"
        min={0}
        max={duration || 1}
        step={0.1}
        value={Math.min(time, duration || 1)}
        aria-label={t('Position dans la bande-annonce')}
        // (pas de focus clavier : les flèches sont gérées par la fiche, comme la manette)
        tabIndex={-1}
        // (la partie déjà vue de la barre est remplie, voir .gd-timeline dans styles.css)
        style={{ '--fill': `${progress}%` } as CSSProperties}
        onChange={(e) => {
          if (video) video.currentTime = Number(e.target.value)
          setTime(Number(e.target.value))
        }}
        // (lâché après un glisser : on rend le focus, sinon les flèches du clavier bougeraient la barre)
        onPointerUp={(e) => e.currentTarget.blur()}
      />
      <span className="gd-timeline-time">{formatTime(duration)}</span>
    </div>
  )
}
