// Familles de manettes dessinées par Gamer Room, et le nom en français de chacun de leurs boutons.
//
// Les numéros de boutons (0 à 17) sont ceux de la disposition « standard » de la Gamepad API du navigateur :
// le même numéro désigne le même bouton physique sur toutes les manettes (0 = le bouton du bas des quatre
// boutons de façade, 12 = la croix vers le haut…). Seul son NOM change d'une marque à l'autre : « Croix » sur
// une manette PS5, « A » sur une Xbox, « B » sur une manette Switch.

/** Les familles qui ont leur dessin. Une manette d'une autre marque « façon Xbox » utilise `xbox`. */
export type ControllerFamily = 'dualsense' | 'ds4' | 'xbox' | 'switch-pro'

/** Nombre de boutons de la disposition standard (0 à 17). */
export const BUTTON_COUNT = 18

/** Nom affiché de chaque famille (titre du menu, texte lu par les lecteurs d'écran). */
export const FAMILY_LABEL: Record<ControllerFamily, string> = {
  dualsense: 'Manette PS5 (DualSense)',
  ds4: 'Manette PS4 (DualShock 4)',
  xbox: 'Manette Xbox',
  'switch-pro': 'Manette Pro Switch'
}

// Les noms qui ne dépendent pas de la marque : clics des sticks et croix directionnelle.
const COMMON: Record<number, string> = {
  10: 'L3 (clic du stick gauche)',
  11: 'R3 (clic du stick droit)',
  12: 'Croix directionnelle : haut',
  13: 'Croix directionnelle : bas',
  14: 'Croix directionnelle : gauche',
  15: 'Croix directionnelle : droite'
}

// Les noms propres à chaque famille (boutons 0 à 9, 16 et 17).
const NAMES: Record<ControllerFamily, Record<number, string>> = {
  dualsense: {
    0: 'Croix',
    1: 'Rond',
    2: 'Carré',
    3: 'Triangle',
    4: 'L1',
    5: 'R1',
    6: 'L2',
    7: 'R2',
    8: 'Create',
    9: 'Options',
    16: 'Bouton PS',
    17: 'Pavé tactile (clic)'
  },
  ds4: {
    0: 'Croix',
    1: 'Rond',
    2: 'Carré',
    3: 'Triangle',
    4: 'L1',
    5: 'R1',
    6: 'L2',
    7: 'R2',
    8: 'Share',
    9: 'Options',
    16: 'Bouton PS',
    17: 'Pavé tactile (clic)'
  },
  xbox: {
    0: 'A',
    1: 'B',
    2: 'X',
    3: 'Y',
    4: 'LB',
    5: 'RB',
    6: 'LT',
    7: 'RT',
    8: 'Affichage',
    9: 'Menu',
    16: 'Bouton Xbox',
    17: 'Partage'
  },
  'switch-pro': {
    0: 'B',
    1: 'A',
    2: 'Y',
    3: 'X',
    4: 'L',
    5: 'R',
    6: 'ZL',
    7: 'ZR',
    8: '−',
    9: '+',
    16: 'Home',
    17: 'Capture'
  }
}

// Les clics des sticks s'écrivent autrement chez Xbox et Switch (pas de « L3 » imprimé sur ces manettes).
const STICK_NAMES: Partial<Record<ControllerFamily, Record<number, string>>> = {
  xbox: { 10: 'Clic du stick gauche', 11: 'Clic du stick droit' },
  'switch-pro': { 10: 'Clic du stick gauche', 11: 'Clic du stick droit' }
}

/** Nom en français du bouton numéro `index` (0 à 17) de cette famille. Chaîne vide si le numéro n'existe pas. */
export function buttonName(family: ControllerFamily, index: number): string {
  return STICK_NAMES[family]?.[index] ?? NAMES[family][index] ?? COMMON[index] ?? ''
}

/**
 * Le bouton existe-t-il sur cette famille ? Les 18 existent sur les quatre : le 17 est le clic du pavé tactile
 * (PS5, PS4), Capture (Switch) ou Partage (Xbox Series ; une Xbox One n'en a pas, mais la famille `xbox` est
 * dessinée en Series).
 */
export function hasButton(family: ControllerFamily, index: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < BUTTON_COUNT && buttonName(family, index) !== ''
}
