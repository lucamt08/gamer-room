// La boîte « Installer » d'Epic Games (« Installer 3 out of 10 », dossier, « Annuler », « Installer »), repérée
// sur une photo de la fenêtre d'Epic : où elle est, et où est son bouton « Annuler ».
//
// Pourquoi : Epic n'ouvre pas une petite fenêtre à part, comme Steam. Sa boîte est DESSINÉE dans sa grande fenêtre,
// par-dessus sa bibliothèque assombrie. Le joueur ne veut voir que la boîte : le masque du panneau (panelMask.ts)
// cache tout le reste. Il faut donc savoir où elle est.
//
// Ce qu'on cherche, par les couleurs (marche dans toutes les langues), dans cet ordre :
//  1. le bouton « Installer » : un rectangle plein, bleu vif, de la taille d'un bouton ;
//  2. la couleur du fond de la boîte, juste à droite de ce bouton ;
//  3. la marge droite de la boîte, une bande vide entre le bouton et son bord : on la suit vers le haut et vers le
//     bas, jusqu'où le fond s'arrête. Puis la marge du haut, vers la gauche. On a les quatre bords ;
//  4. les quatre marges sont bien de la couleur de la boîte, et dehors c'est autre chose : sinon, ce n'est pas elle.
// Rien de sûr → null : la fenêtre d'Epic est montrée en entier, comme avant.
// Une fois repérée, on ne regarde plus que ses marges (isBoxStillThere) : son bouton change de couleur sous la souris.
//
// C'est la boîte du NOUVEAU launcher d'Epic (fond sombre). Celle de l'ancien (fond blanc) : epicCancelButton.ts.
// Ce fichier ne dépend ni d'Electron ni de Windows : il travaille sur des pixels (comme snapTargets.ts).

export interface EpicBox {
  /** Bords de la boîte (pixels de l'image ; droite et bas exclus) */
  left: number
  top: number
  right: number
  bottom: number
  /** Le milieu du bouton « Annuler », ou null s'il n'est pas trouvé */
  cancel: { x: number; y: number } | null
}

/** Tailles en pixels « à 100 % » (multipliées par l'échelle de Windows) */
const BUTTON_MIN_WIDTH = 50 // (la case « raccourci bureau », bleue aussi, en fait 40)
const BUTTON_MAX_WIDTH = 320
const BUTTON_MIN_HEIGHT = 26
const BUTTON_MAX_HEIGHT = 72
const BOX_MIN_WIDTH = 320
const BOX_MAX_WIDTH = 1000
const BOX_MIN_HEIGHT = 160
const BOX_MAX_HEIGHT = 900
/** Un trait de séparation dans la boîte (sous son titre) n'est pas son bord : épaisseur maximum */
const LINE = 4
/** « Annuler » est à moins de ça à gauche d'« Installer » */
const CANCEL_MAX_GAP = 60
/** Deux lettres d'un même mot, ou deux mots d'un même bouton, sont à moins de ça l'un de l'autre */
const WORD_GAP = 12

