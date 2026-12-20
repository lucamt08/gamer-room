// La COULEUR d'un jeu, prise dans sa jaquette : le Carnet en fait une lueur douce sous la jaquette (choix d'Isaac dans
// la maquette du Carnet, piste « Couleur du jeu »). La jaquette est réduite à quelques pixels dans un petit canevas,
// on en garde la couleur la plus vive, puis on l'éclaircit assez pour qu'elle luise sur un fond sombre.
//
// Une jaquette d'un autre site qui refuse d'être lue (pas d'« Access-Control-Allow-Origin ») : pas de lueur, tout
// simplement. Les nôtres (cover://) l'envoient (main/covers.ts).
import { useEffect, useState } from 'react'

/** Adresse de la jaquette → couleur « r, g, b » (null : illisible). Gardé le temps de la session. */
const colors = new Map<string, string | null>()
const waiting = new Map<string, Set<(color: string | null) => void>>()

/** Une couleur (souvent sombre) rendue assez claire et vive pour luire sur le fond noir (comme la maquette). */
function glowOf(r: number, g: number, b: number): string {
  r /= 255
  g /= 255
  b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  let h = 0
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  h = (h * 60 + 360) % 360
  const s = Math.min(0.72, Math.max(0.38, d / (1 - Math.abs(max + min - 1) || 1)))
  const l = 0.56
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const [a, bb, cc] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
  const m = l - c / 2
  return [a, bb, cc].map((v) => Math.round((v + m) * 255)).join(', ')
}

/** Lit la couleur d'une jaquette (une seule fois par adresse, même demandée par vingt cartes à la fois). */
function readColor(url: string, done: (color: string | null) => void): void {
  if (colors.has(url)) return done(colors.get(url) ?? null)
  const list = waiting.get(url)
  if (list) {
    list.add(done)
    return
  }
  waiting.set(url, new Set([done]))
  const finish = (color: string | null): void => {
    colors.set(url, color)
    for (const callback of waiting.get(url) ?? []) callback(color)
    waiting.delete(url)
  }
  const image = new Image()
  image.crossOrigin = 'anonymous'
  image.decoding = 'async'
  image.onload = () => {
    try {
      const canvas = document.createElement('canvas')
      canvas.width = 12
      canvas.height = 18
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) return finish(null)
      ctx.drawImage(image, 0, 0, 12, 18)
      const data = ctx.getImageData(0, 0, 12, 18).data
      // La moyenne des pixels, chacun compté selon sa vivacité (un ciel gris compte peu, une cape rouge beaucoup)
      let r = 0
      let g = 0
      let b = 0
      let weight = 0
      for (let i = 0; i < data.length; i += 4) {
        const max = Math.max(data[i], data[i + 1], data[i + 2])
        const min = Math.min(data[i], data[i + 1], data[i + 2])
        const w = 0.05 + (max - min) / 255 + max / 1020
        r += data[i] * w
        g += data[i + 1] * w
        b += data[i + 2] * w
        weight += w
      }
      finish(weight > 0 ? glowOf(r / weight, g / weight, b / weight) : null)
    } catch {
      // (image d'un site qui refuse d'être lue : le canevas est « sali », on ne peut rien en tirer)
      finish(null)
    }
  }
  image.onerror = () => finish(null)
  image.src = url
}

/** La couleur de lueur d'une jaquette (« r, g, b »), ou null tant qu'elle n'est pas connue (ou illisible). */
export function useGlow(url: string | null): string | null {
  const [color, setColor] = useState<string | null>(() => (url ? (colors.get(url) ?? null) : null))
  useEffect(() => {
    if (!url) {
      setColor(null)
      return
    }
    let alive = true
    readColor(url, (found) => alive && setColor(found))
    return () => {
      alive = false
    }
  }, [url])
  return color
}
