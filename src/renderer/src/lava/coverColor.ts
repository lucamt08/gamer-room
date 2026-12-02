// Couleur dominante d'une jaquette, pour teinter doucement la lampe à lave avec le jeu choisi.
// La jaquette est réduite à 24 × 36 pixels, puis on fait la moyenne des couleurs en comptant davantage
// les pixels vifs (les zones grises ou noires ne disent rien de « la couleur du jeu »).
// cover:// envoie Access-Control-Allow-Origin (voir main/covers.ts) : on a le droit de lire ses pixels.

type Rgb = [number, number, number]

const cache = new Map<string, Promise<Rgb | null>>()

export function coverColor(coverFile: string): Promise<Rgb | null> {
  let promise = cache.get(coverFile)
  if (!promise) {
    promise = compute(`cover://img/${encodeURIComponent(coverFile)}`)
    cache.set(coverFile, promise)
  }
  return promise
}

function compute(url: string): Promise<Rgb | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 24
        canvas.height = 36
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!
        ctx.drawImage(img, 0, 0, 24, 36)
        const data = ctx.getImageData(0, 0, 24, 36).data
        let r = 0, g = 0, b = 0, total = 0
        for (let i = 0; i < data.length; i += 4) {
          const max = Math.max(data[i], data[i + 1], data[i + 2])
          const min = Math.min(data[i], data[i + 1], data[i + 2])
          const weight = (max - min) / 255 + 0.02 // vivacité du pixel
          r += data[i] * weight
          g += data[i + 1] * weight
          b += data[i + 2] * weight
          total += weight
        }
        resolve(total > 0 ? [r / total, g / total, b / total] : null)
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = url
  })
}
