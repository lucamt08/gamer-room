// « Un seul trait » : pour quitter le jeu, on RESTE appuyé sur « Valider » (le trait se remplit, puis le jeu se ferme).
// Il faut donc savoir si le bouton est toujours enfoncé : les actions (input/actions.ts) ne disent que l'appui.
import { familyOf } from '../controllers/identify'
import { actionFor } from '../input/padRemap'
import { usablePads } from '../input/useGamepad'

/** Combien de temps rester appuyé, et combien le trait met à redescendre quand on lâche (secondes). */
export const HOLD_SECONDS = 0.95
export const RELEASE_SECONDS = 0.22

/** « Valider » est-il enfoncé en ce moment, sur une manette ? (Le bouton choisi par le joueur, padRemap.ts.) */
export function confirmHeld(): boolean {
  return usablePads().some((pad) => {
    const family = familyOf(pad)
    return pad.buttons.some((button, index) => button.pressed && actionFor(family, index) === 'confirm')
  })
}
