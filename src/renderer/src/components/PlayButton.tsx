// Le bouton « Jouer » (ou « Installer », « Installation 42 % », « Reprendre »), le même partout : sous le jeu
// (GameFooter.tsx), dans l'avant-lancement (LaunchStage.tsx) et dans la grande fiche (GameDetails.tsx).
// À mettre dans une rangée ActionRow, qui trace le trait de couleur sous lui. Allure : theme/action-row.css.
// Ses deux dessins (le triangle, la flèche du téléchargement) sont de vrais dessins, plus des caractères ▶ et ⬇ : ils
// changeaient d'allure selon la police.

import { useLayoutEffect, useRef, type ButtonHTMLAttributes, type CSSProperties } from 'react'
import type { Download } from '@shared/downloads'
import { downloadGauge, isDownloadWaiting } from '../downloads/downloadTexts'
import { breathe } from './morph'
import SwapText from './SwapText'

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
  /** Son téléchargement, s'il est en cours : une ligne grise sous le bouton, qui se remplit de la couleur de la palette.
      C'est le seul moment où il y a une ligne grise : elle montre ce qui reste. */
  download?: Download
  /** « Installer » vient d'être cliqué, la fenêtre du magasin arrive (useInstall.ts) : le trait sous le bouton respire.
      (Il respire aussi quand le magasin prépare le téléchargement, ou range les fichiers à la fin.) */
  opening?: boolean
}

export default function PlayButton({ label, install = false, download, opening = false, className, ...rest }: Props) {
  const ref = useRef<HTMLButtonElement>(null)
  const progress = downloadGauge(download)
  const waiting = opening || isDownloadWaiting(download)
  useLayoutEffect(() => (waiting ? breathe(ref.current!) : undefined), [waiting])
  return (
    <button
      ref={ref}
      type="button"
      className={`play-btn${progress !== undefined ? ' has-progress' : ''}${download?.state === 'paused' ? ' is-paused' : ''}${className ? ` ${className}` : ''}`}
      style={progress !== undefined ? ({ '--progress': `${progress}%` } as CSSProperties) : undefined}
      {...rest}
    >
      <span className="play-btn-icon">{install ? <InstallIcon /> : <PlayIcon />}</span>
      <SwapText className="play-btn-label" text={label} sense={opening ? 'opening' : 'ready'} />
      {progress !== undefined && <i className="action-gauge" aria-hidden="true" />}
    </button>
  )
}
