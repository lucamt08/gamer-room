// Les trois boîtiers de la Collection, à leurs VRAIES proportions (en millimètres) et fidèles aux vrais :
//  - PC  : boîtier DVD, 135 × 190 × 14 mm (le plus haut), noir, bandeau noir « PC » ;
//  - PS4 : boîtier Blu-ray, 135 × 170 × 14 mm, bleu, bandeau bleu avec le logo « PS4 » ;
//  - PS5 : boîtier Blu-ray, 135 × 170 × 11 mm (plus fin), bleu, bandeau blanc avec le logo « PS5 ».
//
// Ces couleurs sont celles des OBJETS (le plastique, l'impression des jaquettes), pas celles de l'interface :
// c'est pour ça qu'elles ne viennent pas de la palette (theme/palettes.ts), comme les couleurs d'une jaquette.
// Les vrais logos sont permis SUR LES BOÎTES seulement (consoleLogos.ts, docs/decisions/0035-…).

import type { CollectionPlatform } from '@shared/types'
import { PS4_WORDMARK, PS5_WORDMARK, type VectorLogo } from './consoleLogos'

export interface CaseStyle {
  /** Largeur, hauteur, épaisseur en millimètres. */
  width: number
  height: number
  depth: number
  /** Nom court (fiche, filtres). */
  label: string
  /** Logo du bandeau (null : le bandeau écrit `label` en lettres, comme sur les boîtes PC). */
  logo: VectorLogo | null
  /** Plastique du boîtier (tranches, dessus, dessous, contour de la jaquette). */
  caseColor: string
  /** Bandeau du haut : dégradé (haut → bas), et la couleur du logo / du texte. */
  bandTop: string
  bandBottom: string
  bandText: string
  /** Hauteur du bandeau, en part de la hauteur du boîtier. */
  bandRatio: number
  /** Bande des mentions légales en bas du dos : fond et texte. */
  legalColor: string
  legalText: string
}

export const CASES: Record<CollectionPlatform, CaseStyle> = {
  pc: {
    width: 135,
    height: 190,
    depth: 14,
    label: 'PC',
    logo: null,
    caseColor: '#131316',
    bandTop: '#1b1b1f',
    bandBottom: '#0a0a0c',
    bandText: '#f2f2f2',
    bandRatio: 0.065,
    legalColor: '#0d0d10',
    legalText: '#c9c9cf'
  },
  ps4: {
    width: 135,
    height: 170,
    depth: 14,
    label: 'PS4',
    logo: PS4_WORDMARK,
    caseColor: '#1a4597',
    bandTop: '#2f76d6',
    bandBottom: '#0b3e94',
    bandText: '#ffffff',
    bandRatio: 0.08,
    legalColor: '#f1f2f4',
    legalText: '#2a2d33'
  },
  ps5: {
    width: 135,
    height: 170,
    depth: 11,
    label: 'PS5',
    logo: PS5_WORDMARK,
    caseColor: '#1a4597',
    bandTop: '#ffffff',
    bandBottom: '#eceef1',
    bandText: '#000000',
    bandRatio: 0.08,
    legalColor: '#f1f2f4',
    legalText: '#2a2d33'
  }
}

/** Nom lisible d'une plateforme. */
export const PLATFORM_NAMES: Record<CollectionPlatform, string> = { pc: 'PC', ps4: 'PS4', ps5: 'PS5' }
