// La place de chaque mot d'une rangée d'onglets (WordRow.ts) : seulement le calcul, rien n'est dessiné ici.
//  - Le GROUPE (« Launchers ») : plusieurs mots voisins qui tiennent dans un seul tant que la rangée est repliée. Si
//    l'onglet choisi en fait partie, c'est lui qu'on voit à la place du nom du groupe.
//  - Début de la rangée : à gauche (aligné sur les jaquettes) ou au milieu. « Au milieu » se mesure sur la rangée
//    REPLIÉE : quand elle se déplie, les mots d'avant ne bougent pas sous la souris.
//  - Beaucoup de mots : ils se serrent un peu, replié comme déplié (rien ne bouge donc sous la souris).
//  - Trop de mots pour l'écran, même serrés : la rangée glisse pour garder à l'écran ce qu'on regarde (le mot choisi, ou le groupe
//    qu'on vient de déplier) ; les mots qui sortent s'effacent (WordRow.ts).

export type RowAnchor = 'left' | 'center'

export interface RowSizes {
  /** Largeur de chaque mot (px). */
  widths: number[]
  /** Premier et dernier mot du groupe, ou null s'il n'y en a pas. */
  group: { first: number; last: number } | null
  /** Largeur du nom du groupe (« Launchers »). */
  groupWidth: number
  /** Espace entre deux mots, et le plus petit qu'on accepte (le nombre d'un mot y tient encore). */
  gap: number
  minGap: number
  /** Largeur de toute la rangée, et ses marges à gauche et à droite. */
  rowWidth: number
  margin: number
}

export interface RowLayout {
  /** Place de chaque mot (px depuis la gauche de la rangée). Replié, les mots du groupe sont tous à la même. */
  xs: number[]
  /** Place du nom du groupe. */
  groupX: number
  /** Début et fin de ce qu'on voit. */
  start: number
  end: number
}

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value))

export function layoutRow(sizes: RowSizes, active: number, open: boolean, anchor: RowAnchor): RowLayout {
  const { widths, group, groupWidth, rowWidth, margin } = sizes
  // (mesuré sur la rangée dépliée, la plus longue)
  const spare = rowWidth - 2 * margin - widths.reduce((sum, width) => sum + width, 0)
  const gap = clamp(spare / Math.max(1, widths.length - 1), sizes.minGap, sizes.gap)
  const inGroup = (i: number): boolean => !!group && i >= group.first && i <= group.last

  // D'abord depuis 0, puis tout est décalé jusqu'au début de la rangée
  const xs: number[] = []
  let x = 0
  let groupX = 0
  widths.forEach((width, i) => {
    if (group && i === group.first) groupX = x
    if (inGroup(i) && !open) {
      xs.push(groupX)
      if (i === group!.last) x = groupX + (inGroup(active) ? widths[active] : groupWidth) + gap
      return
    }
    xs.push(x)
    x += width + gap
  })
  const total = Math.max(0, x - gap)

  let start = margin
  if (anchor === 'center') {
    const grouped = group ? widths.slice(group.first, group.last + 1).reduce((sum, width) => sum + width + gap, -gap) : 0
    const shownGroup = open ? grouped : inGroup(active) ? widths[active] : groupWidth
    const folded = group ? total - shownGroup + groupWidth : total
    start = (rowWidth - folded) / 2
  }
  const room = rowWidth - margin
  if (total <= room - margin) start = clamp(start, margin, room - total)
  else {
    // Tout ne tient pas : on garde à l'écran le groupe qu'on vient de déplier, sinon le mot choisi
    const from = open && group ? group.first : active
    const to = open && group ? group.last : active
    const middle = (xs[from] + xs[to] + widths[to]) / 2
    start = clamp(rowWidth / 2 - middle, room - total, margin)
  }
  return { xs: xs.map((at) => at + start), groupX: groupX + start, start, end: start + total }
}
