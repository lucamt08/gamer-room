// Premier démarrage, étape « Ton PC » : ce qu'il y a dans ce PC (écran, carte graphique, processeur et mémoire,
// manette, son), une ligne après l'autre, et ce que Gamer Room en fait. Deux réglages s'y changent : le mouvement
// du fond animé (backgroundMotion) et le bouton Xbox / PS qui ouvre Gamer Room (guideButton).
// Le matériel vient du main (main/pcHardware.ts) ; la manette et le son, comme ailleurs dans l'interface
// (« Mes manettes » : controllers/identify.ts ; tiroir Son : window.api.audioOutputs).
import { useEffect, useState, type ReactElement, type ReactNode } from 'react'
import type { AudioDevice, ControllerDevice, PcHardware, Settings } from '@shared/types'
import { describeControllers, type ConnectedController } from '../controllers/identify'
import { FAMILY_LABEL } from '../controllers/controllerFamily'
import { usablePads } from '../input/useGamepad'
import type { StepProps } from './FirstRun'

/** Le nom du bouton du milieu, selon la manette. */
function guideName(pad: ConnectedController | undefined): string {
  if (!pad) return 'Xbox / PS'
  if (pad.family === 'dualsense' || pad.family === 'ds4') return 'PS'
  if (pad.family === 'switch-pro') return 'Home'
  return 'Xbox'
}

const MOTIONS: { id: Settings['backgroundMotion']; label: string }[] = [
  { id: 'normal', label: 'En mouvement' },
  { id: 'slow', label: 'Ralenti' },
  { id: 'still', label: 'Fixe' }
]

interface Row {
  id: string
  label: string
  value: string
  detail?: string
  effect: string
  control?: ReactNode
  empty?: boolean
}

/** Les manettes branchées, relues chaque seconde (une manette branchée pendant qu'on regarde apparaît). */
function useControllers(): ConnectedController[] {
  const [list, setList] = useState<ConnectedController[]>([])
  useEffect(() => {
    let devices: ControllerDevice[] = []
    let alive = true
    let last = ''
    const refresh = async (): Promise<void> => {
      devices = await window.api.listControllers().catch(() => devices)
      if (!alive) return
      const found = describeControllers(usablePads(), devices)
      const signature = found.map((c) => c.key + c.name).join('|')
      if (signature !== last) {
        last = signature
        setList(found)
      }
    }
    void refresh()
    const timer = setInterval(() => void refresh(), 1000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [])
  return list
}

export default function PcStep({ next, settings, save }: StepProps): ReactElement {
  const [hardware, setHardware] = useState<PcHardware | null>(null)
  const [output, setOutput] = useState<AudioDevice | null | undefined>(undefined)
  const pads = useControllers()

  useEffect(() => {
    void window.api.pcHardware().then(setHardware)
    void window.api
      .audioOutputs()
      .then((list) => setOutput(list.find((d) => d.isDefault) ?? list[0] ?? null))
      .catch(() => setOutput(null))
  }, [])

  const pad = pads[0]
  const rows: Row[] = hardware
    ? [
        {
          id: 'screen',
          label: 'Écran',
          value: hardware.screen.label,
          detail: `${hardware.screen.width} × ${hardware.screen.height} · ${hardware.screen.hz} Hz`,
          effect:
            hardware.screen.hz > 60
              ? `Gamer Room le prend en entier, et ses animations suivent tes ${hardware.screen.hz} Hz.`
              : 'Gamer Room le prend en entier.'
        },
        {
          id: 'gpu',
          label: 'Carte graphique',
          value: hardware.gpu?.name ?? 'Pas reconnue',
          detail: hardware.gpu && hardware.gpu.count > 1 ? `La plus puissante de tes ${hardware.gpu.count} cartes` : undefined,
          effect: hardware.onBattery
            ? 'Tu es sur batterie : un fond ralenti ou fixe la fait durer plus longtemps.'
            : 'C’est elle qui dessine le fond animé. S’il saccade, ralentis-le ou fige-le.',
          control: (
            <div className="fr-seg" role="radiogroup" aria-label="Mouvement du fond animé">
              {MOTIONS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={settings.backgroundMotion === m.id}
                  className={`fr-seg-opt${settings.backgroundMotion === m.id ? ' is-on' : ''}`}
                  onClick={() => void save({ backgroundMotion: m.id })}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )
        },
        {
          id: 'cpu',
          label: 'Processeur et mémoire',
          value: hardware.cpu || 'Processeur',
          detail: `${hardware.memoryGb} Go de mémoire`,
          effect: 'Pendant tes parties, Gamer Room s’efface pour laisser toute la place au jeu.'
        },
        pad
          ? {
              id: 'pad',
              label: 'Manette',
              value: pad.name || FAMILY_LABEL[pad.family],
              detail: pad.connection || undefined,
              effect: `Appui court sur le bouton ${guideName(pad)} : le hub. Appui long : le menu sur le côté.`,
              control: (
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.guideButton}
                  className={`fr-mini-toggle settings-switch${settings.guideButton ? ' is-on' : ''}`}
                  onClick={() => void save({ guideButton: !settings.guideButton })}
                >
                  <span>Le bouton {guideName(pad)} ouvre Gamer Room</span>
                  <span className="settings-switch-track" aria-hidden="true">
                    <span />
                  </span>
                </button>
              )
            }
          : {
              id: 'pad',
              label: 'Manette',
              value: 'Pas de manette branchée',
              effect: 'Branche-la quand tu veux : elle sera reconnue tout de suite.',
              empty: true
            },
        output
          ? {
              id: 'sound',
              label: 'Son',
              value: output.name,
              effect: 'Les sons de Gamer Room passent par là. Tu pourras changer de sortie dans le bandeau du haut.'
            }
          : { id: 'sound', label: 'Son', value: output === undefined ? '…' : 'Pas de sortie trouvée', effect: '', empty: true }
      ]
    : []

  return (
    <div className="fr-form fr-wide">
      <div className="fr-head-row">
        <div>
          <h1 className="fr-title">Ton PC</h1>
          <p className="fr-text">On a regardé ce qu’il y a dedans, et on a tout réglé pour lui. Change ce que tu veux.</p>
        </div>
        <p className={`fr-scan${hardware ? ' is-done' : ''}`} style={{ '--n': rows.length } as React.CSSProperties}>
          {hardware ? 'Tout est réglé' : 'On regarde ton PC…'}
        </p>
      </div>

      <div className="fr-hw-list">
        {rows.map((row, i) => (
          <div key={row.id} className={`fr-hw${row.empty ? ' is-empty' : ''}`} style={{ '--i': i } as React.CSSProperties}>
            <span className="fr-hw-what">
              <span className="fr-label">{row.label}</span>
              <span className="fr-hw-value">{row.value}</span>
              {row.detail && <span className="fr-hw-detail">{row.detail}</span>}
            </span>
            <span className="fr-hw-effect">{row.effect}</span>
            <span className="fr-hw-control">{row.control}</span>
          </div>
        ))}
      </div>

      <div className="fr-actions">
        <button type="button" className="fr-btn fr-btn-main" onClick={next} data-autofocus>
          Continuer
        </button>
      </div>
    </div>
  )
}
