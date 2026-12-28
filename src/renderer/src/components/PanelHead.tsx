// La bande du haut d'une fenêtre montrée dans Gamer Room : icône du programme, titre, « Fermer » (« Annuler », si le jeu ne peut
// pas démarrer sans elle : la quitter annule le lancement).
//
// Elle est dessinée DEUX fois, pile au même endroit : par le panneau (LauncherPanel.tsx), et par le masque posé sur la
// vraie fenêtre (PanelMask.tsx), qui cache sa barre de titre. Un seul composant pour les deux : quand le masque se
// pose ou s'en va, rien ne bouge à l'écran.
import { t } from '@shared/i18n'
import { ControlKey } from './ControlHints'

interface Props {
  title: string
  /** Icône du programme (image en data:…), ou null : un dessin de sac à la place */
  icon: string | null
  canClose: boolean
  /** Fermer annule le lancement (LauncherPanelState.quits) */
  quits: boolean
  /** Hauteur de la bande (pixels CSS) : elle couvre la barre de titre de la fenêtre */
  height: number
}

export default function PanelHead({ title, icon, canClose, quits, height }: Props) {
  return (
    <header className="panel-mask-head" style={{ height }}>
      <span className="panel-mask-icon">{icon ? <img src={icon} alt="" /> : <StoreIcon />}</span>
      <span className="panel-mask-title">{title}</span>
      {canClose && (
        <button className="panel-mask-close" onClick={() => window.api.closeLauncherPanel()}>
          <ControlKey pad="face-right" keyName={t('Échap')} /> {quits ? t('Annuler') : t('Fermer')}
        </button>
      )}
    </header>
  )
}

/** L'icône « magasin » quand on n'a pas celle du programme */
export function StoreIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 7h16l-1.2 11.2a2 2 0 0 1-2 1.8H7.2a2 2 0 0 1-2-1.8L4 7z" />
      <path d="M9 7V5.5a3 3 0 0 1 6 0V7" />
    </svg>
  )
}
