// LE FOND DU HUB pendant une animation de lancement : le fond animé, et l'image du jeu quand elle est par-dessus. « Le trait »
// le fait partir et revenir ; les autres animations le couvrent, il reste tel quel dessous.
import { P } from './engine'
import { clamp, css, px, release } from './paint'
import { H, scr } from './places'

const one = (selector: string): HTMLElement | null => document.querySelector<HTMLElement>(selector)
const BACK = ['.lava-background', '.hub-backdrop']

/** `gathers` : le fond animé sait se rassembler tout seul en un trait (« Ondes »). Sinon, le noir se referme sur lui. */
export function moveBack(gathers: boolean): void {
  const gone = P.wg >= 0.999
  // (sous une image du jeu, le fond animé est à l'arrêt : il ne doit pas réapparaître quand elle se referme)
  const under = P.wg > 0.0005 && !!one('.hub-backdrop[data-covering]')
  for (const selector of BACK) {
    const node = one(selector)
    if (!node) continue
    const image = selector !== '.lava-background'
    const hidden = gone || (under && !image)
    css(node, 'visibility', hidden ? 'hidden' : 'visible')
    if (hidden) continue
    if (P.wg > 0.0005 && (image || !gathers)) closeOn(node)
    else {
      css(node, 'clip-path', 'none')
      css(node, 'mask-image', 'none')
      css(node, 'transform', 'none')
      css(node, 'filter', 'none')
      css(node, 'opacity', '1')
    }
  }
}

/**
 * Un fond qui ne sait pas devenir un trait. Il ne s'aplatit pas (un visage écrasé serait laid) : le noir se referme sur lui,
 * comme au cinéma. Il s'éclaire un peu, ses bouts se fondent comme ceux du trait, et il n'en reste que la lumière du trait.
 */
function closeOn(node: HTMLElement): void {
  const u = scr.u
  const g = clamp(P.wg)
  const tall = Math.max(0.0028, (1 - g) ** 2.4)
  const half = P.ww * u
  const wide = g < 0.3 ? 1 : 1 + ((2 * half) / window.innerWidth - 1) * ((g - 0.3) / 0.7) ** 2
  const [x, y] = [P.wx * u, P.wy * u]
  const [left, right] = [x * (1 - wide), window.innerWidth - (window.innerWidth - x) * (1 - wide)]
  const soft = (right - left) * 0.36 * clamp((g - 0.12) / 0.4)
  css(node, 'transform', 'none')
  css(node, 'clip-path', `inset(${px(y * (1 - tall))}px 0 ${px((H * u - y) * (1 - tall))}px 0)`)
  css(node, 'mask-image', `linear-gradient(90deg, transparent ${px(left)}px, #000 ${px(left + soft)}px, #000 ${px(right - soft)}px, transparent ${px(right)}px)`)
  css(node, 'filter', `brightness(${(1 + 0.5 * Math.sin(Math.PI * g)).toFixed(3)})`)
  css(node, 'opacity', px(1 - clamp((g - 0.42) / 0.46)))
}

/** Rend le fond à la page. */
export function releaseBack(): void {
  for (const node of document.querySelectorAll<HTMLElement>(BACK.join(','))) release(node)
}
