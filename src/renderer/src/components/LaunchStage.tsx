// L'AVANT-LANCEMENT (DA principale, App.tsx). A (ou Entrée) sur le carrousel ne lance pas le jeu tout de suite : on
// « monte » vers lui. La vraie boîte de l'étagère se décale à gauche et se tourne vers ses infos, les autres cartes
// s'écartent (ShelfScene.setStaged) ; ce qu'il y a autour (onglets, nom du jeu sous l'étagère) descend et s'efface ;
// et les infos du jeu DESCENDENT d'en haut se poser à droite de la boîte. C'est l'inverse des étages du hub, qui
// arrivent par le bas.
//  - gauche / droite : choisir un bouton (Jouer, Infos, Retour) ; A : le bouton choisi (Jouer au départ) ;
//  - View / I : la grande fiche du jeu ; B / Échap (ou un clic à côté) : retour aux jeux, tout reprend sa place ;
//  - bas : les points de sauvegarde du jeu, sous les boutons (saves/StagePoints.tsx, saves/useStageSaves.ts).
// Pas de copie de la jaquette par-dessus l'étagère : c'est la boîte 3D elle-même qui bouge, il n'y a donc jamais de
// « coupure » entre deux images de la jaquette.

import { useEffect, useLayoutEffect, useState, type MouseEvent, type MutableRefObject } from 'react'
import type { Game } from '@shared/types'
import type { NavAction } from '../input/actions'
import { stageRect } from '../shelf3d/stageRect'
import type { ControlHint } from './ControlHints'
import StagePoints from './saves/StagePoints'
import SaveDialogs from './saves/SaveDialogs'
import { useStageSaves, type StageSaves } from './saves/useStageSaves'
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
  /** D'où vient le jeu : « Steam », « Epic Games », « Jeu local (sans launcher) »… */
  origin: string
  /** Classe de couleur de l'étiquette du launcher (comme sous le jeu : `origin-steam`…). */
  originClass: string
  facts: GameFact[]
  /** « Jouer », « Installer », « Installation… 42 % », ou « Reprendre le jeu » (partie en cours). */
  playLabel: string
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
  /** Manette et clavier : App.tsx demande d'abord ici (points de sauvegarde, leurs fenêtres) ; true = servi ici. */
  actionRef: MutableRefObject<((action: NavAction) => boolean) | null>
  /** Les légendes des contrôles, qui changent dans les points et leurs fenêtres (null = celles des boutons). */
  onHints: (hints: ControlHint[] | null) => void
  onToast: (text: string, error?: boolean) => void
  /** Un petit son quand le choix bouge (comme gauche / droite sur les boutons). */
  onMove: () => void
}

/** Les légendes des points de sauvegarde et de leurs fenêtres. */
function savesHints(saves: StageSaves): ControlHint[] | null {
  const back: ControlHint = { pad: 'face-right', keys: ['Échap'], label: 'Retour' }
  const help: ControlHint = { pad: 'face-up', keys: ['E'], label: 'Comment ça marche ?' }
  if (saves.dialog?.kind === 'rename') {
    return [
      { pad: 'dpad-v', keys: ['↑↓'], label: 'Choisir' },
      { pad: 'face-down', label: 'Écrire / Valider' },
      { keys: ['Entrée'], label: 'Enregistrer' },
      back
    ]
  }
  if (saves.dialog) return [{ pad: 'dpad-h', keys: ['←→'], label: 'Choisir' }, { pad: 'face-down', keys: ['Entrée'], label: 'Valider' }, back]
  if (saves.zone !== 'points') {
    // (sur les boutons : bas descend dans les points, s'il y en a)
    if (saves.cards.length === 0) return null
    return [
      { pad: 'dpad-h', keys: ['←→'], label: 'Choisir' },
      { pad: 'face-down', keys: ['Entrée'], label: 'Valider' },
      { pad: 'dpad-down', keys: ['↓'], label: 'Sauvegardes' },
      { pad: 'view', keys: ['I'], label: 'Infos' },
      back
    ]
  }
  const card = saves.cards[saves.index]
  return [
    { pad: 'dpad-v', keys: ['↑↓'], label: 'Choisir' },
    { pad: 'face-down', keys: ['Entrée', 'clic'], label: card?.kind === 'make' ? 'Faire le point' : 'Reprendre ici' },
    ...(card?.kind === 'point' ? [{ pad: 'face-left' as const, keys: ['C', 'clic droit'], label: 'Options' }] : []),
    help,
    back
  ]
}

