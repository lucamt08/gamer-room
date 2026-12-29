// « Le volet » : où va chaque chose. Rien que des calculs (pas d'affichage) : à partir de la liste du joueur et des
// tailles choisies, la place de chaque bouton, celle de son icône, et les lignes que suivent les flèches.
// Toutes les mesures sont en centièmes de la HAUTEUR de l'écran (cqh) : le volet est le même en 1080p et en 4K.
import type { MenuForm, MenuItemId } from '@shared/gameMenu'
import { isFixed } from '@shared/gameMenu'

/** Largeur du volet, sa marge, ce qui reste au milieu. */
export const PANEL = 64
export const PAD = 3
export const WIDTH = PANEL - 2 * PAD
/** Hauteur d'une ligne, d'une petite tuile, l'écart entre deux. */
export const ROW = 6.6
export const MINI = 9.6
export const GAP = 0.8
/** La colonne d'icônes, quand une page est ouverte : d'une icône à la suivante. */
export const PITCH = ROW + GAP
/** Le milieu : il commence sous le jeu et finit au-dessus de « Quitter ». */
export const TOP = 21.6
const BOTTOM = 11.4
/** Hauteur des grandes cartes. */
const TALL: Partial<Record<MenuItemId, number>> = {
  music: 16.6,
  playlists: 17.6,
  friends: 18.4,
  output: 15.6,
  trophies: 13.6,
  note: 14.2,
  download: 10.8
}

/** La forme d'un bouton une fois posé : petite tuile (icône au-dessus du nom), demi-ligne, ligne entière, grande carte. */
export type Kind = 'tile' | 'half' | 'row' | 'big'
/** Le bouton « Personnaliser », en bas : on peut le choisir comme les autres. */
export const TOOL = '#'
export type Cell = MenuItemId | typeof TOOL

export interface Place {
  id: MenuItemId
  kind: Kind
  x: number
  y: number
  w: number
  h: number
  /** Son icône : place dans le bouton, et taille. */
  ix: number
  iy: number
  is: number
}

export interface Placement {
  places: Map<MenuItemId, Place>
  /** Les lignes de haut en bas : c'est par là que passent haut et bas. */
  lines: Cell[][]
  /** Ce qui est au milieu, dans l'ordre (tout sauf « Reprendre » et « Quitter »). */
  flow: MenuItemId[]
  /** La hauteur de tout ce qui est au milieu, et celle qu'on en voit (le reste défile). */
  total: number
  area: number
}

function place(id: MenuItemId, kind: Kind, x: number, y: number, w: number, h: number): Place {
  const [ix, iy, is] = kind === 'tile' ? [(w - 4.6) / 2, 1.2, 4.6] : kind === 'big' && id === 'music' ? [1.8, 1.8, 13] : [1, 1, 4.6]
  return { id, kind, x, y, w, h, ix, iy, is }
}

/**
 * Range la liste. `inGame` : un jeu tourne juste derrière, il y a donc le bouton « Personnaliser » en bas (pas dans le hub).
 * `jacket` : la jaquette du jeu est à gauche de « Reprendre » (aussi dans le hub, s'il attend en pause).
 */
export function arrange(list: MenuItemId[], formOf: (id: MenuItemId) => MenuForm, inGame: boolean, jacket: boolean): Placement {
  const places = new Map<MenuItemId, Place>()
  const put = (one: Place): void => void places.set(one.id, one)
  const lines: Cell[][] = []
  const flow = list.filter((id) => !isFixed(id))
  if (list.includes('resume')) {
    const x = jacket ? 15.8 : PAD
    put(place('resume', 'half', x, 12.6, PANEL - PAD - x, 6.6))
    lines.push(['resume'])
  }
  let y = 0
  let before: MenuForm | null = null
  for (let i = 0; i < flow.length; ) {
    const form = formOf(flow[i])
    // (un peu d'air entre une grande carte, des lignes et des petites tuiles)
    if (before && form !== before) y += 0.7
    before = form
    if (form !== 'mini') {
      const tall = form === 'big' ? (TALL[flow[i]] ?? ROW) : ROW
      put(place(flow[i], form, 0, y, WIDTH, tall))
      lines.push([flow[i]])
      y += tall + GAP
      i++
      continue
    }
    // Les petites qui se suivent se partagent la largeur : quatre par ligne au plus
    const group: MenuItemId[] = []
    while (i < flow.length && formOf(flow[i]) === 'mini') group.push(flow[i++])
    const rows = Math.ceil(group.length / 4)
    const tile = group.length > 2 // (une ou deux : des demi-lignes, plus faciles à lire que deux grandes tuiles)
    for (let r = 0; r < rows; r++) {
      const part = group.splice(0, Math.ceil(group.length / (rows - r)))
      const w = (WIDTH - (part.length - 1) * GAP) / part.length
      part.forEach((id, k) => put(place(id, tile ? 'tile' : 'half', k * (w + GAP), y, w, tile ? MINI : ROW)))
      lines.push(part)
      y += (tile ? MINI : ROW) + GAP
    }
  }
  const quit = list.includes('quit')
  if (quit) put(place('quit', 'half', PAD, 90.4, inGame ? WIDTH - 20.8 : WIDTH, 6.6))
  if (quit || inGame) lines.push([...(quit ? (['quit'] as const) : []), ...(inGame ? ([TOOL] as const) : [])])
  return { places, lines, flow, total: Math.max(0, y - GAP), area: 100 - TOP - (inGame || quit ? BOTTOM : PAD) }
}

/** Où est un bouton sur sa ligne, et sa largeur (pour monter et descendre vers celui qui est en face). */
export function spanOf(placement: Placement, cell: Cell): [number, number] {
  if (cell === TOOL) return [WIDTH - 20, 20]
  const one = placement.places.get(cell)
  if (!one) return [0, WIDTH]
  if (cell === 'resume') return [0, WIDTH] // (il compte comme une ligne entière : de lui, on descend sur le premier)
  return [cell === 'quit' ? 0 : one.x, one.w]
}

/**
 * La liste a changé : celles qui se croisent. C'est celle qui va le plus loin qui s'efface puis reparaît à sa place,
 * au lieu de passer par-dessus les autres (deux voisines, elles, s'échangent en glissant).
 */
export function crossing(before: Placement, after: Placement): Set<MenuItemId> {
  const lineOf = (p: Placement, id: MenuItemId): number => p.lines.findIndex((line) => line.includes(id))
  const far = (id: MenuItemId): number => Math.abs(lineOf(after, id) - lineOf(before, id))
  const kept = after.flow.filter((id) => before.flow.includes(id))
  const out = new Set<MenuItemId>()
  kept.forEach((a, i) =>
    kept.slice(i + 1).forEach((b) => {
      if (before.flow.indexOf(a) < before.flow.indexOf(b)) return
      const one = far(a) >= far(b) ? a : b
      if (far(one) > 1) out.add(one)
    })
  )
  // (celles qui changent de ligne ET de colonne : de travers, elles couperaient la route aux autres)
  for (const [id, to] of after.places) {
    const from = before.places.get(id)
    if (from && Math.abs(from.x - to.x) > 2 && Math.abs(from.y - to.y) > 2) out.add(id)
  }
  return out
}
