// Menu en jeu : le SON. Le volume de Windows, celui de la musique, et par où le son sort (casque, enceintes…).
// Côté Windows : main/audioDevices.ts et main/musicVolume.ts. Les dernières valeurs connues sont gardées d'une ouverture
// à l'autre : le menu s'affiche tout de suite avec les bons chiffres.
import { useCallback, useEffect, useState } from 'react'
import type { AudioDevice, AudioVolume } from '@shared/types'
import type { IconName } from '../icons'

/** Un cran à la manette (%), comme partout dans l'appli. */
export const VOLUME_STEP = 5

let lastVolume: AudioVolume | null = null
let lastMusic: number | null = null
let lastOutputs: AudioDevice[] = []

/** « Casque (Razer Nari Ultimate - Game) » → « Casque » et « Razer Nari Ultimate - Game ». */
export function outputName(device: AudioDevice): { title: string; detail: string } {
  const parts = /^(.*?)\s*\((.*)\)\s*$/.exec(device.name)
  return parts && parts[1] ? { title: parts[1], detail: parts[2] } : { title: device.name, detail: '' }
}

/** Windows ne dit pas ce que c'est : on le devine à son nom (dans les langues les plus courantes). */
export function outputIcon(device: AudioDevice): IconName {
  if (/casque|écouteur|head(phone|set|phones)|ear(bud|phone)|airpod|buds|kopfhörer|auricular|cuffie|fone|słuchawk|наушник|ヘッド|イヤ|耳机/i.test(device.name)) return 'output'
  if (/hdmi|displayport|écran|monitor|display|\btv\b|télé|nvidia|amd high|bildschirm|pantalla|schermo|монитор|ディスプレイ|显示/i.test(device.name)) return 'tv'
  return 'speaker'
}

export interface MenuSound {
  /** null : pas encore lu, ou aucune sortie. */
  volume: AudioVolume | null
  setLevel: (level: number) => void
  toggleMute: () => void
  /** Le volume de la musique, à part (null : pas encore lu). */
  music: number | null
  setMusic: (level: number) => void
  outputs: AudioDevice[]
  /** Celle qui sert en ce moment. */
  output: AudioDevice | null
  pickOutput: (device: AudioDevice) => void
  /** Relit tout : le son a pu changer ailleurs (touches du clavier, autre programme, casque branché). */
  refresh: () => void
}

const percent = (value: number): number => Math.round(Math.min(100, Math.max(0, value)))

export function useSound(): MenuSound {
  const [volume, setVolume] = useState(lastVolume)
  const [music, setMusicLevel] = useState(lastMusic)
  const [outputs, setOutputs] = useState(lastOutputs)

  const readVolume = useCallback(() => {
    window.api
      .audioVolume()
      .then((state) => setVolume((lastVolume = state)))
      .catch(() => {})
  }, [])
  // (à chaque ouverture, et en arrivant sur la page « Son »)
  const refresh = useCallback(() => {
    readVolume()
    window.api
      .musicVolume()
      .then((level) => setMusicLevel((lastMusic = level)))
      .catch(() => {})
    window.api
      .audioOutputs()
      .then((list) => setOutputs((lastOutputs = list)))
      .catch(() => {})
  }, [readVolume])
  useEffect(refresh, [refresh])

  /** Affiché tout de suite ; Windows suit, sans attendre sa réponse. Monter le son le remet. */
  const setLevel = (value: number): void => {
    const level = percent(value)
    lastVolume = { level, muted: level > 0 ? false : (volume?.muted ?? false) }
    setVolume(lastVolume)
    void window.api.setAudioVolume(level)
  }

  const toggleMute = (): void => {
    if (!volume) return
    lastVolume = { ...volume, muted: !volume.muted }
    setVolume(lastVolume)
    void window.api.setAudioMuted(lastVolume.muted).then((state) => state && setVolume((lastVolume = state)))
  }

  const setMusic = (value: number): void => {
    lastMusic = percent(value)
    setMusicLevel(lastMusic)
    void window.api.setMusicVolume(lastMusic)
  }

  const pickOutput = (device: AudioDevice): void => {
    lastOutputs = outputs.map((one) => ({ ...one, isDefault: one.id === device.id }))
    setOutputs(lastOutputs)
    // (chaque sortie a son volume à elle)
    void window.api.setAudioOutput(device.id).then(readVolume, readVolume)
  }

  return { volume, setLevel, toggleMute, music, setMusic, outputs, output: outputs.find((one) => one.isDefault) ?? null, pickOutput, refresh }
}
