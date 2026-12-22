// Images (« textures ») des cartes de l'étagère 3D, dessinées une fois dans des <canvas> :
// la carte (jaquette posée dans une plaque de verre + badges), l'ombre, la lueur…
// La carte graphique les affiche ensuite sans que le processeur ait à les redessiner.
import { CanvasTexture, SRGBColorSpace, type Texture } from 'three'
import type { Game } from '@shared/types'
import { t } from '@shared/i18n'

/** Taille de la carte en pixels (format jaquette 600x900). */
export const FRONT_W = 600
export const FRONT_H = 900

/** Coins arrondis des cartes (px à l'écran), comme --radius-card dans styles.css. */
export const CARD_RADIUS = 18
/** Épaisseur du bord en verre autour de la jaquette (px à l'écran). */
export const CARD_RIM = 7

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
 * La carte d'un jeu, dans le style des boutons et fenêtres de l'appli (voir docs apparence.md) : une plaque de verre
 * aux coins arrondis, teintée de la couleur du verre de la palette (`glass`) et à moitié transparente (la lave se
 * voit à travers), avec la jaquette posée dedans. Ce n'est plus une boîte de jeu : pas de boîtier, pas de tranche.
 * `boxWidth` = largeur de la carte à l'écran (pour garder la même taille de texte). `img` = jaquette chargée, ou
 * null (fond coloré). `checked` = mode sélection (suppression en masse) : case cochée ou non ; undefined = pas de case.
 */
export function drawFront(
  canvas: HTMLCanvasElement,
  game: Game,
  img: HTMLImageElement | null,
  boxWidth: number,
  glass: Rgb,
  checked?: boolean
): void {
  const ctx = canvas.getContext('2d')!
  const W = FRONT_W
  const H = FRONT_H
  const k = W / boxWidth // pixels du canvas pour 1 pixel d'écran
  const R = CARD_RADIUS * k
  const P = CARD_RIM * k
  ctx.clearRect(0, 0, W, H)

  // 1. La plaque de verre : teinte de la palette, voile laiteux plus clair en haut (comme .btn dans styles.css)
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(0, 0, W, H, R)
  ctx.clip()
  ctx.fillStyle = `rgba(${glass.join(', ')}, 0.45)`
  ctx.fillRect(0, 0, W, H)
  const milk = ctx.createLinearGradient(0, 0, 0, H)
  milk.addColorStop(0, 'rgba(255, 255, 255, 0.14)')
  milk.addColorStop(1, 'rgba(255, 255, 255, 0.04)')
  ctx.fillStyle = milk
  ctx.fillRect(0, 0, W, H)
  ctx.restore()

  // 2. La jaquette (ou fond coloré), posée dans le verre ; grisée si le jeu n'est pas installé
  const x = P
  const y = P
  const w = W - 2 * P
  const h = H - 2 * P
  const r = Math.max(2 * k, R - P * 0.8)
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.clip()
  if (game.installed === false) ctx.filter = 'grayscale(0.85) brightness(0.65)'
  if (img) drawCover(ctx, img, x, y, w, h)
  else drawGeneric(ctx, game, x, y, w, h, k)
  ctx.restore()
  // Fin liseré sombre autour : la jaquette est « enchâssée » dans le verre
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)'
  ctx.lineWidth = 1.2 * k
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.stroke()

  // 3. Reflet du verre, très léger, en biais sur toute la carte
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(0, 0, W, H, R)
  ctx.clip()
  const angle = (115 * Math.PI) / 180
  const dx = Math.sin(angle)
  const dy = -Math.cos(angle)
  const half = (Math.abs(W * dx) + Math.abs(H * dy)) / 2
  const shine = ctx.createLinearGradient(W / 2 - dx * half, H / 2 - dy * half, W / 2 + dx * half, H / 2 + dy * half)
  shine.addColorStop(0, 'rgba(255, 255, 255, 0.14)')
  shine.addColorStop(0.25, 'rgba(255, 255, 255, 0.03)')
  shine.addColorStop(0.4, 'rgba(255, 255, 255, 0)')
  shine.addColorStop(1, 'rgba(255, 255, 255, 0.04)')
  ctx.fillStyle = shine
  ctx.fillRect(0, 0, W, H)
  ctx.restore()

  // 4. Les arêtes du verre : lumineuses en haut et un peu en bas, discrètes sur les côtés
  const edge = ctx.createLinearGradient(0, 0, 0, H)
  edge.addColorStop(0, 'rgba(255, 255, 255, 0.55)')
  edge.addColorStop(0.12, 'rgba(255, 255, 255, 0.16)')
  edge.addColorStop(0.88, 'rgba(255, 255, 255, 0.1)')
  edge.addColorStop(1, 'rgba(255, 255, 255, 0.3)')
  ctx.strokeStyle = edge
  ctx.lineWidth = 1.4 * k
  ctx.beginPath()
  ctx.roundRect(0.7 * k, 0.7 * k, W - 1.4 * k, H - 1.4 * k, R - 0.7 * k)
  ctx.stroke()

  // Badges
  if (isNewGame(game.addedAt)) drawBadge(ctx, t('NOUVEAU'), k, '#ff2d6f', (bw) => [W - bw - P - 8 * k, P + 8 * k])
  if (game.installed === false) {
    drawBadge(ctx, t('NON INSTALLÉ'), k, 'rgba(0, 0, 0, 0.75)', (bw, bh) => [(W - bw) / 2, H - bh - P - 10 * k])
  }
  if (checked !== undefined) drawCheck(ctx, checked, k, W, H, R, P)
}

