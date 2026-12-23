// Les PLACES de la page Magasin (shopStage.ts) : combien mesure une carte, où sont les lignes, et qui va où quand on
// déploie une ligne. Que des calculs, aucun affichage.
//
// Deux façons de ranger une ligne :
//  - LA LIGNE : des cartes toutes pareilles, côte à côte ; elle déborde au bord droit de l'écran ;
//  - DÉPLOYÉE (« Tout voir ») : une grande case à droite (le jeu regardé), des moyennes à sa gauche, le reste en petit ;
//    la suite de la liste, qui arrive au fur et à mesure, continue la grille des petites (`SmallGrid`).

/** La forme d'une image de magasin (460 × 215) */
const RATIO = 215 / 460
/** Le texte de la grande case est plus grand, celui des petites un peu plus petit */
const BIG_TEXT = 1.36
const SMALL_TEXT = 0.93

/** Les mesures de l'écran, en pixels. */
export interface Screen {
  /** 1 % de la hauteur, 1 % de la largeur */
  unit: number
  across: number
  /** Écran très large (21:9 et plus) : 7 cartes par ligne au lieu de 5 */
  wide: boolean
  /** La marge à gauche et à droite, la largeur entre les deux, et l'écart entre deux cartes */
  margin: number
  inner: number
  gap: number
  /** Hauteur du texte sous une image */
  text: number
  /** Une carte dans une ligne : largeur, hauteur (texte compris), et d'une carte à la suivante */
  cardW: number
  cardH: number
  step: number
  perRow: number
  /** D'une ligne à la suivante, et la hauteur de son nom au-dessus des cartes */
  rowStep: number
  headH: number
  /** Le haut des onglets et des cartes : dans les lignes, puis quand une ligne est déployée */
  barTop: number
  barTopOpen: number
  rowTop: number
  openTop: number
}

/** Où va une carte : sa place, sa largeur, la hauteur de son image, la taille de son texte (1 = normale). */
export interface Spot {
  x: number
  y: number
  w: number
  h: number
  text: number
}

/** Ce qu'il faut savoir d'une carte pour la ranger. */
export interface Arranged {
  col: number
  /** Sa place dans la ligne déployée (null : c'est le jeu de la grande case) */
  spot: Spot | null
  /** `big` : le jeu de la grande case ; `low` / `high` : une case moyenne, en bas ou en haut ; `rest` : une petite */
  role: 'big' | 'low' | 'high' | 'rest'
  /** On la voyait dans la ligne : elle fait le voyage. Sinon elle arrive en fondu, directement à sa place. */
  travels: boolean
}

/** La grille des petites cartes, sous les grandes, quand une ligne est déployée. */
export interface SmallGrid {
  /** Combien de petites sont déjà rangées */
  count: number
  perLine: number
  top: number
  /** D'une carte à la suivante, et d'une rangée à la suivante */
  stepX: number
  stepY: number
  w: number
  gapY: number
}
/** La place de la petite carte n° `index`. */
export const smallSpot = (index: number, grid: SmallGrid): Spot => ({
  x: (index % grid.perLine) * grid.stepX,
  y: grid.top + Math.floor(index / grid.perLine) * grid.stepY,
  w: grid.w,
  h: grid.w * RATIO,
  text: SMALL_TEXT
})
/** Le bas d'une ligne déployée qui a `count` petites cartes. */
export const smallBottom = (count: number, grid: SmallGrid): number => grid.top + Math.ceil(count / grid.perLine) * grid.stepY - grid.gapY

export function measureScreen(width: number, height: number, text: number): Screen {
  const unit = height / 100
  const across = width / 100
  const wide = across / unit > 2
  const inner = 88 * across
  const gap = Math.min(1.5 * across, 2.8 * unit)
  const perRow = wide ? 7 : 5
  const textH = text || 6.4 * unit
  const cardW = (inner - (perRow - 1) * gap) / perRow
  const cardH = cardW * RATIO + textH
  const headH = 5.7 * unit
  const barTop = 50.4 * unit
  const barTopOpen = 11.5 * unit
  return {
    unit,
    across,
    wide,
    margin: 6 * across,
    inner,
    gap,
    text: textH,
    cardW,
    cardH,
    step: cardW + gap,
    perRow,
    rowStep: cardH + 3.3 * unit + headH,
    headH,
    barTop,
    barTopOpen,
    rowTop: barTop + 12.6 * unit,
    openTop: barTopOpen + 12.6 * unit
  }
}

export const imageHeight = (width: number): number => width * RATIO
/** La hauteur d'une carte à cette place, texte compris. */
export const spotHeight = (spot: Spot, screen: Screen): number => spot.h + screen.text * spot.text

/** Jusqu'où une ligne de `count` cartes peut glisser. */
export const rowEnd = (count: number, s: Screen): number => Math.max(0, count * s.step - s.gap - s.inner)

/** La carte n° `col` est-elle toute entière à l'écran, quand la ligne a glissé de `shift` ? */
export function isWhole(col: number, shift: number, s: Screen): boolean {
  const x = col * s.step - shift
  return x > -4 && x + s.cardW < s.inner + 4
}

/**
 * Range une ligne DÉPLOYÉE. Le jeu regardé (`chosen`) prend la grande case ; ceux qu'on VOIT dans la ligne prennent les
 * cases à côté (personne ne traverse l'écran) ; le reste suit, dans l'ordre. Donne la grande case, la hauteur du tout, et
 * la grille des petites (la suite de la liste la continue).
 */
