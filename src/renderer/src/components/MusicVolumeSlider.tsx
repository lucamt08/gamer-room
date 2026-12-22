// Curseur « Musique » : le volume de la musique (Spotify, Deezer, Apple Music, radio, YouTube Music), à part du
// volume général de Windows. Affiché dans la fenêtre Son (AudioPicker.tsx) et dans Musique et vocal
// (MediaPanel.tsx). Côté Windows : main/musicVolume.ts, qui baisse aussi la musique tout seul, en douceur, dans
// le hub et pendant les bandes-annonces.
// Manette : gauche / droite règlent (5 % par cran), comme le volume général.
import { useEffect, useState } from 'react'
import { VOLUME_STEP } from './AudioPicker'
import { formatPercent, t } from '@shared/i18n'

/** Dernière valeur connue : le curseur s'affiche tout de suite à la bonne place en rouvrant une fenêtre. */
let lastLevel: number | null = null

export default function MusicVolumeSlider() {
  /** null = pas encore lu (le curseur garde sa place, invisible : la fenêtre ne change pas de taille) */
  const [level, setLevel] = useState<number | null>(lastLevel)

  useEffect(() => {
    window.api
      .musicVolume()
      .then((value) => {
        lastLevel = value
        setLevel(value)
      })
      .catch(() => {})
  }, [])

  /** Le curseur bouge : affiché tout de suite, la musique suit (sans attendre la réponse). */
  const change = (next: number): void => {
    lastLevel = next
    setLevel(next)
    void window.api.setMusicVolume(next)
  }

  const shown = level ?? 0
  return (
    <div
      className={`audio-volume music-volume${shown === 0 ? ' audio-muted' : ''}`}
      style={level === null ? { visibility: 'hidden' } : undefined}
    >
      <span className="music-volume-label" aria-hidden="true">
        ♫
      </span>
      <input
        type="range"
        min={0}
        max={100}
        step={VOLUME_STEP}
        value={shown}
        aria-label={t('Volume de la musique')}
        title={t('Volume de la musique (Spotify, Deezer, Apple Music, radio, YouTube Music). Baissé tout seul dans le menu et pendant les bandes-annonces.')}
        onChange={(e) => change(Number(e.target.value))}
      />
      <span className="audio-volume-value">{shown === 0 ? t('Coupée') : formatPercent(shown)}</span>
    </div>
  )
}
