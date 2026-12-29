// Paramètres de l'application, stockés dans userData/settings.json.
// ⚠️ La clé API SteamGridDB est stockée ICI, sur le PC de chacun.
//    Elle n'est jamais écrite dans le dossier du projet, donc jamais commitée.

import type { Settings } from '@shared/types'
import { DEFAULT_SCROLL_SETTINGS } from '@shared/scroll'
import { DEFAULT_LIBRARIES } from '@shared/libraries'
import { SAVE_KEPT_CHOICES, SAVE_POINTS_KEPT } from '@shared/saves'
import { DEFAULT_CLASSIC_BACKGROUND, isClassicBackground } from '@shared/backgrounds'
import { DEFAULT_COLORS, colorsFromOldPalette, isBackgroundColor, isButtonColor } from '@shared/palettes'
import {
  CAROUSEL_PLACES,
  CAROUSEL_STYLES,
  DEFAULT_CAROUSEL_PLACE,
  DEFAULT_CAROUSEL_STYLE,
  DEFAULT_HUB_BACKDROP,
  HUB_BACKDROPS,
  isOneOf
} from '@shared/carousel'
import { DEFAULT_LAYOUT, cleanLayout } from '@shared/gameMenu'
import { DEFAULT_HUB_MENU, cleanHubMenu } from '@shared/hubMenu'
import { DEFAULT_LAUNCH_ANIMATION, LAUNCH_ANIMATIONS } from '@shared/launchAnimations'
import { isLanguage } from '@shared/i18n'
import { readJson, writeJson } from './jsonStore'

const FILE = 'settings.json'

export const DEFAULT_SETTINGS: Settings = {
  language: 'auto', // langue de Gamer Room : celle de Windows au départ (voir main/appLanguage.ts)
  steamGridDbApiKey: '',
  mailUrl: '', // boîte mail du joueur pour « Mes mails » du panneau ('' = demandée au premier appui)
  killShortcut: 'Ctrl+Alt+F4',
  startFullscreen: false,
  trackOutsideApp: true, // compter le temps de jeu même hors de Gamer Room (démarre avec Windows)
  fwsPath: '', // dossier de Flawless Widescreen : '' = recherche automatique
  savesAuto: true, // une copie des sauvegardes à la fin de chaque partie (main/saves/)
  savesKept: SAVE_POINTS_KEPT, // copies gardées par jeu
  gameFolders: [], // dossiers de jeux choisis à la main (en plus des dossiers habituels comme D:\Games)
  guideButton: true, // bouton Guide / PS : ouvrir Gamer Room, appui long en jeu = menu sur le côté
  guideButtonPriority: true, // ce bouton n'ouvre plus la Xbox Game Bar ni Steam tant que Gamer Room tourne
  gyroKeyboard: true, // clavier virtuel : viser les touches avec le gyroscope d'une manette PlayStation
  gyroSensitivity: 5, // sensibilité de ce gyroscope (1 à 9)
  padRemap: {}, // touches changées dans le menu « Mes manettes » (aucune au départ)
  libraries: DEFAULT_LIBRARIES, // onglets au-dessus de l'étagère (voir shared/libraries.ts)
  ...DEFAULT_COLORS, // couleur des boutons (« Normal ») et du fond animé (« Couleurs du jeu ») : shared/palettes.ts
  backgroundMotion: 'normal', // lampe à lave : 'normal', 'slow' (ralenti) ou 'still' (fixe)
  clips: false, // clips des 30 dernières secondes : coupé tant que le joueur ne l'allume pas (menu en jeu, Paramètres)
  homeStyle: 'classic', // style du hub : 'classic' (DA d'origine), 'console', 'cinema' ou 'pop' (DA de test)
  homeAmbience: true, // DA « Cinéma » : nappe d'ambiance très douce sur l'accueil
  classicBackground: DEFAULT_CLASSIC_BACKGROUND, // fond animé de la DA principale (liste : shared/backgrounds.ts)
  carouselStyle: DEFAULT_CAROUSEL_STYLE, // DA principale : carrousel en 3D ou à plat (shared/carousel.ts)
  carouselPlace: DEFAULT_CAROUSEL_PLACE, // DA principale : place du carrousel (au milieu, en grand, au départ)
  hubBackdrop: DEFAULT_HUB_BACKDROP, // DA principale : fond derrière le carrousel (le fond animé, au départ)
  gameMenu: 'volet', // DA principale : menu en jeu « Le volet » ('volet') ou « Un seul trait » ('trait')
  gameMenuLayout: DEFAULT_LAYOUT, // ce que le joueur a mis dedans (« Personnaliser », shared/gameMenu.ts)
  hubMenu: DEFAULT_HUB_MENU, // DA principale : les lignes du menu sous le hub, dans l'ordre (shared/hubMenu.ts)
  launchAnimation: DEFAULT_LAUNCH_ANIMATION, // DA principale : animation de lancement (shared/launchAnimations.ts)
  consoleBackground: 'gradient', // fond de la « Nouvelle DA » : 'gradient' ou 'dark'
  cinemaBackground: 'poster', // fond de la DA « Cinéma » : 'poster', 'blurred' ou 'dark'
  popBackground: 'dark', // fond de la DA « Pop » : 'dark', 'light' (blanc), 'color' ou 'gradient'
  firstRunDone: false, // premier démarrage (renderer firstRun/) pas encore fait
  firstRunStep: '', // l'étape où il en était ('' = le début)
  trailerVolume: 40, // bandes-annonces de la fiche d'un jeu : son dès le départ, assez bas (0 = coupé)
  showTrailers: true, // bande-annonce en fond dans la fiche d'un jeu (interrupteur « Bande-annonce » de la fiche)
  ...DEFAULT_SCROLL_SETTINGS // molette, glisser, manette (voir shared/scroll.ts)
}

