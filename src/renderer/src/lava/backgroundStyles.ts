// La liste des fonds animés de la DA principale (Paramètres → Apparence → « Fond animé »).
//
// Un fond = seulement un DESSIN (un shader). Tout le reste est commun et vit dans LavaRenderer.ts : les couleurs de
// la palette, la teinte du jeu choisi, la lueur derrière sa carte, l'embrasement au lancement d'un jeu, la
// dispersion vers le noir, la petite photo qui éclaire les cartes de l'étagère, le passage hub ↔ rideau.
// Changer de fond ne change donc RIEN à l'animation de lancement : chaque dessin reçoit les mêmes informations
// (voir shaderCommon.ts) et décide comment les montrer.
//
// Ajouter un fond :
//  1. écrire son dessin (copier wavesShader.ts, le plus simple) ;
//  2. l'ajouter ici ;
//  3. ajouter son identifiant à `classicBackground` dans shared/types.ts ;
//  4. dessiner son petit aperçu dans theme/da-windows.css (classe « look-preview-classic-<id> »).

import type { Settings } from '@shared/types'
import { LAVA_FRAGMENT, BUBBLES_FRAGMENT } from './lavaShader'
import { WAVES_FRAGMENT } from './wavesShader'
import { INK_FRAGMENT } from './inkShader'

export type BackgroundStyle = Settings['classicBackground']

export const DEFAULT_BACKGROUND_STYLE: BackgroundStyle = 'lava'

export const BACKGROUND_STYLES: { id: BackgroundStyle; label: string; hint: string; fragment: string }[] = [
  {
    id: 'lava',
    label: 'Lampe à lave',
    hint: 'Le fond d’origine : des gouttes de cire montent d’un amas en bas vers un amas en haut.',
    fragment: LAVA_FRAGMENT
  },
  {
    id: 'bubbles',
    label: 'Bulles',
    hint: 'La même cire, sans les amas en haut et en bas : les gouttes traversent l’écran librement.',
    fragment: BUBBLES_FRAGMENT
  },
  {
    id: 'waves',
    label: 'Ondes',
    hint: 'Des rubans de lumière qui ondulent en travers de l’écran. Le plus léger pour la carte graphique.',
    fragment: WAVES_FRAGMENT
  },
  {
    id: 'ink',
    label: 'Encre',
    hint: 'Des volutes de couleur qui se mélangent lentement, comme de l’encre dans l’eau.',
    fragment: INK_FRAGMENT
  }
]

/** Le fond qui porte cet identifiant (ou la lampe à lave si on ne le connaît pas : vieux réglage, faute de frappe). */
export function backgroundStyle(id: string): BackgroundStyle {
  return BACKGROUND_STYLES.find((style) => style.id === id)?.id ?? DEFAULT_BACKGROUND_STYLE
}

export function fragmentOf(id: BackgroundStyle): string {
  return (BACKGROUND_STYLES.find((style) => style.id === id) ?? BACKGROUND_STYLES[0]).fragment
}
