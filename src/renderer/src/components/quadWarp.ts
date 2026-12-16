// Déformer un élément pour que ses 4 coins tombent pile sur 4 points de l'écran (une `matrix3d` CSS).
//
// Sert au passage boîte ↔ jaquette (coverHandoff.ts) : la boîte de l'étagère est vue en perspective (un peu
// tournée), la jaquette de la fiche est à plat. Pendant le vol, la copie de la jaquette est déformée pour avoir
// EXACTEMENT la perspective de la boîte au départ, puis s'aplatit peu à peu : les deux images restent l'une sur
// l'autre au trait près (sinon on voyait deux jaquettes décalées pendant le fondu de l'une à l'autre).
//
// Les maths : une « homographie » (la transformation qu'une image subit quand on la regarde en perspective) est
// fixée par 4 points. On la calcule du carré unité vers les 4 points (méthode de Heckbert), comme une matrice 3×3.

/** Un point de l'écran (pixels). */
export type Point = [number, number]
/** 4 coins, dans l'ordre : en haut à gauche, en haut à droite, en bas à droite, en bas à gauche. */
export type Quad = [Point, Point, Point, Point]
/** Matrice 3×3, ligne par ligne. */
type Matrix = [number, number, number, number, number, number, number, number, number]

/** Le carré (0,0)-(1,1) vers `q`. */
function squareToQuad(q: Quad): Matrix {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q
  const dx1 = x1 - x2
  const dx2 = x3 - x2
  const dx3 = x0 - x1 + x2 - x3
  const dy1 = y1 - y2
  const dy2 = y3 - y2
  const dy3 = y0 - y1 + y2 - y3
  const den = dx1 * dy2 - dx2 * dy1
  const g = den === 0 ? 0 : (dx3 * dy2 - dx2 * dy3) / den
  const h = den === 0 ? 0 : (dx1 * dy3 - dx3 * dy1) / den
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1]
}

function invert(m: Matrix): Matrix {
  const [a, b, c, d, e, f, g, h, i] = m
  const A = e * i - f * h
  const B = -(d * i - f * g)
  const C = d * h - e * g
  const det = a * A + b * B + c * C || 1e-9
  return [
    A / det, -(b * i - c * h) / det, (b * f - c * e) / det,
    B / det, (a * i - c * g) / det, -(a * f - c * d) / det,
    C / det, -(a * h - b * g) / det, (a * e - b * d) / det
  ]
}

function apply(m: Matrix, [x, y]: Point): Point {
  const w = m[6] * x + m[7] * y + m[8]
  return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w]
}

/**
 * `transform` CSS qui pose un élément de `width` × `height` (placé en 0,0, `transform-origin: 0 0`) sur les 4 coins
 * `q` de l'écran.
 */
export function warpTo(width: number, height: number, q: Quad): string {
  const [a, b, c, d, e, f, g, h, i] = squareToQuad(q)
  // (le carré unité, mis à la taille de l'élément : on divise ses coordonnées par sa taille)
  const sx = 1 / Math.max(width, 1e-6)
  const sy = 1 / Math.max(height, 1e-6)
  // matrix3d se lit colonne par colonne
  const m = [a * sx, d * sx, 0, g * sx, b * sy, e * sy, 0, h * sy, 0, 0, 1, 0, c, f, 0, i]
  return `matrix3d(${m.map((v) => Number(v.toFixed(9))).join(',')})`
}

/**
 * Où vont les points `points` quand `from` est déformé en `to` (la même perspective appliquée à tout ce qui est
 * autour : la lueur de la boîte suit la boîte).
 */
export function carry(points: Point[], from: Quad, to: Quad): Point[] {
  const back = invert(squareToQuad(from))
  const forward = squareToQuad(to)
  return points.map((p) => apply(forward, apply(back, p)))
}

/** Les 4 coins d'un rectangle. */
export function cornersOf(x: number, y: number, width: number, height: number): Quad {
  return [
    [x, y],
    [x + width, y],
    [x + width, y + height],
    [x, y + height]
  ]
}

/** Mélange de deux jeux de coins (0 = `a`, 1 = `b`). */
export function mixQuads(a: Quad, b: Quad, t: number): Quad {
  return a.map(([x, y], i) => [x + (b[i][0] - x) * t, y + (b[i][1] - y) * t]) as Quad
}
