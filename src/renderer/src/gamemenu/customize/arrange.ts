// « Personnaliser » : changer la liste du menu. Rien que des calculs. « Reprendre » reste toujours en premier et
// « Quitter » en dernier : on doit pouvoir revenir au jeu, et le quitter.
import { ITEM_FORMS, formOf, isFixed, type GameMenuLayout, type MenuItemId } from '@shared/gameMenu'
import { clamp } from '../motion'

/** La liste avec cette chose à la place `to` (elle y est ajoutée si elle n'y était pas). */
export function moveItem(list: MenuItemId[], id: MenuItemId, to: number): MenuItemId[] {
  if (isFixed(id)) return list
  const rest = list.filter((one) => one !== id)
  rest.splice(clamp(to, 1, rest.length - 1), 0, id)
  return rest
}

/** Une chose nouvelle arrive en bas, juste avant « Quitter ». */
export const addItem = (list: MenuItemId[], id: MenuItemId): MenuItemId[] => moveItem(list, id, list.length)

/** La taille d'après (ou d'avant) d'une chose, dans « Le volet ». */
export function resizeItem(layout: GameMenuLayout, id: MenuItemId, step: 1 | -1): GameMenuLayout {
  const forms = ITEM_FORMS[id]
  if (forms.length < 2) return layout
  const next = forms[(forms.indexOf(formOf(layout, id)) + step + forms.length) % forms.length]
  return { ...layout, forms: { ...layout.forms, [id]: next } }
}
