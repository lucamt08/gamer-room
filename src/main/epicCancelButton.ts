// Le bouton « Annuler » de la boîte « Choisir l'emplacement de l'installation » d'Epic Games, repéré sur une
// photo de la fenêtre.
//
// Pourquoi : tant que cette boîte est ouverte, Epic refuse de fermer sa fenêtre. Il ignore la demande de
// fermeture (la croix), et même la touche Échap. Seul un clic sur « Annuler » la ferme. Et ce
// launcher-là (l'ANCIEN, à fond blanc) ne laisse pas LIRE ce bouton : il dessine sa fenêtre lui-même, sans rien
// montrer à l'outil d'accessibilité de Windows (UI Automation). Le nouveau se lit : installCard/.
//
// Ce qu'on cherche, par les couleurs (marche dans toutes les langues) : sur le fond blanc de la boîte, le
// bouton BLEU « Installer », puis juste à sa droite le bouton « Annuler », de la même hauteur. « Annuler » est
// gris d'habitude, mais bleu foncé quand Epic le surligne (souris dessus, ou focus) : on ne regarde donc pas
// sa couleur, seulement sa place.
//
// Ce fichier ne dépend ni d'Electron ni de Windows : il travaille sur des pixels (comme snapTargets.ts).

/** Tailles en pixels « à 100 % » (multipliées par l'échelle de Windows) */
const MIN_WIDTH = 40 // un bouton avec un mot dedans
const MAX_WIDTH = 300
const MIN_HEIGHT = 12
const MAX_HEIGHT = 72
/** Espace blanc maximum entre « Installer » et « Annuler » */
const MAX_GAP = 16

/**
 * Le milieu du bouton « Annuler » (pixels de l'image), ou null s'il n'y est pas.
 * `image` : 4 octets par pixel (bleu, vert, rouge, -), lignes de haut en bas (wm.captureScreenRect).
 * `scale` : échelle de Windows (2 = 200 %).
 */
export function findEpicCancelButton(
  image: { width: number; height: number; pixels: Buffer },
  scale: number
): { x: number; y: number } | null {
  const { width, height, pixels } = image
  const s = Math.max(1, scale)
  const rgb = (x: number, y: number): [number, number, number] => {
    const i = (y * width + x) * 4
    return [pixels[i + 2], pixels[i + 1], pixels[i]]
  }
  // Bleu d'Epic (0, 120, 242)
  const isBlue = (x: number, y: number): boolean => {
    const [r, g, b] = rgb(x, y)
    return b >= 200 && r <= 60 && g >= 80 && g <= 170
  }
  const isWhite = (x: number, y: number): boolean => {
    const [r, g, b] = rgb(x, y)
    return r >= 240 && g >= 240 && b >= 240
  }

  // 1. Chaque ligne de l'image : un trait (pas blanc) de la largeur d'un bouton, entouré de blanc (on est
  //    bien dans la boîte), avec juste à sa gauche, après un peu de blanc, un trait BLEU (« Installer »)
  const rows: { y: number; left: number; right: number }[] = []
  for (let y = 0; y < height; y++) {
    let x = 0
    while (x < width) {
      if (isWhite(x, y)) {
        x++
        continue
      }
      // Le bouton va jusqu'au blanc de la boîte (les lettres d'« Annuler » en font partie)
      const start = x
      while (x < width && !isWhite(x, y)) x++
      const length = x - start
      if (length < MIN_WIDTH * s || length > MAX_WIDTH * s) continue
      if (x >= width) continue
      let k = start - 1
      while (k >= 0 && start - k <= MAX_GAP * s && isWhite(k, y)) k--
      if (k === start - 1 || start - k > MAX_GAP * s) continue // (pas de blanc entre les deux, ou trop)
      // « Installer » : bleu sur quelques pixels (pas juste un pixel bleu ; pas trop loin : ses lettres)
      const blueLeft = k - Math.round(4 * s)
      if (blueLeft >= 0 && isBlue(k, y) && isBlue(blueLeft, y)) rows.push({ y, left: start, right: x })
    }
  }

  // 2. Les lignes qui se suivent forment un bouton. On garde le plus bas de la bonne hauteur
  //    (« Installer / Annuler » sont tout en bas de la boîte).
  let best: { top: number; bottom: number; left: number; right: number } | null = null
  let group: { top: number; bottom: number; left: number; right: number } | null = null
  const close = (): void => {
    if (!group) return
    const h = group.bottom - group.top + 1
    if (h >= MIN_HEIGHT * s && h <= MAX_HEIGHT * s && (!best || group.top > best.top)) best = group
    group = null
  }
  for (const row of rows) {
    const sameButton =
      group && row.y === group.bottom + 1 && Math.abs(row.right - group.right) <= 3 * s && row.left <= group.right
    if (!sameButton) close()
    if (group && sameButton) {
      group.bottom = row.y
      group.left = Math.min(group.left, row.left)
    } else {
      group = { top: row.y, bottom: row.y, left: row.left, right: row.right }
    }
  }
  close()
  if (!best) return null
  const found: { top: number; bottom: number; left: number; right: number } = best
  return { x: Math.round((found.left + found.right) / 2), y: Math.round((found.top + found.bottom) / 2) }
}
