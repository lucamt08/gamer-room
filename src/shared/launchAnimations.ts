// L'animation de lancement d'un jeu, dans la DA principale (Paramètres → Apparence → « Animation de lancement »).
// Elle règle TOUT le voyage entre le hub et le jeu : l'avant-lancement, le lancement, l'ouverture sur le jeu, le retour
// au hub, « Reprendre », la fermeture du jeu et l'arrivée du menu en jeu.
//  - `line` (« Le trait ») : la jaquette s'enfonce dans le trait de « Jouer », et l'écran s'ouvre le long de lui ;
//  - `drape` (« Lever de rideau ») : la grande image du jeu tombe comme un rideau de théâtre, puis se lève sur le jeu ;
//  - `title` (« Le titre ») : le nom du jeu s'avance dans le noir, et on entre dans le jeu à travers ses lettres ;
//  - `classic` : l'animation d'origine (la jaquette s'envole, écran de chargement, fondus).
// Les trois premières ont été choisies par Isaac dans une maquette, le 24/12/2026 (docs/decisions/0065-…) : leur code est dans
// renderer/src/film/. Ici, dans shared/, parce que le processus principal (qui range les fenêtres : main/film/) et
// l'interface doivent savoir laquelle est choisie.
import type { Settings } from './types'

/** Dans l'ordre de la page Apparence. */
export const LAUNCH_ANIMATIONS = ['line', 'drape', 'title', 'classic'] as const
export type LaunchAnimation = (typeof LAUNCH_ANIMATIONS)[number]
/** Les trois animations de film/ (toutes, sauf celle d'origine). */
export type StageStyle = Exclude<LaunchAnimation, 'classic'>

export const DEFAULT_LAUNCH_ANIMATION: LaunchAnimation = 'classic'

/** Celle à jouer avec ces réglages : les DA de test (Nouvelle DA, Cinéma, Pop) gardent toujours l'animation d'origine. */
export const launchAnimationOf = (settings: Pick<Settings, 'homeStyle' | 'launchAnimation'>): LaunchAnimation =>
  settings.homeStyle === 'classic' ? settings.launchAnimation : 'classic'
