// Où le lecteur est posé : tout l'écran (menu sur le côté), ou une boîte (la page « Musique » du hub, PlayerBox.tsx). Il se mesure
// en « 1 % de la hauteur de sa place » : dans une boîte, il y tient tout entier, à la bonne taille.
let box: HTMLElement | null = null
let size: [number, number] = [0, 0]
const watcher = new ResizeObserver(() => {
  if (box) size = [box.clientWidth, box.clientHeight]
})

export function setStage(next: HTMLElement | null): void {
  if (box) watcher.unobserve(box)
  box = next
  if (!box) return
  size = [box.clientWidth, box.clientHeight]
  watcher.observe(box)
}

/** Sa place : largeur et hauteur, en pixels. */
export const stageSize = (): [number, number] => (box && size[1] > 10 ? size : [window.innerWidth, window.innerHeight])
