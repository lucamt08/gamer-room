// Dessine les faces d'une boîte de la Collection sur des <canvas>, envoyés ensuite à la carte graphique
// (CollectionScene.ts). Le modèle imite une VRAIE boîte (cas général, le même pour tous les jeux) :
//  - devant : la jaquette sous le bandeau de la plateforme (logo PS4 / PS5, « PC ») ;
//  - tranche : le bandeau avec le logo en haut, puis le nom du jeu écrit de haut en bas ;
//  - dos : bandeau, titre, « captures » (des morceaux de la jaquette), et la bande des mentions légales
//    (logos, petites lignes, code-barres décoratif) comme au dos d'un vrai jeu.
// Plus tard, les vraies images (dos, captures, résumé) pourront remplacer ce cas général.

import type { CollectionPlatform } from '@shared/types'
import type { CollectionItem } from './buildCollection'
import { CASES, type CaseStyle } from './caseStyles'
import { PLAYSTATION_SYMBOL, drawLogo } from './consoleLogos'
import { PEGI_LABEL_RATIO, drawPegiDescriptor, pegiDescriptors, pegiLabelUrl } from './pegiLogos'

/** Hauteur des images des faces (px) : assez net pour une boîte vue de près (inspection). */
const TEX_H = 640

/** Les trois faces dessinées d'une boîte. */
export interface BoxFaces {
  front: HTMLCanvasElement
  spine: HTMLCanvasElement
  back: HTMLCanvasElement
}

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

function newCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return [canvas, canvas.getContext('2d')!]
}

/**
 * Dessine une image dans un rectangle. « cover » la remplit (rognée), « contain » la montre entière.
 * `zoom` (> 1) et `focusX` / `focusY` (0 à 1) choisissent un morceau de l'image : sert aux « captures » du dos.
 */
function drawImage(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  fit: 'cover' | 'contain',
  zoom = 1,
  focusX = 0.5,
  focusY = 0.5
): void {
  const base = fit === 'cover' ? Math.max(w / image.width, h / image.height) : Math.min(w / image.width, h / image.height)
  const scale = base * zoom
  const dw = image.width * scale
  const dh = image.height * scale
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  ctx.drawImage(image, x + (w - dw) * focusX, y + (h - dh) * focusY, dw, dh)
  ctx.restore()
}

/** Coupe un texte en lignes qui tiennent dans `maxWidth` (la police doit déjà être choisie). */
function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line)
      line = word
    } else line = test
  }
  if (line) lines.push(line)
  if (lines.length > maxLines) {
    lines.length = maxLines
    lines[maxLines - 1] = `${lines[maxLines - 1]}…`
  }
  return lines
}

/** Écrit un texte sur plusieurs lignes, centré, en réduisant la taille s'il est trop long. */
function drawCenteredText(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, maxWidth: number, size: number): void {
  ctx.font = `700 ${size}px ${fontFamily()}`
  const lines = wrapLines(ctx, text, maxWidth, 5)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  lines.forEach((l, i) => ctx.fillText(l, cx, cy + (i - (lines.length - 1) / 2) * size * 1.2, maxWidth))
}

/** Un nombre tiré du nom du jeu : toujours le même pour un jeu (code-barres). */
function seedOf(text: string): number {
  let seed = 2166136261
  for (let i = 0; i < text.length; i++) seed = Math.imul(seed ^ text.charCodeAt(i), 16777619)
  return seed >>> 0
}

/**
 * Le bandeau du haut d'une plateforme, dans le rectangle donné : dégradé, reflet, puis le logo (PS4, PS5)
 * ou « PC » écrit en lettres. Le même sert au devant et au dos.
 */
