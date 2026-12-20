// Le lecteur d'un CLIP (shared/clips.ts) : il joue en boucle le passage `start` → `end` du fichier, pas le fichier
// entier (le fichier contient un peu plus que le clip, voir clips/clipRecorder.ts).
//
// Deux pièges :
//  - une vidéo enregistrée par Chromium ne dit pas sa durée (« Infinity ») tant qu'on ne l'a pas lue jusqu'au bout.
//    On saute donc d'abord tout à la fin (Chromium parcourt le fichier et trouve la durée), puis au début du clip.
//    Pendant ce temps la vidéo est cachée : on voit l'image du clip, jamais la dernière image puis la première.
//  - `video.volume` doit TOUJOURS rester entre 0 et 1 (sinon erreur, et toute l'interface s'efface).
import { useEffect, useRef, useState } from 'react'

interface Props {
  video: { url: string; start: number; end: number }
  poster: string | null
  /** Volume, de 0 à 1. */
  volume?: number
}

export default function ClipPlayer({ video, poster, volume = 0.6 }: Props) {
  const ref = useRef<HTMLVideoElement>(null)
  /** La vidéo est calée sur le début du clip : on peut la montrer. */
  const [ready, setReady] = useState(false)
  /** Où on en est dans le clip, de 0 à 1 (la petite barre en bas). */
  const [progress, setProgress] = useState(0)
  const { url, start, end } = video

  useEffect(() => {
    const element = ref.current
    if (!element) return
    setReady(false)
    setProgress(0)
    element.volume = Math.min(1, Math.max(0, volume))
    let placed = false
    const length = Math.max(0.5, end - start)
    const toStart = (): void => {
      element.currentTime = start
    }
    const onMeta = (): void => {
      // Durée inconnue : on va d'abord tout au bout (voir en haut du fichier)
      if (!Number.isFinite(element.duration)) element.currentTime = 1e7
      else toStart()
    }
    const onSeeked = (): void => {
      if (placed) return
      if (Math.abs(element.currentTime - start) > 0.75) return toStart()
      placed = true
      setReady(true)
      void element.play().catch(() => {})
    }
    const onTime = (): void => {
      if (!placed) return
      setProgress(Math.min(1, Math.max(0, (element.currentTime - start) / length)))
      // Fin du clip : on repart du début (boucle)
      if (element.currentTime >= end - 0.05) toStart()
    }
    const onEnded = (): void => {
      toStart()
      void element.play().catch(() => {})
    }
    element.addEventListener('loadedmetadata', onMeta)
    element.addEventListener('seeked', onSeeked)
    element.addEventListener('timeupdate', onTime)
    element.addEventListener('ended', onEnded)
    element.src = url
    return () => {
      element.removeEventListener('loadedmetadata', onMeta)
      element.removeEventListener('seeked', onSeeked)
      element.removeEventListener('timeupdate', onTime)
      element.removeEventListener('ended', onEnded)
      element.pause()
      element.removeAttribute('src')
      element.load()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, start, end])

  return (
    <div className="ck-clip-player">
      {poster && <img className="ck-clip-poster" src={poster} alt="" draggable={false} />}
      <video ref={ref} className={ready ? 'is-ready' : ''} playsInline preload="auto" />
      <span className="ck-clip-progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${progress})` }} />
      </span>
    </div>
  )
}
