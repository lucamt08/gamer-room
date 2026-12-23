// Les PAGES du hub (DA principale) : trois grands écrans posés côte à côte, qu'on fait glisser avec les gâchettes.
//
//        Carnet   ←   Jeux   →   Magasin
//         (LT)     (le carrousel)   (RT)
//
// Le hub était une croix (bandeau en haut, étages en bas, docs/decisions/0035-…). Le Magasin et le Carnet étaient
// deux étages parmi d'autres, tout en bas : on ne les voyait presque jamais. Ils ont maintenant chacun leur page, en
// plein écran, à UNE gâchette du carrousel (LT à gauche, RT à droite ; au clavier : Ctrl+← et Ctrl+→ ; à la souris :
// les onglets de la barre du haut, PageTabs.tsx). On ne fait pas le tour : au bout, la gâchette ne fait rien.
//
// Qui fait quoi :
//  - App.tsx retient la page affichée (`page`) et pose sur `.app` la classe `page-…` et la variable `--page-at`
//    (-1, 0 ou 1) : tout le glissement est en CSS (pages.css) ;
//  - chaque page (ShopPage.tsx, CarnetPage.tsx) reçoit d'abord les boutons de la manette / du clavier par son
//    `actionRef` ; ce qu'elle ne prend pas revient à App.tsx (Haut tout en haut = le bandeau, B = retour aux jeux).
import type { NavAction } from '../input/actions'
import { t } from '@shared/i18n'

export type HubPageId = 'carnet' | 'games' | 'shop'

/** Les pages, de gauche à droite. */
export const HUB_PAGES: { id: HubPageId; label: string }[] = [
  { id: 'carnet', get label() { return t('Carnet') } },
  { id: 'games', get label() { return t('Jeux') } },
  { id: 'shop', get label() { return t('Magasin') } }
]

/** Place d'une page par rapport aux jeux : -1 (à gauche), 0, 1 (à droite). C'est la valeur de `--page-at`. */
export function pagePlace(id: HubPageId): number {
  return HUB_PAGES.findIndex((page) => page.id === id) - 1
}

/** La page voisine (`step` : -1 à gauche, 1 à droite), ou null au bout de la rangée. */
export function neighbourPage(id: HubPageId, step: -1 | 1): HubPageId | null {
  return HUB_PAGES[HUB_PAGES.findIndex((page) => page.id === id) + step]?.id ?? null
}

/**
 * Ce qu'une page fait d'un bouton. Renvoie true si elle l'a pris ; false : App.tsx s'en occupe (bandeau, retour aux
 * jeux). `key` : la touche du clavier (absente = manette), comme pour `onAction` d'App.tsx.
 */
export type PageAction = (action: NavAction, key?: string) => boolean
