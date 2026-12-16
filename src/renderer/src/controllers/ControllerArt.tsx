// Le dessin de la manette branchée, qui allume ses boutons en direct (menu « Manettes »).
// Il choisit simplement le bon dessin selon la famille ; chaque dessin est dans art/ (un fichier par manette),
// leurs pièces communes dans art/artParts.tsx, leurs couleurs dans controllerArt.css (toujours depuis la palette).

import type { ControllerFamily } from './controllerFamily'
import type { ArtProps } from './art/artParts'
import DualSenseArt from './art/DualSenseArt'
import DualShock4Art from './art/DualShock4Art'
import XboxArt from './art/XboxArt'
import SwitchProArt from './art/SwitchProArt'
import './controllerArt.css'

export interface ControllerArtProps extends ArtProps {
  family: ControllerFamily
}

const ARTS: Record<ControllerFamily, (props: ArtProps) => React.JSX.Element> = {
  dualsense: DualSenseArt,
  ds4: DualShock4Art,
  xbox: XboxArt,
  'switch-pro': SwitchProArt
}

/**
 * Props : `family` (quelle manette), `pressed` (numéros des boutons enfoncés), `values` (0 à 1 par bouton, pour
 * remplir les gâchettes), `axes` (sticks, -1 à 1), `focus` (bouton entouré d'un anneau qui pulse), `className`.
 * Le dessin prend toute la largeur de son parent.
 */
export default function ControllerArt({ family, ...rest }: ControllerArtProps): React.JSX.Element {
  const Art = ARTS[family] ?? XboxArt
  return <Art {...rest} />
}
