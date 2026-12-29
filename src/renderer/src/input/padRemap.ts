// Ce que fait chaque bouton de la manette dans Gamer Room, et les touches changées par le joueur (menu
// « Mes manettes », components/ControllerMenu.tsx). Seulement DANS Gamer Room (hub, fenêtres, clavier virtuel,
// menu en jeu, rideau) : dans les jeux, la manette garde ses boutons normaux.
//
// Les boutons sont numérotés comme dans la disposition « standard » de la Gamepad API (0 = bouton du bas, 1 =
// droite… voir controllers/controllerFamily.ts). Les changements sont rangés PAR FAMILLE de manette (« dualsense »,
// « xbox »…) dans les réglages (`padRemap`) : une manette PS5 et une manette Xbox peuvent avoir des touches
// différentes. useGamepad.ts demande l'action d'un bouton avec actionFor ; PadGlyph.tsx dessine dans les légendes
// le bouton qui fait maintenant l'action (remappedGlyph), pour que les légendes disent toujours vrai.

import { useSyncExternalStore } from 'react'
import type { PadRemap } from '@shared/types'
import { t } from '@shared/i18n'
import type { NavAction } from './actions'
import type { PadGlyphName } from '../components/PadGlyph'

/** Rôle d'origine de chaque bouton (ceux qui n'y sont pas ne font rien). */
export const DEFAULT_BUTTON_ACTIONS: Partial<Record<number, NavAction>> = {
  0: 'confirm',
  1: 'back',
  2: 'cover',
  3: 'edit',
  4: 'prevLibrary', // LB / L1 : bibliothèque précédente
  5: 'nextLibrary', // RB / R1 : bibliothèque suivante
  6: 'pagePrev', // LT / L2 : page de gauche du hub (Carnet ← Jeux → Magasin : pages/hubPages.ts)
  7: 'pageNext', // RT / R2 : page de droite du hub
  8: 'details', // View / Share : panneau de détails
  9: 'menu', // Menu ☰ (Start / Options) : le menu sur le côté (gamemenu/), comme l'appui long sur Xbox / PS
  10: 'search', // clic du stick gauche (L3) : Rechercher un jeu
  12: 'up',
  13: 'down',
  14: 'left',
  15: 'right'
}

/** Le bouton central (Xbox / PS / Home) est lu par le processus principal (guideButton.ts) : il ne se change pas ici. */
export const GUIDE_BUTTON = 16

/**
 * Les actions qu'on peut donner à un bouton, avec leur nom pour le joueur (dans l'ordre du menu). Dans le clavier
 * virtuel, certaines changent de sens : Menu = OK, Jaquette = effacer, Modifier = espace, Page de gauche = symboles,
 * Page de droite = majuscule (VirtualKeyboard.tsx).
 */
export const ASSIGNABLE_ACTIONS: { action: NavAction | 'none'; label: string }[] = [
  { action: 'confirm', get label() { return t('Valider') } },
  { action: 'back', get label() { return t('Retour / fermer') } },
  { action: 'up', get label() { return t('Haut') } },
  { action: 'down', get label() { return t('Bas') } },
  { action: 'left', get label() { return t('Gauche') } },
  { action: 'right', get label() { return t('Droite') } },
  { action: 'menu', get label() { return t('Le menu à gauche de l’écran') } },
  { action: 'details', get label() { return t('Fiche du jeu') } },
  { action: 'search', get label() { return t('Rechercher un jeu') } },
  { action: 'cover', get label() { return t('Changer la jaquette') } },
  { action: 'edit', get label() { return t('Réglages du jeu') } },
  { action: 'prevLibrary', get label() { return t('Bibliothèque précédente') } },
  { action: 'nextLibrary', get label() { return t('Bibliothèque suivante') } },
  { action: 'pagePrev', get label() { return t('Page de gauche (Carnet)') } },
  { action: 'pageNext', get label() { return t('Page de droite (Magasin)') } },
  { action: 'zoom', get label() { return t("Vue d'ensemble") } },
  { action: 'settings', get label() { return t('Paramètres') } },
  { action: 'add', get label() { return t('Ajouter un jeu') } },
  { action: 'none', get label() { return t('Rien') } }
]

