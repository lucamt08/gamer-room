// Les LETTRES (« Le titre ») : le logo d'un jeu (ou son nom écrit, s'il n'en a pas), et la distance de chaque point au
// bord des lettres. Pourquoi une distance, et pas seulement l'image : on passe À TRAVERS une lettre, agrandie cent fois. Une
// image serait floue ; avec la distance au bord, le bord reste net à n'importe quelle taille.
import type { TitleLook } from '@shared/film'
import { idle, inPieces } from './idle'

export interface Letters {
  /** Sa taille à l'échelle 1. */
  w: number
  h: number
  /** Couleurs et forme (transparence). */
  canvas: HTMLCanvasElement
  field: Field
}
export interface Field {
  data: Float32Array
  w: number
  h: number
  /** Marge autour du logo, et finesse (points du champ par unité du logo à l'échelle 1). */
  pad: number
  fine: number
  /** La lettre par où l'on entre : le point le plus « profond » (place dans le logo, 0 → 1, et distance au bord). */
  x: number
  y: number
  deep: number
}

const sheet = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w))
  canvas.height = Math.max(1, Math.round(h))
  return [canvas, canvas.getContext('2d', { willReadFrequently: true })!]
}

/**
 * L'adresse où un logo peut être LU, point par point. Le site de SteamGridDB laisse seulement montrer ses images : l'appli les
 * relaie (main/covers.ts). Celui de Steam le permet directement.
 */
