// La croix de la manette « s'accroche » aux éléments d'une fenêtre qu'on ne sait pas lire (la fenêtre
// « Installer » de Steam, les pages d'Epic…) : Gamer Room REGARDE la fenêtre (une photo, voir
// windowManager.captureScreenRect) et y repère ce qui ressemble à un élément cliquable.
//
// L'idée : dans ces fenêtres, les boutons, les cases à cocher et les lignes de liste sont des rectangles de
// couleur unie (le bleu « Installer », le gris « Annuler », la ligne sélectionnée…), qui se détachent du fond.
//  1. On regroupe les pixels voisins de même couleur en « taches » (un dégradé léger compte comme une seule
//     couleur : on compare chaque pixel à son voisin).
//  2. La plus grande tache est le fond. On garde les taches de la taille d'un bouton, bien remplies (un
//     rectangle, pas une lettre ni un trait), d'une couleur différente du fond.
//  3. Une tache à l'intérieur d'une autre (l'icône dans un bouton) est oubliée : on garde le bouton.
// Puis pickInDirection choisit l'élément le plus proche dans la direction de la croix, comme sur une console.
//
// Ce fichier ne dépend ni d'Electron ni de Windows : il travaille sur des pixels.

export interface SnapRect {
  left: number
  top: number
  right: number
  bottom: number
}

/** Tailles en pixels « à 100 % » (l'image est d'abord réduite selon l'échelle de Windows) */
const MIN_SIDE = 10 // plus petit : un trait, une lettre
const MAX_HEIGHT = 72 // plus haut : un panneau, une image
const MIN_AREA = 140
/** Remplissage minimum du rectangle (un bouton avec son texte reste rempli à plus de 50 %) */
const MIN_FILL = 0.5
/** Différence de couleur (sur 255) avec le fond pour être un élément */
const MIN_CONTRAST = 12
/** Deux pixels voisins sont de la même tache si leurs couleurs diffèrent de moins de ça… */
const NEIGHBOR_TOLERANCE = 10
/** …et s'ils ne s'éloignent pas trop de la couleur du premier pixel de la tache (dégradés) */
const SEED_TOLERANCE = 48
const MAX_TARGETS = 60

/**
 * Les éléments cliquables d'une image (pixels : bleu, vert, rouge, -, lignes de haut en bas), en pixels
 * de l'image. `scale` : échelle de Windows (1,5 = 150 %), pour travailler à la taille « 100 % ».
 */
