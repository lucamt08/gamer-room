// La COULEUR d'un jeu pour les animations de lancement, prise dans sa jaquette (coverPalette.ts) : la lumière de la fente
// (« Le trait ») et celle des lettres (« Le titre »).
import type { Game } from '@shared/types'
import { hexToRgb, rgbToHex } from '@shared/palettes'
import { coverPalette } from '../lava/coverPalette'
import { gameColors } from '../lava/lavaColors'
import { currentPalette } from '../theme/theme'

export interface FilmColors {
  /** La lumière derrière la boîte. */
  halo: string
  /** La même lumière, pour le voile (de 0 à 1). */
  tint: [number, number, number]
}

/** La même teinte, à la force d'une vraie lumière. */
function bright(hex: string): string {
  const rgb = hexToRgb(hex)
  const top = Math.max(...rgb, 1)
  return rgbToHex(rgb.map((v) => (v / top) * 235))
}

/** Les couleurs de ce jeu (sans jaquette : celles du fond choisi). */
export async function filmColors(game: Game): Promise<FilmColors> {
  const cover = game.coverFile ? await coverPalette(game.coverFile) : null
  const { lampGlow } = cover ? gameColors(cover) : currentPalette()
  const halo = bright(lampGlow)
  return { halo, tint: hexToRgb(halo).map((v) => v / 255) as [number, number, number] }
}