export function findEpicInstallBox(image: { width: number; height: number; pixels: Buffer }, scale: number): EpicBox | null {
  const { width, height, pixels } = image
  const s = Math.max(1, scale)
  const at = (x: number, y: number): number => (y * width + x) * 4
  // Bleu d'« Installer » : (38, 187, 255) dans le nouveau launcher
  const isAccent = (x: number, y: number): boolean => {
    const i = at(x, y)
    return pixels[i] >= 225 && pixels[i + 1] >= 150 && pixels[i + 1] <= 215 && pixels[i + 2] <= 95
  }

  // 1. Les boutons bleus : des lignes de bleu de la même largeur, l'une sous l'autre (les premières lignes du bouton,
  //    au-dessus de son texte). Le plus bas d'abord : « Installer » est en bas de la boîte.
  const buttons: { left: number; right: number; top: number; bottom: number }[] = []
  let run: { left: number; right: number; top: number; bottom: number } | null = null
  for (let y = 0; y < height; y++) {
    let best: { left: number; right: number } | null = null
    for (let x = 0; x < width; x++) {
      if (!isAccent(x, y)) continue
      const start = x
      while (x < width && isAccent(x, y)) x++
      if (x - start >= BUTTON_MIN_WIDTH * s && x - start <= BUTTON_MAX_WIDTH * s && (!best || start > best.left)) {
        best = { left: start, right: x }
      }
    }
    // (Coins arrondis : les premières lignes sont un peu plus courtes)
    const same: boolean = !!run && !!best && Math.abs(best.left - run.left) <= 10 * s && Math.abs(best.right - run.right) <= 10 * s
    if (same) {
      run!.bottom = y + 1
      run!.left = Math.min(run!.left, best!.left)
      run!.right = Math.max(run!.right, best!.right)
    } else {
      if (run && run.bottom - run.top >= 4 * s) buttons.push(run)
      run = best ? { ...best, top: y, bottom: y + 1 } : null
    }
  }
  if (run && run.bottom - run.top >= 4 * s) buttons.push(run)

  for (const start of buttons.reverse()) {
    // Son vrai haut et son vrai bas : la colonne bleue juste à l'intérieur de son bord droit (à côté du texte)
    const inside = start.right - Math.round(5 * s)
    let top = start.top
    let bottom = start.bottom
    while (top > 0 && isAccent(inside, top - 1)) top--
    while (bottom < height && isAccent(inside, bottom)) bottom++
    if (bottom - top < BUTTON_MIN_HEIGHT * s || bottom - top > BUTTON_MAX_HEIGHT * s) continue
    const box = boxAround(image, { left: start.left, right: start.right, top, bottom }, s)
    if (box) return box
  }
  return null
}

/**
 * La boîte repérée juste avant est-elle toujours là, au même endroit ? On ne regarde que ses quatre marges, jamais son
 * bouton « Installer » : il change de couleur quand la souris passe dessus. Avant, la boîte semblait alors avoir disparu,
 * et le panneau s'effaçait juste quand le joueur allait cliquer.
 */
export function isBoxStillThere(
  image: { width: number; height: number; pixels: Buffer },
  { left, top, right, bottom }: { left: number; top: number; right: number; bottom: number },
  scale: number
): boolean {
  const s = Math.max(1, scale)
  const near = Math.round(6 * s)
  const corner = Math.round(16 * s) // (coins arrondis)
  const out = Math.round(5 * s)
  if (left < out || top < 0 || right + out >= image.width || bottom > image.height) return false
  const isBox = sameColorAs(image, right - near, Math.round((top + bottom) / 2))
  const column = (x: number): number => shareOf(isBox, x, top + corner, x, bottom - corner, s)
  const row = (y: number): number => shareOf(isBox, left + corner, y, right - corner, y, s)
  const margins = [column(left + near), column(right - near), row(top + near), row(bottom - near)]
  return margins.every((share) => share >= 0.9) && column(left - out) <= 0.5 && column(right + out) <= 0.5
}

/** « Ce pixel est-il de la même couleur que celui-là ? » (à très peu près) */
function sameColorAs(image: { width: number; height: number; pixels: Buffer }, x0: number, y0: number): (x: number, y: number) => boolean {
  const { width, height, pixels } = image
  const c = (y0 * width + x0) * 4
  const [b, g, r] = [pixels[c], pixels[c + 1], pixels[c + 2]]
  return (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false
    const i = (y * width + x) * 4
    return Math.abs(pixels[i] - b) <= 9 && Math.abs(pixels[i + 1] - g) <= 9 && Math.abs(pixels[i + 2] - r) <= 9
  }
}

/** Quelle part de cette ligne (ou colonne) est de la couleur de la boîte ? */
function shareOf(isBox: (x: number, y: number) => boolean, x1: number, y1: number, x2: number, y2: number, s: number): number {
  let inBox = 0
  let total = 0
  const step = Math.max(1, Math.round(3 * s))
  for (let y = y1; y <= y2; y += step) {
    for (let x = x1; x <= x2; x += step) {
      total++
      if (isBox(x, y)) inBox++
    }
  }
  return total ? inBox / total : 0
}