export function arrange(cards: Arranged[], chosen: number, shift: number, s: Screen): { big: Spot; height: number; grid: SmallGrid } {
  const lead = cards[chosen]
  const others = cards.filter((card) => card !== lead)
  const left = (card: Arranged): number => card.col * s.step - shift
  // Douze colonnes (la grande en prend 6, une moyenne 3, une petite 2) ; dix en très large, avec 6 moyennes
  const six = s.wide && cards.length > 10
  const [cols, bigCols, midCols, smallCols, midCount] = six ? [10, 4, 2, 1, 6] : [12, 6, 3, 2, 4]
  const colW = (s.inner - (cols - 1) * s.gap) / cols
  const span = (n: number): number => n * colW + (n - 1) * s.gap
  const rowGap = 2.2 * s.unit
  const midW = span(midCols)
  const midH = midW * RATIO + s.text
  const bigW = span(bigCols)
  const topH = 2 * midH + rowGap
  const smallW = span(smallCols)
  const smallH = smallW * RATIO + s.text * SMALL_TEXT
  const smallPerRow = Math.floor(cols / smallCols)

  // Ce qu'on voit dans la ligne : les cartes entières, et celles que le bord de l'écran coupe
  const seen = others.filter((card) => left(card) + s.cardW > -s.margin && left(card) < s.inner + s.margin)
  const whole = seen.filter((card) => left(card) > -4 && left(card) + s.cardW < s.inner + 4)
  const cutLeft = seen.filter((card) => left(card) <= -4)
  const cutRight = seen.filter((card) => left(card) + s.cardW >= s.inner + 4)
  for (const card of cards) card.travels = seen.includes(card)

  const count = Math.min(midCount, others.length)
  const extra = whole.splice(0, Math.max(0, whole.length - count))
  const taken = new Set([...whole, ...extra, ...cutLeft, ...cutRight])
  const free = others.filter((card) => !taken.has(card))
  while (whole.length < count) whole.push((free.shift() ?? cutRight.shift() ?? cutLeft.shift())!)

  // Les moyennes : les premières dans la rangée du bas, les suivantes au-dessus (elles se croisent sans se toucher)
  const inHigh = Math.min(midCount / 2, whole.length)
  const inLow = whole.length - inHigh
  whole.forEach((card, i) => {
    const high = i >= inLow
    card.role = high ? 'high' : 'low'
    card.spot = { x: (high ? i - inLow : i) * (midW + s.gap), y: high ? 0 : midH + rowGap, w: midW, h: midW * RATIO, text: 1 }
  })

  // Les petites, dessous. Une carte coupée au bord droit va au bout de la première rangée : elle reste de son côté.
  const small = [...cutLeft, ...extra, ...free]
  for (const card of cutRight) small.splice(Math.min(small.length, smallPerRow - 1), 0, card)
  const grid = { count: small.length, perLine: smallPerRow, top: topH + 3 * s.unit, stepX: smallW + s.gap, stepY: smallH + rowGap, w: smallW, gapY: rowGap }
  small.forEach((card, i) => {
    card.role = 'rest'
    card.spot = smallSpot(i, grid)
  })

  lead.role = 'big'
  lead.spot = null
  return {
    big: { x: s.inner - bigW, y: 0, w: bigW, h: topH - s.text * BIG_TEXT, text: BIG_TEXT },
    height: small.length ? smallBottom(small.length, grid) : topH,
    grid
  }
}

/** Une simple grille (les résultats d'une recherche) ; donne sa hauteur. */
export function arrangeGrid(cards: Arranged[], s: Screen): number {
  const line = s.cardH + 2.2 * s.unit
  cards.forEach((card, i) => {
    card.role = 'rest'
    card.spot = { x: (i % s.perRow) * s.step, y: Math.floor(i / s.perRow) * line, w: s.cardW, h: s.cardW * RATIO, text: 1 }
  })
  return Math.ceil(cards.length / s.perRow) * line
}

export type Direction = 'left' | 'right' | 'up' | 'down'

/** La carte d'à côté dans cette direction, d'après les places (`spot`) ; null : il n'y en a pas. */
export function neighbour<T extends { spot: Spot | null }>(cards: T[], from: T, direction: Direction, s: Screen): T | null {
  if (!from.spot) return null
  const a = { ...from.spot, h: spotHeight(from.spot, s) }
  const sideways = direction === 'left' || direction === 'right'
  let best: T | null = null
  let bestScore = Infinity
  for (const card of cards) {
    if (card === from || !card.spot) continue
    const b = { ...card.spot, h: spotHeight(card.spot, s) }
    // (l'écart dans la direction demandée, de bord à bord : la carte doit être vraiment de ce côté)
    const ahead =
      direction === 'right' ? b.x - (a.x + a.w) : direction === 'left' ? a.x - (b.x + b.w) : direction === 'down' ? b.y - (a.y + a.h) : a.y - (b.y + b.h)
    if (ahead < -4) continue
    const overlap = sideways
      ? Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
      : Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
    if (sideways && overlap <= 0) continue
    const offCentre = sideways ? Math.abs(b.y + b.h / 2 - (a.y + a.h / 2)) : Math.abs(b.x + b.w / 2 - (a.x + a.w / 2))
    const score = ahead + (overlap > 0 ? 0 : -overlap * 3) + offCentre * 0.12
    if (score < bestScore) {
      bestScore = score
      best = card
    }
  }
  return best
}
