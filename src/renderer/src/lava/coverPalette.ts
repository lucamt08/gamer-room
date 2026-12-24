// Les couleurs d'une jaquette, pour que le fond animé prenne celles du jeu choisi (Paramètres → Apparence →
// « Derrière le carrousel » → « Fond animé »). Pas UNE couleur moyenne (coverColor.ts, pour la lueur) : les QUATRE
// couleurs principales de l'image, rangées de la plus sombre à la plus claire, comme les quatre couleurs de la lave
// d'une palette (shared/palettes.ts).
// La jaquette est réduite à 24 × 36 pixels, puis ses pixels sont rangés en 4 groupes de couleurs voisines (méthode
// des « k-moyennes ») ; les pixels vifs comptent plus que les gris et les noirs, qui ne disent rien du jeu.
// cover:// envoie Access-Control-Allow-Origin (voir main/covers.ts) : on a le droit de lire ses pixels.

type Rgb = [number, number, number]

const cache = new Map<string, Promise<Rgb[] | null>>()

/** Les 4 couleurs de la jaquette (0 à 255), de la plus sombre à la plus claire ; null si elle ne se lit pas. */
export const coverPalette = (coverFile: string): Promise<Rgb[] | null> => picturePalette(`cover://img/${encodeURIComponent(coverFile)}`)

/** Pareil pour n'importe quelle image : une pochette d'album (le lecteur de musique en plein écran, gamemenu/player/full/). */
export function picturePalette(url: string): Promise<Rgb[] | null> {
  let promise = cache.get(url)
  if (!promise) {
    promise = read(url)
    cache.set(url, promise)
  }
  return promise
}

const W = 24
const H = 36
const GROUPS = 4
const ROUNDS = 8

const luminance = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]

function read(url: string): Promise<Rgb[] | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = W
        canvas.height = H
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!
        ctx.drawImage(img, 0, 0, W, H)
        resolve(groups(ctx.getImageData(0, 0, W, H).data))
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = url
  })
}

/** Les 4 groupes de couleurs voisines (k-moyennes pondérées par la vivacité des pixels). */
function groups(data: Uint8ClampedArray): Rgb[] | null {
  const pixels: Rgb[] = []
  const weights: number[] = []
  for (let i = 0; i < data.length; i += 4) {
    const c: Rgb = [data[i], data[i + 1], data[i + 2]]
    pixels.push(c)
    weights.push((Math.max(...c) - Math.min(...c)) / 255 + 0.04) // vivacité du pixel
  }
  if (pixels.length === 0) return null
  // Départ : des pixels pris du plus sombre au plus clair (les groupes partent ainsi bien écartés)
  const byLight = [...pixels].sort((a, b) => luminance(a) - luminance(b))
  let centers: Rgb[] = [0.15, 0.4, 0.65, 0.9].map((q) => [...byLight[Math.floor(q * (byLight.length - 1))]] as Rgb)
  for (let round = 0; round < ROUNDS; round++) {
    const sums = centers.map(() => [0, 0, 0, 0])
    pixels.forEach((p, index) => {
      let best = 0
      let bestDistance = Infinity
      centers.forEach((c, k) => {
        const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2
        if (d < bestDistance) {
          bestDistance = d
          best = k
        }
      })
      const w = weights[index]
      sums[best][0] += p[0] * w
      sums[best][1] += p[1] * w
      sums[best][2] += p[2] * w
      sums[best][3] += w
    })
    // (un groupe vide garde sa couleur de départ)
    centers = centers.map((c, k) => (sums[k][3] > 0 ? [sums[k][0] / sums[k][3], sums[k][1] / sums[k][3], sums[k][2] / sums[k][3]] : c))
  }
  return centers.sort((a, b) => luminance(a) - luminance(b)).slice(0, GROUPS)
}
