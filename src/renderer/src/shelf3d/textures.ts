// Images (« textures ») des cartes de l'étagère 3D, dessinées une fois dans des <canvas> :
// la carte (jaquette aux coins arrondis + badges) et son ombre.
// La carte graphique les affiche ensuite sans que le processeur ait à les redessiner.
import { CanvasTexture, SRGBColorSpace, type Texture } from 'three'
import type { Game } from '@shared/types'
import { t } from '@shared/i18n'

/** Taille de la carte en pixels (format jaquette 600x900). */
export const FRONT_W = 600
export const FRONT_H = 900

/** Coins arrondis des cartes (px à l'écran), comme --radius-card dans styles.css. */
export const CARD_RADIUS = 18
/** Écart entre le bord de la carte et ses badges (px à l'écran). */
const BADGE_GAP = 14

/** Couleur r, g, b de 0 à 255. */
export type Rgb = [number, number, number]

/** Durée pendant laquelle un jeu est considéré comme "nouveau" : 24 heures, en millisecondes. */
const NEW_GAME_DURATION_MS = 24 * 60 * 60 * 1000

/** Vrai si le jeu a été ajouté à la bibliothèque il y a moins de 24 heures. */
export function isNewGame(addedAt: string): boolean {
  const addedTime = new Date(addedAt).getTime()
  if (Number.isNaN(addedTime)) return false // date invalide ou absente : pas de badge
  return Date.now() - addedTime < NEW_GAME_DURATION_MS
}

/** Couleur stable (teinte 0..360) calculée à partir du nom, pour les cartes sans jaquette. */
export function hueFromName(name: string): number {
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) % 360
  return hash
}

/** Adresse de la jaquette en cache (protocole cover://, voir main/covers.ts). */
export function coverUrl(game: Game): string | null {
  return game.coverFile ? `cover://img/${encodeURIComponent(game.coverFile)}` : null
}

/** Transforme un canvas en texture pour la carte graphique. */
export function toTexture(canvas: HTMLCanvasElement): CanvasTexture {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8 // reste net quand la carte est vue de biais
  return texture
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  return [canvas, canvas.getContext('2d')!]
}

/** Dessine une image façon `object-fit: cover` dans le rectangle donné. */
function drawCover(ctx: CanvasRenderingContext2D, img: CanvasImageSource & { width: number; height: number }, x: number, y: number, w: number, h: number): void {
  const scale = Math.max(w / img.width, h / img.height)
  const sw = w / scale
  const sh = h / scale
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h)
}

/** Fond coloré des cartes sans jaquette (dégradés aux couleurs du jeu) + son nom en bas à gauche. */
function drawGeneric(ctx: CanvasRenderingContext2D, game: Game, x: number, y: number, w: number, h: number, k: number): void {
  const hue = hueFromName(game.name)
  const linear = ctx.createLinearGradient(x, y, x + w * 0.6, y + h)
  linear.addColorStop(0, `hsl(${hue}, 50%, 25%)`)
  linear.addColorStop(1, `hsl(${hue + 40}, 50%, 10%)`)
  ctx.fillStyle = linear
  ctx.fillRect(x, y, w, h)
  const radial = ctx.createRadialGradient(x + w * 0.3, y + h * 0.2, 0, x + w * 0.3, y + h * 0.2, w * 0.75)
  radial.addColorStop(0, `hsla(${hue}, 80%, 60%, 0.5)`)
  radial.addColorStop(1, 'transparent')
  ctx.fillStyle = radial
  ctx.fillRect(x, y, w, h)

  // Nom du jeu, en gras, sur plusieurs lignes si besoin
  const size = 20 * k
  ctx.font = `800 ${size}px 'Segoe UI', system-ui, sans-serif`
  ctx.fillStyle = '#fff'
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)'
  ctx.shadowBlur = 8 * k
  ctx.shadowOffsetY = 2 * k
  const maxWidth = w - 32 * k
  const lines: string[] = []
  let line = ''
  for (const word of game.name.split(' ')) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line)
      line = word
    } else line = test
  }
  if (line) lines.push(line)
  lines.forEach((text, i) => {
    ctx.fillText(text, x + 16 * k, y + h - 16 * k - (lines.length - 1 - i) * size * 1.15, maxWidth)
  })
  ctx.shadowColor = 'transparent'
}

