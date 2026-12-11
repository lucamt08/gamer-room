// La pastille de verre en haut à droite de l'accueil : rechercher, son, plein écran, et l'heure.
// Les boutons sont pour la souris (à la manette : L3 recherche, et tout le reste est dans les sections).

import { useEffect, useState } from 'react'
import TileIcon from './TileIcon'

interface Props {
  onSearch: () => void
  onSound: () => void
  onFullscreen: () => void
}

/** L'heure, ex. « 22:37 ». */
const timeNow = (): string => new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

export default function StatusPill({ onSearch, onSound, onFullscreen }: Props) {
  const [time, setTime] = useState(timeNow)
  useEffect(() => {
    // (toutes les 5 s : l'heure change au plus 5 s après la minute)
    const timer = window.setInterval(() => setTime(timeNow()), 5000)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className="status-pill glass">
      <button type="button" tabIndex={-1} className="status-pill-btn" onClick={onSearch} title="Rechercher un jeu (Ctrl+F)">
        <TileIcon name="search" size={20} />
      </button>
      <span className="status-pill-sep" />
      <button type="button" tabIndex={-1} className="status-pill-btn" onClick={onSound} title="Sortie du son">
        <TileIcon name="speaker" size={20} />
      </button>
      <button type="button" tabIndex={-1} className="status-pill-btn" onClick={onFullscreen} title="Plein écran (F11)">
        <TileIcon name="fullscreen" size={20} />
      </button>
      <span className="status-pill-sep" />
      <span className="status-pill-time">{time}</span>
    </div>
  )
}
