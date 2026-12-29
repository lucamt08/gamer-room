// La légende de la manette, en bas de l'écran, quand on est dans le menu sous le hub (HubFloors.tsx), ou qu'on le range.
import { t } from '@shared/i18n'
import type { ControlHint } from '../components/ControlHints'

/** Où l'on est dans le menu, et ce que fait « Valider ». */
export interface MenuSpot {
  /** `choice` : une chose de la ligne ; `drawer` : une carte du tiroir. En rangeant : `line` une ligne, `held` celle qu'on tient,
   *  `extra` une ligne à ajouter, `word` un mot. */
  at: 'choice' | 'drawer' | 'line' | 'held' | 'extra' | 'word'
  verb?: string
}

export const sameSpot = (a: MenuSpot, b: MenuSpot): boolean => a.at === b.at && a.verb === b.verb

export function menuHints({ at, verb = t('Ouvrir') }: MenuSpot): ControlHint[] {
  const confirm = (label: string): ControlHint => ({ pad: 'face-down', keys: [t('Entrée')], label })
  const back = (label: string): ControlHint => ({ pad: 'face-right', keys: [t('Échap')], label })
  switch (at) {
    case 'held':
      return [{ pad: 'dpad-v', keys: ['↑↓'], label: t('Déplacer') }, confirm(t('Poser'))]
    case 'line':
      return [confirm(t('Prendre')), { pad: 'face-left', keys: ['C'], label: t('Retirer') }, back(t('Terminé¦bouton'))]
    case 'extra':
      return [confirm(t('Ajouter')), back(t('Terminé¦bouton'))]
    case 'word':
      return [confirm(t('Valider')), back(t('Terminé¦bouton'))]
    case 'drawer':
      return [{ pad: 'dpad-h', keys: ['←→'], label: t('Choisir') }, confirm(verb), back(t('Remonter'))]
    case 'choice':
      return [confirm(verb), { pad: 'face-up', keys: ['E'], label: t('Personnaliser') }, back(t('Retour aux jeux'))]
  }
}

/** Le menu se ferme : ses mots partent d'abord ; le nom du jeu et les bibliothèques ne reviennent que sur une place libre
 *  (hubMenu.css). À poser AVANT que React ne redessine : une mesure faite entre-temps lancerait déjà le retour. */
export function leaveMenuSoftly(): void {
  const { classList } = document.documentElement
  classList.add('hm-leaving')
  setTimeout(() => classList.remove('hm-leaving'), 700)
}
