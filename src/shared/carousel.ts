// Le carrousel de la DA principale et ce qu'il y a derrière lui (Paramètres → Apparence) : trois réglages.
//  - `carouselStyle` : les cartes en 3D (tournées, en profondeur, comme au début) ou à plat, en ligne ;
//  - `carouselPlace` : où est le carrousel à l'écran (au milieu en grand = la place du début, ou plus petit en bas
//    / en haut, à gauche ou au milieu) ;
//  - `hubBackdrop` : le fond derrière le carrousel. Soit le fond animé de l'appli (lampe à lave, ondes…), soit une
//    image DU JEU CHOISI : animée (SteamGridDB), sa bande-annonce, sa grande image, ou sa jaquette floutée.
// Ici, dans shared/, parce que le processus principal (settings.ts : valeur inconnue → celle du départ) et
// l'interface (étagère, fond, page Apparence) en ont besoin. Maquette qui a servi à choisir : maquettes/carrousel-fond.

export const CAROUSEL_STYLES = ['3d', 'flat'] as const
export type CarouselStyle = (typeof CAROUSEL_STYLES)[number]

/** Les places, dans l'ordre de la page Apparence. `center` = au milieu, en grand (la place du début). */
export const CAROUSEL_PLACES = ['bottom-left', 'top-left', 'bottom-center', 'top-center', 'center'] as const
export type CarouselPlace = (typeof CAROUSEL_PLACES)[number]

/**
 * Le fond du hub. `motion` = le fond animé de l'appli (celui choisi dans « Fond animé »). Les autres montrent le jeu
 * choisi : `animated` son image animée (SteamGridDB), `trailer` sa bande-annonce (Steam), `image` sa grande image,
 * `blurred` sa jaquette floutée.
 */
export const HUB_BACKDROPS = ['animated', 'trailer', 'image', 'blurred', 'motion'] as const
export type HubBackdrop = (typeof HUB_BACKDROPS)[number]

export const DEFAULT_CAROUSEL_STYLE: CarouselStyle = '3d'
export const DEFAULT_CAROUSEL_PLACE: CarouselPlace = 'center'
export const DEFAULT_HUB_BACKDROP: HubBackdrop = 'motion'

/** `value` fait-il partie de `list` ? (un vieux settings.json, ou une faute de frappe, peut contenir autre chose) */
export function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value)
}

/** Le carrousel est-il à gauche de l'écran ? (le jeu choisi en premier, les suivants à sa droite) */
export const isLeftPlace = (place: CarouselPlace): boolean => place === 'bottom-left' || place === 'top-left'
/** Le carrousel est-il en haut de l'écran (sous la barre du haut) ? */
export const isTopPlace = (place: CarouselPlace): boolean => place === 'top-left' || place === 'top-center'
