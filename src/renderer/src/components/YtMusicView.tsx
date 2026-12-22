// YouTube Music dans la fenêtre « Musique et vocal » : une place vide, où le processus principal pose la vraie
// page music.youtube.com (main/ytMusic.ts), comme le lecteur d'articles des Nouveautés (NewsReader.tsx).
// Fermer (Retour, B, Échap) retire la page SANS l'arrêter : la musique continue.
import { useEffect, useRef, useState } from 'react'
import { t } from '@shared/i18n'

/** Place d'un élément dans la fenêtre, sans les animations en cours (même calcul que NewsReader.tsx). */
function layoutRect(el: HTMLElement): { x: number; y: number; width: number; height: number } {
  let x = 0
  let y = 0
  for (let node: HTMLElement | null = el; node; node = node.offsetParent as HTMLElement | null) {
    x += node.offsetLeft - node.scrollLeft
    y += node.offsetTop - node.scrollTop
  }
  return { x, y, width: el.offsetWidth, height: el.offsetHeight }
}

interface Props {
  /** Échap dans la page : on revient à l'accueil de la fenêtre. */
  onBack: () => void
}

export default function YtMusicView({ onBack }: Props) {
  const slotRef = useRef<HTMLDivElement>(null)
  // « Se connecter » cliqué dans la page : Google refuse les navigateurs intégrés aux applis (main/ytMusic.ts)
  const [signInBlocked, setSignInBlocked] = useState(false)
  useEffect(() => window.api.onYtMusicSignInBlocked(() => setSignInBlocked(true)), [])

  useEffect(() => {
    void window.api.openYtMusic()
    const stop = window.api.onYtMusicClosed(onBack)
    return () => {
      stop()
      void window.api.hideYtMusic()
    }
  }, [onBack])

  // Envoie la place de la page au main (à l'ouverture, puis à chaque changement de taille)
  useEffect(() => {
    const slot = slotRef.current
    if (!slot) return
    const send = (): void => void window.api.setYtMusicSlot(layoutRect(slot))
    // Après l'animation d'ouverture de la fenêtre (morph.ts), la place a bougé : on la renvoie
    send()
    const late = setTimeout(send, 450)
    const observer = new ResizeObserver(send)
    observer.observe(slot)
    window.addEventListener('resize', send)
    return () => {
      clearTimeout(late)
      observer.disconnect()
      window.removeEventListener('resize', send)
    }
  }, [])

  return (
    <div className="yt-music">
      <div ref={slotRef} className="yt-music-slot">
        <span className="hint">{t('Chargement de YouTube Music…')}</span>
      </div>
      {signInBlocked ? (
        <p className="yt-music-notice">
          {t('Google n’autorise pas la connexion à un compte dans les applis comme Gamer Room (protection contre le vol de mots de passe). YouTube Music marche sans compte : cherche un titre et lance-le.')}
        </p>
      ) : (
        <p className="hint">{t('Sans compte Google. Fermer cette fenêtre ne coupe pas la musique.')}</p>
      )}
    </div>
  )
}
