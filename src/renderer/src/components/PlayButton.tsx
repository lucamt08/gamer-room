// Le bouton « Jouer » (ou « Installer », « Installation 42 % », « Reprendre »), le même partout : sous le jeu
// (GameFooter.tsx), dans l'avant-lancement (LaunchStage.tsx) et dans la grande fiche (GameDetails.tsx).
// À mettre dans une rangée ActionRow, qui trace le trait de couleur sous lui. Allure : theme/action-row.css.
// Ses deux dessins (le triangle, la flèche du téléchargement) sont de vrais dessins, plus des caractères ▶ et ⬇ : ils
// changeaient d'allure selon la police.

import type { ButtonHTMLAttributes, CSSProperties } from 'react'

/** Le triangle « jouer », aux coins adoucis. Il prend la taille et la couleur du texte. */
export function PlayIcon() {
  return (
    <svg className="play-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 6.2v11.6L17.6 12z" fill="currentColor" stroke="currentColor" strokeWidth={2.4} strokeLinejoin="round" />
    </svg>
  )
}

/** La flèche « à installer ». */
export function InstallIcon() {
  return (
    <svg className="play-icon play-icon-install" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 4.5v10.7M7.4 10.8 12 15.4l4.6-4.6M5.5 19.5h13" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  /** Le jeu n'est pas sur le PC : la flèche au lieu du triangle. */
  install?: boolean
  /** Téléchargement en cours (0 à 100) : une ligne grise sous le bouton, qui se remplit de la couleur de la palette.
      C'est le seul moment où il y a une ligne grise : elle montre ce qui reste. */
  progress?: number
}

export default function PlayButton({ label, install = false, progress, className, ...rest }: Props) {
  return (
    <button
      type="button"
      className={`play-btn${progress !== undefined ? ' has-progress' : ''}${className ? ` ${className}` : ''}`}
      style={progress !== undefined ? ({ '--progress': `${progress}%` } as CSSProperties) : undefined}
      {...rest}
    >
      <span className="play-btn-icon">{install ? <InstallIcon /> : <PlayIcon />}</span>
      <span className="play-btn-label">{label}</span>
      {progress !== undefined && <i className="action-gauge" aria-hidden="true" />}
    </button>
  )
}