const readable = (url: string): string => url.replace(/^https:\/\/cdn2\.steamgriddb\.com\/logo\//, 'cover://sgdb/logo/')

/** Un logo, dessiné à cette taille dans le hub. null s'il ne se lit pas. */
export async function lettersFromLogo(url: string, w: number, h: number): Promise<Letters | null> {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = readable(url)
  try {
    await img.decode()
    // (assez fin pour être agrandi au milieu de l'écran, sans garder une image immense)
    const wide = Math.min(1800, Math.max(img.naturalWidth, w))
    await idle()
    const [canvas, g] = sheet(wide, (wide * h) / w)
    g.imageSmoothingQuality = 'high'
    g.drawImage(img, 0, 0, canvas.width, canvas.height)
    return { w, h, canvas, field: await fieldOf(canvas, w) }
  } catch {
    return null
  }
}

/** Pas de logo : le nom du jeu, écrit comme dans le hub. */
export async function lettersFromName(look: TitleLook, w: number, h: number): Promise<Letters> {
  const k = Math.min(3, 2400 / w)
  const [canvas, g] = sheet(w * k, h * k)
  const font = `${look.weight} ${look.size}px ${look.family}`
  // (une page ne charge une police que quand un de ses textes s'en sert : dans le rideau, rien n'est encore écrit avec)
  await document.fonts.load(font, look.lines.join(' ')).catch(() => [])
  g.scale(k, k)
  g.font = font
  g.letterSpacing = `${look.spacing}px`
  g.fillStyle = look.color
  g.textBaseline = 'alphabetic'
  look.lines.forEach((text, i) => {
    // (la ligne de base, comme la page la calcule : la hauteur des lettres centrée dans la ligne)
    const m = g.measureText(text)
    const base = (look.line - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent
    const x = look.align === 'center' ? (w - m.width + look.spacing) / 2 : 0
    g.fillText(text, x, look.line * i + base)
  })
  // (la couleur va aussi sous les bords : pas de liseré sombre)
  await idle()
  const all = g.getImageData(0, 0, canvas.width, canvas.height)
  const color = colorOf(look.color)
  await inPieces(all.height, (y) => {
    for (let i = y * all.width * 4; i < (y + 1) * all.width * 4; i += 4) for (let c = 0; c < 3; c++) all.data[i + c] = color[c]
  })
  g.putImageData(all, 0, 0)
  return { w, h, canvas, field: await fieldOf(canvas, w) }
}
function colorOf(color: string): [number, number, number] {
  const [, g] = sheet(1, 1)
  g.fillStyle = color
  g.fillRect(0, 0, 1, 1)
  const d = g.getImageData(0, 0, 1, 1).data
  return [d[0], d[1], d[2]]
}

/** Distance au carré, dans une dimension (Felzenszwalb et Huttenlocher). */
function edt(grid: Float64Array, offset: number, stride: number, n: number, f: Float64Array, v: Uint16Array, z: Float64Array): void {
  v[0] = 0
  z[0] = -1e20
  z[1] = 1e20
  f[0] = grid[offset]
  for (let q = 1, k = 0, s = 0; q < n; q++) {
    f[q] = grid[offset + q * stride]
    const q2 = q * q
    do {
      const r = v[k]
      s = (f[q] - f[r] + q2 - r * r) / (q - r) / 2
    } while (s <= z[k] && --k > -1)
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = 1e20
  }
  for (let q = 0, k = 0; q < n; q++) {
    while (z[k + 1] < q) k++
    const r = v[k]
    const qr = q - r
    grid[offset + q * stride] = f[r] + qr * qr
  }
}
/** Le champ de distance d'une image (positif dans les lettres). `shown` : sa largeur dans le hub. */
async function fieldOf(source: HTMLCanvasElement, shown: number): Promise<Field> {
  const up = Math.max(1, Math.min(3, Math.round(1100 / source.width)))
  const iw = Math.min(1300, source.width * up)
  const ih = Math.round((iw * source.height) / source.width)
  const pad = 44
  const w = iw + pad * 2
  const h = ih + pad * 2
  await idle()
  const [, g] = sheet(w, h)
  g.imageSmoothingQuality = 'high'
  g.drawImage(source, pad, pad, iw, ih)
  const pixels = g.getImageData(0, 0, w, h).data
  await idle()
  const outer = new Float64Array(w * h).fill(1e20)
  const inner = new Float64Array(w * h)
  const seen = (i: number): number => pixels[i * 4 + 3]
  const near8 = (i: number): void => {
    const a = seen(i)
    if (a === 0) return
    // (un point ne compte comme un « bord » que si le bord passe vraiment à côté : sinon le moindre grain fait une tache)
    const dark = a < 128
    let near = false
    const x = i % w
    if (x > 0 && x < w - 1 && i >= w && i < w * (h - 1)) {
      for (const j of [i - 1, i + 1, i - w, i + w, i - w - 1, i - w + 1, i + w - 1, i + w + 1]) if (seen(j) < 128 !== dark) near = true
    }
    if (!near) {
      if (dark) return
      outer[i] = 0
      inner[i] = 1e20
    } else {
      const d = 0.5 - a / 255
      outer[i] = d > 0 ? d * d : 0
      inner[i] = d < 0 ? d * d : 0
    }
  }
  await inPieces(h, (y) => {
    for (let x = 0; x < w; x++) near8(y * w + x)
  })
  const n = Math.max(w, h) + 1
  const f = new Float64Array(n)
  const v = new Uint16Array(n)
  const z = new Float64Array(n + 1)
  for (const grid of [outer, inner]) {
    await inPieces(w, (x) => edt(grid, x, w, h, f, v, z))
    await inPieces(h, (y) => edt(grid, y * w, 1, w, f, v, z))
  }
  const data = new Float32Array(w * h)
  await inPieces(h, (y) => {
    for (let i = y * w; i < (y + 1) * w; i++) data[i] = Math.sqrt(inner[i]) - Math.sqrt(outer[i])
  })
  await soften(data, w, h)
  await soften(data, w, h)
  let best = -1
  let [bx, by, deep] = [0.5, 0.5, 1]
  await inPieces(h, (row) => {
    const y = (row - pad + 0.5) / ih
    for (let i = 0; i < w; i++) {
      const d = data[row * w + i]
      if (d <= 1) continue
      const x = (i - pad + 0.5) / iw
      // (une lettre assez épaisse, et surtout près du milieu : on avance droit devant soi)
      const score = d / (1 + ((x - 0.5) / 0.17) ** 2) / (1 + ((y - 0.45) / 0.6) ** 2)
      if (score > best) [best, bx, by, deep] = [score, x, y, d]
    }
  })
  const fine = iw / shown
  return { data, w, h, pad, fine, x: bx, y: by, deep: deep / fine }
}

/** Un léger flou : des bords bien lisses, même agrandis cent fois. */
async function soften(data: Float32Array, w: number, h: number): Promise<void> {
  const line = new Float32Array(Math.max(w, h))
  const pass = (start: number, stride: number, count: number): void => {
    for (let k = 0; k < count; k++) line[k] = data[start + k * stride]
    for (let k = 2; k < count - 2; k++) {
      data[start + k * stride] = 0.06 * (line[k - 2] + line[k + 2]) + 0.25 * (line[k - 1] + line[k + 1]) + 0.38 * line[k]
    }
  }
  await inPieces(h, (y) => pass(y * w, 1, w))
  await inPieces(w, (x) => pass(x, w, h))
}
