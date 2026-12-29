// « Le volet » : ce que fait « Valider » sur chaque chose (l'ouvrir, ou agir tout de suite), et celles qui se règlent sur
// place avec gauche / droite.
import type { MenuForm, MenuItemId } from '@shared/gameMenu'
import type { MenuData } from '../data/menuData'

/**
 * La page montrée dans le volet. Deux d'entre elles n'ont pas leur ligne : « Ta musique » (choisir son service) s'ouvre par
 * « Musique », et les réglages d'un jeu par « Paramètres ».
 */
export type VoletPage = MenuItemId | 'service' | 'game'

/** La ligne du menu où une page est rangée. */
export function itemOfPage(page: VoletPage, items: readonly MenuItemId[]): MenuItemId {
  if (page === 'service') return 'music'
  if (page === 'game') return 'settings'
  // (« Sortie du son » se choisit dans la page de « Son »)
  return page === 'output' && !items.includes('output') ? 'volume' : page
}

/** Un geste, et c'est fini : rien à ouvrir. */
const QUICK = new Set<MenuItemId>(['resume', 'clip', 'save', 'full', 'hub'])
/** En grand, tout est déjà là : valider agit sur ce qu'on montre. */
const HERE = new Set<MenuItemId>(['playlists', 'note', 'output'])

/** Elle a une page. (Le clip n'en a une que pour demander quoi faire de celui qu'on vient de garder.) */
export function hasPage(id: MenuItemId, data: MenuData): boolean {
  if (id === 'clip') return !!data.clip.saved
  return !QUICK.has(id)
}

/** « Valider » ouvre sa page. */
export function opens(id: MenuItemId, form: MenuForm, data: MenuData): boolean {
  return hasPage(id, data) && !(form === 'big' && HERE.has(id))
}

/** Gauche / droite la règlent sur place (sinon, droite l'ouvre). */
export function adjusts(id: MenuItemId, form: MenuForm): boolean {
  if (id === 'volume') return form === 'row'
  if (id === 'note') return form !== 'mini'
  return form === 'big' && (id === 'music' || id === 'playlists' || id === 'output')
}
