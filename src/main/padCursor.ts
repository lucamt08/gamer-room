// Curseur façon console : pendant qu'on pilote une fenêtre d'un autre programme à la manette
// (panelGamepad.ts), la flèche de la souris devient invisible : c'est le cadre lumineux de highlight.ts qui
// montre où l'on vise. (Un rond lumineux, 'ring', est aussi disponible : il grossit au-dessus de ce qui se
// clique, Windows affichant alors le curseur « main ».)
//
// Le curseur est dessiné ici, pixel par pixel ; le code Windows est dans windowManager.ts (section 12).
// Les curseurs du joueur reviennent dès qu'il touche la vraie souris, que le panneau se ferme, quand Gamer Room
// se ferme, et à chaque démarrage (au cas où l'appli aurait planté avec ce curseur affiché).

import { app, screen } from 'electron'
import * as wm from './windowManager'

/** Couleur d'accent de Gamer Room (--accent dans styles.css) */
const ACCENT = { r: 0x6f, g: 0xa8, b: 0xff }

let cursors: { normal: wm.CursorHandle; hover: wm.CursorHandle; invisible: wm.CursorHandle } | null = null
/** Le curseur affiché : rond lumineux, invisible (la croix montre un cadre, voir highlight.ts), ou celui du joueur */
let shown: 'ring' | 'invisible' | null = null

/** Remet les curseurs du joueur (au démarrage, au cas où une session précédente aurait planté). */
export function restoreCursorsAtStartup(): void {
  try {
    wm.restoreSystemCursors()
  } catch (error) {
    console.warn('[curseur] Impossible de remettre les curseurs', error)
  }
}

/**
 * Affiche le curseur façon console : 'ring' = le rond lumineux (stick), 'invisible' = plus de curseur du
 * tout (croix : c'est le cadre lumineux qui montre l'élément choisi).
 */
export function showPadCursor(style: 'ring' | 'invisible' = 'ring'): void {
  if (shown === style) return
  try {
    cursors ??= makeCursors()
    if (!cursors) return
    const main = style === 'ring' ? cursors.normal : cursors.invisible
    wm.setSystemCursor(main, wm.SYSTEM_CURSOR.arrow)
    wm.setSystemCursor(main, wm.SYSTEM_CURSOR.text)
    wm.setSystemCursor(style === 'ring' ? cursors.hover : cursors.invisible, wm.SYSTEM_CURSOR.hand)
    shown = style
  } catch (error) {
    console.warn('[curseur] Impossible de changer le curseur', error)
  }
}

/** Remet les curseurs du joueur. */
export function hidePadCursor(): void {
  if (!shown) return
  shown = null
  restoreCursorsAtStartup()
}

app.on('will-quit', hidePadCursor)

/** Les deux curseurs (normal, et au-dessus de ce qui se clique), à la taille de l'écran (échelle de Windows). */
function makeCursors(): { normal: wm.CursorHandle; hover: wm.CursorHandle; invisible: wm.CursorHandle } | null {
  const scale = screen.getPrimaryDisplay().scaleFactor || 1
  // 48 pixels à 100 %, en multiple de 16 (taille que Windows accepte partout)
  const size = Math.min(256, Math.max(32, Math.round((48 * scale) / 16) * 16))
  const normal = wm.createCursor(drawRing(size, 0.17, 0.55), size, size / 2, size / 2)
  const hover = wm.createCursor(drawRing(size, 0.21, 0.92), size, size / 2, size / 2)
  // Tout transparent (masque tout à 1, voir wm.createCursor : sinon Windows dessine un carré noir)
  const invisible = wm.createCursor(Buffer.alloc(size * size * 4), size, size / 2, size / 2, true)
  return normal && hover && invisible ? { normal, hover, invisible } : null
}

/**
 * Un rond : intérieur aux couleurs de Gamer Room (opacité `fill`), bord blanc, halo qui s'estompe.
 * `radius` : rayon du rond, en part de la taille de l'image. Pixels : bleu, vert, rouge, transparence.
 */
function drawRing(size: number, radius: number, fill: number): Buffer {
  const pixels = Buffer.alloc(size * size * 4)
  const center = size / 2
  const r = size * radius
  const border = Math.max(1.5, size * 0.045)
  const glow = size * 0.47
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - center, y + 0.5 - center)
      // Calques du dessous vers le dessus : halo, intérieur, bord blanc (bords adoucis sur 1 pixel)
      let color = { r: ACCENT.r, g: ACCENT.g, b: ACCENT.b, a: d < glow ? 0.35 * (1 - Math.max(0, d - r) / (glow - r)) ** 2 : 0 }
      color = over(color, { ...ACCENT, a: fill * coverage(r - d) })
      const ring = Math.min(coverage(r + border - d), coverage(d - (r - 0.5)))
      color = over(color, { r: 255, g: 255, b: 255, a: ring })
      const i = (y * size + x) * 4
      pixels[i] = Math.round(color.b)
      pixels[i + 1] = Math.round(color.g)
      pixels[i + 2] = Math.round(color.r)
      pixels[i + 3] = Math.round(Math.min(1, color.a) * 255)
    }
  }
  return pixels
}

/** Part du pixel couverte, de 0 à 1, à `distance` pixels du bord (positif = dedans). */
function coverage(distance: number): number {
  return Math.min(1, Math.max(0, distance + 0.5))
}

/** Pose une couleur (avec sa transparence) par-dessus une autre. */
function over(
  below: { r: number; g: number; b: number; a: number },
  above: { r: number; g: number; b: number; a: number }
): { r: number; g: number; b: number; a: number } {
  const a = above.a + below.a * (1 - above.a)
  if (a <= 0) return { r: 0, g: 0, b: 0, a: 0 }
  const mix = (top: number, bottom: number): number => (top * above.a + bottom * below.a * (1 - above.a)) / a
  return { r: mix(above.r, below.r), g: mix(above.g, below.g), b: mix(above.b, below.b), a }
}
