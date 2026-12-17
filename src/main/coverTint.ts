// Les couleurs d'une pochette d'album : le lecteur de la DA principale s'en teinte (maquette : « Couleur de la
// pochette »). Pour Spotify (spotify/spotifyPlayer.ts) et Apple Music sur le web (appleMusicWeb.ts).

import { nativeImage, net } from 'electron'
import type { MusicPlayback } from '@shared/types'

const tints = new Map<string, MusicPlayback['tint']>()

/** Teinte, saturation, luminosité (0 à 1) → « r, g, b » */
function hslToRgb(h: number, s: number, l: number): string {
  const f = (n: number): number => {
    const k = (n + h * 12) % 12
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return `${f(0)}, ${f(8)}, ${f(4)}`
}

/**
 * La couleur qui domine la pochette : la moyenne des pixels, chacun compté selon sa VIVACITÉ (un pixel gris ou
 * presque noir compte peu). Puis une version vive (boutons, barre) et une très sombre (le verre du lecteur).
 */
export async function tintOf(url: string | null): Promise<MusicPlayback['tint']> {
  if (!url) return null
  if (tints.has(url)) return tints.get(url) ?? null
  let tint: MusicPlayback['tint'] = null
  try {
    const response = await net.fetch(url, { signal: AbortSignal.timeout(8_000) })
    const image = nativeImage.createFromBuffer(Buffer.from(await response.arrayBuffer()))
    if (!image.isEmpty()) {
      const pixels = image.resize({ width: 24, height: 24, quality: 'good' }).toBitmap() // (bleu, vert, rouge, alpha)
      let r = 0
      let g = 0
      let b = 0
      let total = 0
      for (let i = 0; i + 3 < pixels.length; i += 4) {
        const [pb, pg, pr] = [pixels[i] / 255, pixels[i + 1] / 255, pixels[i + 2] / 255]
        const max = Math.max(pr, pg, pb)
        const min = Math.min(pr, pg, pb)
        const weight = (max - min) * (1 - Math.abs(max + min - 1)) + 0.02
        r += pr * weight
        g += pg * weight
        b += pb * weight
        total += weight
      }
      const [ar, ag, ab] = [r / total, g / total, b / total]
      const max = Math.max(ar, ag, ab)
      const min = Math.min(ar, ag, ab)
      const d = max - min
      const hue =
        d === 0 ? 0 : max === ar ? ((ag - ab) / d + 6) % 6 / 6 : max === ag ? ((ab - ar) / d + 2) / 6 : ((ar - ag) / d + 4) / 6
      const light = (max + min) / 2
      const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * light - 1))
      tint = {
        accent: hslToRgb(hue, Math.max(sat, sat > 0.08 ? 0.5 : 0), Math.min(0.68, Math.max(0.58, light))),
        glass: hslToRgb(hue, Math.min(sat, 0.55) * 0.8, 0.12)
      }
    }
  } catch {
    tint = null // (pochette pas téléchargée : le lecteur garde les couleurs de la palette)
  }
  if (tints.size > 40) tints.clear()
  tints.set(url, tint)
  return tint
}
