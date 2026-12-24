// DESSINE le calque des animations de lancement (FilmLayer.tsx) d'après les nombres du moment. Le hub et le rideau s'en
// servent tous les deux : c'est ce qui fait que leurs images sont les mêmes.
import { P } from './engine'
import { at, clamp, css, mix, px, see } from './paint'
import { H, LINE, readScreen, scr } from './places'
import { liftNow } from './rest'

const NAMES = ['ground', 'halfTop', 'halfBottom', 'drape', 'art', 'artShade', 'artSide', 'hem', 'halo', 'glow', 'beam', 'line', 'veil', 'foot', 'black'] as const
export type LayerParts = Record<(typeof NAMES)[number], HTMLElement>

/** Les éléments du calque de cette fenêtre. */
export function findLayer(): LayerParts {
  const parts = {} as LayerParts
  for (const name of NAMES) parts[name] = document.querySelector<HTMLElement>(`[data-film="${name}"]`)!
  return parts
}

/** Plus d'animation : le calque disparaît, sans rien garder. */
export function clearLayer(parts: LayerParts): void {
  for (const name of NAMES) if (name !== 'art') see(parts[name], 0)
}

/** La couleur du jeu : la lumière de la fente. */
export function tintLayer(parts: LayerParts, halo: string): void {
  css(parts.halo, '--film-halo', halo)
}
/** La grande image du jeu (« Lever de rideau »), déjà dessinée (art.ts). */
export function paintArt(parts: LayerParts, art: HTMLCanvasElement | null): void {
  parts.art.replaceChildren(...(art ? [art] : []))
}

/** Une respiration lente, la même dans les deux fenêtres (elle ne dépend que de l'heure). */
export const breath = (t: number): number => 0.5 - 0.5 * Math.cos((t / 2100) * Math.PI * 2)

/**
 * `overGame` : on est dans le rideau, et ce qu'il y a derrière le calque est le jeu (le noir n'est posé que s'il faut le
 * cacher). Dans le hub, le noir ne sert que quand son fond bouge.
 */
export function drawLayer(el: LayerParts, t: number, overGame: boolean): void {
  const pulse = breath(t)

  see(el.ground, overGame ? (P.ga > 0.5 ? P.gd : 1) : P.bk > 0.5 && P.wg > 0.001 ? 1 : 0)

  // Les deux moitiés noires
  const halves = P.ha > 0.5 && P.ho < 0.9995
  see(el.halfTop, halves ? 1 : 0)
  see(el.halfBottom, halves ? 1 : 0)
  if (halves) {
    at(el.halfTop, 0, P.hy - P.ho * (P.hy + 110))
    at(el.halfBottom, 0, P.hy + P.ho * (H - P.hy + 110))
    const soft = px(clamp(P.ho * 9))
    for (const half of [el.halfTop, el.halfBottom]) {
      css(half, '--soft', soft)
      // (le bord éclairé a la largeur du trait : quand les moitiés se touchent, c'est LE trait)
      for (const node of half.children) {
        const edge = node as HTMLElement
        if (!see(edge, P.he)) continue
        css(edge, 'left', `${px(P.tx)}px`)
        css(edge, 'width', `${px(P.tw)}px`)
      }
    }
  }

  // Le rideau peint (l'image monte un peu moins vite que lui : elle a de la profondeur)
  if (see(el.drape, P.cy > -0.9995 ? P.ca : 0)) {
    at(el.drape, 0, P.cy * H)
    at(el.art, 0, -P.cy * H * 0.62)
    see(el.artSide, P.cs)
    see(el.artShade, 1 - P.cs)
  }
  // (l'ombre sous son bord)
  if (see(el.hem, P.cy > -0.9995 && P.cy < -0.0005 ? P.ca : 0)) at(el.hem, 0, (1 + P.cy) * H)

  drawLine(el, pulse)
  see(el.black, P.va)
}

/** Le trait : une barre de couleur, sa lumière, et ce qu'il dit pendant l'attente. */
function drawLine(el: LayerParts, pulse: number): void {
  const ty = P.ty + liftNow()
  const front = P.tz > 0.5
  css(el.line, 'z-index', front ? '3' : '-1')
  css(el.glow, 'z-index', front ? '2' : '-1')
  css(el.beam, 'z-index', front ? '2' : '-1')
  const line = P.ta > 0.003 && P.tw > 0.2
  // Sous un mot, le trait a exactement l'allure de celui du hub ; plus long, il devient une vraie lumière
  const near = clamp((520 - P.tw) / 200)
  if (see(el.line, line ? P.ta : 0)) {
    at(el.line, P.tx, ty)
    css(el.line, 'width', `${px(Math.max(0, P.tw))}px`)
    css(el.line, 'height', `${px(P.th)}px`)
    const [shade, base, run, done] = el.line.children as unknown as HTMLElement[]
    see(shade, near * P.tg)
    css(base, 'opacity', px(mix(1, 0.26, Math.max(P.tpu, P.tp >= 0 ? 1 : 0))))
    // (attente : un reflet va et vient ; avancement connu : la partie faite est pleine)
    if (see(run, P.tpu)) {
      const part = 0.46
      css(run, 'width', `${px(P.tw * part)}px`)
      at(run, P.tw * (1 - part) * pulse, 0)
    }
    if (see(done, P.tp >= 0 ? 1 - P.tpu : 0)) css(done, 'width', `${px(P.tw * clamp(P.tp))}px`)
  }
  if (see(el.glow, line ? clamp(P.ta * 0.62 * P.tg) * (1 - near) : 0)) {
    const w = P.tw + 190
    const h = P.th + 150
    at(el.glow, P.tx - 95, ty + P.th / 2 - h / 2, ` scale(${(w / 200).toFixed(4)},${(h / 200).toFixed(4)})`)
  }
  // D'un bord à l'autre de l'écran : sa lumière est EXACTEMENT celle du bord des deux moitiés noires
  if (see(el.beam, line ? P.tb * P.ta : 0)) {
    css(el.beam, 'width', `${px(P.tw)}px`)
    at(el.beam, P.tx, ty + LINE / 2 - 130)
  }
  // La lumière de la fente sur le bas de la boîte (jamais plus haut que ce qui dépasse)
  const boxW = (P.bh * 2) / 3
  if (see(el.foot, P.sl > 0.5 ? P.foot * mix(1, 0.62 + 0.38 * pulse, P.tpu) : 0)) {
    const out = clamp((P.ty - (P.by - P.bh / 2)) / 190)
    css(el.foot, 'width', `${px(boxW)}px`)
    at(el.foot, P.bx - boxW / 2, P.ty - 190 * out, ` scale(1,${out.toFixed(4)})`)
  }
  // …et derrière elle (700 au-dessus du trait, et un reflet plus faible dessous)
  if (see(el.halo, P.hal * mix(1, 0.8 + 0.2 * pulse, P.tpu))) at(el.halo, P.tx + P.tw / 2 - 700, P.ty + LINE / 2 - 700)
}

/** L'échelle du calque (`zoom` de layer.css), à chaque changement de taille de la fenêtre. */
export function sizeLayer(): void {
  readScreen()
  document.documentElement.style.setProperty('--film-u', String(scr.u))
}
