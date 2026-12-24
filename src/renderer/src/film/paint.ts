// De quoi poser un élément de la page d'après les nombres du moment. Un style n'est écrit que s'il a changé : sinon la
// page entière serait recalculée à chaque image, pour rien.

const written = new WeakMap<Element, Record<string, string>>()

export function css(node: HTMLElement, name: string, value: string): void {
  let seen = written.get(node)
  if (!seen) written.set(node, (seen = {}))
  if (seen[name] === value) return
  seen[name] = value
  node.style.setProperty(name, value)
}
/** Rend un élément à la page : tout ce qui a été écrit sur lui est effacé. */
export function release(node: HTMLElement): void {
  const seen = written.get(node)
  if (!seen) return
  for (const name in seen) node.style.removeProperty(name)
  written.delete(node)
}
let faint = false
/** Tout ce que `draw` pose est vraiment dessiné, mais si transparent que personne ne le voit (rehearse.ts). */
export function faintly(draw: () => void): void {
  faint = true
  try {
    draw()
  } finally {
    faint = false
  }
}

/**
 * Présence : 0 = pas dessiné du tout. Rend vrai s'il se voit. `still` (le logo du jeu) : il est arrivé. Chromium calcule
 * l'ombre d'une image à la taille qu'elle avait quand sa présence a changé pour la dernière fois : un logo qui a rapetissé en
 * route restait donc flou. Une fois posé, sa présence change d'un rien (un dix-millième) : il est redessiné net.
 */
export function see(node: HTMLElement, alpha: number, still = false): boolean {
  const on = alpha > 0.003
  const layer = node.classList.contains('film')
  // (les éléments du calque sont cachés au départ ; tous les autres suivent celui qui les contient)
  css(node, 'visibility', on ? (layer ? 'visible' : 'inherit') : 'hidden')
  if (on) css(node, 'opacity', faint && layer ? '0.003' : alpha >= 0.999 ? (still ? '0.9999' : '1') : alpha.toFixed(3))
  return on
}
/** Un nombre court pour un style. */
export const px = (v: number): string => (Math.round(v * 100) / 100).toString()
/** Pose un élément à cette place. */
export const at = (node: HTMLElement, x: number, y: number, more = ''): void => css(node, 'transform', `translate3d(${px(x)}px,${px(y)}px,0)${more}`)

export const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v))
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t
/** Un texte n'est réécrit que s'il a changé. */
export function say(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text
}