export function findSnapTargets(image: { width: number; height: number; pixels: Buffer }, scale: number): SnapRect[] {
  const step = Math.max(1, Math.round(scale))
  const W = Math.floor(image.width / step)
  const H = Math.floor(image.height / step)
  if (W < MIN_SIDE || H < MIN_SIDE) return []

  // Image réduite (un pixel sur `step`), en rouge / vert / bleu
  const r = new Uint8Array(W * H)
  const g = new Uint8Array(W * H)
  const b = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * step * image.width + x * step) * 4
      const j = y * W + x
      b[j] = image.pixels[i]
      g[j] = image.pixels[i + 1]
      r[j] = image.pixels[i + 2]
    }
  }
  const diff = (a: number, c: number): number => Math.max(Math.abs(r[a] - r[c]), Math.abs(g[a] - g[c]), Math.abs(b[a] - b[c]))

  // 1. Les taches (remplissage de proche en proche)
  interface Blob { count: number; minX: number; minY: number; maxX: number; maxY: number; seed: number }
  const label = new Int32Array(W * H).fill(-1)
  const blobs: Blob[] = []
  const queue = new Int32Array(W * H)
  for (let start = 0; start < W * H; start++) {
    if (label[start] !== -1) continue
    const id = blobs.length
    const blob: Blob = { count: 0, minX: W, minY: H, maxX: 0, maxY: 0, seed: start }
    let head = 0
    let tail = 0
    queue[tail++] = start
    label[start] = id
    while (head < tail) {
      const p = queue[head++]
      const x = p % W
      const y = (p - x) / W
      blob.count++
      if (x < blob.minX) blob.minX = x
      if (x > blob.maxX) blob.maxX = x
      if (y < blob.minY) blob.minY = y
      if (y > blob.maxY) blob.maxY = y
      const neighbors = [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1]
      for (const n of neighbors) {
        if (n < 0 || label[n] !== -1) continue
        if (diff(n, p) > NEIGHBOR_TOLERANCE || diff(n, start) > SEED_TOLERANCE) continue
        label[n] = id
        queue[tail++] = n
      }
    }
    blobs.push(blob)
  }

  // 2. Le fond = la plus grande tache ; les éléments = les taches de la taille d'un bouton
  let background = blobs[0]
  for (const blob of blobs) if (blob.count > background.count) background = blob
  const saturation = (p: number): number => Math.max(r[p], g[p], b[p]) - Math.min(r[p], g[p], b[p])
  let found: SnapRect[] = []
  for (const blob of blobs) {
    if (blob === background) continue
    const w = blob.maxX - blob.minX + 1
    const h = blob.maxY - blob.minY + 1
    const fill = blob.count / (w * h)
    // Coche d'une case cochée : petit signe carré, de couleur vive (le texte, lui, est blanc ou gris)
    const tick = w >= 8 && h >= 8 && w <= 32 && h <= 32 && Math.abs(w - h) <= 6 && fill >= 0.15 && saturation(blob.seed) >= 80
    if (!tick) {
      if (w < MIN_SIDE || h < MIN_SIDE || h > MAX_HEIGHT || w > W * 0.96) continue
      if (w * h < MIN_AREA || w * h > W * H * 0.25) continue
      if (fill < MIN_FILL) continue
    }
    if (diff(blob.seed, background.seed) < MIN_CONTRAST) continue
    const rect = { left: blob.minX, top: blob.minY, right: blob.maxX + 1, bottom: blob.maxY + 1 }
    // Un élément se détache sur un fond uni ; un morceau d'image (jaquette…) est entouré d'autres couleurs
    if (!onPlainSurroundings(rect)) continue
    found.push(rect)
  }

  // 3. Un bouton en dégradé peut être coupé en morceaux côte à côte : on les recolle
  found = mergeNeighbors(found)

  // 4. Pas les taches à l'intérieur d'une autre (icône dans un bouton, texte d'une ligne…)
  const inside = (a: SnapRect, c: SnapRect): boolean =>
    a !== c && a.left >= c.left - 1 && a.top >= c.top - 1 && a.right <= c.right + 1 && a.bottom <= c.bottom + 1
  return found
    .filter((a) => !found.some((c) => inside(a, c)))
    .slice(0, MAX_TARGETS)
    .map((t) => ({ left: t.left * step, top: t.top * step, right: t.right * step, bottom: t.bottom * step }))

  /** Le tour du rectangle (à 2 pixels de son bord) est-il surtout d'une seule couleur (une seule tache) ? */
  function onPlainSurroundings(rect: SnapRect): boolean {
    const counts = new Map<number, number>()
    let total = 0
    const visit = (x: number, y: number): void => {
      if (x < 0 || y < 0 || x >= W || y >= H) return
      const id = label[y * W + x]
      counts.set(id, (counts.get(id) ?? 0) + 1)
      total++
    }
    for (let x = rect.left - 2; x < rect.right + 2; x++) {
      visit(x, rect.top - 2)
      visit(x, rect.bottom + 1)
    }
    for (let y = rect.top - 1; y < rect.bottom + 1; y++) {
      visit(rect.left - 2, y)
      visit(rect.right + 1, y)
    }
    if (total === 0) return false
    return Math.max(...counts.values()) / total >= 0.6
  }
}

