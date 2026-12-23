// Le choix des couleurs : celle des boutons, et celle du fond animé (shared/palettes.ts). Le même au même endroit :
// Paramètres → Apparence → « Couleurs » (AppearanceSettings.tsx) et le premier démarrage (firstRun/StyleStep.tsx).
// Tout change en direct, dans toute l'appli.
import type { Settings } from '@shared/types'
import {
  BACKGROUND_COLORS,
  BUTTON_COLORS,
  GAME_BACKGROUND,
  NORMAL_BUTTONS,
  NORMAL_SWATCH,
  backgroundColorName,
  buttonColorName
} from '@shared/palettes'
import { applyColors } from '../theme/theme'
import type { Rgb } from '../lava/lavaColors'
import ColorDots, { type ColorDot } from './ColorDots'
import GameColorsSwatch from './GameColorsSwatch'
import { PlayIcon } from './PlayButton'
import { backgroundFill, slices } from './colorFills'
import './colorChoice.css'

interface Props {
  settings: Settings
  /** Enregistre le changement (il est déjà appliqué). */
  onChange: (patch: Partial<Settings>) => void
  /** Premier démarrage : prévenu de chaque jaquette qui passe dans « Couleurs du jeu ». */
  onCover?: (cover: Rgb[]) => void
  autoFocus?: boolean
}

const BUTTONS: ColorDot[] = [
  { id: NORMAL_BUTTONS, name: 'Normal', fill: slices(NORMAL_SWATCH) },
  ...BUTTON_COLORS.map((c) => ({ id: c.id, name: c.name, fill: c.color }))
]

export default function ColorChoice({ settings, onChange, onCover, autoFocus }: Props) {
  const { buttonColor, backgroundColor } = settings
  const change = (patch: Partial<Settings>): void => {
    applyColors({ buttonColor, backgroundColor, ...patch })
    onChange(patch)
  }
  const fixed = BACKGROUND_COLORS.find((c) => c.id === backgroundColor)
  // (les DA de test n'ont pas de fond animé : la couleur des boutons suffit)
  const animated = settings.homeStyle === 'classic'
  const backgrounds: ColorDot[] = [
    {
      id: GAME_BACKGROUND,
      name: 'Couleurs du jeu',
      shape: <GameColorsSwatch still={settings.backgroundMotion === 'still'} onCover={onCover} />
    },
    ...BACKGROUND_COLORS.map((c) => ({ id: c.id, name: c.name, fill: backgroundFill(c.lava) }))
  ]

  return (
    <div className="color-choice">
      <section className="color-row">
        <p className="color-row-head">
          <span>Boutons</span>
          <output>{buttonColorName(buttonColor)}</output>
        </p>
        <ColorDots
          label="Couleur des boutons"
          dots={BUTTONS}
          value={buttonColor}
          onChange={(id) => change({ buttonColor: id })}
          autoFocus={autoFocus}
        />
        <p className="hint">
          {buttonColor === NORMAL_BUTTONS
            ? 'À chacun sa couleur : vert pour jouer, corail pour les prix, or pour les notes, bleu pour les amis.'
            : `${buttonColorName(buttonColor)} partout : boutons, onglets, prix, notes et amis.`}
        </p>
      </section>
      {animated && (
        <section className="color-row">
          <p className="color-row-head">
            <span>Fond animé</span>
            <output>{backgroundColorName(backgroundColor)}</output>
          </p>
          <ColorDots
            label="Couleur du fond animé"
            dots={backgrounds}
            value={backgroundColor}
            onChange={(id) => change({ backgroundColor: id })}
          />
          <p className="hint">
            {fixed
              ? `Toujours ${fixed.word}, quel que soit le jeu.`
              : 'Il change avec le jeu : il prend les couleurs de la jaquette choisie.'}
          </p>
        </section>
      )}
      <ColorSample />
    </div>
  )
}

/** Un petit morceau de chaque chose colorée, pour voir le choix sans quitter la page. */
function ColorSample() {
  return (
    <div className="color-sample" aria-hidden="true">
      <span className="color-sample-play">
        <PlayIcon />
        Jouer
      </span>
      <span className="color-sample-tab">Installés</span>
      <span className="color-sample-price">-38 %</span>
      <span className="color-sample-stars">★★★★</span>
      <span className="color-sample-friend">L</span>
      <span className="color-sample-switch">
        <i />
      </span>
    </div>
  )
}
