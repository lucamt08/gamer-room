// Les couleurs de Gamer Room, au choix dans Paramètres → Apparence → « Couleurs ». Deux réglages séparés :
//  - la couleur des BOUTONS : « Normal » (une couleur par rôle, voir NORMAL_ROLES) ou une seule teinte pour tout ;
//  - la couleur du FOND ANIMÉ : « Couleurs du jeu » (celles de la jaquette choisie) ou un fond fixe.
// TOUTES les couleurs de l'interface et du fond animé viennent d'ici. Pour ajouter une teinte ou un fond : copier une
// ligne, changer son `id`, son nom et ses couleurs. Rien d'autre à toucher.
//
// `paletteOf(réglages)` réunit les deux choix en une seule « palette », celle que lisent l'interface (renderer
// theme/theme.ts), le fond animé (lava/), l'étagère (shelf3d/) et le processus principal (hub.ts, curtain.ts,
// highlight.ts).
import { t } from './i18n'

/**
 * Un bouton n'a pas « sa » couleur au hasard : il a un RÔLE, et c'est le rôle qui a une couleur (où est chaque rôle
 * dans l'interface : renderer theme/roles.css).
 */
export const COLOR_ROLES = ['nav', 'act', 'on', 'price', 'note', 'heart', 'social'] as const
export type ColorRole = (typeof COLOR_ROLES)[number]

/** Les couleurs du moment, tout compris. */
export interface Palette {
  /** Les deux choix, en un mot (« normal/jeu ») : change dès que l'un des deux change. */
  id: string
  /** « Normal · Couleurs du jeu ». */
  name: string
  /** Fond tout au fond, derrière la lave (très sombre). */
  background: string
  /**
   * Les 4 couleurs du fond animé, de la plus sombre à la plus claire. Dans la lampe à lave, une goutte passe de l'une
   * à l'autre en montant et en descendant.
   */
  lava: [string, string, string, string]
  /** Lumière d'ambiance du fond animé (bas de l'écran, bord des gouttes). */
  lampGlow: string
  /** Couleur de base de l'interface : celle du rôle « se repérer » (onglets, ce qui est choisi, cadre d'une carte). */
  accent: string
  /** La même, plus profonde (bas des dégradés). */
  accent2: string
  /** Teinte du verre des fenêtres et des menus (sombre, mise en transparence). Elle suit le FOND, posé dessous. */
  glass: string
  /** La couleur de chaque rôle (la même partout, sauf pour « Normal »). */
  roles: Record<ColorRole, string>
  /** Fond uni des DA de test, qui n'ont pas de fond animé (Nouvelle DA, Cinéma, Pop). */
  wash: string
  /** Le fond animé prend les couleurs du jeu choisi (sinon il reste le même, quel que soit le jeu). */
  followsGame: boolean
}

/* ---------- La couleur des boutons ---------- */

/** « Normal » : pas une teinte, une couleur par rôle. Le choix du départ. */
export const NORMAL_BUTTONS = 'normal'

/**
 * Les couleurs de « Normal ». Le blanc fait le gros du travail (se repérer) ; la couleur ne vient que quand elle dit
 * quelque chose : vert pour jouer et allumer, corail pour les prix, or pour les notes, bleu pour les amis.
 */
const NORMAL_ROLES: Record<ColorRole, string> = {
  nav: '#f1ece6', // onglets, rubriques, ce qui est choisi
  act: '#84cf95', // Jouer, Installer, « Prêt à jouer », le bouton principal
  on: '#84cf95', // interrupteurs, curseurs, coches
  price: '#f2946f', // promos, meilleur prix
  note: '#e6c768', // étoiles, trophées, « du nouveau »
  heart: '#f2946f', // j'aime
  social: '#83b6ee' // amis, partie vocale, invitations
}

/** Une teinte pour tous les boutons. `id` : enregistré dans settings.json (ne jamais le changer une fois publié). */
export interface ButtonColor {
  id: string
  name: string
  color: string
}

