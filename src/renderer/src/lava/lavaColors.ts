// Les couleurs que reçoit le fond animé : celles du fond choisi (shared/palettes.ts), ou celles de la jaquette du jeu
// quand on a choisi « Couleurs du jeu ». LavaBackground.tsx les donne au moteur (LavaRenderer.ts), qui glisse
// doucement des unes aux autres.
//
// Les textes du hub sont posés dessus : un jeu jaune (Elden Ring) donnait un fond si clair que « Jouer » s'y perdait.
// D'où deux limites :
//  - chaque couleur d'une jaquette garde sa teinte, mais sa clarté est plafonnée (MAX_LIGHT) ;
//  - la lampe à lave et les bulles sont de grandes surfaces pleines : aux mêmes couleurs, elles éclairent bien plus que
//    des ondes ou des lucioles. Elles sont donc un peu moins claires (STYLE_LIGHT).
import { hexToRgb, rgbToHex, type Palette } from '@shared/palettes'
import type { BackgroundStyle } from './backgroundStyles'

/** Une couleur (rouge, vert, bleu, de 0 à 255). */
export type Rgb = [number, number, number]

export interface LavaColors {
  background: string
  lava: string[]
  lampGlow: string
}

/** Clarté au plus de chacune des 4 couleurs d'un jeu (0 = noir, 1 = blanc), de la plus sombre à la plus claire. */
const MAX_LIGHT = [0.12, 0.22, 0.38, 0.62]
/** …et celle de la lumière d'ambiance. */
const MAX_GLOW = 0.2
/** Force de chacune de ces 4 couleurs, avant ce plafond (la plus forte de ses composantes, de 0 à 1). */
const STRENGTH = [0.66, 0.96, 0.9, 1]
/** Les dessins aux grandes surfaces pleines : la part de leur lumière qu'on garde. */
const STYLE_LIGHT: Partial<Record<BackgroundStyle, number>> = { lava: 0.42, bubbles: 0.5 }

/** Les couleurs du fond animé. `game` : les 4 couleurs de la jaquette (coverPalette.ts), ou null. */
export function lavaColors(palette: Palette, game: Rgb[] | null, style: BackgroundStyle): LavaColors {
  const colors = game && palette.followsGame ? gameColors(game) : palette
  const kept = STYLE_LIGHT[style]
  if (!kept) return colors
  // (la lumière n'est pas proportionnelle aux nombres d'une couleur : d'où la puissance 1 / 2,2)
  const dim = (hex: string): string => rgbToHex(hexToRgb(hex).map((v) => v * kept ** (1 / 2.2)))
  return { background: colors.background, lava: colors.lava.map(dim), lampGlow: dim(colors.lampGlow) }
}

/** Les couleurs d'un jeu : les teintes de sa jaquette, avec les clartés d'un fond animé (du plus sombre au plus clair). */
export function gameColors(game: Rgb[]): LavaColors {
  const pick = (i: number): Rgb => game[Math.min(i, game.length - 1)]
  return {
    background: rgbToHex(pick(0).map((v) => 2 + v * 0.05)),
    lava: STRENGTH.map((strength, i) => rgbToHex(capLight(vivid(pick(i), strength), MAX_LIGHT[i]))),
    lampGlow: rgbToHex(capLight(vivid(pick(3), 0.7), MAX_GLOW))
  }
}

/** Une couleur de la jaquette, à la force `strength`, un peu plus vive (une jaquette fade donnait un fond gris). */
function vivid(color: Rgb, strength: number): Rgb {
  const mean = (color[0] + color[1] + color[2]) / 3
  const saturated = color.map((v) => Math.max(0, mean + (v - mean) * 1.35))
  const peak = Math.max(...saturated, 1)
  return saturated.map((v) => (v / peak) * strength * 255) as Rgb
}

/** La même teinte, ramenée à une clarté de `max` au plus (0 à 1, comme l'œil la voit). */
function capLight(color: Rgb, max: number): Rgb {
  const linear = color.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  const factor = max / Math.max(0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2], 0.0001)
  if (factor >= 1) return color
  return linear.map((v) => 255 * (v * factor <= 0.0031308 ? v * factor * 12.92 : 1.055 * (v * factor) ** (1 / 2.4) - 0.055)) as Rgb
}
