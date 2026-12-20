// Les identifiants des fonds animés de la DA principale (réglage `classicBackground` de settings.json).
// Ici, dans shared/, parce que les deux côtés en ont besoin :
//  - le processus principal (main/settings.ts), pour remplacer un fond inconnu par celui du départ ;
//  - l'interface (renderer lava/backgroundStyles.ts), qui donne à chacun son nom, sa phrase et son dessin.
// Ajouter un fond : son identifiant ici, puis sa ligne dans backgroundStyles.ts (voir ce fichier).

export const CLASSIC_BACKGROUNDS = ['lava', 'bubbles', 'waves', 'ink', 'aurora', 'cosmos', 'fireflies', 'shade'] as const

export type ClassicBackground = (typeof CLASSIC_BACKGROUNDS)[number]

/** Le fond du départ : la lampe à lave, le fond d'origine de Gamer Room. */
export const DEFAULT_CLASSIC_BACKGROUND: ClassicBackground = 'lava'

/** Ce fond existe-t-il ? (un vieux settings.json, ou une faute de frappe, peut contenir un fond inconnu) */
export function isClassicBackground(id: unknown): id is ClassicBackground {
  return typeof id === 'string' && (CLASSIC_BACKGROUNDS as readonly string[]).includes(id)
}
