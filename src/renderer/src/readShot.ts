// La photo du jeu figé (main/gamePhoto.ts), lue par la page du menu en jeu (gamemenu/GameShot.tsx) et par celle du rideau
// (film/curtain/director.ts). Elle est lue et décodée AVANT d'être posée, et c'est cette image-là qu'on pose (une 2e serait à relire).

/** Lit une photo. null : impossible. */
export async function readShot(src: string): Promise<HTMLImageElement | null> {
  const image = new Image()
  image.alt = ''
  image.draggable = false
  image.src = src
  try {
    await image.decode()
    return image
  } catch {
    return null
  }
}

/**
 * La pose point pour point avec l'écran. (Agrandi par Windows, 150 %, la fenêtre n'a pas toujours un nombre rond de points : étirée
 * d'un demi-point pour la remplir, l'image deviendrait un peu floue, et on la verrait arriver.)
 */
export function fitShot(image: HTMLImageElement): void {
  const width = image.naturalWidth / devicePixelRatio
  const height = image.naturalHeight / devicePixelRatio
  if (Math.abs(width - innerWidth) >= 2 || Math.abs(height - innerHeight) >= 2) return
  image.style.width = `${width}px`
  image.style.height = `${height}px`
}