/** Recolle les rectangles côte à côte de même hauteur (ou l'un au-dessus de l'autre, de même largeur). */
function mergeNeighbors(rects: SnapRect[]): SnapRect[] {
  const list = rects.map((t) => ({ ...t }))
  let merged = true
  while (merged) {
    merged = false
    for (let i = 0; i < list.length && !merged; i++) {
      for (let j = i + 1; j < list.length && !merged; j++) {
        const a = list[i]
        const c = list[j]
        const sameRow = Math.abs(a.top - c.top) <= 2 && Math.abs(a.bottom - c.bottom) <= 2
        const touchX = a.left <= c.right + 3 && c.left <= a.right + 3
        const sameColumn = Math.abs(a.left - c.left) <= 2 && Math.abs(a.right - c.right) <= 2
        const touchY = a.top <= c.bottom + 3 && c.top <= a.bottom + 3
        if ((sameRow && touchX) || (sameColumn && touchY)) {
          list[i] = {
            left: Math.min(a.left, c.left),
            top: Math.min(a.top, c.top),
            right: Math.max(a.right, c.right),
            bottom: Math.max(a.bottom, c.bottom)
          }
          list.splice(j, 1)
          merged = true
        }
      }
    }
  }
  return list
}

type Direction = 'up' | 'down' | 'left' | 'right'

/**
 * Rien dans l'axe (pickInDirection) : l'élément suivant plus loin dans cette direction, même complètement de côté. Le plus proche
 * en avançant ; à la même hauteur, le plus proche sur le côté. `here` : l'élément où l'on est.
 */
export function pickBeyond<T extends SnapRect>(targets: T[], here: SnapRect, direction: Direction): T | null {
  const gap = (a1: number, a2: number, b1: number, b2: number): number => Math.max(0, b1 - a2, a1 - b2)
  const vertical = direction === 'up' || direction === 'down'
  const ahead = (t: T): number =>
    direction === 'down' ? t.top - here.bottom : direction === 'up' ? here.top - t.bottom : direction === 'right' ? t.left - here.right : here.left - t.right
  const aside = (t: T): number => (vertical ? gap(here.left, here.right, t.left, t.right) : gap(here.top, here.bottom, t.top, t.bottom))
  // (Sur les côtés, seulement ce qui est à peu près à la même hauteur : « droite » ne descend pas en bas de la fenêtre)
  const next = targets.filter((t) => ahead(t) > -4 && (vertical || aside(t) < Math.max(24, here.bottom - here.top)))
  // La rangée suivante (ses éléments sont alignés à quelques pixels près), puis le plus proche dans cette rangée
  const row = Math.min(...next.map(ahead)) + 12
  return next.filter((t) => ahead(t) <= row).sort((a, b) => aside(a) - aside(b))[0] ?? null
}

/**
 * L'élément le plus proche de `from` dans cette direction (null s'il n'y en a pas). Comme sur une console :
 * on préfère un élément bien dans l'axe (un écart sur le côté compte double), et jamais celui où l'on est déjà.
 */
export function pickInDirection<T extends SnapRect>(targets: T[], from: { x: number; y: number }, direction: Direction): T | null {
  let best: T | null = null
  let bestScore = Infinity
  for (const t of targets) {
    if (from.x >= t.left && from.x < t.right && from.y >= t.top && from.y < t.bottom) continue // (on y est déjà)
    const cx = (t.left + t.right) / 2
    const cy = (t.top + t.bottom) / 2
    // Distance dans l'axe (vers l'avant) et sur le côté, mesurées jusqu'au bord le plus proche de l'élément
    const ahead =
      direction === 'right' ? t.left - from.x : direction === 'left' ? from.x - t.right : direction === 'down' ? t.top - from.y : from.y - t.bottom
    const aside =
      direction === 'left' || direction === 'right'
        ? Math.max(0, t.top - from.y, from.y - t.bottom)
        : Math.max(0, t.left - from.x, from.x - t.right)
    // Il doit être devant (un élément qui chevauche un peu compte aussi, s'il est plus loin que nous)
    const center = direction === 'right' ? cx - from.x : direction === 'left' ? from.x - cx : direction === 'down' ? cy - from.y : from.y - cy
    if (center <= 0 || ahead < -Math.abs(center)) continue
    // Pas trop de côté : dans un cône de ±60° environ
    if (aside > Math.max(0, ahead) * 1.8 + 20) continue
    const score = Math.max(0, ahead) + aside * 2
    if (score < bestScore) {
      bestScore = score
      best = t
    }
  }
  return best
}
