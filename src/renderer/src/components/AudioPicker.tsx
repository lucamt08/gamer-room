// Fenêtre « Son » du hub (bouton haut-parleur de la barre du haut) :
//   - en haut, le VOLUME de Windows : une jauge (gauche / droite à la manette, 5 % par cran ; A coupe / remet le son) ;
//   - le volume de la MUSIQUE, à part (MusicVolumeSlider.tsx : Spotify, radio… baissés tout seuls dans le menu) ;
//   - dessous, la SORTIE du son (casque, enceintes, écran…) : un clic (ou A) en choisit une et ferme la fenêtre.
// Le menu en jeu a les mêmes réglages (gamemenu/, OverlayPanel.tsx). Côté Windows : main/audioDevices.ts.
import { forwardRef, useEffect, useRef, useState } from 'react'
import type { AudioDevice, AudioVolume } from '@shared/types'
import { formatPercent, t } from '@shared/i18n'
import Modal from './Modal'
import { ICON_MUTED, ICON_SOUND } from './soundIcons'
import MusicVolumeSlider from './MusicVolumeSlider'
import { focusOptions } from '../input/focusNav'

/** Un cran de la jauge du volume (%) : à la manette, 20 appuis pour aller de 0 à 100. */
export const VOLUME_STEP = 5

interface Props {
  onClose: () => void
  /** La sortie a été changée (pour afficher « Le son sort par … »). */
  onChanged: (device: AudioDevice) => void
}

const AudioPicker = forwardRef<HTMLDivElement, Props>(function AudioPicker({ onClose, onChanged }, ref) {
  /** null = liste en cours de lecture. */
  const [devices, setDevices] = useState<AudioDevice[] | null>(null)
  const [volume, setVolume] = useState<AudioVolume | null>(null)
  const [error, setError] = useState(false)
  const sliderRef = useRef<HTMLInputElement>(null)
  /** Le volume arrive un instant après l'ouverture : on met alors le focus sur sa jauge (une seule fois). */
  const focusedOnce = useRef(false)
  useEffect(() => {
    if (volume && !focusedOnce.current && sliderRef.current) {
      focusedOnce.current = true
      sliderRef.current.focus(focusOptions(false)) // (à la manette : cadre toujours dessiné, voir focusNav.ts)
    }
  }, [volume])

  useEffect(() => {
    window.api
      .audioOutputs()
      .then(setDevices)
      .catch(() => setError(true))
    window.api
      .audioVolume()
      .then(setVolume)
      .catch(() => setVolume(null))
  }, [])

  const pick = (device: AudioDevice): void => {
    void window.api.setAudioOutput(device.id).then(() => onChanged(device))
    onClose()
  }

  /** La jauge bouge : on l'affiche tout de suite, et Windows suit (sans attendre sa réponse). */
  const changeLevel = (level: number): void => {
    setVolume({ level, muted: level > 0 ? false : (volume?.muted ?? false) })
    void window.api.setAudioVolume(level)
  }

  const toggleMute = (): void => {
    if (!volume) return
    setVolume({ ...volume, muted: !volume.muted })
    void window.api.setAudioMuted(!volume.muted).then((state) => state && setVolume(state))
  }

  return (
    <Modal ref={ref} title={t('Son')} onClose={onClose} className="audio-modal">
      {/* Le volume en premier : la fenêtre s'ouvre dessus (Modal.tsx donne le focus au premier élément) */}
      {volume && (
        <div className={`audio-volume${volume.muted ? ' audio-muted' : ''}`}>
          <input
            ref={sliderRef}
            type="range"
            min={0}
            max={100}
            step={VOLUME_STEP}
            value={volume.level}
            aria-label={t('Volume')}
            onChange={(e) => changeLevel(Number(e.target.value))}
            // A à la manette « clique » sur la jauge (input/focusNav.ts) : on coupe / remet le son.
            // Un vrai clic de souris (detail > 0) sert juste à la faire glisser.
            onClick={(e) => e.detail === 0 && toggleMute()}
          />
          <span className="audio-volume-value">{volume.muted ? t('Coupé') : formatPercent(volume.level)}</span>
          <button
            className="btn btn-ghost audio-mute"
            onClick={toggleMute}
            title={volume.muted ? t('Remettre le son') : t('Couper le son')}
            aria-label={volume.muted ? t('Remettre le son') : t('Couper le son')}
          >
            {volume.muted ? ICON_MUTED : ICON_SOUND}
          </button>
        </div>
      )}

      <p className="form-section">{t('Musique')}</p>
      <MusicVolumeSlider />

      <p className="form-section">{t('Sortie du son')}</p>
      <div className="audio-choices">
        {error && <p className="hint">{t('Impossible de lire les sorties du son de Windows.')}</p>}
        {devices?.length === 0 && <p className="hint">{t('Aucune sortie du son branchée.')}</p>}
        {devices?.map((device) => (
          <button
            key={device.id}
            className={`btn audio-choice${device.isDefault ? ' btn-active' : ''}`}
            onClick={() => pick(device)}
          >
            <span className="audio-choice-mark" aria-hidden="true">
              {device.isDefault ? '✓' : ''}
            </span>
            {device.name}
          </button>
        ))}
      </div>
      <p className="hint audio-help">
        {t('Manette : gauche / droite règlent le volume, A coupe ou remet le son.')}
      </p>
    </Modal>
  )
})

export default AudioPicker
