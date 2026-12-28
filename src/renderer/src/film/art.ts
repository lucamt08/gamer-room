// Les ACCESSOIRES d'un jeu pour les animations de lancement : sa grande image (« Lever de rideau ») et ses lettres (« Le
// titre »). Le hub et le rideau les préparent chacun de leur côté, à l'avance et avec le même code : ils obtiennent la même
// image, et rien ne se charge pendant qu'une animation joue.
import type { FilmKit } from '@shared/film'
import { blurredCover } from '../components/HubBackdrop'
import { lettersFromLogo, lettersFromName, type Letters } from './letters'

/**
 * La grande image du jeu, à la taille exacte de l'écran. Sans elle : sa jaquette, agrandie et très floue. (Un dessin tout
 * prêt, et pas une simple image de la page : Chromium relit une grande image au moment de la montrer, l'animation saute.)
 */
export async function loadBigArt(art: FilmKit['art']): Promise<HTMLCanvasElement | null> {
  if (art.hero) {
    const img = new Image()
    img.src = art.hero
    if (await img.decode().then(() => true, () => false)) return fill(img)
  }
  return art.coverFile ? blurredCover(`cover://img/${encodeURIComponent(art.coverFile)}`) : null
}
/** L'image couvre l'écran ; ce qui dépasse est coupé, un peu plus à gauche qu'à droite (le héros est souvent à droite). */
function fill(img: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(window.innerWidth * window.devicePixelRatio)
  canvas.height = Math.round(window.innerHeight * window.devicePixelRatio)
  const k = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight)
  const [w, h] = [img.naturalWidth * k, img.naturalHeight * k]
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, (canvas.width - w) * 0.62, (canvas.height - h) / 2, w, h)
  return canvas
}

/** Les lettres déjà calculées (les trois derniers jeux : elles prennent de la place) : le calcul est un peu long. */
const kept = new Map<string, Promise<Letters | null>>()
/** Les lettres du jeu : celles de son logo, ou son nom écrit comme dans le hub. */
export function loadLetters(logo: FilmKit['logo'], w: number, h: number): Promise<Letters | null> {
  const key = JSON.stringify([logo.url, logo.look, Math.round(w), Math.round(h)])
  let letters = kept.get(key)
  if (!letters) {
    letters = logo.url ? lettersFromLogo(logo.url, w, h) : logo.look ? lettersFromName(logo.look, w, h) : Promise.resolve(null)
    kept.set(key, letters)
    if (kept.size > 3) kept.delete(kept.keys().next().value!)
    // (logo illisible, coupure d'Internet… : la prochaine fois, on réessaie)
    void letters.then((found) => found ?? kept.delete(key))
  }
  return letters
}