let cache: Settings | null = null

export function getSettings(): Settings {
  if (!cache) {
    const stored = readJson<Partial<Settings> & { filmGrain?: unknown; classicOverlayLayout?: unknown; classicWindowForm?: unknown }>(FILE, {})
    // Gamer Room déjà utilisée sur ce PC ? (regardé AVANT d'oublier quoi que ce soit dans le fichier)
    const usedBefore = Object.keys(stored).length > 0
    // (l'ancienne case « Grain », retirée : on l'oublie, elle disparaît du fichier au prochain enregistrement)
    delete stored.filmGrain
    // (pareil pour les deux anciens menus en jeu, remplacés par « Le volet » et « Un seul trait »)
    delete stored.classicOverlayLayout
    // (et pour la forme des fenêtres : elles prennent toutes l'écran, comme les pages)
    delete stored.classicWindowForm
    cache = { ...DEFAULT_SETTINGS, ...stored }
    // Un settings.json d'AVANT le premier démarrage (Gamer Room déjà utilisée) : on ne le montre pas tout seul
    // (il se revoit dans Paramètres › Appli)
    if (usedBefore && stored.firstRunDone === undefined) cache.firstRunDone = true
    // Une langue inconnue (retirée un jour, faute de frappe) : celle de Windows
    if (!isLanguage(cache.language)) cache.language = 'auto'
    // Un settings.json d'AVANT les deux couleurs séparées (une seule palette) : ses boutons prennent la teinte de sa
    // palette, son fond suit le jeu, comme avant. L'ancien réglage reste dans le fichier, tel quel.
    if (usedBefore && stored.buttonColor === undefined) cache.buttonColor = colorsFromOldPalette(stored.palette).buttonColor
    // (une couleur inconnue : celle du départ)
    if (!isButtonColor(cache.buttonColor)) cache.buttonColor = DEFAULT_COLORS.buttonColor
    if (!isBackgroundColor(cache.backgroundColor)) cache.backgroundColor = DEFAULT_COLORS.backgroundColor
    // Un fond animé inconnu (fond retiré un jour, faute de frappe) : on prend celui du départ, sinon aucune carte
    // ne serait choisie dans Paramètres › Allure
    if (!isClassicBackground(cache.classicBackground)) cache.classicBackground = DEFAULT_CLASSIC_BACKGROUND
    // (pareil pour le carrousel et son fond : une valeur inconnue = celle du départ)
    if (!isOneOf(CAROUSEL_STYLES, cache.carouselStyle)) cache.carouselStyle = DEFAULT_CAROUSEL_STYLE
    if (!isOneOf(CAROUSEL_PLACES, cache.carouselPlace)) cache.carouselPlace = DEFAULT_CAROUSEL_PLACE
    if (!isOneOf(HUB_BACKDROPS, cache.hubBackdrop)) cache.hubBackdrop = DEFAULT_HUB_BACKDROP
    // (même chose pour son menu en jeu)
    if (cache.gameMenu !== 'volet' && cache.gameMenu !== 'trait') cache.gameMenu = 'volet'
    // (le menu rangé par une autre version de Gamer Room : seulement ce qu'on connaît, « Quitter » toujours là)
    cache.gameMenuLayout = cleanLayout(cache.gameMenuLayout)
    cache.hubMenu = cleanHubMenu(cache.hubMenu)
    if (!isOneOf(LAUNCH_ANIMATIONS, cache.launchAnimation)) cache.launchAnimation = DEFAULT_LAUNCH_ANIMATION
    // (un nombre de copies gardées inconnu : celui du départ)
    if (!(SAVE_KEPT_CHOICES as readonly number[]).includes(cache.savesKept)) cache.savesKept = SAVE_POINTS_KEPT
  }
  return cache
}

export function saveSettings(patch: Partial<Settings>): Settings {
  cache = { ...getSettings(), ...patch }
  writeJson(FILE, cache)
  return cache
}
