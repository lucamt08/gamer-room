// Barre de volume des bandes-annonces, sous les boutons du jeu dans sa fiche (GameDetails.tsx).
// Un clic sur le haut-parleur coupe / remet le son ; la barre règle le volume de 0 à 100.
// À la manette (ou aux flèches) : descendre jusqu'à la barre, puis gauche / droite ; A coupe / remet le son.
// Le volume est retenu dans les paramètres (settings.json, « trailerVolume ») : il sert pour toutes les fiches,
// et au prochain démarrage de Gamer Room. Pareil pour l'interrupteur « Bande-annonce » de la fiche (« showTrailers »).
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { t } from '@shared/i18n'

/** Volume quand les paramètres ne sont pas encore lus (le même que dans main/settings.ts). */
const DEFAULT_VOLUME = 40

/** Le volume des bandes-annonces et de quoi le changer (souris, clavier ou manette). */
export interface TrailerVolumeControl {
  /** De 0 (coupé) à 100. */
  volume: number
  setVolume: (volume: number) => void
  /** Coupe le son, ou le remet au volume d'avant. */
  toggleMute: () => void
  /**
   * Bandes-annonces voulues ? (interrupteur « Bande-annonce » de la fiche). null tant que les paramètres ne
   * sont pas lus : la fiche attend avant de choisir entre vidéo et image.
   */
  enabled: boolean | null
  /** Active / désactive les bandes-annonces (interrupteur de la fiche), retenu dans les paramètres. */
  setEnabled: (enabled: boolean) => void
}

/** Le volume des bandes-annonces : lu puis enregistré dans les paramètres. */
export function useTrailerVolume(): TrailerVolumeControl {
  const [volume, setVolume] = useState(DEFAULT_VOLUME)
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const saveTimer = useRef(0)
  /** Volume avant de couper le son (remis au clic suivant sur le haut-parleur). */
  const beforeMute = useRef(DEFAULT_VOLUME)

  useEffect(() => {
    let cancelled = false
    window.api
      .getSettings()
      .then((s) => {
        if (cancelled) return
        if (typeof s.trailerVolume === 'number') setVolume(s.trailerVolume)
        setEnabled(s.showTrailers !== false)
      })
      .catch(() => !cancelled && setEnabled(true))
    return () => {
      cancelled = true
    }
  }, [])

  const change = (next: number): void => {
    const value = Math.max(0, Math.min(100, Math.round(next)))
    setVolume(value)
    // Enregistré un peu après le dernier mouvement (pas à chaque pixel pendant qu'on fait glisser)
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => void window.api.saveSettings({ trailerVolume: value }), 400)
  }
  const toggleMute = (): void => {
    if (volume > 0) {
      beforeMute.current = volume
      change(0)
    } else change(beforeMute.current || DEFAULT_VOLUME)
  }
  const changeEnabled = (next: boolean): void => {
    setEnabled(next)
    void window.api.saveSettings({ showTrailers: next })
  }
  return { volume, setVolume: change, toggleMute, enabled, setEnabled: changeEnabled }
}

/** Haut-parleur : barré si coupé, avec 1 ou 2 ondes selon le volume. */
function SpeakerIcon({ volume }: { volume: number }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
      {volume === 0 ? (
        <path d="M16 9.5l5 5m0-5l-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      ) : (
        <>
          <path d="M15.5 9.2a4 4 0 0 1 0 5.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          {volume > 50 && (
            <path d="M18.2 6.6a7.6 7.6 0 0 1 0 10.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          )}
        </>
      )}
    </svg>
  )
}

interface Props {
  control: TrailerVolumeControl
  /** false tant que la vidéo ne joue pas : la barre garde sa place mais reste invisible. */
  visible: boolean
  /** Choisie à la manette / au clavier : gauche / droite règlent le volume, A coupe le son (GameDetails.tsx). */
  padFocus: boolean
}

export default function TrailerVolume({ control, visible, padFocus }: Props) {
  const { volume, setVolume, toggleMute } = control
  return (
    <div
      className={`gd-volume glass${visible ? ' visible' : ''}${padFocus ? ' gd-pad-focus' : ''}`}
      aria-hidden={!visible}
    >
      <button
        className="gd-volume-mute"
        tabIndex={-1}
        onClick={toggleMute}
        aria-label={volume > 0 ? t('Couper le son de la bande-annonce') : t('Remettre le son de la bande-annonce')}
      >
        <SpeakerIcon volume={volume} />
      </button>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={volume}
        aria-label={t('Volume de la bande-annonce')}
        // (pas de focus clavier : les flèches sont gérées par la fiche, comme la manette)
        tabIndex={-1}
        // (la partie remplie de la barre suit le volume, voir .gd-volume dans styles.css)
        style={{ '--fill': `${volume}%` } as CSSProperties}
        onChange={(e) => setVolume(Number(e.target.value))}
        // (lâché après un glisser à la souris : on rend le focus, sinon les flèches du clavier bougeraient la barre)
        onPointerUp={(e) => e.currentTarget.blur()}
      />
      <span className="gd-volume-value">{volume}</span>
    </div>
  )
}
