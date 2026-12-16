// Les trois boîtiers de la Collection, à leurs VRAIES proportions (en millimètres) :
//  - PC  : boîtier DVD, 135 × 190 × 14 mm (le plus haut), noir, bandeau « PC » ;
//  - PS4 : boîtier Blu-ray, 135 × 170 × 14 mm, bleu, bandeau bleu « PS4 » ;
//  - PS5 : boîtier Blu-ray, 135 × 170 × 11 mm (plus fin), bleu, bandeau blanc « PS5 ».
//
// Ces couleurs sont celles des OBJETS (le plastique des boîtiers), pas celles de l'interface : c'est pour ça
// qu'elles ne viennent pas de la palette (theme/palettes.ts), comme les couleurs d'une jaquette.
// Inspirés des vrais boîtiers, sans rien copier : aucun logo, le texte du bandeau est écrit avec notre police
// (même règle que les DA de test, docs/decisions/0024-…).

import type { CollectionPlatform } from '@shared/types'

export interface CaseStyle {
  /** Largeur, hauteur, épaisseur en millimètres. */
  width: number
  height: number
  depth: number
  /** Texte du bandeau du haut. */
  label: string
  /** Plastique du boîtier (tranches, dos, contour de la jaquette). */
  caseColor: string
  /** Bandeau du haut, et son texte. */
  bandColor: string
  bandText: string
  /** Hauteur du bandeau, en part de la hauteur du boîtier. */
  bandRatio: number
}

export const CASES: Record<CollectionPlatform, CaseStyle> = {
  pc: {
    width: 135,
    height: 190,
    depth: 14,
    label: 'PC',
    caseColor: '#131316',
    bandColor: '#131316',
    bandText: '#f2f2f2',
    bandRatio: 0.06
  },
  ps4: {
    width: 135,
    height: 170,
    depth: 14,
    label: 'PS4',
    caseColor: '#1a4597',
    bandColor: '#1d52b3',
    bandText: '#ffffff',
    bandRatio: 0.085
  },
  ps5: {
    width: 135,
    height: 170,
    depth: 11,
    label: 'PS5',
    caseColor: '#1a4597',
    bandColor: '#ffffff',
    bandText: '#111111',
    bandRatio: 0.085
  }
}

/** Nom lisible d'une plateforme. */
export const PLATFORM_NAMES: Record<CollectionPlatform, string> = { pc: 'PC', ps4: 'PS4', ps5: 'PS5' }
