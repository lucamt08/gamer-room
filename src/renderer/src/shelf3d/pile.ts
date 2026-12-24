// La PETITE PILE de jaquettes, en haut à gauche, quand on descend dans le menu sous le carrousel (floors/HubFloors.tsx).
//
// Deux choses se passent en même temps : les cartes se rassemblent derrière celle du jeu choisi (ShelfScene.setDimmed), et
// tout le dessin de l'étagère rapetisse et va à sa place (une transformation CSS de `.shelf-scroll`, floors.css). Ici, on
// calcule cette transformation : d'où que parte le carrousel (au milieu, en bas, en haut…), la carte du jeu choisi arrive
// toujours au même endroit, à la même taille.

/** Sa place : `left` en part de la largeur de l'écran (comme le carrousel de gauche et les lignes du menu), `top` et
 *  `height` en % de la hauteur de l'écran. */
export const PILE = { left: 0.06, top: 13.4, height: 12.7 }

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** Où est un élément dans la fenêtre, SANS les transformations CSS (l'une d'elles est peut-être en cours). */
export function layoutPlace(node: HTMLElement): { x: number; y: number } {
  let x = 0
  let y = 0
  for (let at: HTMLElement | null = node; at; at = at.offsetParent as HTMLElement | null) {
    x += at.offsetLeft
    y += at.offsetTop
  }
  return { x, y }
}

/** Donne à `.shelf-scroll` de quoi se replier. `card` : la carte du jeu choisi au repos, dans le canvas (px). */
export function foldToPile(shelf: HTMLElement, canvas: HTMLCanvasElement, card: Box): void {
  const box = layoutPlace(shelf)
  const drawing = layoutPlace(canvas)
  const [originX, originY] = getComputedStyle(shelf).transformOrigin.split(' ').map(parseFloat)
  // Le point fixe de la transformation, le coin de la carte par rapport à lui, et où ce coin doit arriver
  const fixed = { x: box.x + originX, y: box.y + originY }
  const corner = { x: drawing.x + card.x - fixed.x, y: drawing.y + card.y - fixed.y }
  const k = ((PILE.height / 100) * innerHeight) / card.height
  const set = (name: string, value: number, unit = 'px'): void => shelf.style.setProperty(name, `${value.toFixed(3)}${unit}`)
  set('--pile-x', PILE.left * innerWidth - fixed.x - k * corner.x)
  set('--pile-y', (PILE.top / 100) * innerHeight - fixed.y - k * corner.y)
  set('--pile-k', k, '')
  // (floors.css : elle s'éloigne un peu à chaque ligne, vers le milieu de son bord gauche ; et une fenêtre s'ouvre : elle
  // recule avec le menu, vers le milieu de l'écran)
  set('--pile-ax', PILE.left * innerWidth - fixed.x)
  set('--pile-ay', ((PILE.top + PILE.height / 2) / 100) * innerHeight - fixed.y)
  set('--pile-cx', innerWidth / 2 - fixed.x)
  set('--pile-cy', innerHeight / 2 - fixed.y)
}
