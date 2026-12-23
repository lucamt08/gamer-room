// Le masque posé sur la fenêtre d'un autre programme dans le panneau (voir main/panelMask.ts) : une fenêtre
// transparente, juste au-dessus d'elle. Sa bande du haut cache la barre de titre de la fenêtre (icône du
// programme, titre, « Fermer » à la place) ; son cadre arrondit les coins. Le milieu est vide : on y voit la
// vraie fenêtre, et les clics y passent (le main ne laisse exister la fenêtre du masque que sur ses bords).
//
// Les couleurs : celles du cadre du panneau (.launcher-well dans styles.css, la même variable --panel-bezel),
// pour que le masque et le panneau du hub, dessous, ne fassent qu'un.
import { useEffect, useState } from 'react'
import type { PanelMaskState } from '@shared/types'
import { t } from '@shared/i18n'
import { ControlKey } from './ControlHints'

export default function PanelMask() {
  const [state, setState] = useState<PanelMaskState | null>(null)
  useEffect(() => window.api.onPanelMask(setState), [])
  // Apparition en fondu : la page est d'abord dessinée transparente, puis passe « visible » à l'image suivante
  const [faded, setFaded] = useState(false)
  const visible = !!state?.visible
  useEffect(() => {
    if (!visible) return setFaded(false)
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setFaded(true)))
    return () => cancelAnimationFrame(frame)
  }, [visible])
  if (!state) return null
  const { header, edge, hole, partial, radius } = state
  // L'ombre pleine du trou : l'épaisseur du cadre, ou tout le masque quand le trou ne montre qu'une partie de la fenêtre
  const spread = partial ? 4000 : edge + 2
  return (
    <div className={`panel-mask${visible && faded ? ' visible' : ''}${partial ? ' partial' : ''}`}>
      {/* Le trou : son ombre pleine peint le cadre ET les petits coins de la fenêtre qui dépassent de l'arrondi */}
      <div
        className={`panel-mask-hole${state.cover ? ' cover' : ''}`}
        style={{ ...hole, borderRadius: radius, boxShadow: `0 0 0 ${spread}px var(--panel-bezel)` }}
      />
      <header className="panel-mask-head" style={{ height: header, paddingLeft: edge + 4, paddingRight: edge + 4 }}>
        <span className="panel-mask-icon">
          {state.icon ? (
            <img src={state.icon} alt="" />
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 7h16l-1.2 11.2a2 2 0 0 1-2 1.8H7.2a2 2 0 0 1-2-1.8L4 7z" />
              <path d="M9 7V5.5a3 3 0 0 1 6 0V7" />
            </svg>
          )}
        </span>
        <span className="panel-mask-title">{state.title}</span>
        {state.canClose && (
          <button className="panel-mask-close" onClick={() => window.api.closeLauncherPanel()}>
            <ControlKey pad="face-right" keyName={t('Échap')} /> {t('Fermer')}
          </button>
        )}
      </header>
    </div>
  )
}