/** Les bords de la boîte autour de son bouton « Installer », ou null si ce n'est pas une boîte. */
function boxAround(
  image: { width: number; height: number; pixels: Buffer },
  button: { left: number; right: number; top: number; bottom: number },
  s: number
): EpicBox | null {
  const { width, height } = image
  const middle = Math.round((button.top + button.bottom) / 2)
  const margin = button.right + Math.round(10 * s) // (une colonne vide de la boîte, à droite du bouton)
  if (margin >= width) return null
  // 2. La couleur du fond
  const isBox = sameColorAs(image, margin, middle)
  const line = Math.round(LINE * s)
  /** Avance tant qu'on est dans la boîte (un trait de séparation ne l'arrête pas). Renvoie le dernier pixel dedans. */
  const follow = (x: number, y: number, dx: number, dy: number): { x: number; y: number } => {
    let last = { x, y }
    let outside = 0
    while (outside <= line) {
      x += dx
      y += dy
      if (isBox(x, y)) {
        last = { x, y }
        outside = 0
      } else outside++
    }
    return last
  }
  const share = (x1: number, y1: number, x2: number, y2: number): number => shareOf(isBox, x1, y1, x2, y2, s)

  // 3. Les quatre bords
  const top = follow(margin, middle, 0, -1).y
  const bottom = follow(margin, middle, 0, 1).y + 1
  const inTop = top + Math.round(7 * s) // (une ligne de la marge du haut, au-dessus du titre)
  // (À droite et à gauche, c'est la colonne ENTIÈRE qui décide : un pixel sombre de la page, juste à côté, a parfois
  //  presque la couleur de la boîte)
  const corner = Math.round(16 * s) // (coins arrondis)
  const near = Math.round(6 * s)
  let right = margin
  while (right < width && share(right, top + corner, right, bottom - corner) >= 0.7) right++
  let left = follow(margin, inTop, -1, 0).x + near
  while (left > 0 && share(left - 1, top + corner, left - 1, bottom - corner) >= 0.7) left--
  const w = right - left
  const h = bottom - top
  if (w < BOX_MIN_WIDTH * s || w > BOX_MAX_WIDTH * s || h < BOX_MIN_HEIGHT * s || h > BOX_MAX_HEIGHT * s) return null
  if (left <= 2 || top <= 2 || right >= width - 2 || bottom >= height - 2) return null // (toute la fenêtre : pas une boîte)

  // 4. Les marges gauche et bas sont vides aussi, et dehors, juste à côté, ce n'est plus la boîte
  if (share(left + near, top + corner, left + near, bottom - corner) < 0.9) return null
  if (share(left + corner, bottom - near, right - corner, bottom - near) < 0.9) return null
  const out = Math.round(5 * s)
  if (share(left - out, top + corner, left - out, bottom - corner) > 0.5) return null
  if (share(right + out, top + corner, right + out, bottom - corner) > 0.5) return null

  // « Annuler » : le premier texte à gauche d'« Installer », à la même hauteur
  let textLeft = -1
  let textRight = -1
  const halfText = Math.round(7 * s)
  for (let x = button.left - Math.round(3 * s); x > left + near; x--) {
    let ink = false
    for (let y = middle - halfText; y <= middle + halfText && !ink; y++) ink = !isBox(x, y)
    if (ink) {
      if (textRight < 0) textRight = x
      textLeft = x
    } else if (textRight < 0 ? button.left - x > CANCEL_MAX_GAP * s : textLeft - x > WORD_GAP * s) break
  }
  const cancel = textRight - textLeft >= 14 * s ? { x: Math.round((textLeft + textRight) / 2), y: middle } : null
  return { left, top, right, bottom, cancel }
}

/**
 * La page d'Epic est-elle « libre », sans rien d'ouvert par-dessus ? Epic assombrit toute sa page quand une boîte est
 * ouverte (« Installer », conditions à accepter, erreur…) : le blanc de son logo et de son menu devient gris (100 au
 * lieu de 255). On regarde donc s'il y a du vrai blanc dans sa bande du haut. Ne lit aucun texte.
 */
export function isEpicPageFree(image: { width: number; height: number; pixels: Buffer }, scale: number): boolean {
  const { width, height, pixels } = image
  const s = Math.max(1, scale)
  const right = Math.min(width, Math.round(width * 0.7)) // (pas les boutons réduire / agrandir / fermer)
  const bottom = Math.min(height, Math.round(60 * s))
  let white = 0
  for (let y = Math.round(10 * s); y < bottom; y++) {
    for (let x = Math.round(12 * s); x < right; x++) {
      const i = (y * width + x) * 4
      if (Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) >= 190) white++
    }
  }
  return white >= 40 * s
}