/** 8 teintes sur tout le cercle des couleurs, puis un neutre. */
export const BUTTON_COLORS: ButtonColor[] = [
  { id: 'rubis', get name() { return t('Rouge') }, color: '#f4726b' },
  { id: 'braise', get name() { return t('Orange') }, color: '#f99a52' },
  { id: 'ambre', get name() { return t('Or¦couleur') }, color: '#ebc95c' },
  { id: 'foret', get name() { return t('Vert') }, color: '#79d08c' },
  { id: 'ardoise', get name() { return t('Turquoise') }, color: '#5fd0d2' },
  { id: 'azur', get name() { return t('Bleu') }, color: '#6cacf5' },
  { id: 'aurore', get name() { return t('Violet') }, color: '#ac97fa' },
  { id: 'orchidee', get name() { return t('Rose¦couleur') }, color: '#f08fc0' },
  { id: 'craie', get name() { return t('Blanc¦couleur') }, color: '#ece7e1' }
]

/** Cette couleur de boutons existe-t-elle ? (settings.json peut contenir n'importe quoi) */
export function isButtonColor(id: unknown): id is string {
  return id === NORMAL_BUTTONS || BUTTON_COLORS.some((c) => c.id === id)
}

/** Le nom d'une couleur de boutons (« Normal », « Orange »…). */
export function buttonColorName(id: string): string {
  return BUTTON_COLORS.find((c) => c.id === id)?.name ?? t('Normal¦couleurs des boutons')
}

/** Les couleurs de « Normal », dans l'ordre de sa pastille (Paramètres). */
export const NORMAL_SWATCH: string[] = [NORMAL_ROLES.nav, NORMAL_ROLES.act, NORMAL_ROLES.price, NORMAL_ROLES.note, NORMAL_ROLES.social]

/* ---------- La couleur du fond animé ---------- */

/** « Couleurs du jeu » : le fond suit la jaquette choisie. Le choix du départ. */
export const GAME_BACKGROUND = 'jeu'

export interface BackgroundColor {
  /** Enregistré dans settings.json (ne jamais le changer une fois publié). */
  id: string
  name: string
  /** Sa couleur en un mot, pour la phrase des Paramètres. */
  word: string
  background: string
  lava: [string, string, string, string]
  lampGlow: string
  glass: string
}

/** Les fonds fixes. Leurs quatre couleurs ont la même clarté d'un fond à l'autre : « Jouer » se lit pareil sur tous. */
export const BACKGROUND_COLORS: BackgroundColor[] = [
  { id: 'braise', get name() { return t('Braise') }, get word() { return t('rouge et orange') }, background: '#020103', lava: ['#b3123a', '#ff2a14', '#ff6a00', '#ffb000'], lampGlow: '#3d2bff', glass: '#28141e' },
  { id: 'ambre', get name() { return t('Ambre') }, get word() { return t('or¦couleur') }, background: '#030201', lava: ['#5d4006', '#a47206', '#daa51d', '#ead38d'], lampGlow: '#a86a00', glass: '#262012' },
  { id: 'foret', get name() { return t('Forêt') }, get word() { return t('vert') }, background: '#010301', lava: ['#0b4926', '#12843d', '#47b75d', '#b4d9a3'], lampGlow: '#078f55', glass: '#12241a' },
  { id: 'lagon', get name() { return t('Lagon') }, get word() { return t('turquoise') }, background: '#010303', lava: ['#04464e', '#057f85', '#1fb4ab', '#9ddacf'], lampGlow: '#00948a', glass: '#102426' },
  { id: 'ardoise', get name() { return t('Océan') }, get word() { return t('bleu') }, background: '#010206', lava: ['#16308f', '#2169f2', '#4ea1fc', '#b3d2ef'], lampGlow: '#2478dc', glass: '#141e30' },
  { id: 'aurore', get name() { return t('Aurore') }, get word() { return t('violet') }, background: '#020108', lava: ['#3520b0', '#7440ff', '#b26afe', '#ddc1f2'], lampGlow: '#6a2dff', glass: '#1c1632' },
  { id: 'orchidee', get name() { return t('Orchidée') }, get word() { return t('rose¦couleur') }, background: '#030103', lava: ['#76104f', '#da2785', '#fa67b0', '#f0bdd7'], lampGlow: '#e0287a', glass: '#2a1424' },
  { id: 'nuit', get name() { return t('Nuit') }, get word() { return t('presque noir') }, background: '#010102', lava: ['#0b0d13', '#161a24', '#262c3a', '#454d60'], lampGlow: '#0c1018', glass: '#15171d' }
]

