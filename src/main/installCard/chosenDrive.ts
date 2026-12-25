// Steam : quel disque est choisi dans sa boîte « Installer » ? Ses mots ne le disent pas (windowReader/ lit la même chose pour tous les
// disques) : c'est seulement une couleur. La ligne choisie est bleu vif, les autres sont grises. Gamer Room la regarde donc sur une photo de
// la fenêtre, une seule fois, à l'ouverture. Ensuite c'est lui qui appuie : il sait lequel est choisi.

import * as wm from '../windowManager'
import type { StoreDrive } from './storeBoxes'

/** À quel point une couleur est vive : l'écart entre ses parts de rouge, de vert et de bleu (0 : un gris, 255 : une couleur pure) */
const VIVID = 120
const GREY = 60
/** Où regarder dans une ligne : tout au bord à gauche (rien n'y est écrit), à trois hauteurs */
const LEFT = 0.012
const HEIGHTS = [0.3, 0.5, 0.7]

type Photo = NonNullable<Awaited<ReturnType<typeof wm.captureWindowInBackground>>>

function vividness(photo: Photo, x: number, y: number): number | null {
  if (x < 0 || y < 0 || x >= photo.width || y >= photo.height) return null
  const at = (y * photo.width + x) * 4
  const colors = [photo.pixels[at], photo.pixels[at + 1], photo.pixels[at + 2]]
  return Math.max(...colors) - Math.min(...colors)
}

/** Sa lettre (« D: »). null : la photo ne le dit pas (fenêtre pas encore dessinée, couleurs changées par Steam…). */
export async function seeChosenDrive(hwnd: bigint, drives: StoreDrive[]): Promise<string | null> {
  const photo = await wm.captureWindowInBackground(hwnd)
  if (!photo || !wm.windowExists(hwnd)) return null
  const corner = wm.getWindowScreenRect(hwnd)
  const lines = drives.map(({ letter, rect }) => {
    if (!rect) return null
    const x = Math.round(rect.left - corner.left + (rect.right - rect.left) * LEFT)
    const points = HEIGHTS.map((part) => vividness(photo, x, Math.round(rect.top - corner.top + (rect.bottom - rect.top) * part)))
    if (points.every((v) => v !== null && v >= VIVID)) return { letter, chosen: true }
    return points.every((v) => v !== null && v <= GREY) ? { letter, chosen: false } : null
  })
  const chosen = lines.filter((line) => line?.chosen)
  return lines.every((line) => line !== null) && chosen.length === 1 ? chosen[0]!.letter : null
}