/** Fond du badge du bas (« NON INSTALLÉ », « 42 % »). */
const BADGE_DARK = 'rgba(0, 0, 0, 0.75)'

/** Petit badge arrondi (NOUVEAU, NON INSTALLÉ). */
function drawBadge(ctx: CanvasRenderingContext2D, text: string, k: number, background: string, place: (w: number, h: number) => [number, number]): void {
  ctx.font = `700 ${11 * k}px 'Segoe UI', system-ui, sans-serif`
  ctx.letterSpacing = `${0.55 * k}px`
  const w = ctx.measureText(text).width + 16 * k
  const h = 20 * k
  const [x, y] = place(w, h)
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)'
  ctx.shadowBlur = 6 * k
  ctx.shadowOffsetY = 2 * k
  ctx.fillStyle = background
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, 4 * k)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.fillStyle = '#fff'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + 8 * k, y + h / 2 + k * 0.5)
  ctx.textBaseline = 'alphabetic'
  ctx.letterSpacing = '0px'
}

/**
 * La carte d'un jeu : sa jaquette, jusqu'au bord, avec ses vraies couleurs et des coins arrondis. Rien de posé dessus (ni
 * bord en verre, ni voile, ni reflet : ils la ternissaient), à part les badges.
 * `boxWidth` = largeur de la carte à l'écran (pour garder la même taille de texte). `img` = jaquette chargée, ou
 * null (fond coloré). `checked` = mode sélection (suppression en masse) : case cochée ou non ; undefined = pas de case.
 * `arriving` = il se télécharge : pas de « NON INSTALLÉ » (son pourcentage est écrit à cette place : downloadFill.ts).
 */
export function drawFront(
  canvas: HTMLCanvasElement,
  game: Game,
  img: HTMLImageElement | null,
  boxWidth: number,
  checked?: boolean,
  arriving = false
): void {
  const ctx = canvas.getContext('2d')!
  const W = FRONT_W
  const H = FRONT_H
  const k = W / boxWidth // pixels du canvas pour 1 pixel d'écran
  const R = CARD_RADIUS * k
  const gap = BADGE_GAP * k
  ctx.clearRect(0, 0, W, H)

  // La jaquette (ou un fond coloré), grisée si le jeu n'est pas installé
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(0, 0, W, H, R)
  ctx.clip()
  if (game.installed === false) ctx.filter = 'grayscale(0.85) brightness(0.65)'
  if (img) drawCover(ctx, img, 0, 0, W, H)
  else drawGeneric(ctx, game, 0, 0, W, H, k)
  ctx.restore()

  // Un contour neutre, à peine visible : une jaquette noire garde un bord sur un fond noir
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)'
  ctx.lineWidth = 1.3 * k
  ctx.beginPath()
  ctx.roundRect(0.65 * k, 0.65 * k, W - 1.3 * k, H - 1.3 * k, R - 0.65 * k)
  ctx.stroke()

  // Badges
  if (isNewGame(game.addedAt)) drawBadge(ctx, t('NOUVEAU'), k, '#ff2d6f', (bw) => [W - bw - gap, gap])
  if (game.installed === false && !arriving) {
    drawBadge(ctx, t('NON INSTALLÉ'), k, BADGE_DARK, (bw, bh) => [(W - bw) / 2, H - bh - gap])
  }
  if (checked !== undefined) drawCheck(ctx, checked, k, W, H, R, gap)
}

/** Rouge des jeux cochés (même couleur que --danger dans styles.css). */
const CHECK_RED = '#ff5470'

