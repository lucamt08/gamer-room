// Le trajet de chaque partie du hub pendant le passage en plein écran : les « points d'appui » du dessin.
//
// En fenêtre et en plein écran, la carte et les infos du jeu ne sont pas exactement à la même place (la barre du haut
// garde sa taille en pixels, les marges suivent la largeur) : une photo posée sur l'autre les montrerait en double.
// Chaque point d'appui a donc une place dans la photo de la fenêtre, une dans celle du plein écran, et une SUR L'ÉCRAN, qui
// glisse de l'une à l'autre. Entre deux points, le dessin (zoomShader.ts) étire à peine l'image.
import type { HubMark, ZoomBox } from '@shared/hubZoom'

/** Nombre de points (le dessin en attend toujours autant) : le haut, deux repères de deux points, le bas. */
const POINTS = 6
/** Un repère à moins de ça du milieu de l'écran est au milieu, quelle que soit la largeur. */
const CENTERED = 0.02

interface Pair {
  from: HubMark
  /** Sa place dans la photo d'arrivée (supposée, tant qu'on n'a pas cette photo). */
  to: HubMark
  /** Là où il va à l'écran : la place supposée, puis la vraie, sans saut. */
  goal: HubMark
}

/** Pour chaque liste, trois nombres par point : x, y et largeur de référence (`reach`), en pixels de l'écran. */
export interface Points {
  from: Float32Array
  to: Float32Array
  now: Float32Array
}

/**
 * Les points d'appui à cet instant. `after` : les repères du hub redessiné (null = pas encore) ; d'ici là, on suppose que
 * tout garde sa place par rapport à la hauteur. `known` (0 à 1) : de la place supposée à la vraie. `moved` (0 à 1) : où
 * en est le mouvement.
 */
export function pointsOf(before: HubMark[], after: HubMark[] | null, known: number, moved: number, from: ZoomBox, to: ZoomBox): Points {
  let pairs = before.map((mark): Pair => {
    const guessed = guess(mark, from, to)
    const real = after?.find((other) => other.name === mark.name)
    return { from: mark, to: real ?? guessed, goal: real ? between(guessed, real, known) : guessed }
  })
  pairs.sort((a, b) => a.from.top - b.from.top)
  // (repères qui se chevauchent, ou dans un autre ordre d'une taille à l'autre : on ne suit que la carte)
  if (!inOrder(pairs)) pairs = pairs.filter((pair) => pair.from.name === 'card')
  if (!inOrder(pairs)) pairs = []
  const start = place(pairs.map((pair) => pair.from), from)
  const goal = place(pairs.map((pair) => pair.goal), to)
  return { from: start, to: place(pairs.map((pair) => pair.to), to), now: start.map((value, i) => value + (goal[i] - value) * moved) }
}

/** Où sera ce repère à l'autre taille ? À la même hauteur, et aussi loin du bord gauche (sauf s'il est au milieu). */
function guess(mark: HubMark, from: ZoomBox, to: ZoomBox): HubMark {
  if (Math.abs(mark.x - 0.5) < CENTERED) return mark
  return { ...mark, x: (mark.x * from.width * to.height) / (from.height * to.width) }
}

function between(a: HubMark, b: HubMark, t: number): HubMark {
  const mix = (from: number, to: number): number => from + (to - from) * t
  return { name: a.name, x: mix(a.x, b.x), top: mix(a.top, b.top), bottom: mix(a.bottom, b.bottom), reach: mix(a.reach, b.reach) }
}

/** De haut en bas, sans se chevaucher ni sortir de l'écran, aux deux tailles ? */
function inOrder(pairs: Pair[]): boolean {
  return (['from', 'to'] as const).every((side) => {
    let last = 0
    return pairs.every(({ [side]: mark }) => {
      const fine = mark.top > last && mark.bottom > mark.top && mark.bottom < 1
      last = mark.bottom
      return fine
    })
  })
}

/** Les points d'une photo : du haut au bas de `box`, en passant par ses repères (le dernier est répété s'il en manque). */
function place(marks: HubMark[], box: ZoomBox): Float32Array {
  const first = marks[0]
  const last = marks[marks.length - 1]
  const points = [
    [first?.x ?? 0.5, 0, first?.reach ?? 1],
    ...marks.flatMap((mark) => [[mark.x, mark.top, mark.reach], [mark.x, mark.bottom, mark.reach]]),
    [last?.x ?? 0.5, 1, last?.reach ?? 1]
  ]
  while (points.length < POINTS) points.push(points[points.length - 1])
  return new Float32Array(points.flatMap(([x, y, reach]) => [box.x + x * box.width, box.y + y * box.height, reach * box.height]))
}