/** Rouge des jeux cochés (même couleur que --danger dans styles.css). */
const CHECK_RED = '#ff5470'

/** Mode sélection : case en haut à gauche, et liseré rouge autour de la carte si elle est cochée. */
function drawCheck(ctx: CanvasRenderingContext2D, checked: boolean, k: number, W: number, H: number, R: number, P: number): void {
  if (checked) {
    ctx.strokeStyle = CHECK_RED
    ctx.lineWidth = 4 * k
    ctx.beginPath()
    ctx.roundRect(2 * k, 2 * k, W - 4 * k, H - 4 * k, R - 2 * k)
    ctx.stroke()
  }
  const size = 26 * k
  const x = P + 10 * k
  const y = P + 10 * k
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

/**
 * Ombre douce d'une carte aux coins arrondis (comme un `box-shadow` CSS), dessinée une fois.
 * `margin` = place autour de la carte pour le flou. L'ombre est retirée SOUS la carte : son bord en verre laisse
 * voir la lave, pas une tache sombre. Renvoie la texture.
 */
export function createShadowTexture(
  boxWidth: number,
  boxHeight: number,
  margin: number,
  layers: { offsetY: number; blur: number; color: string; spread?: number }[],
  border?: string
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
  if (border) {
    ctx.strokeStyle = border
    ctx.lineWidth = Math.max(1, 1.5 * s)
    ctx.beginPath()
    ctx.roundRect(margin * s, margin * s, boxWidth * s, boxHeight * s, radius * s)
    ctx.stroke()
  }
  return toTexture(canvas)
}

/**
 * Lueur colorée derrière la carte du centre : une copie très floue et saturée de la jaquette.
 * `margin` = place laissée autour pour que le flou s'étale.
 */
export function createAmbientTexture(game: Game, img: HTMLImageElement | null, width: number, height: number, margin: number): Texture {
  const s = 128 / width
  const [canvas, ctx] = makeCanvas((width + 2 * margin) * s, (height + 2 * margin) * s)
  ctx.filter = `blur(${34 * s}px) saturate(1.7)`
  if (img) {
    drawCover(ctx, img, margin * s, margin * s, width * s, height * s)
  } else {
    ctx.fillStyle = `hsl(${hueFromName(game.name)}, 70%, 45%)`
    ctx.fillRect(margin * s, margin * s, width * s, height * s)
  }
  return toTexture(canvas)
}
