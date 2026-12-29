// La photo du jeu figé, pour les deux moments où une de nos fenêtres prend sa place :
//  - le menu en jeu (gameOverlay.ts) : elle est posée sous lui, avant qu'il entre ;
//  - l'aller au hub, et le retour (gameLauncher.ts, film/filmCurtain.ts). Le rideau se referme dessus, puis se rouvre dessus : le jeu ne se
//    réveille qu'ensuite, dessous, et elle s'efface quand il est vraiment revenu.
// Le vrai jeu, derrière elle, peut alors bouger, devenir noir ou se réduire sans qu'on le voie ; et, arrêté, il ne ralentit plus l'écran
// (curtainBacking.ts).
//
// Elle doit être EXACTEMENT la même image que le jeu, au point près, sinon on la voit arriver. D'où une image sans compression (BMP :
// les points copiés sur l'écran, tels quels, derrière un en-tête de 54 octets). En JPEG, comme avant, les petits textes colorés
// bavaient, et la fabriquer prenait 50 ms de plus.
//
// La page la demande à l'adresse « cover://jeu/<numéro>.bmp » (covers.ts) : elle est lue et décodée à côté, sans arrêter les
// animations. Rien n'est écrit sur le disque, il n'y en a jamais qu'une, et elle est oubliée dès qu'elle ne sert plus.

import { desktopCapturer, nativeImage, screen, type Display } from 'electron'
import * as wm from './windowManager'

/** Des points : bleu, vert, rouge, rien (4 octets), lignes de haut en bas. */
interface Picture {
  width: number
  height: number
  pixels: Buffer
}

export interface GamePhoto {
  /** Où la page la demande. */
  src: string
  /** (menu) La même, toute petite (« data: ») : la page en fait le verre du menu (gamemenu/softPhoto.ts). */
  small?: string
}

/** Largeur de la petite (elle sert aussi d'image au clip, dans « Un seul trait »). */
const SMALL_WIDTH = 640

let current: { id: number; picture: Picture } | null = null
let lastId = 0

/**
 * Photo de l'écran où se trouve le jeu, prise AVANT de montrer quoi que ce soit devant lui. null : impossible.
 * `rect` : cet écran en pixels réels. On le copie directement (30 ms) ; si ça ne donne rien, on passe par la capture d'Electron, bien
 * plus lente (une demi-seconde) et pas toujours à la taille exacte.
 */
export async function photographScreen(display: Display, rect: wm.Rect | null, withSmall = true): Promise<GamePhoto | null> {
  try {
    const picture = (rect && copyScreen(rect)) || (await captureByElectron(display))
    if (!picture) return null
    current = { id: ++lastId, picture }
    return { src: addressOf(current.id), small: withSmall ? shrink(picture) : undefined }
  } catch (error) {
    console.warn("[photo du jeu] Capture de l'écran impossible", error)
    return null
  }
}

/**
 * L'écran en tout petit (« data: »), pour le verre du menu posé sur le hub. Rien n'est gardé : la photo d'un jeu en pause
 * derrière le hub, elle, sert encore (« Reprendre » s'ouvre dessus). null : impossible.
 */
export async function photographSmall(display: Display, rect: wm.Rect | null): Promise<string | null> {
  try {
    const picture = (rect && copyScreen(rect)) || (await captureByElectron(display))
    return picture && shrink(picture)
  } catch (error) {
    console.warn("[photo du hub] Capture de l'écran impossible", error)
    return null
  }
}

/** Photo de l'écran de ce jeu, pour le retour du hub (sans la petite, qui ne sert qu'au menu). null : impossible. */
export async function photographGame(game: wm.Hwnd): Promise<GamePhoto | null> {
  const rect = wm.getMonitorRectForWindow(game)
  if (!rect) return null
  const middle = { x: (rect.left + rect.right) / 2, y: (rect.top + rect.bottom) / 2 }
  return photographScreen(screen.getDisplayNearestPoint(screen.screenToDipPoint(middle)), rect, false)
}

