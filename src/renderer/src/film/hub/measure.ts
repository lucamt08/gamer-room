// OÙ EST LE HUB. Les animations de lancement font voyager les VRAIS éléments du hub (le logo, « Jouer », la ligne d'infos,
// la boîte). Leurs places dépendent du carrousel choisi, du jeu, de la langue et de l'écran : on les mesure donc sur la page
// au moment de partir.
import type { TitleLook } from '@shared/film'
import { filmShelf, rowUp } from '../box'
import { hub, LINE, readScreen, scr, size, snap } from '../places'

/** Un élément du hub : où il est quand rien ne le déplace (pixels de la fenêtre). */
export interface Resting {
  node: HTMLElement
  /** Là où Chromium le dessine : son coin est toujours posé sur un pixel entier. */
  x: number
  y: number
  w: number
  h: number
  /** Là où la page l'a placé, entre deux pixels. */
  exact: { x: number; y: number }
  /** Un nom écrit est parfois plus étroit que sa boîte (texte centré) : de combien il commence plus loin. */
  inset: number
}
export interface HubParts {
  /** Le bloc des infos du jeu choisi. */
  block: HTMLElement
  /** Le fondu des cartes aux bords de l'écran (% de sa largeur), carrousel au milieu. */
  edge: number
  /** Petit écran : le hub n'a pas la place de montrer le nom du jeu. L'animation l'écrit (hub.css). */
  bare: boolean
  logo: Resting
  play: Resting
  facts: Resting
}

const find = (selector: string): HTMLElement | null => document.querySelector<HTMLElement>(`.app > .details:not(.select-bar) ${selector}`)

/** Le rectangle d'un élément sans ce qu'une animation lui a ajouté, dans son bloc (le bloc peut encore finir un fondu). */
function restOf(node: HTMLElement, block: HTMLElement, text = false): Resting {
  const moved = node.style.transform
  node.style.transform = 'none'
  const shape = node.getBoundingClientRect()
  let seen = shape
  if (text) {
    const range = document.createRange()
    range.selectNodeContents(node)
    seen = range.getBoundingClientRect()
  }
  node.style.transform = moved
  // (le bloc lui-même, là où il sera une fois posé)
  const now = block.getBoundingClientRect()
  const still = getComputedStyle(block).transform === 'none'
  const k = still || !block.offsetWidth ? 1 : now.width / block.offsetWidth
  const [left, top] = still ? [now.left, now.top] : [block.offsetLeft, block.offsetTop]
  const exact = { x: left + (shape.left - now.left) / k, y: top + (shape.top - now.top) / k }
  const inset = (seen.left - shape.left) / k
  const whole = (v: number): number => Math.round(v * window.devicePixelRatio) / window.devicePixelRatio
  return { node, x: whole(exact.x) + inset, y: whole(exact.y), w: seen.width / k, h: shape.height / k, exact, inset }
}

/** Comment le nom du jeu est écrit : ses lignes, sa police… (« Le titre », pour un jeu sans logo). Tailles à 1440 de haut. */
export function lookOf(node: HTMLElement): TitleLook {
  const style = getComputedStyle(node)
  const { u } = scr
  const lines: string[] = []
  const text = node.firstChild
  const range = document.createRange()
  let top = -Infinity
  const letters = text?.textContent ?? ''
  for (let i = 0; text && i < letters.length; i++) {
    range.setStart(text, i)
    range.setEnd(text, i + 1)
    const box = range.getBoundingClientRect()
    if (box.width > 0 && box.top > top + box.height / 2) {
      top = box.top
      lines.push('')
    }
    if (lines.length) lines[lines.length - 1] += letters[i]
  }
  return {
    lines: lines.map((line) => line.trimEnd()),
    family: style.fontFamily,
    weight: style.fontWeight,
    size: parseFloat(style.fontSize) / u,
    line: (parseFloat(style.lineHeight) || node.offsetHeight / Math.max(1, lines.length)) / u,
    spacing: (parseFloat(style.letterSpacing) || 0) / u,
    color: style.color,
    align: style.textAlign === 'center' ? 'center' : 'left'
  }
}

/** Mesure tout, et le note dans `hub` et `size` (places.ts). null : le hub n'est pas prêt (aucun jeu…). */
export function measureHub(): HubParts | null {
  const block = document.querySelector<HTMLElement>('.app > .details:not(.select-bar)')
  const picture = find('.details-logo')
  const name = find('.details-title')
  const button = find('.play-btn')
  const row = find('.game-facts')
  const shelf = filmShelf()
  if (!block || !name || !button || !row || !shelf?.ready()) return null
  readScreen()
  const u = scr.u
  const drawn = picture && picture.offsetWidth > 4 && picture.offsetHeight > 4
  block.removeAttribute('data-film-name')
  const bare = !drawn && name.offsetWidth < 4
  if (bare) block.setAttribute('data-film-name', '')
  const logo = restOf(drawn ? picture : name, block, !drawn)
  const play = restOf(button, block)
  const facts = restOf(row, block)
  // Le trait sous le mot (ActionRow.tsx), posé comme Chromium le dessine : ses quatre bords sur des pixels entiers
  const { exact } = play
  const lineX = snap(exact.x / u)
  const lineY = snap((exact.y + play.h) / u) - LINE
  Object.assign(size, {
    logoW: Math.max(1, logo.w / u),
    logoH: Math.max(1, logo.h / u),
    text: !drawn,
    play: play.w / u,
    playH: play.h / u,
    drop: lineY - play.y / u,
    dx: lineX - play.x / u,
    lineW: snap((exact.x + play.w) / u) - lineX,
    gauge: button.classList.contains('has-progress'),
    factsW: facts.w / u,
    factsH: facts.h / u
  })
  hub.logo = { x: logo.x / u, y: logo.y / u }
  hub.play = { x: play.x / u, y: play.y / u }
  hub.facts = { x: facts.x / u, y: facts.y / u }
  const view = shelf.view()
  const box = view.spot(0)
  hub.box = { x: box.x / u, y: box.y / u, h: box.h / u, ry: 0 }
  // (carrousel au milieu, en grand : les infos sont juste sous la boîte. Et parfois, leur nom est même posé sur elle)
  const below = hub.play.y > hub.box.y && Math.abs(hub.play.x + size.play / 2 - hub.box.x) < hub.box.h / 3
  hub.over = below && hub.logo.y < hub.box.y + hub.box.h / 2 - 2
  hub.up = rowUp(view)
  const canvas = document.querySelector<HTMLElement>('.app .cf-canvas')
  const edge = canvas ? parseFloat(getComputedStyle(canvas).getPropertyValue('--edge')) || 0 : 0
  return { block, logo, play, facts, edge, bare }
}
