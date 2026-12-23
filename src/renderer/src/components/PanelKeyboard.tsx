// Clavier virtuel de la manette pour la fenêtre d'un AUTRE programme montrée dans le panneau des fenêtres (page de
// connexion d'un launcher, code à taper…). C'est une petite fenêtre à part (« #panel-keyboard »), posée par-dessus
// tout par main/panelKeyboard.ts, qui ne prend jamais la main : les lettres vont à la fenêtre du programme.
//
// Ici, seulement le DESSIN : c'est le processus principal qui lit la manette, choisit la touche et tape (il nous
// envoie quelle touche est choisie). Aucun texte tapé n'arrive ici : Gamer Room ne le voit pas et ne le garde pas,
// d'où l'absence de la ligne « ce que tu écris » du clavier du hub (VirtualKeyboard.tsx).
// Les touches marchent aussi à la souris (clic).
import { useEffect, useState } from 'react'
import { keyboardRows, upperKey, type PanelKeyboardState } from '@shared/keyboardLayout'
import { t } from '@shared/i18n'
import PadGlyph from './PadGlyph'

export default function PanelKeyboard() {
  const [state, setState] = useState<PanelKeyboardState | null>(null)
  useEffect(() => {
    const stop = window.api.onPanelKeyboard(setState)
    // « Je suis prêt » : le main envoie alors ce qu'il faut dessiner, puis montre la fenêtre
    window.api.panelKeyboardReady()
    return stop
  }, [])
  if (!state) return null

  const rows = keyboardRows(state.page, 'window')
  return (
    <div className={`vkb vkb-window${state.leaving ? ' leaving' : ''}`} role="dialog" aria-label={t('Clavier virtuel')}>
      <p className="vkb-note">
        {t('Ce que tu écris va directement dans la fenêtre de {store} : Gamer Room ne le voit pas et ne le garde pas.', { store: state.store })}
      </p>
      <div className="vkb-keys">
        {rows.map((row, r) => (
          <div className="vkb-row" key={r}>
            {row.map((key, c) => {
              const active = r === state.row && c === Math.min(state.col, row.length - 1)
              const on = key.action === 'shift' && state.shift !== 'off'
              return (
                <button
                  key={c}
                  type="button"
                  tabIndex={-1}
                  className={`vkb-key${active ? ' vkb-key-active' : ''}${on ? ' vkb-key-on' : ''}${key.action ? ' vkb-key-special' : ''}`}
                  style={{ flexGrow: key.width }}
                  onClick={() => window.api.pressPanelKey(r, c)}
                >
                  {key.action === 'shift' && state.shift === 'locked'
                    ? '⇪'
                    : key.text && state.shift !== 'off'
                      ? upperKey(key.label)
                      : key.label}
                  {key.pad && (
                    <span className="vkb-pad">
                      <PadGlyph name={key.pad} size={14} />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        ))}
      </div>
      {/* Ce clavier ne s'ouvre qu'à la manette (bouton du haut, voir main/panelGamepad.ts) : l'aide montre donc
          ses boutons, comme sous la fenêtre du panneau (LauncherPanel.tsx). Les autres boutons sont dessinés en
          petit sur les touches. */}
      <p className="vkb-help vkb-window-help">
        <span>
          <PadGlyph name="face-down" size={16} /> {t('Taper la lettre')}
        </span>
        <span>
          <PadGlyph name="face-right" size={16} /> {t('Fermer le clavier')}
        </span>
      </p>
    </div>
  )
}