/** Mode sélection : case en haut à gauche, et liseré rouge autour de la carte si elle est cochée. */
function drawCheck(ctx: CanvasRenderingContext2D, checked: boolean, k: number, W: number, H: number, R: number, gap: number): void {
  if (checked) {
    ctx.strokeStyle = CHECK_RED
    ctx.lineWidth = 4 * k
    ctx.beginPath()
    ctx.roundRect(2 * k, 2 * k, W - 4 * k, H - 4 * k, R - 2 * k)
    ctx.stroke()
  }
  const size = 26 * k
  const x = gap
  const y = gap
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)'
  ctx.shadowBlur = 6 * k
  ctx.fillStyle = checked ? CHECK_RED : 'rgba(0, 0, 0, 0.55)'
  ctx.beginPath()
  ctx.roundRect(x, y, size, size, 6 * k)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = checked ? CHECK_RED : 'rgba(255, 255, 255, 0.85)'
  ctx.lineWidth = 2 * k
  ctx.stroke()
  if (checked) {
    // Coche ✓ dessinée en deux traits
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 3 * k
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(x + size * 0.26, y + size * 0.52)
    ctx.lineTo(x + size * 0.43, y + size * 0.7)
    ctx.lineTo(x + size * 0.75, y + size * 0.32)
    ctx.stroke()
    ctx.lineCap = 'butt'
    ctx.lineJoin = 'miter'
  }
}

export function createFrontCanvas(): HTMLCanvasElement {
  return makeCanvas(FRONT_W, FRONT_H)[0]
}

/** Hauteur de la bande du bas de la carte où est écrit le pourcentage (dans la même mesure que FRONT_H). */
export const BADGE_STRIP_H = 240

export function createStripCanvas(): HTMLCanvasElement {
  return makeCanvas(FRONT_W, BADGE_STRIP_H)[0]
}

/** Le badge du bas tout seul, dans cette bande : il change à chaque pourcentage, pas la jaquette (downloadFill.ts). */
export function drawBottomBadge(canvas: HTMLCanvasElement, text: string, boxWidth: number): void {
  const ctx = canvas.getContext('2d')!
  const k = FRONT_W / boxWidth
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (text) drawBadge(ctx, text, k, BADGE_DARK, (w, h) => [(FRONT_W - w) / 2, BADGE_STRIP_H - h - BADGE_GAP * k])
}

/**
 * Ombre douce d'une carte aux coins arrondis (comme un `box-shadow` CSS), dessinée une fois.
 * `margin` = place autour de la carte pour le flou. L'ombre est retirée SOUS la carte : une carte qui s'efface
 * au bout du carrousel laisse voir le fond, pas une tache sombre. Renvoie la texture.
 */
export function createShadowTexture(
  boxWidth: number,
  boxHeight: number,
  margin: number,
  layers: { offsetY: number; blur: number; color: string; spread?: number }[]
): Texture {
  const radius = CARD_RADIUS
  const s = 256 / (boxWidth + 2 * margin) // réduit : une ombre floue n'a pas besoin de détails
  const [canvas, ctx] = makeCanvas((boxWidth + 2 * margin) * s, (boxHeight + 2 * margin) * s)
  for (const layer of layers) {
    ctx.save()
    // Astuce : on dessine le rectangle hors du canvas et on ne garde que son ombre floue
    ctx.shadowColor = layer.color
    ctx.shadowBlur = layer.blur * s
    ctx.shadowOffsetX = 10000
    ctx.shadowOffsetY = layer.offsetY * s
    const spread = (layer.spread ?? 0) * s
    ctx.fillStyle = '#000'
    ctx.beginPath()
    ctx.roundRect(margin * s - spread - 10000, margin * s - spread, boxWidth * s + 2 * spread, boxHeight * s + 2 * spread, (radius + spread) * s)
    ctx.fill()
    ctx.restore()
  }
  // On retire l'ombre sous la carte
  ctx.globalCompositeOperation = 'destination-out'
  ctx.beginPath()
  ctx.roundRect(margin * s, margin * s, boxWidth * s, boxHeight * s, radius * s)
  ctx.fill()
  ctx.globalCompositeOperation = 'source-over'
  return toTexture(canvas)
}