function drawBand(ctx: CanvasRenderingContext2D, style: CaseStyle, x: number, y: number, w: number, h: number): void {
  const gradient = ctx.createLinearGradient(0, y, 0, y + h)
  gradient.addColorStop(0, style.bandTop)
  gradient.addColorStop(1, style.bandBottom)
  ctx.fillStyle = gradient
  ctx.fillRect(x, y, w, h)
  // Léger reflet en biais, comme l'impression brillante des vrais bandeaux
  const shine = ctx.createLinearGradient(x, y, x + w * 0.6, y + h)
  shine.addColorStop(0, 'rgba(255, 255, 255, 0.16)')
  shine.addColorStop(0.5, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = shine
  ctx.fillRect(x, y, w, h)

  const pad = h * 0.42
  if (style.logo) {
    const logoH = h * 0.44
    drawLogo(ctx, style.logo, x + pad, y + (h - logoH) / 2, logoH, style.bandText)
  } else {
    // PC : « PC » en gras, et « DVD-ROM » à droite, plus discret
    ctx.fillStyle = style.bandText
    ctx.font = `900 ${Math.round(h * 0.62)}px ${fontFamily()}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(style.label, x + pad, y + h / 2 + 1)
    ctx.globalAlpha = 0.6
    ctx.font = `600 ${Math.round(h * 0.3)}px ${fontFamily()}`
    ctx.textAlign = 'right'
    ctx.fillText('DVD-ROM', x + w - pad, y + h / 2 + 1)
    ctx.globalAlpha = 1
  }
}

/** Le fond de la jaquette quand le jeu n'en a pas : un dégradé aux couleurs de la palette. */
function drawNoCover(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, accent: string, accent2: string): void {
  const gradient = ctx.createLinearGradient(0, y, 0, y + h)
  gradient.addColorStop(0, accent)
  gradient.addColorStop(1, accent2)
  ctx.fillStyle = gradient
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'
  ctx.fillRect(x, y, w, h)
}

/** Face avant : le boîtier, la jaquette, et le bandeau de la plateforme par-dessus. */
function drawFront(
  item: CollectionItem,
  image: HTMLImageElement | null,
  pegi: HTMLImageElement | null,
  accent: string,
  accent2: string
): HTMLCanvasElement {
  const style = CASES[item.box]
  const h = TEX_H
  const w = Math.round((h * style.width) / style.height)
  const [canvas, ctx] = newCanvas(w, h)

  ctx.fillStyle = style.caseColor
  ctx.fillRect(0, 0, w, h)
  // La jaquette en papier, glissée sous le plastique : un petit rebord du boîtier tout autour
  const lip = Math.round(w * 0.025)
  const sleeve = { x: lip, y: lip, w: w - 2 * lip, h: h - 2 * lip }
  const band = Math.round(h * style.bandRatio)
  const art = { x: sleeve.x, y: sleeve.y + band, w: sleeve.w, h: sleeve.h - band }

  if (image && item.coverIsSquare) {
    // Icône carrée : au milieu, sur un fond fait de la même image, floue et assombrie
    ctx.filter = 'blur(24px) brightness(0.55)'
    drawImage(ctx, image, art.x, art.y, art.w, art.h, 'cover')
    ctx.filter = 'none'
    drawImage(ctx, image, art.x, art.y, art.w, art.h, 'contain')
  } else if (image) {
    // (rognée plutôt en bas : le titre du jeu est souvent en haut de la jaquette, il ne doit pas disparaître)
    drawImage(ctx, image, art.x, art.y, art.w, art.h, 'cover', 1, 0.5, 0.2)
  } else {
    drawNoCover(ctx, art.x, art.y, art.w, art.h, accent, accent2)
    ctx.fillStyle = '#ffffff'
    drawCenteredText(ctx, item.name, w / 2, art.y + art.h / 2, art.w * 0.84, Math.round(w * 0.1))
  }

  drawBand(ctx, style, sleeve.x, sleeve.y, sleeve.w, band)
  // Le logo PEGI en bas à gauche, comme sur les boîtes européennes
  if (pegi) {
    const labelH = h * 0.1
    const margin = w * 0.035
    ctx.drawImage(pegi, art.x + margin, art.y + art.h - margin - labelH, labelH * PEGI_LABEL_RATIO, labelH)
  }
  return canvas
}

/** Tranche (le côté gauche) : le bandeau et son logo en haut, puis le nom du jeu écrit de haut en bas. */
function drawSpine(item: CollectionItem, image: HTMLImageElement | null, pegi: HTMLImageElement | null): HTMLCanvasElement {
  const style = CASES[item.box]
  const h = TEX_H
  const w = Math.max(24, Math.round((h * style.depth) / style.height)) * 2 // (deux fois plus large : texte net)
  const [canvas, ctx] = newCanvas(w, h)

  // Fond : la jaquette, très floue et assombrie (les vraies tranches reprennent les couleurs du jeu)
  ctx.fillStyle = style.caseColor
  ctx.fillRect(0, 0, w, h)
  if (image) {
    ctx.filter = 'blur(14px) brightness(0.4)'
    drawImage(ctx, image, -w, 0, w * 3, h, 'cover')
    ctx.filter = 'none'
  } else {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)'
    ctx.fillRect(0, 0, w, h)
  }

  // Bandeau du haut, presque carré, avec le logo couché à l'horizontale
  const band = Math.round(w * 1.1)
  const gradient = ctx.createLinearGradient(0, 0, 0, band)
  gradient.addColorStop(0, style.bandTop)
  gradient.addColorStop(1, style.bandBottom)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, w, band)
  if (style.logo) {
    const logoW = w * 0.72
    const logoH = (logoW * style.logo.h) / style.logo.w
    drawLogo(ctx, style.logo, (w - logoW) / 2, (band - logoH) / 2, logoH, style.bandText)
  } else {
    ctx.fillStyle = style.bandText
    ctx.font = `900 ${Math.round(w * 0.42)}px ${fontFamily()}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(style.label, w / 2, band / 2 + 1)
  }

  // Le petit logo PEGI tout en bas
  let bottom = 0
  if (pegi) {
    const labelW = w * 0.5
    const labelH = labelW / PEGI_LABEL_RATIO
    bottom = labelH + w * 0.3
    ctx.drawImage(pegi, (w - labelW) / 2, h - w * 0.15 - labelH, labelW, labelH)
  }

  // Le nom du jeu, entre le bandeau et le logo PEGI
  const room = h - band - bottom
  ctx.save()
  ctx.translate(w / 2, band + room / 2)
  ctx.rotate(Math.PI / 2)
  ctx.fillStyle = '#ffffff'
  ctx.font = `700 ${Math.round(w * 0.36)}px ${fontFamily()}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(item.name, 0, 0, room * 0.88)
  ctx.restore()

  // Les bords du plastique, en haut et en bas
  const lip = Math.round(h * 0.006)
  ctx.fillStyle = style.caseColor
  ctx.fillRect(0, 0, w, lip)
  ctx.fillRect(0, h - lip, w, lip)
  return canvas
}

/** Une « capture d'écran » du dos : un morceau agrandi de la jaquette, dans un fin cadre blanc. */
function drawShot(ctx: CanvasRenderingContext2D, image: HTMLImageElement | null, x: number, y: number, w: number, h: number, zoom: number, fx: number, fy: number): void {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4)
  if (image) drawImage(ctx, image, x, y, w, h, 'cover', zoom, fx, fy)
  else {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)'
    ctx.fillRect(x, y, w, h)
  }
}

/** Code-barres décoratif (les barres dépendent du nom du jeu), avec ses chiffres en dessous. */
function drawBarcode(ctx: CanvasRenderingContext2D, seed: number, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(x, y, w, h)
  const digitsH = h * 0.22
  const barsH = h - digitsH - h * 0.12
  let random = seed
  const next = (): number => {
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0
    return random / 2 ** 32
  }
  ctx.fillStyle = '#000000'
  let bx = x + w * 0.08
  while (bx < x + w * 0.92) {
    const barW = Math.max(1, Math.round(1 + next() * 2.5))
    if (next() > 0.4) ctx.fillRect(bx, y + h * 0.06, barW, barsH)
    bx += barW + Math.max(1, Math.round(next() * 2))
  }
  const digits = String(seed).padStart(10, '0').slice(0, 10)
  ctx.font = `500 ${Math.round(digitsH * 0.85)}px ${fontFamily()}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'bottom'
  ctx.fillText(`3 ${digits.slice(0, 6)} ${digits.slice(6)}0`, x + w / 2, y + h - h * 0.02, w * 0.9)
}

/** Dos : bandeau, titre, « captures », puis la bande des mentions légales. */
function drawBack(item: CollectionItem, image: HTMLImageElement | null, pegi: HTMLImageElement | null): HTMLCanvasElement {
  const style = CASES[item.box]
  const h = TEX_H
  const w = Math.round((h * style.width) / style.height)
  const [canvas, ctx] = newCanvas(w, h)
  const font = fontFamily()

  ctx.fillStyle = style.caseColor
  ctx.fillRect(0, 0, w, h)
  const lip = Math.round(w * 0.025)
  const sleeve = { x: lip, y: lip, w: w - 2 * lip, h: h - 2 * lip }
  const band = Math.round(h * style.bandRatio)
  const legalH = Math.round(sleeve.h * 0.16)
  const legalY = sleeve.y + sleeve.h - legalH

  // Fond : la jaquette floue et sombre, comme les dos qui reprennent l'illustration du jeu
  if (image) {
    ctx.filter = 'blur(18px) brightness(0.32)'
    drawImage(ctx, image, sleeve.x, sleeve.y, sleeve.w, sleeve.h, 'cover')
    ctx.filter = 'none'
  } else {
    ctx.fillStyle = '#101014'
    ctx.fillRect(sleeve.x, sleeve.y, sleeve.w, sleeve.h)
  }
  drawBand(ctx, style, sleeve.x, sleeve.y, sleeve.w, band)

  // Titre et sous-titre (éditeur si on le connaît, plateformes)
  const margin = Math.round(sleeve.w * 0.07)
  const textX = sleeve.x + margin
  const textW = sleeve.w - 2 * margin
  let y = sleeve.y + band + Math.round(sleeve.h * 0.035)
  const titleSize = Math.round(w * 0.068)
  ctx.font = `800 ${titleSize}px ${font}`
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  for (const line of wrapLines(ctx, item.name.toUpperCase(), textW, 2)) {
    ctx.fillText(line, textX, y, textW)
    y += titleSize * 1.12
  }
  const publisher = item.entries.find((e) => e.pcGame?.publisher)?.pcGame?.publisher ?? null
  const subtitle = [publisher, item.platforms.map((p) => CASES[p].label).join(' · ')].filter(Boolean).join('  —  ')
  ctx.font = `600 ${Math.round(w * 0.032)}px ${font}`
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'
  ctx.fillText(subtitle, textX, y + titleSize * 0.15, textW)
  y += titleSize * 0.15 + w * 0.032 * 1.6 + sleeve.h * 0.02

  // Les « captures » : une grande, puis deux petites côte à côte, jusqu'à la bande des mentions légales
  const room = legalY - y - sleeve.h * 0.035
  const gap = Math.round(sleeve.w * 0.03)
  const smallW = (textW - gap) / 2
  const smallH = Math.min(smallW * 0.56, room * 0.36)
  const bigH = Math.min(textW * 0.56, room - smallH - gap)
  drawShot(ctx, image, textX, y, textW, bigH, 1.6, 0.5, 0.35)
  const smallY = y + bigH + gap
  drawShot(ctx, image, textX, smallY, smallW, smallH, 2.4, 0.15, 0.6)
  drawShot(ctx, image, textX + smallW + gap, smallY, smallW, smallH, 2.4, 0.85, 0.8)

  // Bande des mentions légales : logos, petites lignes, code-barres
  ctx.fillStyle = style.legalColor
  ctx.fillRect(sleeve.x, legalY, sleeve.w, legalH)
  const pad = Math.round(legalH * 0.16)
  const barW = sleeve.w * 0.26
  const barH = legalH - 2 * pad
  const barX = sleeve.x + sleeve.w - pad - barW
  drawBarcode(ctx, seedOf(item.key), barX, legalY + pad, barW, barH)
  // Le logo PEGI à gauche, sur toute la hauteur de la bande
  let lx = sleeve.x + pad
  if (pegi) {
    const labelW = barH * PEGI_LABEL_RATIO
    ctx.drawImage(pegi, lx, legalY + pad, labelW, barH)
    lx += labelW + pad
  }
  const legalTextX = lx
  // Les logos de la plateforme, puis les pictogrammes des raisons du PEGI (violence, peur…)
  const logoH = legalH * 0.26
  if (style.logo) {
    lx += drawLogo(ctx, PLAYSTATION_SYMBOL, lx, legalY + pad, logoH, style.legalText) + pad * 0.6
    lx += drawLogo(ctx, style.logo, lx, legalY + pad + logoH * 0.22, logoH * 0.56, style.legalText)
  } else {
    ctx.fillStyle = style.legalText
    ctx.font = `900 ${Math.round(logoH * 0.95)}px ${font}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillText(style.label, lx, legalY + pad)
    lx += ctx.measureText(style.label).width
  }
  lx += pad
  const iconS = logoH * 1.1
  for (const kind of pegiDescriptors(item.rating)) {
    if (lx + iconS > barX - pad) break // (pas la place : on n'écrase pas le code-barres)
    drawPegiDescriptor(ctx, kind, lx, legalY + pad - (iconS - logoH) / 2, iconS)
    lx += iconS + pad * 0.35
  }

  const fine = [
    `${item.name} © ${publisher ?? 'ses éditeurs'}. Tous droits réservés.`,
    style.logo
      ? '« PlayStation », « PS4 » et « PS5 » sont des marques de Sony Interactive Entertainment Inc.'
      : 'Configuration minimale : voir la page du jeu sur son magasin.',
    'Exemplaire de la collection personnelle — boîte reconstituée par Gamer Room.'
  ]
  const fineSize = Math.max(8, Math.round(legalH * 0.085))
  ctx.font = `500 ${fineSize}px ${font}`
  ctx.fillStyle = style.legalText
  ctx.globalAlpha = 0.85
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  const fineX = legalTextX
  const fineW = barX - pad - legalTextX
  let fy = legalY + pad + logoH + pad * 0.7
  for (const text of fine) {
    for (const line of wrapLines(ctx, text, fineW, 2)) {
      if (fy + fineSize > legalY + legalH - pad * 0.5) break
      ctx.fillText(line, fineX, fy, fineW)
      fy += fineSize * 1.25
    }
  }
  ctx.globalAlpha = 1

  return canvas
}

/**
 * L'intérieur du fond (vu quand la boîte est ouverte) : le plastique, le rebord tout autour, et la place ronde
 * du disque. Le même pour toutes les boîtes d'un format (caseModel.ts).
 */
export function drawTray(platform: CollectionPlatform): HTMLCanvasElement {
  const style = CASES[platform]
  const h = 512
  const w = Math.round((h * style.width) / style.height)
  const k = h / style.height // millimètres → pixels
  const [canvas, ctx] = newCanvas(w, h)
  ctx.fillStyle = style.caseColor
  ctx.fillRect(0, 0, w, h)
  // Lumière douce venant du haut, comme sur un plastique moulé
  const light = ctx.createLinearGradient(0, 0, 0, h)
  light.addColorStop(0, 'rgba(255, 255, 255, 0.08)')
  light.addColorStop(1, 'rgba(0, 0, 0, 0.18)')
  ctx.fillStyle = light
  ctx.fillRect(0, 0, w, h)
  // Le rebord (3 mm)
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)'
  ctx.lineWidth = 2
  ctx.strokeRect(3 * k, 3 * k, w - 6 * k, h - 6 * k)
  // La place du disque : un creux rond, un peu plus sombre
  const cx = w / 2
  const cy = h / 2
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)'
  ctx.beginPath()
  ctx.arc(cx, cy, 61 * k, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(cx, cy, 61.5 * k, 0, Math.PI * 2)
  ctx.stroke()
  // Les deux encoches pour attraper le disque avec les doigts
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(cx + side * 58 * k, cy, 6 * k, 14 * k, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  return canvas
}

/**
 * Le disque du jeu (vu de dessus) : l'illustration imprimée sur la grande couronne, un anneau argenté au milieu,
 * et le trou (transparent). Le logo de la plateforme est imprimé en haut, comme sur les vrais disques.
 */
export async function drawDisc(item: CollectionItem, accent: string, accent2: string): Promise<HTMLCanvasElement> {
  const style = CASES[item.box]
  const image = item.coverUrl ? await loadImage(item.coverUrl) : null
  const size = 768
  const r = size / 2
  const [canvas, ctx] = newCanvas(size, size)
  const circle = (radius: number): void => {
    ctx.beginPath()
    ctx.arc(r, r, radius, 0, Math.PI * 2)
  }

  // Bord argenté (le disque nu dépasse un peu de l'impression)
  const silver = ctx.createConicGradient(0, r, r)
  for (const [stop, color] of [
    [0, '#d9dde3'],
    [0.15, '#f7f3ff'],
    [0.3, '#b9c3d0'],
    [0.5, '#eef6f2'],
    [0.7, '#c3c0d6'],
    [0.85, '#fbf7ec'],
    [1, '#d9dde3']
  ] as const)
    silver.addColorStop(stop, color)
  ctx.fillStyle = silver
  circle(r)
  ctx.fill()

  // L'impression : la jaquette, sur la couronne (de 23 mm à 59 mm du centre)
  const printOuter = r * (59 / 60)
  const printInner = r * (23 / 60)
  ctx.save()
  circle(printOuter)
  ctx.arc(r, r, printInner, 0, Math.PI * 2, true)
  ctx.clip('evenodd')
  if (image) {
    drawImage(ctx, image, 0, 0, size, size, 'cover', 1, 0.5, 0.25)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)'
    ctx.fillRect(0, 0, size, size)
  } else drawNoCover(ctx, 0, 0, size, size, accent, accent2)
  // Logo de la plateforme en haut, et le nom du jeu en bas
  const logoH = r * 0.09
  if (style.logo) {
    const logoW = (logoH * style.logo.w) / style.logo.h
    drawLogo(ctx, style.logo, r - logoW / 2, r * 0.2, logoH, '#ffffff')
  } else {
    ctx.fillStyle = '#ffffff'
    ctx.font = `900 ${Math.round(logoH * 1.2)}px ${fontFamily()}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    ctx.fillText('PC DVD', r, r * 0.2)
  }
  ctx.fillStyle = '#ffffff'
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)'
  ctx.shadowBlur = 8
  ctx.font = `800 ${Math.round(r * 0.075)}px ${fontFamily()}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(item.name.toUpperCase(), r, r * 1.68, r * 1.1)
  ctx.restore()

  // Anneau du milieu : plastique transparent (on y voit un peu d'argent), puis le trou (15 mm)
  ctx.fillStyle = 'rgba(200, 205, 214, 0.9)'
  circle(printInner)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'
  ctx.lineWidth = 2
  circle(r * (17 / 60))
  ctx.stroke()
  ctx.globalCompositeOperation = 'destination-out'
  circle(r * (7.5 / 60))
  ctx.fill()
  ctx.globalCompositeOperation = 'source-over'
  return canvas
}

/** Les trois faces d'une boîte (la jaquette n'est chargée qu'une fois pour les trois). */
export async function drawFaces(item: CollectionItem, accent: string, accent2: string): Promise<BoxFaces> {
  const pegiUrl = pegiLabelUrl(item.rating)
  const [image, pegi] = await Promise.all([
    item.coverUrl ? loadImage(item.coverUrl) : null,
    pegiUrl ? loadImage(pegiUrl) : null
  ])
  return {
    front: drawFront(item, image, pegi, accent, accent2),
    spine: drawSpine(item, image, pegi),
    back: drawBack(item, image, pegi)
  }
}