/** « Nuit » : le fond animé la prend tout seul derrière le Carnet et le Magasin (renderer lava/LavaBackground.tsx). */
export const NIGHT_BACKGROUND: BackgroundColor = BACKGROUND_COLORS.find((c) => c.id === 'nuit') ?? BACKGROUND_COLORS[0]

/** Le verre de « Couleurs du jeu » : presque gris, il va avec toutes les jaquettes. */
const GAME_GLASS = '#17191e'

/**
 * « Couleurs du jeu » quand il n'y a pas (encore) de jeu : le fond le plus proche des boutons. Pour « Normal »,
 * Braise : la lampe à lave du premier jour.
 */
const NEAREST_BACKGROUND: Record<string, string> = {
  rubis: 'braise',
  braise: 'braise',
  ambre: 'ambre',
  foret: 'foret',
  ardoise: 'lagon',
  azur: 'ardoise',
  aurore: 'aurore',
  orchidee: 'orchidee',
  craie: 'nuit'
}

/** Cette couleur de fond existe-t-elle ? */
export function isBackgroundColor(id: unknown): id is string {
  return id === GAME_BACKGROUND || BACKGROUND_COLORS.some((c) => c.id === id)
}

/** Le nom d'une couleur de fond (« Couleurs du jeu », « Océan »…). */
export function backgroundColorName(id: string): string {
  return BACKGROUND_COLORS.find((c) => c.id === id)?.name ?? t('Couleurs du jeu')
}

/* ---------- Les deux ensemble ---------- */

/** Les deux réglages (settings.json). */
export interface ColorChoice {
  buttonColor: string
  backgroundColor: string
}

/** Les couleurs du départ (première installation). */
export const DEFAULT_COLORS: ColorChoice = { buttonColor: NORMAL_BUTTONS, backgroundColor: GAME_BACKGROUND }

/**
 * Les couleurs d'un joueur qui avait choisi une palette (l'ancien réglage, unique : 'braise', 'aurore', 'ambre' ou
 * 'ardoise'). Les teintes ont gardé ces identifiants : Braise → Orange, Aurore → Violet, Ambre → Or, Ardoise →
 * Turquoise. Son fond suivait déjà le jeu choisi : ça ne change pas.
 */
export function colorsFromOldPalette(palette: unknown): ColorChoice {
  const known = palette !== NORMAL_BUTTONS && isButtonColor(palette)
  return { buttonColor: known ? palette : 'braise', backgroundColor: GAME_BACKGROUND }
}

/** Les couleurs que donnent ces deux réglages (inconnus : ceux du départ). */
export function paletteOf({ buttonColor, backgroundColor }: ColorChoice): Palette {
  const hue = BUTTON_COLORS.find((c) => c.id === buttonColor)
  const roles = hue
    ? (Object.fromEntries(COLOR_ROLES.map((role) => [role, hue.color])) as Record<ColorRole, string>)
    : NORMAL_ROLES
  const fixed = BACKGROUND_COLORS.find((c) => c.id === backgroundColor)
  const back = fixed ?? BACKGROUND_COLORS.find((c) => c.id === (hue ? NEAREST_BACKGROUND[hue.id] : 'braise')) ?? BACKGROUND_COLORS[0]
  return {
    id: `${hue?.id ?? NORMAL_BUTTONS}/${fixed?.id ?? GAME_BACKGROUND}`,
    name: `${buttonColorName(buttonColor)} · ${backgroundColorName(backgroundColor)}`,
    background: back.background,
    lava: back.lava,
    lampGlow: back.lampGlow,
    accent: roles.nav,
    accent2: deeper(roles.nav),
    glass: fixed ? fixed.glass : GAME_GLASS,
    roles,
    wash: hue?.color ?? NORMAL_ROLES.social,
    followsGame: !fixed
  }
}

/* ---------- Petits calculs ---------- */

/** '#ff7a45' → [255, 122, 69] */
export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** [255, 122, 69] → '#ff7a45' */
export function rgbToHex(rgb: number[]): string {
  return '#' + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
}

/** La même couleur, plus profonde (bas des dégradés). Jamais une autre teinte : un dégradé reste d'une seule couleur. */
export function deeper(hex: string): string {
  return rgbToHex(hexToRgb(hex).map((v) => v * 0.62))
}
