// Les PLACES VIDES du Magasin : ce qu'on voit à la place d'un jeu qui n'est pas encore arrivé d'Internet (à l'ouverture du
// Magasin, pendant une recherche, au bout d'une ligne déployée). Ce sont de vraies cartes, sans jeu : elles ont déjà leur
// place et leur taille exactes. Quand le jeu arrive, il prend cette place, et la lumière du chargement le fait apparaître
// (shopLight.ts).
import type { ShopGame } from '@shared/types'
import type { ShopRow } from './ShopRows'

/** « Pas encore de jeu ici » */
export const NO_GAME: ShopGame = {
  id: '',
  name: '',
  image: null,
  url: '',
  discountPercent: 0,
  price: null,
  originalPrice: null,
  endsAt: null,
  startsAt: null,
  releaseText: null,
  store: null
}

/** Au bout d'une ligne déployée : assez pour trois rangées, même sur un écran très large (10 petites cartes par rangée) */
export const GHOSTS_AFTER = 30

const emptyRow = (id: string, count: number): ShopRow => ({ id, tab: '', tabLabel: '', label: '', games: Array.from({ length: count }, () => NO_GAME) })

/** Le Magasin s'ouvre : deux lignes (on n'en voit pas plus). */
export const OPENING_ROWS: ShopRow[] = [emptyRow('vide-1', 8), emptyRow('vide-2', 8)]
/** On cherche : la grille des résultats (des rangées entières, par 5 comme par 7). */
export const SEARCHING_ROWS: ShopRow[] = [emptyRow('search', 35)]