const addressOf = (id: number): string => `cover://jeu/${id}.bmp` // pas-a-traduire

/** Cette photo ne sert plus. (Une autre a été prise depuis : elle reste.) */
export function forgetPhoto(photo: GamePhoto | null | undefined): void {
  if (photo && current && photo.src === addressOf(current.id)) current = null
}

/** « cover://jeu/<numéro>.bmp » : cette photo-là, et rien d'autre. */
export function serveGamePhoto(path: string): Response {
  if (!current || path !== `/${current.id}.bmp`) return new Response(null, { status: 404 })
  const { width, height, pixels } = current.picture
  const body = new ReadableStream({
    start(stream) {
      stream.enqueue(new Uint8Array(bmpHeader(width, height)))
      stream.enqueue(pixels)
      stream.close()
    }
  })
  return new Response(body, { headers: { 'Content-Type': 'image/bmp', 'Cache-Control': 'no-store' } })
}

/** L'écran, copié tel quel. null : tout d'une couleur (noir), certains jeux ne se laissent pas copier ainsi. */
function copyScreen(rect: wm.Rect): Picture | null {
  const picture = wm.captureScreenRect(rect)
  if (!picture) return null
  // (un point de temps en temps suffit)
  const { pixels } = picture
  const first = pixels.readUInt32LE(0) & 0xffffff
  for (let i = 0; i < pixels.length; i += 4 * 9973) if ((pixels.readUInt32LE(i) & 0xffffff) !== first) return picture
  return null
}

async function captureByElectron(display: Display): Promise<Picture | null> {
  const size = {
    width: Math.round(display.size.width * display.scaleFactor),
    height: Math.round(display.size.height * display.scaleFactor)
  }
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: size })
  const source = sources.find((s) => s.display_id === String(display.id)) ?? sources[0]
  if (!source || source.thumbnail.isEmpty()) return null
  return { ...source.thumbnail.getSize(), pixels: source.thumbnail.toBitmap() }
}

/** La photo en petit : chaque point est la moyenne de quatre points pris dans sa case. */
function shrink({ width, height, pixels }: Picture): string {
  const w = SMALL_WIDTH
  const h = Math.max(1, Math.round((w * height) / width))
  // (où lire, calculé une fois : cette boucle tourne pendant que le joueur attend son menu)
  const columns = Array.from({ length: w * 2 }, (_, i) => Math.floor(((i / 2 + 0.25) * width) / w) * 4)
  const small = Buffer.alloc(w * h * 4, 255)
  let to = 0
  for (let y = 0; y < h; y++) {
    const above = Math.floor(((y + 0.25) * height) / h) * width * 4
    const below = Math.floor(((y + 0.75) * height) / h) * width * 4
    for (let x = 0; x < w; x++, to += 4) {
      const left = columns[x * 2]
      const right = columns[x * 2 + 1]
      for (let color = 0; color < 3; color++) {
        small[to + color] =
          (pixels[above + left + color] + pixels[above + right + color] + pixels[below + left + color] + pixels[below + right + color]) >> 2
      }
    }
  }
  return `data:image/jpeg;base64,${nativeImage.createFromBitmap(small, { width: w, height: h }).toJPEG(90).toString('base64')}`
}

/** Le début d'un fichier BMP : 32 bits par point, sans compression, lignes de haut en bas (hauteur négative). */
function bmpHeader(width: number, height: number): Buffer {
  const header = Buffer.alloc(54)
  const size = width * height * 4
  header.write('BM', 0, 'latin1')
  header.writeUInt32LE(54 + size, 2)
  header.writeUInt32LE(54, 10) // (où commencent les points)
  header.writeUInt32LE(40, 14) // (la taille de la suite de l'en-tête)
  header.writeInt32LE(width, 18)
  header.writeInt32LE(-height, 22)
  header.writeUInt16LE(1, 26)
  header.writeUInt16LE(32, 28)
  header.writeUInt32LE(size, 34)
  return header
}
