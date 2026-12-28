// Le masque posé sur la fenêtre d'un autre programme dans le panneau (voir main/panelMask.ts) : une fenêtre
// transparente, juste au-dessus d'elle. Sa bande du haut cache la barre de titre de la fenêtre (icône du
// programme, titre, « Fermer » à la place) ; son cadre arrondit les coins. Le milieu est vide : on y voit la
// vraie fenêtre, et les clics y passent (le main ne laisse exister la fenêtre du masque que sur ses bords).
//
// Le panneau du hub dessine le même cadre dessous (LauncherPanel.tsx) : même couleur (--panel-bezel), mêmes bords, même
// bande (PanelHead.tsx). Quand le masque se pose ou s'en va, rien ne bouge à l'écran.
import { useEffect, useRef, useState } from 'react'
import type { PanelMaskState } from '@shared/types'
import PanelHead from './PanelHead'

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
  // Le main attend que le masque soit VRAIMENT à l'écran, ses fondus finis, pour glisser la fenêtre dessous (main/paintAck.ts)
  const maskRef = useRef<HTMLDivElement>(null)
  const paintId = state?.paintId
  useEffect(() => {
    if (paintId === undefined || !faded) return
    let stopped = false
    const fades = maskRef.current!.getAnimations({ subtree: true }).map((fade) => fade.finished)
    void Promise.allSettled(fades).then(() =>
      requestAnimationFrame(() => requestAnimationFrame(() => stopped || void window.api.painted(paintId)))
    )
    return () => {
      stopped = true
    }
  }, [paintId, faded])
  if (!state) return null
  const { header, edge, hole, partial, radius } = state
  // L'ombre pleine du trou : l'épaisseur du cadre, ou tout le masque quand le trou ne montre qu'une partie de la fenêtre
  const spread = partial ? 4000 : edge + 2
  return (
    <div ref={maskRef} className={`panel-mask${visible && faded ? ' visible' : ''}`}>
      {/* Le trou : son ombre pleine peint le cadre ET les petits coins de la fenêtre qui dépassent de l'arrondi */}
      <div
        className={`panel-mask-hole${state.cover ? ' cover' : ''}`}
        style={{ ...hole, borderRadius: radius, boxShadow: `0 0 0 ${spread}px var(--panel-bezel)` }}
      />
      <PanelHead title={state.title} icon={state.icon} canClose={state.canClose} quits={state.quits} height={header} />
    </div>
  )
}
