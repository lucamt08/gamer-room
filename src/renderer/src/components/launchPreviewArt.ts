// Les images des aperçus de l'animation de lancement (LaunchAnimationSettings.tsx) : la jaquette, la grande image et le logo du
// jeu choisi dans le carrousel, donnés au CSS (launchAnimationSettings.css) par des variables. Il manque une image ? Le CSS a
// ce qu'il faut : un petit paysage aux couleurs de la palette.
import type { CSSProperties } from 'react'
import type { Game } from '@shared/types'
import { lettersFromLogo } from '../film/letters'
import { coverUrl, loadArt } from '../home/useShowcase'

/** Place du nom dans l'aperçu « Le titre » : au plus, en centièmes de sa largeur. */
const NAME_WIDE = 48
const NAME_TALL = 16

/** Un jeu sans logo : son nom, écrit dans une image. */
function nameImage(name: string): string {
  const font = "900 100px 'Segoe UI', sans-serif" // pas-a-traduire
  const pen = document.createElement('canvas').getContext('2d')!
  pen.font = font
  const width = Math.ceil(pen.measureText(name).width)
  const text = name.replace(/[&<>]/g, (sign) => `&#${sign.charCodeAt(0)};`)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="112" viewBox="0 0 ${width} 112"><text y="90" style="font:${font}">${text}</text></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export async function launchPreviewArt(game: Game | undefined): Promise<CSSProperties> {
  const { hero, logo } = game ? await loadArt(game.id) : { hero: null, logo: null }
  const cover = game && coverUrl(game)
  const vars: Record<string, string | number> = {}
  if (cover) vars['--pv-cover'] = `url("${cover}") center / cover`
  if (hero) {
    vars['--pv-picture'] = `url("${hero}") 62% 50% / cover`
    // (le jeu, lui : la même image, de bien plus près)
    vars['--pv-game'] = `url("${hero}") 72% 38% / auto 210%`
  }
  const name = logo ?? nameImage(game?.name ?? 'Gamer Room')
  const image = new Image()
  image.src = name
  if (await image.decode().then(() => image.naturalWidth > 0, () => false)) {
    const ratio = image.naturalWidth / Math.max(1, image.naturalHeight)
    const wide = Math.min(NAME_WIDE, NAME_TALL * ratio)
    // (la lettre par où l'on entre : la même que dans la vraie animation)
    const letters = await lettersFromLogo(name, 200, 200 / ratio)
    Object.assign(vars, {
      '--pv-name': `url("${name}")`,
      '--pv-wide': wide.toFixed(2),
      '--pv-tall': (wide / ratio).toFixed(2),
      '--pv-x': (letters?.field.x ?? 0.5).toFixed(3),
      '--pv-y': (letters?.field.y ?? 0.5).toFixed(3)
    })
  }
  return vars as CSSProperties
}
