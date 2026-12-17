// Une « image animée » de SteamGridDB est-elle une VRAIE image animée (seuls la lumière, la fumée, les feuilles
// bougent : Ghost of Tsushima, Cyberpunk) ou un EXTRAIT DE VIDÉO (la caméra bouge, les plans changent : Zelda Ocarina
// of Time, Forza Horizon) ? Isaac préfère alors l'image fixe du jeu (HubBackdrop.tsx).
//
// Comment : on lit TOUTE l'animation (relayée par le main, cover://sgdb/… : covers.ts ; 30 s au plus), décodée par
// ImageDecoder de Chromium, et on en garde une image toutes les 0,5 s, réduite à 64 × 21 pixels. On mesure de combien
// l'image change d'une fois à l'autre (moyenne des écarts de couleur, 0 à 255), et aussi entre la fin et le début (la
// boucle). Mesures du 17/12/2026 sur 10 images : vraies images animées, 5,2 au plus partout ; extraits de vidéo, au
// moins un saut de 19 à 92 (un changement de plan, ou la boucle qui revient sur un autre plan). Un seul saut au-delà
// de CLIP_CHANGE suffit : c'est un extrait. ⚠️ Regarder seulement le début ne suffit pas : un extrait peut commencer
// par un plan lent (2e image de Zelda : rien pendant 4 s, puis la plaine d'Hyrule devient le ranch).
// Le verdict est gardé par le main (animatedHero.ts) : chaque image n'est regardée qu'une fois.

/** Taille de l'image réduite qu'on compare (le format des grandes images : environ 3 pour 1). */
const WIDTH = 64
const HEIGHT = 21
/** Moments comparés : une image toutes les 0,5 s, sur 30 s d'animation au plus. */
const STEP_US = 500_000
const MAX_DURATION_US = 30_000_000
const MAX_FRAMES = 3000
/** Saut (changement moyen, 0 à 255) au-delà duquel c'est un extrait de vidéo. */
const CLIP_CHANGE = 12
/** Au-delà, on abandonne (connexion lente ; une image de 40 Mo se lit en 20 s) : l'image fixe reste. */
const TIMEOUT_MS = 60_000

/** L'adresse relayée par le main (seules les images animées de SteamGridDB passent). */
function relayed(url: string): string | null {
  const match = url.match(/^https:\/\/cdn2\.steamgriddb\.com(\/hero\/[0-9a-f]{32}\.(webp|png|gif))$/)
  return match ? `cover://sgdb${match[1]}` : null
}

/** Écart moyen entre deux images réduites (0 à 255). */
function change(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let sum = 0
  for (let p = 0; p < a.length; p += 4) {
    sum += Math.abs(a[p] - b[p]) + Math.abs(a[p + 1] - b[p + 1]) + Math.abs(a[p + 2] - b[p + 2])
  }
  return sum / ((a.length / 4) * 3)
}

/**
 * true = vraie image animée, false = extrait de vidéo, null = on ne sait pas (pas d'Internet, image illisible,
 * regard interrompu par `signal`) : rien à retenir.
 */
export async function isCalmAnimation(url: string, signal: AbortSignal): Promise<boolean | null> {
  const address = relayed(url)
  if (!address || typeof ImageDecoder === 'undefined') return null
  const stop = new AbortController()
  const abort = (): void => stop.abort()
  signal.addEventListener('abort', abort)
  const timer = window.setTimeout(abort, TIMEOUT_MS)
  let decoder: ImageDecoder | null = null
  try {
    const response = await fetch(address, { signal: stop.signal })
    if (!response.ok || !response.body) return null
    const type = response.headers.get('content-type') ?? 'image/webp'
    decoder = new ImageDecoder({ data: response.body, type })
    const canvas = new OffscreenCanvas(WIDTH, HEIGHT)
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) return null
    let first: Uint8ClampedArray | null = null
    let previous: Uint8ClampedArray | null = null
    let sampled = 0
    let time = 0
    for (let index = 0; index < MAX_FRAMES && time < MAX_DURATION_US; index++) {
      let frame: VideoFrame
      try {
        frame = (await decoder.decode({ frameIndex: index })).image
      } catch {
        break // fin de l'animation (ou image fixe)
      }
      if (stop.signal.aborted) {
        frame.close()
        return null
      }
      if (time >= sampled * STEP_US) {
        context.drawImage(frame, 0, 0, WIDTH, HEIGHT)
        const sample = context.getImageData(0, 0, WIDTH, HEIGHT).data
        if (previous && change(previous, sample) > CLIP_CHANGE) {
          frame.close()
          return false // un saut : changement de plan, ou caméra qui file
        }
        first ??= sample
        previous = sample
        sampled++
      }
      time += frame.duration || 40_000
      frame.close()
    }
    if (stop.signal.aborted || !first || !previous || sampled < 2) return null
    // La boucle : de la fin, l'animation revient au début (un extrait revient alors sur un autre plan)
    return change(previous, first) <= CLIP_CHANGE
  } catch {
    return null
  } finally {
    window.clearTimeout(timer)
    signal.removeEventListener('abort', abort)
    decoder?.close()
    stop.abort() // (le reste de l'image n'est pas téléchargé)
  }
}