/** Écart entre la carte et ses infos (px). */
function gapAfterCard(): number {
  return Math.max(36, window.innerWidth * 0.035)
}

export default function LaunchStage({
  game,
  origin,
  originClass,
  facts,
  playLabel,
  playing,
  focus,
  leaving,
  launching,
  covered,
  onFocus,
  onChoose,
  actionRef,
  onHints,
  onToast,
  onMove
}: Props) {
  // Les points de sauvegarde, sous les boutons
  const saves = useStageSaves(game, () => onChoose('play'), onToast, onMove)
  actionRef.current = launching || leaving || covered ? null : saves.onAction
  const hints = savesHints(saves)
  const hintsKey = JSON.stringify(hints)
  useEffect(() => {
    onHints(hints)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hintsKey])
  useEffect(() => () => {
    actionRef.current = null
    onHints(null)
  }, [])

  // Les infos se posent juste à droite de la carte, à sa hauteur (la place est calculée par l'étagère juste avant)
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null)
  useLayoutEffect(() => {
    const card = stageRect()
    if (card) setPlace({ left: card.left + card.width + gapAfterCard(), top: card.top + card.height / 2 })
  }, [])

  // La souris ne choisit un bouton que si elle BOUGE : un bouton qui arrive sous une souris immobile ne vole pas le
  // choix de la manette (même règle que les étages du hub)
  const hoverFocus = (index: number) => (event: MouseEvent): void => {
    if (event.movementX === 0 && event.movementY === 0) return
    onFocus(index)
    saves.setZone('buttons')
  }
  const buttonClass = (index: number, base: string): string => `${base}${focus === index && saves.zone === 'buttons' ? ' is-focus' : ''}`
  const notInstalled = game.installed === false

  return (
    <div
      className={`launch-stage${leaving ? ' is-leaving' : ''}${launching ? ' is-launching' : ''}${covered ? ' is-covered' : ''}`}
    >
      {/* Un clic à côté des infos : retour aux jeux (et l'étagère ne prend plus les clics) */}
      <div className="launch-stage-backdrop" onClick={() => onChoose('back')} />
      <div className="launch-stage-panel" style={place ? { left: place.left, top: place.top } : undefined}>
        <div className="launch-stage-eyebrow">
          <span className={`origin-tag ${originClass}`}>{origin}</span>
          <span className="launch-stage-ready">{notInstalled ? 'À installer' : playing ? 'Partie en cours' : 'Prêt à jouer'}</span>
        </div>
        <h2 className="launch-stage-title">{game.name}</h2>
        <div className="launch-stage-rule" />
        <dl className="launch-stage-facts">
          {facts.map((fact) => (
            <div key={fact.label} className="launch-stage-fact">
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
        <div className="launch-stage-actions">
          <button className={buttonClass(0, 'play-btn launch-stage-play')} onMouseMove={hoverFocus(0)} onClick={() => onChoose('play')}>
            <span className="play-btn-icon" aria-hidden="true">
              {notInstalled ? '⬇' : '▶'}
            </span>
            {playLabel}
          </button>
          <button className={buttonClass(1, 'launch-stage-btn')} onMouseMove={hoverFocus(1)} onClick={() => onChoose('details')}>
            Infos
          </button>
          <button className={buttonClass(2, 'launch-stage-btn')} onMouseMove={hoverFocus(2)} onClick={() => onChoose('back')}>
            Retour
          </button>
        </div>
        <StagePoints stage={saves} />
      </div>
      {saves.dialog && (
        <SaveDialogs
          game={game}
          saves={saves.saves}
          dialog={saves.dialog}
          focus={saves.dialogFocus}
          onFocus={saves.setDialogFocus}
          onAction={saves.dialogAction}
          onName={saves.setDialogName}
          onClose={saves.closeDialog}
        />
      )}
    </div>
  )
}
