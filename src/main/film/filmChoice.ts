// L'animation de lancement choisie (Paramètres → Apparence), vue du processus principal. (L'interface a la même règle :
// renderer/src/film/choice.ts.)
import { systemPreferences } from 'electron'
import { launchAnimationOf, type StageStyle } from '@shared/launchAnimations'
import { getSettings } from '../settings'

/** L'une des trois animations de film/. null : celle d'origine (choisie, DA de test, ou animations de Windows coupées). */
export function filmStyle(): StageStyle | null {
  const chosen = launchAnimationOf(getSettings())
  return chosen === 'classic' || systemPreferences.getAnimationSettings().prefersReducedMotion ? null : chosen
}
