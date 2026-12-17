// La lumière des cartes quand une image du jeu est en fond (HubBackdrop.tsx).
// D'habitude, c'est la lave qui fait une toute petite photo d'elle-même pour éclairer les cartes de l'étagère
// (lava/lavaLink.ts : bord en verre, reflet, brume). Quand une image du jeu la recouvre, la lave est en pause : on
// fait la même petite photo, mais de l'IMAGE affichée en fond, pour que les cartes en prennent les couleurs.
//
// L'image doit pouvoir être lue (pas d'image d'un site qui l'interdit : les grandes images de Steam le permettent,
// celles de SteamGridDB non). Sinon, on prend la jaquette du jeu (protocole cover://, toujours lisible).
import { LIGHT_H, LIGHT_W, lavaLink, notifyLava } from '../lava/lavaLink'

/** La dernière photo lue (pour l'assombrir quand le fond se met en retrait, sans relire l'image). */
let last: Uint8ClampedArray | null = null
let lastBrightness = 1

/** Lit une image en tout petit (LIGHT_W × LIGHT_H), ou null si elle ne peut pas être lue. */
async function sample(url: string, cover: boolean): Promise<Uint8ClampedArray | null> {
  const img = new Image()
  img.crossOrigin = 'anonymous' // (sans ça, l'image se voit mais ne peut pas être lue)
  img.src = url
  try {
    await img.decode()
  } catch {
    return null
  }
  const canvas = document.createElement('canvas')
  canvas.width = LIGHT_W
  canvas.height = LIGHT_H
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  // Comme l'image en fond : elle remplit l'écran (« cover »), une jaquette floutée est agrandie
  const scale = Math.max(LIGHT_W / img.naturalWidth, LIGHT_H / img.naturalHeight) * (cover ? 1.15 : 1)
  const w = img.naturalWidth * scale
  const h = img.naturalHeight * scale
  if (cover) ctx.filter = 'blur(2px)'
  ctx.drawImage(img, (LIGHT_W - w) / 2, (LIGHT_H - h) / 2, w, h)
  try {
    return ctx.getImageData(0, 0, LIGHT_W, LIGHT_H).data
  } catch {
    return null // (image d'un site qui interdit de la lire)
  }
}

/** Range la photo dans lavaLink : la ligne du BAS en premier (comme la lave, qui la lit sur la carte graphique). */
function write(pixels: Uint8ClampedArray, brightness: number): void {
  const out = lavaLink.light
  for (let y = 0; y < LIGHT_H; y++) {
    const from = (LIGHT_H - 1 - y) * LIGHT_W * 4
    const to = y * LIGHT_W * 4
    for (let i = 0; i < LIGHT_W * 4; i += 4) {
      out[to + i] = pixels[from + i] * brightness
      out[to + i + 1] = pixels[from + i + 1] * brightness
      out[to + i + 2] = pixels[from + i + 2] * brightness
      out[to + i + 3] = 255
    }
  }
  lavaLink.lightVersion++
  notifyLava()
}

/**
 * La lumière des cartes vient de cette image (`url`, sinon la jaquette `coverUrl`). `isCover` : c'est la jaquette
 * floutée qui est en fond. Renvoie false si rien n'a pu être lu.
 */
export async function lightFromImage(url: string | null, coverUrl: string | null, isCover: boolean): Promise<boolean> {
  let pixels = url ? await sample(url, isCover) : null
  if (!pixels && coverUrl && coverUrl !== url) pixels = await sample(coverUrl, true)
  if (!pixels) return false
  last = pixels
  if (lavaLink.covered) write(pixels, lastBrightness)
  return true
}

/** Fond en retrait (on fait défiler les jeux) : la lumière des cartes s'assombrit avec lui. */
export function setLightBrightness(brightness: number): void {
  lastBrightness = brightness
  if (last && lavaLink.covered) write(last, brightness)
}

/** L'image du jeu recouvre-t-elle la lave ? (la lave est alors en pause, voir lavaLink.covered) */
export function setLavaCovered(covered: boolean): void {
  if (lavaLink.covered === covered) return
  lavaLink.covered = covered
  if (covered && last) write(last, lastBrightness)
  notifyLava()
}
