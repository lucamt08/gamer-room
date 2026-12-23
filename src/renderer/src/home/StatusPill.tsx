// La pastille de verre en haut à droite de l'accueil : rechercher, son, plein écran, et l'heure.
// À la manette (ou aux flèches) : « haut » depuis la rangée de jeux y monte ; `focus` dit quel bouton est choisi.

import { useEffect, useState } from 'react'
import TileIcon from './TileIcon'
import { locale, t } from '@shared/i18n'
import { useLanguage } from '../i18n/language'

interface Props {
  onSearch: () => void
  onSound: () => void
  onFullscreen: () => void
  /** Bouton choisi à la manette : 0 = rechercher, 1 = son, 2 = plein écran ; -1 (ou absent) = aucun. */
  focus?: number
}

/** L'heure, ex. « 22:37 ». */
const timeNow = (): string => new Date().toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })

export default function StatusPill({ onSearch, onSound, onFullscreen, focus = -1 }: Props) {
  const focusClass = (index: number): string => (focus === index ? ' status-pill-focus pad-focus' : '')
  const [time, setTime] = useState(timeNow)
  const lang = useLanguage() // (l'heure s'écrit autrement selon la langue)
  useEffect(() => {
    setTime(timeNow())
    // (toutes les 5 s : l'heure change au plus 5 s après la minute)
    const timer = window.setInterval(() => setTime(timeNow()), 5000)
    return () => clearInterval(timer)
  }, [lang])

  return (
    <div className="status-pill glass">
      <button type="button" tabIndex={-1} className={`status-pill-btn${focusClass(0)}`} onClick={onSearch} title={t('Rechercher un jeu (Ctrl+F)')}>
        <TileIcon name="search" size={20} />
      </button>
      <span className="status-pill-sep" />
      <button type="button" tabIndex={-1} className={`status-pill-btn${focusClass(1)}`} onClick={onSound} title={t('Sortie du son')}>
        <TileIcon name="speaker" size={20} />
      </button>
      <button type="button" tabIndex={-1} className={`status-pill-btn${focusClass(2)}`} onClick={onFullscreen} title={t('Plein écran (F11)')}>
        <TileIcon name="fullscreen" size={20} />
      </button>
      <span className="status-pill-sep" />
      <span className="status-pill-time">{time}</span>
    </div>
  )
}
