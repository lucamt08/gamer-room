// Panneau « fenêtre dans Gamer Room » : la VRAIE fenêtre d'un autre programme (Steam, Epic…, une question
// pendant un lancement) est montrée au milieu de ce panneau. Affiché par le hub (App.tsx) ou par l'écran de
// chargement (CurtainApp.tsx) : toujours le même rendu, partout.
//
// Le cadre du milieu (.launcher-slot) est une place vide : le main y pose la fenêtre de l'autre programme
// (voir main/launcherEmbed.ts). On lui envoie donc la position et la taille de ce cadre dès qu'elles changent.
// Gamer Room ne voit pas ce qui est tapé dans la fenêtre (mot de passe…) : c'est celle de l'autre programme.
import { useEffect, useRef, useState } from 'react'
import type { LauncherPanelState, PanelPadState } from '@shared/types'

/** Durée du fondu de fermeture (ms), comme .launcher-panel.closing dans styles.css */
const CLOSE_FADE_MS = 220

/**
 * L'état du panneau, envoyé par le processus principal. Fermé : il reste affiché le temps d'un fondu
 * (`closing`), au lieu de disparaître d'un coup en laissant voir un cadre vide.
 */
export function useLauncherPanel(): { state: LauncherPanelState; closing: boolean } | null {
  const [panel, setPanel] = useState<{ state: LauncherPanelState; closing: boolean } | null>(null)
  useEffect(
    () =>
      window.api.onLauncherPanel((state) => {
        if (state.open) setPanel({ state, closing: false })
        else setPanel((previous) => (previous ? { ...previous, closing: true } : null))
      }),
    []
  )
  const closing = panel?.closing ?? false
  useEffect(() => {
    if (!closing) return
    const timer = setTimeout(() => setPanel((p) => (p?.closing ? null : p)), CLOSE_FADE_MS)
    return () => clearTimeout(timer)
  }, [closing])
  return panel
}

interface Props {
  state: LauncherPanelState
  /** En train de se fermer (fondu) */
  closing?: boolean
}

export default function LauncherPanel({ state, closing = false }: Props) {
  const slotRef = useRef<HTMLDivElement>(null)
  // La manette dans le panneau (aide + boutons de la fenêtre), envoyée par main/panelGamepad.ts
  const [pad, setPad] = useState<PanelPadState | null>(null)
  useEffect(() => window.api.onLauncherPanelPad(setPad), [])

  // Taille du cadre : celle de la fenêtre (pixels réels → pixels CSS), sans dépasser l'écran
  const ratio = window.devicePixelRatio || 1
  const width = state.width ? state.width / ratio : 960
  const height = state.height ? state.height / ratio : 600

  // Envoie la place du cadre au main (à l'ouverture, quand la fenêtre change de taille, quand le cadre bouge)
  useEffect(() => {
    const slot = slotRef.current
    if (!slot || closing) return
    const send = (): void => {
      const r = slot.getBoundingClientRect()
      window.api.setLauncherPanelSlot({ x: r.left, y: r.top, width: r.width, height: r.height })
    }
    send()
    const observer = new ResizeObserver(send)
    observer.observe(slot)
    window.addEventListener('resize', send)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', send)
    }
  }, [state.phase, width, height, closing])

  return (
    <div className={`launcher-panel${closing ? ' closing' : ''}`}>
      <header className="launcher-panel-header">
        <div>
          <h2>{state.title}</h2>
          <p className="hint">
            C'est la vraie fenêtre de {state.store} : ce que tu y tapes (identifiant, mot de passe) va directement à{' '}
            {state.store}, Gamer Room ne le voit pas.
          </p>
        </div>
        <div className="launcher-panel-actions">
          {state.canDetach && (
            <button className="btn" onClick={() => window.api.closeLauncherPanel(true)} title="Afficher la fenêtre normalement, en dehors de Gamer Room">
              Ouvrir à part
            </button>
          )}
          {state.canClose && (
            <button className="btn" onClick={() => window.api.closeLauncherPanel()}>
              Fermer <kbd>Échap</kbd>/<kbd>B</kbd>
            </button>
          )}
        </div>
      </header>

      <div className="launcher-panel-stage">
        <div
          ref={slotRef}
          className="launcher-slot"
          style={{ width: `min(${width}px, 94vw)`, height: `min(${height}px, calc(100vh - 210px))` }}
        >
          {/* Visible seulement tant que la fenêtre n'est pas posée par-dessus */}
          {state.phase === 'waiting' && !closing && (
            <div className="launcher-slot-waiting">
              <div className="loading-bar">
                <div className="loading-bar-fill" />
              </div>
              <p className="hint">Ouverture de {state.store}…</p>
            </div>
          )}
        </div>
      </div>

      <PadFooter pad={closing ? null : pad} />
    </div>
  )
}

/**
 * Sous la fenêtre : les boutons lus dans la fenêtre (gros, façon console : la croix en choisit un, A appuie,
 * ou un clic) et l'aide de la manette (voir main/panelGamepad.ts). Rien sans manette branchée (sauf les
 * boutons, qui marchent aussi à la souris).
 */
function PadFooter({ pad }: { pad: PanelPadState | null }) {
  if (!pad) return <footer className="launcher-pad" />
  const choosing = pad.connected && pad.mode === 'buttons'
  return (
    <footer className="launcher-pad">
      {pad.buttons.length > 0 && (
        <div className="launcher-pad-buttons">
          {pad.buttons.map((name, index) => (
            <button
              key={`${index}-${name}`}
              className={`launcher-pad-button${choosing && index === pad.selected ? ' selected' : ''}`}
              onClick={() => window.api.pressLauncherPanelButton(index)}
            >
              {name}
              {choosing && index === pad.selected && <kbd>A</kbd>}
            </button>
          ))}
        </div>
      )}
      {pad.connected && (
        <p className="launcher-pad-help">
          <span className={pad.mode === 'mouse' ? 'active' : ''}>
            {/* A ne clique qu'après avoir visé (voir main/panelGamepad.ts) */}
            <kbd>Stick&nbsp;G</kbd> {pad.aimed ? 'Curseur' : 'Viser d’abord'} · <kbd>A</kbd> Cliquer
          </span>
          <span className={choosing ? 'active' : ''}>
            <kbd>✚</kbd> {pad.buttons.length > 0 ? 'Choisir un bouton' : 'Aller aux boutons'}
          </span>
          <span>
            <kbd>X</kbd> Clic droit · <kbd>Stick&nbsp;D</kbd> Défiler
          </span>
          <span>
            <kbd>B</kbd> {pad.canClose ? 'Fermer' : 'Annuler'}
          </span>
        </p>
      )}
    </footer>
  )
}
