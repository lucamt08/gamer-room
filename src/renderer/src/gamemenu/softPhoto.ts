// La photo du jeu, toute floue : c'est le « verre » du volet. Calculée UNE fois, en tout petit, avant d'afficher le menu :
// flouter le jeu en direct (backdrop-filter) coûterait à la carte graphique à chaque image. (La vraie photo, nette, est posée derrière
// le menu par GameShot.tsx.)
const WIDTH = 320
const BLUR = 9

/** null : pas de photo (menu par-dessus le hub, ou capture ratée). */
export async function softPhoto(small: string | undefined): Promise<string | null> {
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
  const pen = canvas.getContext('2d')
  if (!pen) return null
  pen.filter = `blur(${BLUR}px)`
  // (dessinée un peu plus grande que son cadre : sinon les bords, floutés avec du vide, deviendraient transparents)
  const room = BLUR * 2
  pen.drawImage(image, -room, -room, canvas.width + 2 * room, canvas.height + 2 * room)
  return canvas.toDataURL('image/jpeg', 0.8)
}