/** Ces actions doivent toujours rester sur au moins un bouton : sinon on ne pourrait plus rien faire à la manette. */
export const REQUIRED_ACTIONS: NavAction[] = ['confirm', 'back']

/**
 * Anciens noms d'actions, encore dans les réglages de qui avait changé ses touches avant les pages du hub : les
 * gâchettes dézoomaient / rezoomaient (mur de jaquettes). Elles changent maintenant de page.
 */
const LEGACY_ACTIONS: Record<string, NavAction> = { zoomOut: 'pagePrev', zoomIn: 'pageNext' }

let remap: PadRemap = {}
let loaded = false
/** Famille de la dernière manette utilisée (pour les légendes) */
let currentFamily: string | null = null
const listeners = new Set<() => void>()

function notify(): void {
  for (const listener of listeners) listener()
}

/** Charge les touches changées (une seule fois) et suit leurs changements, venus de n'importe quelle fenêtre. */
function load(): void {
  if (loaded || !window.api?.getSettings) return
  loaded = true
  void window.api.getSettings().then((settings) => {
    remap = settings.padRemap ?? {}
    notify()
  })
  window.api.onPadRemapChanged((next) => {
    remap = next ?? {}
    notify()
  })
}

/** L'action d'un bouton d'une manette de cette famille (undefined = le bouton ne fait rien). */
export function actionFor(family: string, index: number): NavAction | undefined {
  load()
  const changed = remap[family]?.[String(index)]
  if (changed === undefined) return DEFAULT_BUTTON_ACTIONS[index]
  if (changed === 'none') return undefined
  return LEGACY_ACTIONS[changed] ?? (changed as NavAction)
}

/** Les touches changées en ce moment (pour le menu « Mes manettes »). */
export function getPadRemap(): PadRemap {
  load()
  return remap
}

/** Note la famille de la manette qu'on vient d'utiliser (les légendes montrent alors SES boutons). */
export function setCurrentFamily(family: string): void {
  if (family === currentFamily) return
  currentFamily = family
  notify()
}

/** Bouton (disposition standard) de chaque icône simple des légendes, et l'inverse. */
const GLYPH_BUTTON: Partial<Record<PadGlyphName, number>> = {
  'face-down': 0, 'face-right': 1, 'face-left': 2, 'face-up': 3,
  lb: 4, rb: 5, lt: 6, rt: 7, view: 8, menu: 9, 'stick-left-click': 10,
  'dpad-up': 12, 'dpad-down': 13, 'dpad-left': 14, 'dpad-right': 15
}
const BUTTON_GLYPH = Object.fromEntries(Object.entries(GLYPH_BUTTON).map(([glyph, index]) => [index, glyph])) as Record<
  number,
  PadGlyphName
>

/**
 * L'icône à dessiner dans une légende. Les légendes sont écrites pour les boutons d'origine (« [bouton du bas]
 * Jouer ») : si le joueur a donné « Valider » à un autre bouton, c'est CE bouton qu'il faut dessiner.
 */
export function remappedGlyph(name: PadGlyphName): PadGlyphName {
  const index = GLYPH_BUTTON[name]
  if (index === undefined || currentFamily === null) return name
  const action = DEFAULT_BUTTON_ACTIONS[index]
  if (!action || actionFor(currentFamily, index) === action) return name
  for (let other = 0; other <= 17; other++) {
    if (other !== GUIDE_BUTTON && BUTTON_GLYPH[other] && actionFor(currentFamily, other) === action) return BUTTON_GLYPH[other]
  }
  return name
}

function subscribe(listener: () => void): () => void {
  load()
  listeners.add(listener)
  return () => listeners.delete(listener)
}

let version = 0
listeners.add(() => version++)

/** Pour un composant React : il se redessine quand les touches ou la manette utilisée changent. */
export function usePadRemapVersion(): number {
  return useSyncExternalStore(subscribe, () => version)
}
