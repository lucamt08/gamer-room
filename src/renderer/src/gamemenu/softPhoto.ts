// La photo de ce qu'il y a derrière le menu (le jeu, ou le hub), toute floue : c'est le « verre » du volet. Calculée UNE fois, en tout
// petit, avant d'afficher le menu : flouter en direct (backdrop-filter) coûterait à la carte graphique à chaque image. (La vraie photo
// du jeu, nette, est posée derrière le menu par GameShot.tsx.)
const WIDTH = 320
const BLUR = 9

/**
 * Le hub est bien plus sombre qu'un jeu : avec le même verre, on n'y verrait qu'un bleu nuit tout plat. Sa photo prend la lumière d'une
 * image de jeu, là où le volet se pose (le côté gauche, large comme 0,64 fois la hauteur) : la moyenne y est amenée à `LIGHT` (sur 255).
 */
const LIGHT = 100
const MOST = 3.4
/** Chaque point garde sa teinte : l'orange de la lave s'arrête à son orange le plus vif, il ne vire pas au jaune. */
const BRIGHTEST = 240

function brighten(pen: CanvasRenderingContext2D, width: number, height: number): void {
  const side = pen.getImageData(0, 0, Math.min(width, Math.round(height * 0.64)), height).data
  let sum = 0
  for (let i = 0; i < side.length; i += 4) sum += 0.3 * side[i] + 0.59 * side[i + 1] + 0.11 * side[i + 2]
  const gain = Math.min(MOST, LIGHT / Math.max(1, sum / (side.length / 4)))
  if (gain <= 1) return
  const all = pen.getImageData(0, 0, width, height)
  const { data } = all
  for (let i = 0; i < data.length; i += 4) {
    const k = Math.min(gain, BRIGHTEST / Math.max(1, data[i], data[i + 1], data[i + 2]))
    if (k > 1) for (let c = 0; c < 3; c++) data[i + c] *= k
  }
  pen.putImageData(all, 0, 0)
}

/** null : pas de photo (capture ratée). `ofHub` : c'est le hub, à éclaircir. */
export async function softPhoto(small: string | null | undefined, ofHub = false): Promise<string | null> {
  if (!small) return null
  const image = new Image()
  image.src = small
  try {
    await image.decode()
  } catch {
    return null
  }
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = Math.max(1, Math.round((WIDTH * image.height) / image.width))
  const pen = canvas.getContext('2d', { willReadFrequently: ofHub })
  if (!pen) return null
  pen.filter = `blur(${BLUR}px)`
  // (dessinée un peu plus grande que son cadre : sinon les bords, floutés avec du vide, deviendraient transparents)
  const room = BLUR * 2
  pen.drawImage(image, -room, -room, canvas.width + 2 * room, canvas.height + 2 * room)
  if (ofHub) brighten(pen, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.8)
}
