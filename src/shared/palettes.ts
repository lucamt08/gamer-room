// Les palettes de couleurs de Gamer Room (au choix dans Paramètres → Apparence).
// TOUTES les couleurs de l'interface et de la lampe à lave viennent d'ici : pour créer une palette,
// copier un bloc, changer son `id`, son nom et ses couleurs. Rien d'autre à toucher.
import { t } from './i18n'

export interface Palette {
  /** Identifiant enregistré dans settings.json (ne jamais le changer une fois publié). */
  id: string
  /** Nom affiché dans les Paramètres. */
  name: string
  /** Fond tout au fond, derrière la lave (très sombre). */
  background: string
  /**
   * Les 4 couleurs de la cire, de la plus FROIDE (en haut, loin de l'ampoule) à la plus CHAUDE (tout près de
   * l'ampoule, en bas). Une goutte change de couleur en montant et en descendant, comme dans une vraie lampe.
   * Choisir des couleurs vives : ce sont elles qui éclairent l'écran.
   */
  lava: [string, string, string, string]
  /** Lueur du verre de la lampe : éclaire le bas de l'écran et le bord des gouttes (souvent une couleur opposée). */
  lampGlow: string
  /** Couleur principale de l'interface (halo de l'étagère, curseurs, bouton choisi…). */
  accent: string
  /** Deuxième couleur, pour les dégradés (rond du bouton Jouer, jauges). */
  accent2: string
  /** Teinte du verre des fenêtres et des menus (une couleur sombre, mise en transparence). */
  glass: string
}

export const PALETTES: Palette[] = [
  {
    id: 'braise',
    get name() { return t('Braise') },
    background: '#020103',
    lava: ['#b3123a', '#ff2a14', '#ff6a00', '#ffb000'],
    lampGlow: '#3d2bff',
    accent: '#ff7a45',
    accent2: '#d81b60',
    glass: '#28141e'
  },
  {
    id: 'aurore',
    get name() { return t('Aurore') },
    background: '#020108',
    lava: ['#2a2fd0', '#7a3dff', '#ff3fae', '#ffb0e6'],
    lampGlow: '#ff2d8a',
    accent: '#7c8bff',
    accent2: '#c23fb8',
    glass: '#161430'
  },
  {
    id: 'ambre',
    get name() { return t('Ambre') },
    background: '#030201',
    lava: ['#8a2a1a', '#d0501a', '#ff9a2e', '#ffd070'],
    lampGlow: '#7a2cff',
    accent: '#e3a35a',
    accent2: '#a8552a',
    glass: '#281c12'
  },
  {
    id: 'ardoise',
    get name() { return t('Ardoise') },
    background: '#010305',
    lava: ['#1f3fa0', '#2f7fff', '#1fc0d0', '#a0f0f6'],
    lampGlow: '#00ffc8',
    accent: '#8fc3d0',
    accent2: '#2f8088',
    glass: '#142228'
  }
]

/** La palette d'un identifiant (la première si l'identifiant est inconnu, ex. palette retirée). */
export function paletteById(id: string): Palette {
  return PALETTES.find((p) => p.id === id) ?? PALETTES[0]
}

/** '#ff7a45' → [255, 122, 69] */
export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
