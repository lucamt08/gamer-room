// La liste des fonds animés de la DA principale (Paramètres → Apparence → « Fond animé »).
//
// Un fond = seulement un DESSIN (un shader). Tout le reste est commun et vit dans LavaRenderer.ts : les couleurs de
// la palette, la teinte du jeu choisi, la lueur derrière sa carte, l'embrasement au lancement d'un jeu, la
// dispersion vers le noir, la petite photo qui éclaire les cartes de l'étagère, le passage hub ↔ rideau.
// Changer de fond ne change donc RIEN à l'animation de lancement : chaque dessin reçoit les mêmes informations
// (voir shaderCommon.ts) et décide comment les montrer.
//
// Ajouter un fond :
//  1. écrire son dessin (copier auroraShader.ts ou firefliesShader.ts, les plus simples) ;
//  2. ajouter son identifiant à `CLASSIC_BACKGROUNDS` dans shared/backgrounds.ts ;
//  3. l'ajouter ici ;
//  4. dessiner son petit aperçu dans theme/da-windows.css (classe « look-preview-classic-<id> »).

import { DEFAULT_CLASSIC_BACKGROUND, isClassicBackground, type ClassicBackground } from '@shared/backgrounds'
import { t } from '@shared/i18n'
import { LAVA_FRAGMENT, BUBBLES_FRAGMENT } from './lavaShader'
import { WAVES_FRAGMENT } from './wavesShader'
import { INK_FRAGMENT } from './inkShader'
import { AURORA_FRAGMENT } from './auroraShader'
import { COSMOS_FRAGMENT } from './cosmosShader'
import { FIREFLIES_FRAGMENT } from './firefliesShader'
import { SHADE_FRAGMENT } from './shadeShader'

export type BackgroundStyle = ClassicBackground

export const DEFAULT_BACKGROUND_STYLE: BackgroundStyle = DEFAULT_CLASSIC_BACKGROUND

export const BACKGROUND_STYLES: { id: BackgroundStyle; label: string; hint: string; fragment: string }[] = [
  {
    id: 'lava',
    get label() { return t('Lampe à lave') },
    get hint() { return t('Le fond d’origine : des gouttes de cire montent d’un amas en bas vers un amas en haut.') },
    fragment: LAVA_FRAGMENT
  },
  {
    id: 'bubbles',
    get label() { return t('Bulles') },
    get hint() { return t('La même cire, sans les amas en haut et en bas : les gouttes traversent l’écran librement.') },
    fragment: BUBBLES_FRAGMENT
  },
  {
    id: 'waves',
    get label() { return t('Ondes') },
    get hint() { return t('Des rubans de fils de lumière qui ondulent et se tordent comme de la soie.') },
    fragment: WAVES_FRAGMENT
  },
  {
    id: 'ink',
    get label() { return t('Encre') },
    get hint() { return t('Des volutes de couleur qui se mélangent lentement, comme de l’encre dans l’eau.') },
    fragment: INK_FRAGMENT
  },
  {
    id: 'aurora',
    get label() { return t('Aurore') },
    get hint() { return t('Des rideaux de lumière qui flottent dans un ciel étoilé, comme une aurore boréale.') },
    fragment: AURORA_FRAGMENT
  },
  {
    id: 'cosmos',
    get label() { return t('Cosmos') },
    get hint() { return t('Une nébuleuse et des étoiles vers lesquelles on avance. Au lancement d’un jeu : le saut dans l’espace.') },
    fragment: COSMOS_FRAGMENT
  },
  {
    id: 'fireflies',
    get label() { return t('Lucioles') },
    get hint() { return t('Des points de lumière qui flottent et montent doucement, plus ou moins flous. Le plus calme.') },
    fragment: FIREFLIES_FRAGMENT
  },
  {
    id: 'shade',
    get label() { return t('Pénombre') },
    get hint() { return t('Presque noir, sans motif : de légères nuances de couleur qui glissent très lentement. Le plus sobre.') },
    fragment: SHADE_FRAGMENT
  }
]

/** Le fond qui porte cet identifiant (ou la lampe à lave si on ne le connaît pas : vieux réglage, faute de frappe). */
export function backgroundStyle(id: string): BackgroundStyle {
  return isClassicBackground(id) ? id : DEFAULT_BACKGROUND_STYLE
}

export function fragmentOf(id: BackgroundStyle): string {
  return (BACKGROUND_STYLES.find((style) => style.id === id) ?? BACKGROUND_STYLES[0]).fragment
}
