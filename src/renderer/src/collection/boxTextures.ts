// Dessine les faces d'une boîte de la Collection sur des <canvas>, envoyés ensuite à la carte graphique
// (CollectionScene.ts) : la face avant (bandeau + jaquette), la tranche (le nom du jeu) et le dos.

import type { CollectionItem } from './buildCollection'
import { CASES } from './caseStyles'

/** Hauteur des images des faces (px) : assez net pour une boîte vue de près (inspection). */
const TEX_H = 640

/** La police de l'interface (pas de police copiée des vrais boîtiers). */
function fontFamily(): string {
  return getComputedStyle(document.body).fontFamily || 'sans-serif'
}

/** Charge une image (jaquette du cache « cover:// »), ou null si elle est introuvable. */
function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image()
    image.crossOrigin = 'anonymous' // (sinon la carte graphique refuse l'image)
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = url
  })
}

/** Dessine une image dans un rectangle : « cover » la remplit (rognée), « contain » la montre entière. */
function drawImage(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  fit: 'cover' | 'contain'
): void {
  const scale = fit === 'cover' ? Math.max(w / image.width, h / image.height) : Math.min(w / image.width, h / image.height)
  const dw = image.width * scale
  const dh = image.height * scale
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  ctx.drawImage(image, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh)
  ctx.restore()
}

/** Écrit un texte sur plusieurs lignes, centré, en réduisant la taille s'il est trop long. */
function drawCenteredText(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, maxWidth: number, size: number): void {
  const words = text.split(/\s+/)
  const lines: string[] = []
  ctx.font = `700 ${size}px ${fontFamily()}`
  let line = ''
  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line)
      line = word
    } else line = test
  }
  if (line) lines.push(line)
  const shown = lines.slice(0, 5)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  shown.forEach((l, i) => ctx.fillText(l, cx, cy + (i - (shown.length - 1) / 2) * size * 1.2, maxWidth))
}

/** Face avant : le boîtier, son bandeau, et la jaquette (ou le nom du jeu sur un fond aux couleurs de la palette). */
export async function drawFront(item: CollectionItem, accent: string, accent2: string): Promise<HTMLCanvasElement> {
  const style = CASES[item.box]
  const h = TEX_H
  const w = Math.round((h * style.width) / style.height)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = style.caseColor
  ctx.fillRect(0, 0, w, h)
  const border = Math.round(w * 0.03)
  const band = Math.round(h * style.bandRatio)
  const area = { x: border, y: band, w: w - 2 * border, h: h - band - border }

  const image = item.coverUrl ? await loadImage(item.coverUrl) : null
  if (image) {
    if (item.coverIsSquare) {
      // Icône carrée : au milieu, sur un fond fait de la même image, floue et assombrie
      ctx.filter = 'blur(24px) brightness(0.55)'
      drawImage(ctx, image, area.x, area.y, area.w, area.h, 'cover')
      ctx.filter = 'none'
      drawImage(ctx, image, area.x, area.y, area.w, area.h, 'contain')
    } else {
      drawImage(ctx, image, area.x, area.y, area.w, area.h, 'cover')
    }
  } else {
    // Pas de jaquette : le nom du jeu, sur un dégradé de la palette
    const gradient = ctx.createLinearGradient(0, area.y, 0, area.y + area.h)
    gradient.addColorStop(0, accent)
    gradient.addColorStop(1, accent2)
    ctx.fillStyle = gradient
    ctx.fillRect(area.x, area.y, area.w, area.h)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'
    ctx.fillRect(area.x, area.y, area.w, area.h)
    ctx.fillStyle = '#ffffff'
    drawCenteredText(ctx, item.name, w / 2, area.y + area.h / 2, area.w * 0.84, Math.round(w * 0.1))
  }

  // Bandeau du haut : « PC », « PS4 », « PS5 »
  ctx.fillStyle = style.bandColor
  ctx.fillRect(0, 0, w, band)
  ctx.fillStyle = style.bandText
  ctx.font = `800 ${Math.round(band * 0.56)}px ${fontFamily()}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(style.label, border * 2, band / 2 + 1)

  // Reflet du plastique transparent
  const sheen = ctx.createLinearGradient(0, 0, w, h)
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.12)')
  sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, w, h)
  return canvas
}

/** Tranche (le côté gauche) : le bandeau en haut, puis le nom du jeu écrit de haut en bas. */
export function drawSpine(item: CollectionItem): HTMLCanvasElement {
  const style = CASES[item.box]
  const h = TEX_H
  const w = Math.max(24, Math.round((h * style.depth) / style.height)) * 2 // (deux fois plus large : texte net)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = style.caseColor
  ctx.fillRect(0, 0, w, h)
  const band = Math.round(h * style.bandRatio)
  ctx.fillStyle = style.bandColor
  ctx.fillRect(0, 0, w, band)

  ctx.save()
  ctx.translate(w / 2, band + (h - band) / 2)
  ctx.rotate(Math.PI / 2)
  ctx.fillStyle = style.caseColor === style.bandColor ? style.bandText : '#ffffff'
  ctx.font = `700 ${Math.round(w * 0.42)}px ${fontFamily()}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(item.name, 0, 0, (h - band) * 0.9)
  ctx.restore()
  return canvas
}

/** Dos : le plastique, avec le nom du jeu et ses plateformes. */
export function drawBack(item: CollectionItem): HTMLCanvasElement {
  const style = CASES[item.box]
  const h = TEX_H / 2 // (vu rarement : moins de détails)
  const w = Math.round((h * style.width) / style.height)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = style.caseColor
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)'
  ctx.fillRect(w * 0.06, h * 0.1, w * 0.88, h * 0.8)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
  drawCenteredText(ctx, item.name, w / 2, h * 0.42, w * 0.78, Math.round(w * 0.09))
  ctx.font = `600 ${Math.round(w * 0.065)}px ${fontFamily()}`
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)'
  ctx.fillText(item.platforms.map((p) => CASES[p].label).join(' · '), w / 2, h * 0.72)
  return canvas
}
