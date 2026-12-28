// L'AVANT-LANCEMENT (DA principale, App.tsx). A (ou Entrée) sur le carrousel ne lance pas le jeu tout de suite : on
// « monte » vers lui. La vraie boîte de l'étagère se décale à gauche et se tourne vers ses infos, les autres cartes
// s'écartent (ShelfScene.setStaged) ; ce qu'il y a autour (onglets, nom du jeu sous l'étagère) descend et s'efface ;
// et les infos du jeu DESCENDENT d'en haut se poser à droite de la boîte. C'est l'inverse des étages du hub, qui
// arrivent par le bas.
//  - gauche / droite : choisir un bouton (Jouer, Infos, Retour) ; A : le bouton choisi (Jouer au départ) ;
//  - View / I : la grande fiche du jeu ; B / Échap (ou un clic à côté) : retour aux jeux, tout reprend sa place.
// Pas de copie de la jaquette par-dessus l'étagère : c'est la boîte 3D elle-même qui bouge, il n'y a donc jamais de
// « coupure » entre deux images de la jaquette.

import { useLayoutEffect, useState, type MouseEvent } from 'react'
import type { Download } from '@shared/downloads'
import type { Game } from '@shared/types'
import { t } from '@shared/i18n'
import { downloadStateText } from '../downloads/downloadTexts'
import { stageRect } from '../shelf3d/stageRect'
import ActionRow from './ActionRow'
import PlayButton from './PlayButton'
import './launchStage.css'

/** Une info du jeu (« Temps de jeu » : « 12 h 30 »). */
export interface GameFact {
  label: string
  value: string
}

/** Les boutons, de gauche à droite (l'ordre de la manette). */
export const STAGE_BUTTONS = ['play', 'details', 'back'] as const
export type StageButton = (typeof STAGE_BUTTONS)[number]

interface Props {
  game: Game
  /** D'où vient le jeu : « Steam », « Epic Games », « Jeu local »… */
  origin: string
  facts: GameFact[]
  /** « Jouer », « Installer », « Installation 42 % », ou « Reprendre le jeu » (partie en cours). */
  playLabel: string
  /** Son téléchargement, s'il est en cours. */
  download?: Download
  /** « Installer » vient d'être cliqué : la fenêtre du magasin arrive. */
  opening: boolean
  /** Ce jeu est en cours de partie (hub rouvert par le bouton Xbox / PS) : « Partie en cours » au lieu de « Prêt à jouer ». */
  playing: boolean
  /** Bouton choisi (numéro dans STAGE_BUTTONS). */
  focus: number
  /** En train de se refermer : les infos remontent et s'effacent. */
  leaving: boolean
  /** Le jeu se lance depuis l'avant-lancement : plus aucun bouton ne répond (tout s'efface avec le hub). */
  launching: boolean
  /** La grande fiche du jeu est ouverte par-dessus (Infos) : les infos s'effacent, elles reviennent à sa fermeture. */
  covered: boolean
  onFocus: (index: number) => void
  onChoose: (button: StageButton) => void
}

/** Écart entre la carte et ses infos (px). */
function gapAfterCard(): number {
  return Math.max(36, window.innerWidth * 0.035)
}

export default function LaunchStage({
  game,
  origin,
  facts,
  playLabel,
  download,
  opening,
  playing,
  focus,
  leaving,
  launching,
  covered,
  onFocus,
  onChoose
}: Props) {
  // Les infos se posent juste à droite de la carte, à sa hauteur (la place est calculée par l'étagère juste avant)
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null)
  useLayoutEffect(() => {
    const card = stageRect()
    if (card) setPlace({ left: card.left + card.width + gapAfterCard(), top: card.top + card.height / 2 })
  }, [])

  // La souris ne choisit un bouton que si elle BOUGE : un bouton qui arrive sous une souris immobile ne vole pas le
  // choix de la manette (même règle que les étages du hub)
  const hoverFocus = (index: number) => (event: MouseEvent): void => {
    if (event.movementX !== 0 || event.movementY !== 0) onFocus(index)
  }
  const buttonClass = (index: number, base: string): string => `${base}${focus === index ? ' is-focus' : ''}`
  const notInstalled = game.installed === false
  const state = playing ? t('Partie en cours') : !notInstalled ? t('Prêt à jouer') : download ? downloadStateText(download) : t('À installer')

  return (
    <div
      className={`launch-stage${leaving ? ' is-leaving' : ''}${launching ? ' is-launching' : ''}${covered ? ' is-covered' : ''}`}
    >
      {/* Un clic à côté des infos : retour aux jeux (et l'étagère ne prend plus les clics) */}
      <div className="launch-stage-backdrop" onClick={() => onChoose('back')} />
      <div className="launch-stage-panel" style={place ? { left: place.left, top: place.top } : undefined}>
        <div className="launch-stage-eyebrow">
          <span className="origin-tag">{origin}</span>
          <span className="launch-stage-ready">{state}</span>
        </div>
        <h2 className="launch-stage-title">{game.name}</h2>
        <dl className="launch-stage-facts">
          {facts.map((fact, index) => (
            <div key={index} className="launch-stage-fact">
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
        <ActionRow className="launch-stage-actions" active={focus}>
          <PlayButton
            className={buttonClass(0, 'launch-stage-play')}
            label={playLabel}
            install={notInstalled && !playing}
            download={notInstalled && !playing ? download : undefined}
            opening={opening}
            onMouseMove={hoverFocus(0)}
            onClick={() => onChoose('play')}
          />
          <button className={buttonClass(1, 'action-word')} onMouseMove={hoverFocus(1)} onClick={() => onChoose('details')}>
            {t('Infos')}
          </button>
          <button className={buttonClass(2, 'action-word')} onMouseMove={hoverFocus(2)} onClick={() => onChoose('back')}>
            {t('Retour')}
          </button>
        </ActionRow>
      </div>
    </div>
  )
}
