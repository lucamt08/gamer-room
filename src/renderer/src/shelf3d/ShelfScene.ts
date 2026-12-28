// L'étagère en 3D, dessinée par la carte graphique (WebGL, avec la bibliothèque three.js).
//
// Avant, chaque boîte était faite de <div> en 3D CSS : le processeur devait recalculer ~500 éléments
// à chaque image, et l'appli ramait sur les grands écrans rapides (174 Hz). Ici, tout est envoyé à la
// carte graphique : le processeur ne fait plus que quelques calculs de position par image.
//
// Chaque jeu est une CARTE : une plaque aux coins arrondis, avec la jaquette posée dessus (dessinée par textures.ts) :
//  - le jeu sélectionné au centre, de face et agrandi ; les autres de chaque côté, tournés vers le centre,
//  - la carte du centre flotte, un éclat de brillance la balaie, elle pivote pour suivre la souris,
//  - la carte choisie a une lueur courte de la couleur de sa jaquette et un trait clair (cardAura.ts) ; les autres sont
//    un peu plus sombres, sans bord ni reflet : une jaquette garde ses vraies couleurs, quel que soit le fond,
//  - des ombres douces, teintées par la palette (pas de sol : l'étagère flotte dans la lampe à lave, voir lava/).
//
// La carte du centre flotte au rythme de la lave (son horloge, voir lava/lavaLink.ts), les autres ondulent à peine.
// (Jusqu'au 22/12/2026, le fond éclairait les cartes : bord, reflet, brume et grande lueur derrière la carte du centre.
// Retiré : avec une image du jeu en fond, toutes les jaquettes se teintaient, d'un côté seulement.)
// (Des gouttes de lave qui passaient DEVANT les cartes ont été essayées puis retirées : Isaac n'en a pas voulu.)
// (Dans le code, une carte s'appelle encore souvent « boîte » : c'était des boîtes de jeu avant.)
//
// Unités : 1 unité 3D = 1 pixel d'écran (sur le plan de l'écran), comme le CSS d'avant.
// Repère : x vers la droite, y vers le HAUT (inverse du CSS), z vers nous. L'origine est le point de fuite.

import {
  Group,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
  type Texture
} from 'three'
import type { Downloads } from '@shared/downloads'
import type { Game } from '@shared/types'
import { language } from '@shared/i18n'
import { cubicBezier, EASE_IN_OUT, EASE_OUT, Tween } from './tween'
import { LAUNCH_COVER_WIDTH, LAUNCH_OFFSET, STAGE_LIFT, STAGE_OFFSET, STAGE_SCALE } from '../launchLayout'
import { centerFlatPose, freePose, HALF_DEPTH, isFreePlace, PERSPECTIVE, TODAY_PLACEMENT, type CardPose, type Placement } from './carouselLayout'
import { layoutPlace, type Box } from './pile'
import { lavaClockRunning, lavaLink } from '../lava/lavaLink'
import { CardAuras, setAuraColor, type CardAura } from './cardAura'
import { DownloadFill } from './downloadFill'
import { stageCard, undress, type CardPhoto, type CardSpot, type ShelfView } from '../film/box'
import { P } from '../film/engine'
import { tick } from '../film/run'
import {
  CARD_RADIUS,
  coverUrl,
  createFrontCanvas,
  createShadowTexture,
  drawFront,
  isNewGame,
  toTexture,
  type Rgb
} from './textures'

/** Agrandissement de la boîte du centre (comme --focus-scale dans styles.css). */
export const FOCUS_SCALE = 1.36
/** Agrandissement de la carte du jeu dans l'avant-lancement (carrousel du milieu). */
const STAGE_CARD_SCALE = 1.32 * STAGE_SCALE
/** Au-delà de cette distance du centre, les boîtes ne sont pas dessinées. */
const MAX_VISIBLE_DISTANCE = 16
/** Au repos, une image toutes les 33 ms (30 images/s) : assez pour le flottement et l'éclat, lents. */
const IDLE_FRAME_MS = 1000 / 30
/** Boîtes à redessiner petit à petit (nouvelle langue) : au plus ce temps par image (ms). */
const REDRAW_BUDGET_MS = 4
/** Inclinaison maximale (en degrés) quand la souris est au bord de la boîte du centre. */
const MAX_TILT_LEFT_RIGHT = 24
const MAX_TILT_UP_DOWN = 14
/** Place autour des boîtes pour le flou des ombres (px). */
const SHADOW_MARGIN = 150
/** Pause entre deux cartes préparées en arrière-plan (ms) : la carte graphique n'en reçoit qu'une à la fois. */
const PREPARE_GAP_MS = 40
/**
 * Fenêtre qui change de taille : cartes redessinées en premier, au plus (celles qu'on voit, les plus proches du jeu
 * choisi d'abord). Les autres attendent que la taille ne bouge plus (REFRESH_AFTER_MS), puis une à la fois.
 */
const REFRESH_NOW = 16
const REFRESH_AFTER_MS = 1200
/** La carte dont on donne la distance au jeu choisi (cardMark) : la 6e, assez loin pour bien mesurer l'écart. */
const REACH_CARDS = 6

/**
 * Voile sombre des cartes qui ne sont pas choisies : elles se mettent un peu en retrait, sans perdre leurs couleurs.
 * `first` : la carte juste à côté du jeu choisi ; `step` : un peu plus à chaque carte ; `last` : jamais plus sombre.
 * Carrousel du milieu en 3D : les cartes s'empilent, celles du fond s'assombrissent davantage. Autres dispositions
 * (carouselLayout.ts) : elles sont côte à côte, toutes doivent rester lisibles.
 */
const VEIL_STACKED = { first: 0.24, step: 0.024, last: 0.34 }
const VEIL_IN_LINE = { first: 0.195, step: 0.0135, last: 0.22 }
/** Une carte survolée à la souris perd presque tout son voile. */
const VEIL_HOVERED = 0.017
/** Force de l'éclat de brillance et du reflet de la souris, sur la jaquette choisie. */
const SHINE = 0.47
/** Flottement de la carte du centre (px) et légère ondulation des autres, au rythme de la lave. */
const FLOAT_HEIGHT = 7
const FLOAT_DRIFT = 3
const FLOAT_WAVE = 2
/** Vitesse du flottement, par seconde de lave (la lave compte 0,5 s par seconde en normal, 0,2 en « Ralenti »). */
const FLOAT_RATE = 2.6
/** Sans lave qui bouge (fond « Fixe ») : l'horloge du flottement avance toute seule, à la vitesse d'une lave normale. */
const OWN_CLOCK_SPEED = 0.5
const DEG = Math.PI / 180

/**
 * MUR DE JAQUETTES (« vue d'ensemble », LT à la manette) : les mêmes boîtes quittent le carrousel et se rangent
 * en grille, de face, plus petites, pour voir beaucoup de jeux d'un coup. Le passage de l'un à l'autre est animé
 * (`zoom` : 0 = carrousel, 1 = mur). Dans le mur, l'ordre peut être différent (A → Z, voir `setGridOrder`).
 */
/** Taille d'une boîte dans le mur (par rapport au carrousel). */
const GRID_SCALE = 0.5
/** Écart entre deux boîtes du mur (en largeurs de boîte du carrousel). */
const GRID_GAP = 0.14
/** Agrandissement de la boîte choisie dans le mur. */
const GRID_FOCUS_SCALE = 1.14
/** Place laissée à droite du mur pour la colonne des lettres (px, voir GridLetters.tsx). */
const GRID_RAIL_SPACE = 64
/** Durée du passage carrousel ↔ mur (ms). */
const ZOOM_MS = 520

/**
 * Défilement, en deux étages :
 *  1. un « guide » avance en ligne droite vers le jeu sélectionné, À LA VITESSE où arrivent les crans
 *     (flèche maintenue, manette, molette : on mesure leur rythme). Le réglage « Vitesse de défilement »
 *     change donc vraiment la vitesse à l'écran, et l'étagère ne prend jamais de retard ;
 *  2. un « ressort » suit ce guide en douceur : pas d'à-coup quand on accélère ou ralentit, et un léger
 *     dépassement à l'arrêt (amortissement < 1), qui donne la sensation de « cran ».
 */
const GLIDE_MIN_SPEED = 6 // jeux par seconde, pour un cran isolé
const GLIDE_RATE_MARGIN = 1.08 // le guide va un peu plus vite que les crans : il ne se laisse pas distancer
const STEP_PAUSE_MS = 350 // au-delà, on considère que les crans ne s'enchaînent plus
const SPRING_SPEED = 18 // raideur du ressort (plus grand = suit le guide de plus près)
const SPRING_DAMPING = 0.75 // amortissement (1 = pas de rebond)
/**
 * Raideur maximale du ressort. Le ressort est calculé par petits pas de 2 ms : si raideur × pas dépasse ~2, chaque
 * pas amplifie l'erreur au lieu de la réduire, et en une fraction de seconde la position devient un nombre invalide
 * (plus aucune boîte affichée). 250 × 0,002 = 0,5 : largement stable, et bien plus raide que ce qu'il faut en pratique.
 */
const MAX_SPRING_SPEED = 250
/** Pendant un glisser à la souris : ressort plus raide et sans rebond, l'étagère colle au curseur. */
const DRAG_SPRING_SPEED = 32
const DRAG_SPRING_DAMPING = 1

// Courbes d'animation (les mêmes que dans l'ancien CSS)
const SMOOTH = cubicBezier(0.22, 1, 0.36, 1) // agrandissement, survol, apparition
const SNAP = cubicBezier(0.3, 1.6, 0.5, 1) // petit « pop » de la boîte qui arrive au centre
const TILT_BACK = cubicBezier(0.23, 1.3, 0.32, 1) // retour de l'inclinaison quand la souris s'en va
// Retour des cartes après un lancement (hub rouvert pendant la partie, fin de partie) : UN seul mouvement par carte,
// rapide au départ puis qui ralentit jusqu'à sa place, les plus proches du centre d'abord. (Avant : deux courbes
// empilées, les cartes restaient immobiles puis traversaient l'écran d'un coup : ça paraissait saccadé.)
// « Reprendre le jeu » joue exactement la même animation, à l'envers (« miroir », voir setLaunching).
const RETURN_EASE = cubicBezier(0.2, 0.9, 0.3, 1)
/** Durée du trajet d'une carte qui revient (ms). */
const RETURN_CARD_MS = 750
/** Décalage entre deux cartes voisines (ms) : la vague part du centre. */
const RETURN_STAGGER_MS = 45
/** Au-delà de ce rang, les cartes partent en même temps (sinon la vague durerait trop sur une grande bibliothèque). */
const RETURN_STAGGER_MAX = 8
const RETURN_MS = RETURN_CARD_MS + RETURN_STAGGER_MS * RETURN_STAGGER_MAX
const LINEAR = (t: number): number => t
/**
 * Ressort amorti « juste ce qu'il faut » (sans rebond), comme les animations d'Apple : part de l'ARRÊT (vitesse
 * nulle), prend vite de l'élan, puis se pose tout doucement. Pour ce qui part d'une place visible ET s'arrête à une
 * place visible (la carte du jeu qui se décale, les cartes qui se replient). `stiffness` : plus grand = plus vif.
 */
function settleEase(stiffness: number): (t: number) => number {
  const end = 1 - (1 + stiffness) * Math.exp(-stiffness)
  return (t) => (t >= 1 ? 1 : t <= 0 ? 0 : (1 - (1 + stiffness * t) * Math.exp(-stiffness * t)) / end)
}
const SETTLE = settleEase(7)
/**
 * Départ d'une carte qui SORT de l'écran : elle part de l'arrêt et accélère, et le plus rapide se fait une fois sortie.
 * (C'est le retour des cartes joué à l'envers : au retour, le plus rapide se fait aussi hors de l'écran, d'où sa
 * douceur. L'ancien départ partait tout de suite à pleine vitesse : les cartes disparaissaient d'une image à l'autre.)
 */
const LEAVE_EASE = (t: number): number => Math.pow(Math.max(0, Math.min(1, t)), 2.2)

/**
 * Une « vague » de cartes (repli des étages, avant-lancement) : chaque carte va de SA valeur du moment (`from`)
 * vers la cible, en UN seul mouvement qui ralentit en arrivant, avec un petit retard selon sa distance au centre (la
 * vague part du centre). Comme pour le retour des cartes après une partie (RETURN_EASE) : deux courbes empilées, ou
 * un rebond par carte, faisaient « trembler » l'étagère qui se reconstruit. Et repartir de la valeur du moment évite
 * tout saut quand on change d'avis en plein mouvement (remonter avant la fin du repli).
 */
interface Wave {
  target: number
  start: number
  /** Durée du trajet d'une carte (ms). */
  cardMs: number
  /** Retard d'une carte à la suivante (ms) ; au-delà de `maxRank` places, même retard. */
  staggerMs: number
  maxRank: number
  ease: (t: number) => number
  /** La carte du jeu choisi a sa propre durée et sa propre courbe (elle se pose, les autres s'en vont). */
  selMs?: number
  selEase?: (t: number) => number
  /** Attente avant que la vague parte (ms), pour TOUTES les cartes (voir STAGE_OUT_HOLD). */
  delayMs?: number
}
/** `sel` : c'est la carte du jeu choisi (pas de retard, et sa courbe à elle si la vague en a une). */
function waveValue(wave: Wave, from: number, now: number, dist: number, sel = false): number {
  const ms = sel && wave.selMs ? wave.selMs : wave.cardMs
  const ease = sel && wave.selEase ? wave.selEase : wave.ease
  const elapsed = now - wave.start - (wave.delayMs ?? 0) - (sel ? 0 : Math.min(dist, wave.maxRank) * wave.staggerMs)
  return from + (wave.target - from) * ease(Math.max(0, Math.min(1, elapsed / ms)))
}
function waveDone(wave: Wave, now: number): boolean {
  return now - wave.start >= (wave.delayMs ?? 0) + Math.max(wave.cardMs + wave.maxRank * wave.staggerMs, wave.selMs ?? 0)
}

// Menu sous le carrousel (setDimmed) : le carrousel se replie en une petite PILE de jaquettes, en haut à gauche (pile.ts).
// Pendant qu'il y va, les cartes se rassemblent derrière celle du jeu choisi, l'une après l'autre en partant d'elle ; au
// retour, elles se redéploient en glissant jusqu'à leur place (sans rebond). Le repli part de l'arrêt en douceur
// (SETTLE) : avec SMOOTH, qui démarre à pleine vitesse, les premières cartes « sautaient » derrière celle du centre
// (16/12/2026). Le dépli aussi : les cartes repliées sont à l'écran, et avec RETURN_EASE (fait pour des cartes qui
// reviennent de HORS de l'écran) elles repartaient d'un coup à pleine vitesse (19/12/2026).
const FOLD_IN = { cardMs: 720, staggerMs: 50, maxRank: 4, ease: SETTLE }
const FOLD_OUT = { cardMs: 800, staggerMs: 40, maxRank: 6, ease: SETTLE }
/**
 * Dans la pile, les deux jeux d'après dépassent à droite de la carte choisie : de `PILE_STEP` hauteurs de carte par rang,
 * un peu plus petits (`PILE_SHRINK`) et de plus en plus pâles (`PILE_FADE` : aux rangs 0, 1, 2, et 3 pour tous les
 * autres, effacés). Chacun est un peu derrière le précédent (`PILE_DEPTH`, en pixels).
 */
const PILE_STEP = 0.305
const PILE_SHRINK = 0.067
const PILE_FADE = [1, 0.4, 0.25, 0]
const PILE_DEPTH = 14
/** Opacité dans la pile, à l'écart `offset` de la carte choisie (avec virgule ; négatif : un jeu d'avant, effacé). */
function pileFade(offset: number): number {
  if (offset < 0) return Math.max(0, 1 + offset)
  const n = Math.min(Math.floor(offset), PILE_FADE.length - 2)
  return PILE_FADE[n] + (PILE_FADE[n + 1] - PILE_FADE[n]) * Math.min(1, offset - n)
}
/** La carte du centre « respire » pendant le mouvement (grandit un peu à mi-chemin). */
const FOLD_BUMP = 0.05

// Avant-lancement (setStaged, A sur le carrousel) : la carte du jeu se décale à gauche (sa place : launchLayout.ts),
// grandit un peu et se tourne vers les infos ; les autres s'écartent de chaque côté, s'enfoncent et sortent de l'écran.
// Départ : les autres partent de l'arrêt et accélèrent (LEAVE_EASE), la carte du jeu se pose comme un ressort
// (SETTLE). Retour : les autres reviennent comme après une partie (RETURN_EASE : le plus rapide hors de l'écran),
// la carte du jeu repart de l'arrêt (SETTLE). Règle : rien ne démarre à pleine vitesse depuis une place visible.
// (Départ assez court pour que les cartes de droite soient sorties de l'écran AVANT l'arrivée des infos, ~0,4 s :
// un titre long va jusqu'au bord droit, il ne doit jamais se poser sur une carte encore en train de partir.)
const STAGE_IN = { cardMs: 540, staggerMs: 28, maxRank: 6, ease: LEAVE_EASE, selMs: 900, selEase: SETTLE, delayMs: 0 }
const STAGE_OUT = { cardMs: 720, staggerMs: 38, maxRank: 6, ease: RETURN_EASE, selMs: 820, selEase: SETTLE, delayMs: 0 }
/**
 * Retour (B) depuis l'avant-lancement posé : l'étagère attend un court instant que les infos du jeu soient parties
 * (elles s'effacent dès l'appui, launchStage.css). Sans ça, la boîte repartait vers le centre SOUS leur titre encore
 * affiché, et les autres cartes revenaient sous le texte (16/12/2026 : « les informations écrites s'affichent pendant
 * l'animation en superposition »). Pas d'attente si on change d'avis en plein mouvement : la boîte s'arrêterait net.
 */
const STAGE_OUT_HOLD = 90
/** La carte du jeu se tourne un peu vers ses infos (on voit la tranche de la boîte). */
const STAGE_TURN = 11 * DEG
/** Les autres cartes : descente (px), recul (px), et rotation en plus en s'en allant. */
const STAGE_SINK = 26
const STAGE_BACK = 90
const STAGE_SIDE_TURN = 14 * DEG

/** Un rectangle en pixels (x, y = coin en haut à gauche). */
export interface PlainRect {
  x: number
  y: number
  width: number
  height: number
}

/** Photo de la carte du centre (snapshotSelected) : places en pixels CSS du canvas. */
export interface ShelfShot {
  canvas: HTMLCanvasElement
  /** Ce que couvre la photo. */
  crop: PlainRect
  /** La carte (sa face, inclinaison comprise). */
  card: PlainRect
  /** Les 4 coins de sa face (en haut à gauche, en haut à droite, en bas à droite, en bas à gauche). */
  quad: [[number, number], [number, number], [number, number], [number, number]]
  gameId: string
}

/** Le rectangle qui contient des points. */
function boxOf(points: Array<[number, number]>): PlainRect {
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

/** Photo à chaque image (setLiveSnapshot). */
export interface LiveShot {
  sheen: boolean
  measure: () => { clip: PlainRect | null; edge: number }
  sink: (shot: ShelfShot) => void
}

/** Une boîte de l'étagère et tout ce qui l'anime. */
interface Item {
  game: Game
  /** Ce qui change l'apparence (jaquette, installé…) : si ça change, on redessine. */
  signature: string
  img: HTMLImageElement | null
  // Groupes imbriqués, de l'extérieur vers l'intérieur (comme les <div> d'avant) :
  root: Group // place dans le carrousel (décalage, profondeur, rotation)
  wrap: Group // agrandissement depuis le sol + apparition
  float: Group // flottement, soulèvement au survol
  snap: Group // petit « pop » (agrandissement autour du centre de la boîte)
  box: Group // inclinaison qui suit la souris
  mesh: Mesh
  frontCanvas: HTMLCanvasElement
  frontTexture: Texture
  frontMaterial: MeshBasicMaterial
  shadow: Mesh // ombre d'une carte qui n'est pas choisie
  aura: CardAura // ombre, lueur et trait clair de la carte choisie (cardAura.ts)
  fill: DownloadFill | null // en train de s'installer : ses couleurs reviennent de bas en haut (downloadFill.ts)
  // Valeurs animées (la place dans l'étagère, elle, vient de la position du ressort)
  /** Survol à la souris (0 = non, 1 = oui) : la boîte se soulève et s'éclaircit. */
  hover: Tween
  /** Mur de jaquettes : 1 = c'est la boîte choisie (un peu plus grande, avec sa lueur). */
  focus: Tween
  /** Moment où la boîte est arrivée au centre (pour le pop, le flottement et l'éclat). */
  selectedAt: number
  /** Début de l'animation d'apparition (au lancement de l'appli). */
  enterAt: number
  /** Repli des étages et avant-lancement : valeur de la carte au début de la vague en cours (voir Wave). */
  foldFrom: number
  stageFrom: number
}

/** Place de la carte du jeu choisi (voir ShelfScene.cardMark). */
export interface CardMark {
  x: number
  y: number
  width: number
  height: number
  reach: number
}

export class ShelfScene {
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera()
  private shelf = new Group()
  private items: Item[] = []
  /**
   * Boîtes « rangées de côté » : les jeux d'une autre bibliothèque (voir shared/libraries.ts), retirés de l'étagère
   * mais gardés prêts. Fabriquer une boîte coûte cher (dessins, jaquette, envoi à la carte graphique) : en refaire
   * des centaines à chaque changement de bibliothèque figeait l'appli. Préparées à l'avance par `prepare`.
   */
  private parked = new Map<string, Item>()
  /** Jeux dont il faut préparer la boîte à l'avance, quand l'appli n'a rien à faire (voir `prepare`). */
  private toPrepare: Game[] = []
  private preparing = false
  /** Cartes dessinées pour l'ancienne taille de la fenêtre (à peine différentes), à refaire tranquillement : voir refreshFronts. */
  private staleFronts = new Set<Item>()
  private refreshTimer = 0
  private refreshRun = 0
  /** La scène a été jetée (dispose) : plus rien à préparer. */
  private disposed = false
  private selected = 0
  /** Position actuelle de l'étagère (numéro de jeu, avec virgule pendant le mouvement) et sa vitesse. */
  private position = 0
  private velocity = 0
  /** Le guide que suit le ressort (voir plus haut), et le rythme mesuré des crans (jeux par seconde). */
  private glide = 0
  private stepRate = 0
  private lastStepAt = 0
  /** Glisser à la souris en cours : décalage en fraction de jeu (l'étagère suit le curseur). */
  private dragOffset = 0
  private dragging = false
  private lastFrame = 0
  /** Les programmes de la carte graphique se préparent (1er affichage, voir setGames). */
  private compiling = false
  private hovered = -1
  private hoverEnabled = false
  private pressed = new Tween(1, 100)
  private tiltX = new Tween(0, 800, TILT_BACK)
  private tiltY = new Tween(0, 800, TILT_BACK)
  private glareOpacity = new Tween(0, 400)
  private tilting = false
  private glare = new Vector2(0.3, 0.15)
  private overlay: Mesh<PlaneGeometry, ShaderMaterial>
  private raycaster = new Raycaster()
  private frame = 0
  private firstGames = true
  /** Mode sélection (suppression en masse, voir App.tsx) : jeux cochés. null = mode normal (pas de cases). */
  private checked: Set<string> | null = null
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // Mur de jaquettes (voir GRID_SCALE plus haut)
  /** 0 = carrousel, 1 = mur, entre les deux pendant le passage. */
  private zoom = new Tween(0, ZOOM_MS, SMOOTH)
  /** Lancement d'un jeu : 0 = étagère normale, 1 = les autres cartes sont parties, celle du jeu est sur la gauche (setLaunching). */
  private launch = new Tween(0, 1000, SMOOTH)
  private launchMove = { dx: 0, dy: 0, scale: 1 }
  /** La carte du centre est cachée (elle s'envole, voir setSelectedHidden). */
  private selectedHidden = false
  /**
   * La carte du centre est passée dans la fiche du jeu (components/coverHandoff.ts) : elle n'est plus dessinée, mais
   * sa place est toujours calculée (sa photo vole jusqu'à la fiche, puis en revient en suivant sa vraie place).
   */
  private handoffHidden = false
  /** Quand elle est revenue : l'éclat attend son prochain passage, le reflet de la souris revient en fondu. */
  private shownAt = -Infinity
  /** Rendu d'une photo (snapshotSelected) : seule la carte du centre est dessinée ; `sheen` : avec son éclat. */
  private solo: { sheen: boolean } | null = null
  /** Photo de la carte du centre à CHAQUE image (pendant son passage dans la fiche du jeu), voir setLiveSnapshot. */
  private liveShot: LiveShot | null = null
  /** La toile de ces photos (gardée d'une image à l'autre : pas une nouvelle à chaque image). */
  private shotCanvas: HTMLCanvasElement | null = null
  private gridOn = false
  /** Place de chaque jeu dans le mur : slotOf[numéro du jeu] = numéro de sa case (0 = en haut à gauche). */
  private slotOf: number[] = []
  /** Rangée affichée en haut du mur (avec virgule pendant le défilement). */
  private gridScroll = 0

  // Tailles (px), recalculées quand la fenêtre change
  private width = 1
  private height = 1
  private boxW = 200
  private boxH = 300
  private boxD = 28
  private stageH = 400
  /** Place au-dessus de la zone des cartes, en haut du canvas (voir TOP_ROOM dans Shelf.tsx). */
  private topRoom = 0
  /** Hauteur du point de fuite de la caméra (px, depuis le haut du canvas). */
  private vy = 0
  private floorY = 0
  /**
   * Style et place du carrousel (Paramètres → Apparence, voir carouselLayout.ts). Au milieu, en grand, en 3D : le
   * carrousel du début. Les autres places : canvas plein écran (`free`), haut de la place libre à `freeTopInset` px,
   * carte du jeu choisi haute de `freeCard` px.
   */
  private placement: Placement = TODAY_PLACEMENT
  private free = false
  private freeTopInset = 0
  private freeCard = 0
  private frontGeometry = new PlaneGeometry(1, 1)
  private shadowGeometry = new PlaneGeometry(1, 1)
  private shadowTexture: Texture | null = null
  /** Couleur des ombres (r, g, b de 0 à 255) : une teinte très sombre de la palette, plus du noir pur. */
  private shadowRgb: Rgb = [20, 4, 8]

  /** Ombre, lueur et trait clair de la carte choisie. */
  private auras = new CardAuras()

  /** Horloge du flottement : celle de la lave quand elle bouge, sinon la sienne (sans saut quand on passe de l'une à l'autre). */
  private floatClock = 0
  private clockOffset = 0
  private onLavaClock = false
  /** Carrousel remonté en haut de l'écran (étages du hub, voir setDimmed). */
  private dimmed = false
  /** Repli des cartes (0 = déployées, 1 = repliées) : une vague, chaque carte a son retard (voir Wave). */
  private foldWave: Wave = { target: 0, start: -Infinity, ...FOLD_OUT }
  /** Avant-lancement (0 = étagère normale, 1 = carte du jeu à gauche, les autres parties), même principe. */
  private stageWave: Wave = { target: 0, start: -Infinity, ...STAGE_IN }
  /** Trajet de la carte du jeu vers sa place de l'avant-lancement, et cette place à l'écran (voir setStaged). */
  private stageMove = { dx: 0, dy: 0 }
  /** Agrandissement de la carte du jeu dans l'avant-lancement (dans une petite place, elle grandit beaucoup plus). */
  private stageGrow = STAGE_CARD_SCALE / FOCUS_SCALE
  private stageRect: { left: number; top: number; width: number; height: number } | null = null
  /** Où en est la carte du jeu dans l'avant-lancement (0 à 1), à l'image en cours. */
  private stageSel = 0

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true, // fond transparent : on voit le dégradé de la page derrière
      powerPreference: 'high-performance'
    })
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.autoClear = false
    this.scene.add(this.shelf)

    // Éclat de brillance + reflet lumineux qui suit la souris, posés sur la jaquette du centre
    this.overlay = new Mesh(
      new PlaneGeometry(1, 1),
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uSize: { value: new Vector2(1, 1) },
          uSheen: { value: 0 },
          uSheenAlpha: { value: 0 },
          uGlare: { value: new Vector2(0.3, 0.15) },
          uGlareAlpha: { value: 0 },
          uRadius: { value: CARD_RADIUS }
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec2 uSize;
          uniform float uSheen;
          uniform float uSheenAlpha;
          uniform vec2 uGlare;
          uniform float uGlareAlpha;
          uniform float uRadius;
          varying vec2 vUv;
          void main() {
            // Position en pixels, depuis le coin en haut à gauche (comme en CSS)
            vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uSize;
            // Éclat : bande blanche inclinée (105°) qui traverse la jaquette
            vec2 dir = vec2(sin(radians(105.0)), -cos(radians(105.0)));
            float len = abs(2.0 * uSize.x * dir.x) + abs(2.0 * uSize.y * dir.y);
            float t = dot(p - uSize * 0.5 - vec2(uSheen * 2.0 * uSize.x, 0.0), dir) / len + 0.5;
            float sheen = 0.32 * max(0.0, 1.0 - abs(t - 0.5) / 0.08) * uSheenAlpha;
            // Reflet : tache lumineuse ronde autour de la souris
            vec2 g = uGlare * uSize;
            float radius = length(max(g, uSize - g));
            float d = length(p - g) / radius;
            float glare = d < 0.3 ? mix(0.5, 0.08, d / 0.3) : mix(0.08, 0.0, clamp((d - 0.3) / 0.3, 0.0, 1.0));
            // Rien hors de la carte (coins arrondis)
            vec2 q = abs(p - uSize * 0.5) - uSize * 0.5 + uRadius;
            float inside = 1.0 - smoothstep(-0.75, 0.75, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius);
            gl_FragColor = vec4(1.0, 1.0, 1.0, clamp(sheen + glare * 0.55 * uGlareAlpha, 0.0, 1.0) * inside);
          }`
      })
    )
    this.overlay.renderOrder = 10

    this.ensureLoop()
  }

  // ---------------------------------------------------------------------------
  // Boucle de dessin (économe)
  // ---------------------------------------------------------------------------
  //
  // Avant, l'étagère était redessinée à chaque rafraîchissement de l'écran (175 fois par seconde sur un
  // écran 174 Hz), même quand rien ne bougeait : ~25 % d'un cœur + la carte graphique, au repos.
  // Maintenant :
  //  - quelque chose bouge (défilement, souris, sélection, apparition…) : à chaque image, comme avant ;
  //  - au repos, seuls le flottement et l'éclat de la boîte du centre bougent, lentement : 30 images/s ;
  //  - hub pas au premier plan (derrière un jeu, autre fenêtre devant) : plus rien, dès que tout est arrêté.

  /** La boucle tourne-t-elle (une image est-elle demandée) ? */
  private running = false
  /** Le hub est-il au premier plan ? (voir setActive) */
  private active = true
  /** Jusqu'à quand dessiner chaque image après une action (ms, comme performance.now()). */
  private wakeUntil = 0
  private lastRender = 0
  /** « Jalon » posé après un envoi à la carte graphique : il dit quand elle a vraiment fini (voir gpuFree). */
  private fence: WebGLSync | null = null
  /** Après un changement de taille : ce qu'il faut refaire vite, une chose par image (voir hurryUp). */
  private hurry: (() => void)[] = []
  /** Où le ressort doit arriver (calculé dans stepSpring). */
  private goal = 0

  private ensureLoop(): void {
    if (this.running) return
    this.running = true
    this.frame = requestAnimationFrame(this.loop)
  }

  /** Une action vient d'avoir lieu : on dessine chaque image pendant un moment (les animations durent < 1,5 s). */
  private wake(ms = 1500): void {
    this.wakeUntil = Math.max(this.wakeUntil, performance.now() + ms)
    this.ensureLoop()
  }

  /** Quelque chose bouge-t-il, qui demande d'être dessiné à chaque image ? */
  private isBusy(now: number): boolean {
    return (
      this.filmed ||
      now < this.wakeUntil ||
      this.stale.length > 0 ||
      this.dragging ||
      this.zoom.moving() ||
      this.launch.moving() ||
      (this.gridOn && Math.abs(this.gridScroll - this.gridLayout().targetScroll) > 0.001) ||
      this.velocity !== 0 ||
      this.position !== this.goal ||
      this.glide !== this.goal
    )
  }

  private loop = (now: number): void => {
    tick(now) // (animation de lancement en cours : les nombres de cette image, film/run.ts)
    const busy = this.isBusy(now)
    if (this.stale.length > 0) this.redrawStale()
    if (this.hurry.length > 0 && !this.compiling) this.hurryUp()
    // (pas d'image tant que les programmes de la carte graphique se préparent : voir setGames)
    if (!this.compiling && (busy || now - this.lastRender >= IDLE_FRAME_MS)) {
      this.lastRender = now
      if (this.liveShot) {
        // (la photo dessine aussi l'image normale, juste après : un seul dessin complet par image)
        const { sheen, measure, sink } = this.liveShot
        const { clip, edge } = measure()
        const shot = this.snapshotSelected(sheen, clip, edge, now)
        if (shot) sink(shot)
        else this.render(now)
      } else this.render(now)
    }
    if (this.liveShot) this.wake(300)
    // Hub pas au premier plan et plus rien ne bouge : la boucle s'arrête (elle repart à la prochaine action)
    if (this.active || busy) this.frame = requestAnimationFrame(this.loop)
    else this.running = false
  }

  /** On est descendu dans le menu sous le carrousel (floors/) : les cartes se rangent en pile derrière celle du jeu choisi. */
  setDimmed(dimmed: boolean): void {
    if (dimmed === this.dimmed) return
    this.dimmed = dimmed
    this.restartWave('fold', dimmed ? 1 : 0, dimmed ? FOLD_IN : FOLD_OUT)
    this.wake(FOLD_OUT.cardMs + FOLD_OUT.staggerMs * FOLD_OUT.maxRank + 400)
  }

  /** Nouvelle vague : chaque carte part de sa valeur du moment (pas de saut si la vague d'avant n'était pas finie). */
  private restartWave(kind: 'fold' | 'stage', target: number, timing: Omit<Wave, 'target' | 'start'>): void {
    const now = performance.now()
    const wave = kind === 'fold' ? this.foldWave : this.stageWave
    this.items.forEach((item, index) => {
      const dist = Math.abs(index - this.position)
      if (kind === 'fold') item.foldFrom = waveValue(wave, item.foldFrom, now, dist)
      else item.stageFrom = waveValue(wave, item.stageFrom, now, dist, index === this.selected)
    })
    Object.assign(wave, timing, { target, start: this.reducedMotion ? -Infinity : now })
  }

  /**
   * Avant-lancement (A sur le carrousel, LaunchStage.tsx) : true = la carte du jeu se décale à gauche, grandit un peu
   * et se tourne vers ses infos ; les autres cartes s'écartent et sortent de l'écran. false = tout revient.
   * Pas de copie de la jaquette par-dessus : c'est la vraie boîte qui bouge (aucune « coupure » entre deux images).
   */
  setStaged(on: boolean): void {
    if ((this.stageWave.target === 1) === on) return
    // Le jeu se lance depuis l'avant-lancement : la carte est déjà partie vers l'écran de chargement (setLaunching).
    // On range l'avant-lancement sans la faire bouger (voir dropStage).
    if (!on && this.launch.target === 1) {
      this.dropStage()
      return
    }
    const selected = this.items[this.selected]
    const now = performance.now()
    // Les cartes sont parties (ou reviennent) : hub rouvert en pleine partie (bouton Xbox / PS), voir raiseStage
    const away = this.launch.value(now) > 0
    // (Mesurée seulement si la carte est à sa place : à mi-chemin, on garde le trajet déjà calculé)
    if (on && selected && waveValue(this.stageWave, selected.stageFrom, now, 0, true) < 0.001) {
      if (this.gridOn) return
      let rest: { x: number; y: number; width: number; height: number }
      if (away) {
        // La carte du jeu est sur (ou vers) l'écran de chargement : la mesurer là donnerait un trajet faux. Sa place
        // au repos se retrouve dans le trajet du lancement, mesuré quand elle y était (setLaunching).
        const width = LAUNCH_COVER_WIDTH / this.launchMove.scale
        rest = {
          x: window.innerWidth * (0.5 - LAUNCH_OFFSET) - this.launchMove.dx,
          y: window.innerHeight / 2 + this.launchMove.dy,
          width,
          height: (width * this.boxH) / this.boxW
        }
      } else {
        const rect = this.selectedRect()
        if (!rect) return
        // (sans le flottement du moment : c'est la place « au repos » de la carte, comme pour setLaunching)
        const floatScale = selected.wrap.scale.x
        rest = {
          x: rect.left + rect.width / 2 - selected.float.position.x * floatScale,
          y: rect.top + rect.height / 2 + selected.float.position.y * floatScale,
          width: rect.width,
          height: rect.height
        }
      }
      const targetX = window.innerWidth * (0.5 - STAGE_OFFSET)
      // (petite place, en bas ou en haut : la carte vient au milieu de l'écran, aussi grande que dans le carrousel du
      // début ; au milieu, en grand : elle monte à peine, comme avant)
      const targetY = this.free ? window.innerHeight * 0.48 : rest.y - STAGE_LIFT
      this.stageGrow = this.free ? (this.boxH * STAGE_CARD_SCALE) / Math.max(1, rest.height) : STAGE_CARD_SCALE / FOCUS_SCALE
      // (1 unité 3D = 1 pixel d'écran ; en 3D, y monte)
      this.stageMove = { dx: targetX - rest.x, dy: rest.y - targetY }
      const width = rest.width * this.stageGrow
      const height = rest.height * this.stageGrow
      this.stageRect = { left: targetX - width / 2, top: targetY - height / 2, width, height }
    }
    // Cartes parties pour de bon (pendant la partie, le hub pas encore revenu) : l'avant-lancement s'installe d'un
    // coup, sans rien faire bouger. Le retour des cartes ramènera celle du jeu à sa place de l'avant-lancement.
    if (on && this.launch.target === 1 && this.launch.value(now) > 0.999) {
      this.raiseStage()
      return
    }
    // (posé = l'arrivée de l'avant-lancement est finie : rien ne bouge, on peut attendre que ses infos s'en aillent)
    const rested = !on && this.stageWave.target === 1 && waveDone(this.stageWave, now)
    this.restartWave('stage', on ? 1 : 0, on ? STAGE_IN : { ...STAGE_OUT, delayMs: rested ? STAGE_OUT_HOLD : 0 })
    this.wake(STAGE_OUT_HOLD + Math.max(STAGE_IN.cardMs + STAGE_IN.staggerMs * STAGE_IN.maxRank, STAGE_IN.selMs) + 400)
  }

  /** Place de la carte du jeu pendant l'avant-lancement, à l'écran (pour poser ses infos juste à côté). */
  stageTargetRect(): { left: number; top: number; width: number; height: number } | null {
    return this.stageRect
  }

  /**
   * Range l'avant-lancement sans rien faire bouger, pendant un lancement : la carte du jeu est sur (ou vers) l'écran de
   * chargement, son décalage passe dans le trajet du lancement (launchMove) ; les autres sont hors de l'écran.
   * Le retour des cartes après la partie part ensuite de l'étagère normale.
   */
  private dropStage(): void {
    const selected = this.items[this.selected]
    const s = selected ? waveValue(this.stageWave, selected.stageFrom, performance.now(), 0, true) : 0
    this.launchMove.dx += s * this.stageMove.dx
    this.launchMove.dy += s * this.stageMove.dy
    this.launchMove.scale *= 1 + (this.stageGrow - 1) * s
    for (const item of this.items) item.stageFrom = 0
    Object.assign(this.stageWave, { target: 0, start: -Infinity })
    this.stageSel = 0
    this.wake()
  }

  /**
   * L'inverse de dropStage : installe l'avant-lancement sans rien faire bouger, pendant que les cartes sont parties
   * (hub rouvert en pleine partie alors que l'avant-lancement était refermé). La carte du jeu reste sur sa place de
   * l'écran de chargement : son décalage d'avant-lancement est retiré du trajet du lancement (launchMove). Au retour
   * des cartes (setLaunching avec `keepStage`), elle revient donc à sa place de l'avant-lancement, d'un seul trajet,
   * et les autres restent écartées : jamais « retour dans le carrousel, puis départ vers l'avant-lancement ».
   */
  private raiseStage(): void {
    this.launchMove.dx -= this.stageMove.dx
    this.launchMove.dy -= this.stageMove.dy
    this.launchMove.scale /= this.stageGrow
    for (const item of this.items) item.stageFrom = 1
    Object.assign(this.stageWave, STAGE_IN, { target: 1, start: -Infinity })
    this.wake()
  }

  /**
   * Le hub est-il au premier plan ? Sinon (derrière un jeu, autre fenêtre devant), on arrête de dessiner :
   * l'étagère ne prend plus rien à la carte graphique pendant qu'on joue.
   */
  setActive(active: boolean): void {
    if (active === this.active) return
    this.active = active
    if (active) this.wake(300)
  }

  // ---------------------------------------------------------------------------
  // Style et place du carrousel (Paramètres → Apparence, voir carouselLayout.ts)
  // ---------------------------------------------------------------------------

  /**
   * Style (3D / à plat) et place du carrousel. `topInset` : bas de la barre du haut et des onglets (px, depuis le haut
   * de la fenêtre), pour les places du haut. `card` : hauteur de la carte du jeu choisi (px, places libres). Le canvas plein
   * écran des places libres est réglé par Shelf.tsx (setSize).
   */
  setPlacement(placement: Placement, topInset: number, card: number): void {
    this.placement = placement
    this.freeTopInset = topInset
    this.freeCard = card
    if (placement.style === 'flat') this.stopTilt(performance.now()) // (passée à plat pendant qu'elle s'inclinait)
    this.wake(400)
  }

  /** Les cartes sont en pile, ou en chemin (setDimmed). */
  private isFolding(now: number): boolean {
    return this.foldWave.target > 0 || !waveDone(this.foldWave, now)
  }

  /** La carte du jeu choisi au repos : son milieu (depuis le milieu du dessin et le sol) et sa taille. */
  private restPose(): { x: number; y: number; scale: number } {
    return this.poseAt(0) ?? { x: 0, y: (this.boxH * FOCUS_SCALE) / 2, scale: FOCUS_SCALE }
  }

  /** Place d'une carte à l'écart `offset` du jeu choisi, ou null : carrousel du début (calculé dans render). */
  private poseAt(offset: number): CardPose | null {
    if (!isFreePlace(this.placement)) {
      return this.placement.style === 'flat' ? centerFlatPose(offset, this.boxW, this.boxH, FOCUS_SCALE) : null
    }
    return freePose(this.placement, offset, {
      width: this.width,
      height: this.height,
      top: this.freeTopInset,
      card: this.freeCard,
      vx: this.width / 2,
      vy: this.height / 2,
      floorY: this.floorY,
      boxH: this.boxH
    })
  }

  // ---------------------------------------------------------------------------
  // Animations de lancement (film/) : elles prennent les cartes en main
  // ---------------------------------------------------------------------------

  private filmed = false
  /** Une animation de lancement pose les cartes (true), ou les rend à l'étagère. */
  setFilmed(on: boolean): void {
    if (this.filmed === on) return
    this.filmed = on
    if (!on) for (const item of [...this.items, ...this.parked.values()]) undress(item)
    this.wake()
  }
  /** La carte du jeu choisi est là, jaquette chargée. */
  ready(): boolean {
    return !this.compiling && !!this.items[this.selected]
  }
  /** Ce qu'une animation doit savoir de l'étagère. */
  view(): ShelfView {
    const { width, height, vy, floorY, boxW, boxH, boxD } = this
    return { width, height, vy, floorY, boxW, boxH, boxD, perspective: PERSPECTIVE, spot: (offset) => this.spotOf(offset) }
  }
  /**
   * Photo de la carte du jeu choisi, seule, telle que l'animation la pose à cet instant (film/hub/kit.ts : le rideau la
   * montre). Rien ne se voit : `repaint` redessine l'étagère normalement, dans la même tâche.
   */
  photo(finer: number): CardPhoto | null {
    const item = this.items[this.selected]
    if (!item || this.disposed || this.compiling) return null
    const { width, height, renderer } = this
    const usual = renderer.getPixelRatio()
    if (finer > 1) renderer.setPixelRatio(usual * finer)
    this.solo = { sheen: false }
    this.render(performance.now())
    this.solo = null
    const around = 2 * this.auras.marginPx
    const card = this.localBox(item.mesh, this.boxW, this.boxH)
    const lit = this.localBox(item.aura.shadow, this.boxW + around, this.boxH + around)
    // (les bords de la photo tombent pile sur des pixels de l'écran : elle se pose ensuite sans le moindre flou. Écran réglé à
    // plus de 200 % : l'étagère est dessinée moins fin que lui, seul un pas de 4 pixels tombe juste pour les deux)
    const ratio = renderer.getPixelRatio()
    const step = usual < window.devicePixelRatio ? 4 * ratio : 1
    const x = Math.floor((Math.max(0, Math.min(card.x, lit.x) - 2) * ratio) / step) * step
    const y = Math.floor((Math.max(0, Math.min(card.y, lit.y) - 2) * ratio) / step) * step
    const w = Math.ceil((Math.min(width, Math.max(card.x + card.width, lit.x + lit.width) + 2) * ratio) / step) * step - x
    const h = Math.ceil((Math.min(height, Math.max(card.y + card.height, lit.y + lit.height) + 2) * ratio) / step) * step - y
    if (w < 4 || h < 4) {
      if (finer > 1) renderer.setPixelRatio(usual)
      return null
    }
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    canvas.getContext('2d')?.drawImage(renderer.domElement, x, y, w, h, 0, 0, w, h)
    if (finer > 1) renderer.setPixelRatio(usual)
    // (l'étagère n'est pas toujours posée pile dans le coin de la fenêtre : Chromium l'arrondit au pixel de l'écran)
    const { left, top } = renderer.domElement.getBoundingClientRect()
    const snap = (at: number): number => Math.round(at * window.devicePixelRatio) / window.devicePixelRatio
    return { canvas, x: x / ratio + snap(left), y: y / ratio + snap(top), w: w / ratio, h: h / ratio }
  }
  repaint(): void {
    if (!this.disposed && !this.compiling) this.render(performance.now())
  }
  /** Où est à l'écran, au repos, la carte à l'écart `offset` du jeu choisi (pixels du canvas). */
  private spotOf(offset: number): CardSpot {
    const dist = Math.abs(offset)
    const side = Math.max(-1, Math.min(1, offset))
    // (sans place donnée : le carrousel du début, les mêmes formules que dans render)
    const spread = dist <= 1 ? offset * this.boxW * 1.3 : Math.sign(offset) * (this.boxW * 1.3 + (dist - 1) * this.boxW * 0.34)
    const scale = 1 + (FOCUS_SCALE - 1) * Math.max(0, 1 - dist)
    const pose = this.poseAt(offset) ?? { x: spread, y: (scale * this.boxH) / 2, z: Math.min(dist, 1) * -170 - dist * 4, rotY: side * -40 * DEG, scale }
    const k = PERSPECTIVE / (PERSPECTIVE - (pose.z + pose.scale * this.boxD))
    return { x: this.width / 2 + pose.x * k, y: this.vy - (this.floorY + pose.y) * k, h: this.boxH * pose.scale * k, ry: pose.rotY }
  }

  // ---------------------------------------------------------------------------
  // Taille
  // ---------------------------------------------------------------------------

  /**
   * Taille du canvas (px), hauteur de la zone des cartes, largeur d'une carte (comme `--box-width`), et place
   * laissée au-dessus de la zone des cartes en haut du canvas (`topRoom`).
   */
  setSize(width: number, height: number, stageHeight: number, boxWidth: number, topRoom = 0, free = false): void {
    this.wake()
    const boxChanged = boxWidth !== this.boxW
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    this.stageH = stageHeight
    this.topRoom = topRoom
    this.boxW = boxWidth
    this.boxH = boxWidth * 1.5
    this.boxD = boxWidth * HALF_DEPTH
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(this.width, this.height, false)

    // Caméra : même perspective qu'en CSS, avec le point de fuite à 50 % de la largeur
    // et 40 % de la hauteur de la zone des cartes (`perspective-origin: 50% 40%`), sous la place du haut
    // (place libre, canvas plein écran : le point de fuite au milieu de l'écran, comme dans la maquette ; le mur de
    // jaquettes garde sa zone sous les onglets, `topRoom` = sa marge en haut)
    this.free = free
    const vx = this.width / 2
    const vy = free ? this.height / 2 : topRoom + stageHeight * 0.4
    this.vy = vy
    const near = 10
    const far = 6000
    const k = near / PERSPECTIVE
    this.camera.position.set(0, 0, PERSPECTIVE)
    this.camera.projectionMatrix.makePerspective(-vx * k, (this.width - vx) * k, vy * k, (vy - this.height) * k, near, far)
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert()
    this.camera.updateMatrixWorld()
    this.floorY = vy - topRoom - stageHeight

    if (boxChanged) this.rebuildSizes()
    this.redrawNow()
    if (boxChanged) this.refreshFronts()
  }

  /**
   * Changer la taille du canvas l'efface : on le redessine TOUT DE SUITE, sinon les cartes disparaissent le temps d'une
   * image (ou plus, si la carte graphique est occupée).
   */
  private redrawNow(): void {
    if (this.compiling || this.items.length === 0 || this.liveShot) return
    this.render(performance.now())
    this.setFence()
  }

  private setFence(): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext
    gl.deleteSync(this.fence)
    this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
  }

  /** La carte graphique a-t-elle fini ce qu'on lui a envoyé avant le dernier jalon ? */
  private gpuFree(): boolean {
    // (animation de lancement : jamais d'image sautée, la boîte et la page avancent ensemble)
    if (!this.fence || this.filmed) return true
    const gl = this.renderer.getContext() as WebGL2RenderingContext
    if (!gl.isContextLost() && gl.getSyncParameter(this.fence, gl.SYNC_STATUS) !== gl.SIGNALED) return false
    gl.deleteSync(this.fence)
    this.fence = null
    return true
  }

  /** Après un changement de taille : tout ce qu'on voit est-il redessiné ? (photo du hub : hubZoom/hubResized.ts) */
  isDrawn(): boolean {
    return this.hurry.length === 0 && this.gpuFree()
  }

  /**
   * Refait UNE chose (une carte, une ombre), si la carte graphique a fini la précédente. Tout d'un coup, elle ne
   * dessinait plus rien d'autre pendant 0,1 s : le mouvement du passage en plein écran se figeait en route.
   */
  private hurryUp(): void {
    this.wake(200)
    if (!this.gpuFree()) return
    this.hurry.shift()?.()
    this.setFence()
  }

  /** Ombre d'une carte : teintée par la palette (une ombre noire sur un fond lumineux et coloré sonnait faux). */
  private createCardShadowTexture(): Texture {
    return createShadowTexture(this.boxW, this.boxH, SHADOW_MARGIN, [
      { offsetY: 18, blur: 40, color: `rgba(${this.shadowRgb.join(', ')}, 0.66)` }
    ])
  }

  /** Couleur des ombres (quand on choisit une autre palette dans les Paramètres) : une teinte très sombre de la palette. */
  setShadowColor(shadow: Rgb): void {
    this.auras.setShadowColor(shadow)
    for (const item of this.items) item.fill?.recolor() // (le trait d'un jeu qui s'installe : même palette)
    const changed = shadow.some((v, i) => v !== this.shadowRgb[i])
    this.shadowRgb = shadow
    if (!changed || !this.shadowTexture) return // (la texture sera créée à la première mise à la taille)
    this.shadowTexture.dispose()
    this.shadowTexture = this.createCardShadowTexture()
    for (const item of [...this.items, ...this.parked.values()]) {
      const material = item.shadow.material as MeshBasicMaterial
      material.map = this.shadowTexture
      material.needsUpdate = true
    }
    this.wake()
  }

  /** Géométries et textures qui dépendent de la taille des boîtes. */
  private rebuildSizes(): void {
    const { boxW: w, boxH: h, boxD: d } = this
    this.frontGeometry.dispose()
    this.frontGeometry = new PlaneGeometry(w, h)
    this.shadowGeometry.dispose()
    this.shadowGeometry = new PlaneGeometry(w + 2 * SHADOW_MARGIN, h + 2 * SHADOW_MARGIN)
    // (déjà une ombre : elle reste, étirée, le temps que refreshFronts la refasse)
    this.shadowTexture ??= this.createCardShadowTexture()
    this.overlay.geometry = this.frontGeometry
    this.overlay.material.uniforms.uSize.value.set(w, h)
    this.overlay.position.z = d + 0.4
    this.auras.setCardSize(w, h)

    for (const item of [...this.items, ...this.parked.values()]) {
      item.mesh.geometry = this.frontGeometry
      item.shadow.geometry = this.shadowGeometry
      item.mesh.position.z = d
      item.shadow.position.z = d - 0.4
      this.auras.place(item.aura, d)
      item.fill?.resize(this.frontGeometry, w, h, d + 0.2)
      this.staleFronts.add(item)
    }
  }

  /** Refait l'ombre des cartes à la nouvelle taille. */
  private rebuildShadows(): void {
    const old = this.shadowTexture
    this.shadowTexture = this.createCardShadowTexture()
    for (const item of [...this.items, ...this.parked.values()]) (item.shadow.material as MeshBasicMaterial).map = this.shadowTexture
    old?.dispose()
  }

  /**
   * Redessine les cartes à la nouvelle taille. Leur dessin a toujours le même nombre de pixels (FRONT_W × FRONT_H) : seule
   * la taille des badges et des arrondis change un peu, l'ancien reste donc très présentable en attendant.
   * ⚠️ JAMAIS toutes d'un coup : 240 jaquettes envoyées à la carte graphique figeaient le hub de 1,5 à 4 s à chaque
   * changement de taille (ancienne image dans un coin et du noir autour, en passant en plein écran, 22/12/2026).
   * Celles qu'on voit : une par image (hurryUp). Les autres : tranquillement, ensuite.
   */
  private refreshFronts(): void {
    const near = (item: Item): number => Math.abs(this.items.indexOf(item) - this.selected)
    const seen = this.items
      .filter((item) => this.staleFronts.has(item) && item.root.visible && Math.abs(item.root.position.x) < (this.width + this.boxW) / 2)
      .sort((a, b) => near(a) - near(b))
      .slice(0, REFRESH_NOW)
    const current = this.items[this.selected]
    this.hurry = [
      () => this.rebuildShadows(),
      // (jeu retiré entre-temps : plus dans la liste)
      ...seen.map((item) => () => this.staleFronts.has(item) && this.redrawFront(item))
    ]
    // Les autres : une à la fois, quand l'appli n'a rien à faire (comme `prepare`), celles de l'étagère d'abord
    const run = ++this.refreshRun // (nouveau changement de taille entre-temps : cette tournée s'arrête, une autre commence)
    const next = (): void => {
      if (this.disposed || run !== this.refreshRun) return
      const item = this.items.find((i) => i.root.visible && this.staleFronts.has(i)) ?? this.staleFronts.values().next().value
      if (!item) return
      this.redrawFront(item)
      if (item.root.visible) this.wake(100)
      this.refreshTimer = window.setTimeout(() => requestIdleCallback(next, { timeout: 1000 }), PREPARE_GAP_MS)
    }
    window.clearTimeout(this.refreshTimer)
    this.refreshTimer = window.setTimeout(next, REFRESH_AFTER_MS)
  }

  // ---------------------------------------------------------------------------
  // Jeux et sélection
  // ---------------------------------------------------------------------------

  /**
   * Les jeux de l'étagère, dans l'ordre. `instant` : l'étagère se place tout de suite sur le jeu sélectionné,
   * sans défiler (changement de bibliothèque : on ne fait pas défiler des dizaines de boîtes).
   */
  setGames(games: Game[], instant = false): void {
    this.wake(2000) // (apparition des boîtes au lancement : jusqu'à 0,9 s + 45 ms par place)
    const now = performance.now()
    const old = new Map(this.items.map((item) => [item.game.id, item]))
    const next: Item[] = []
    games.forEach((game, index) => {
      let item = old.get(game.id)
      const parked = item ? undefined : this.parked.get(game.id)
      if (parked) {
        // Boîte déjà prête (autre bibliothèque) : on la remet sur l'étagère
        this.parked.delete(game.id)
        this.shelf.add(parked.root)
        item = parked
      }
      if (item) {
        old.delete(game.id)
        const signature = this.signatureOf(game)
        const coverChanged = item.game.coverFile !== game.coverFile
        item.game = game
        if (signature !== item.signature) {
          item.signature = signature
          if (coverChanged) this.loadCover(item)
          else {
            this.redrawFront(item)
            setAuraColor(item.aura, game, item.img)
          }
        }
      } else {
        item = this.createItem(game, index, now)
      }
      next.push(item)
    })
    for (const item of next) this.syncFill(item, now)
    // Jeux qui ne sont plus sur l'étagère : rangés de côté (ils sont peut-être dans une autre bibliothèque).
    // Les jeux vraiment supprimés de Gamer Room sont jetés par `prepare`.
    for (const item of old.values()) this.park(item)
    this.items = next
    if (instant) {
      this.position = this.glide = this.selected
      this.velocity = 0
      this.gridScroll = this.gridLayout().targetScroll
    }
    if (this.firstGames) {
      // Premier affichage : l'étagère est directement à la bonne place (sans défiler depuis le début)
      this.position = this.glide = this.selected
      this.velocity = 0
      // Prépare tout de suite les programmes de la carte graphique (sinon : à-coup au 1er défilement), EN
      // ARRIÈRE-PLAN (compileAsync) : préparés d'un bloc, ils figeaient tout l'écran ~1 s, écran de lancement compris
      // (la carte graphique ne dessinait plus rien d'autre). Pas d'image de l'étagère avant la fin (voir loop).
      this.compiling = true
      void this.renderer
        .compileAsync(this.scene, this.camera)
        .catch(() => {})
        .finally(() => {
          this.compiling = false
          this.wake(2000)
        })
    }
    this.firstGames = false
    this.onSelectionChanged(now)
  }

  // ---------------------------------------------------------------------------
  // Mur de jaquettes
  // ---------------------------------------------------------------------------

  /**
   * Rejoue l'apparition en cascade des cartes (elles montent en se redressant, les plus proches du centre d'abord).
   * Appelé à la sortie de l'écran de lancement (LaunchIntro.tsx) : la première cascade s'est jouée dessous, invisible.
   */
  playEntrance(): void {
    if (this.reducedMotion) return
    const now = performance.now()
    this.items.forEach((item, index) => (item.enterAt = now + Math.abs(index - this.selected) * 45))
    this.wake(2000)
  }

  /** La carte du jeu du centre, comme elle est dessinée (image PNG), pour que le rideau l'affiche à l'identique. */
  selectedCard(): { gameId: string; image: string } | null {
    const item = this.items[this.selected]
    if (!item) return null
    return { gameId: item.game.id, image: item.frontCanvas.toDataURL('image/png') }
  }

  /**
   * Lancement d'un jeu (true) : les autres cartes glissent hors de l'écran, de chaque côté, et celle du jeu va à sa
   * place de l'écran de chargement (un peu à gauche du centre, voir launchLayout.ts). false : tout revient.
   * `keepStage` (au retour) : l'avant-lancement reste ouvert (hub rouvert en pleine partie, bouton Xbox / PS) : la
   * carte du jeu revient à sa place de l'avant-lancement, les autres restent écartées. Sinon elle revient sur l'étagère.
   */
  setLaunching(on: boolean, mirror = false, keepStage = false): void {
    const now = performance.now()
    // (Cartes pas encore revenues à leur place, ex. retour interrompu : on garde le trajet déjà calculé. Mesurée
    // en plein mouvement, la carte donnait un trajet faux : elle restait grande au centre au lieu d'aller à gauche.)
    if (on && this.launch.value(now) === 0) {
      // (« Reprendre » depuis le menu sous le carrousel : la carte est encore dans la petite pile, et l'étagère revient à
      // sa place en même temps. Le trajet se calcule donc depuis cette place, pas depuis la pile.)
      const folding = this.isFolding(now)
      const rect = folding ? this.restRect() : this.selectedRect()
      if (!rect || this.gridOn) return
      // (l'écran du hub = l'écran : la boîte est mesurée en pixels d'écran, 1 unité 3D = 1 pixel)
      // (la carte flotte : on ajoute son flottement du moment, qui est ramené à 0 pendant le lancement ; il est
      // agrandi comme la carte du centre)
      const floating = folding ? undefined : this.items[this.selected]
      const floatScale = floating?.wrap.scale.x ?? 1
      this.launchMove = {
        dx: window.innerWidth * (0.5 - LAUNCH_OFFSET) - (rect.left + rect.width / 2) + (floating?.float.position.x ?? 0) * floatScale,
        dy: -(window.innerHeight / 2 - (rect.top + rect.height / 2)) + (floating?.float.position.y ?? 0) * floatScale,
        scale: LAUNCH_COVER_WIDTH / rect.width
      }
    }
    this.wake(1200)
    // Retour (et départ « miroir ») : la valeur avance au rythme du temps (LINEAR), chaque carte a ensuite sa propre
    // courbe (voir returnLeave). Le départ miroir est le retour passé à l'envers : mêmes courbes, temps inversé.
    this.launchMirror = !on || mirror
    // (retour après une partie lancée depuis l'avant-lancement, qui ne reste pas : l'étagère revient à sa place normale)
    if (!on && this.stageWave.target === 1 && !keepStage) this.dropStage()
    if (!on) this.launch.set(0, now, RETURN_MS, LINEAR)
    else if (mirror) this.launch.set(1, now, RETURN_MS, LINEAR)
    else this.launch.set(1, now, 1000, SMOOTH)
  }
  /** Les cartes suivent les courbes du retour (retour, ou départ de « Reprendre le jeu »), pas celles du lancement. */
  private launchMirror = false

  /** Où en est le lancement (0 = cartes en place, 1 = parties), pour la carte du jeu (et le calme : flottement…). */
  private launchAmount(now: number): number {
    const raw = this.launch.value(now)
    // Retour : la carte du jeu repart vers sa place sur toute la durée, vite au début puis doucement (et à l'envers
    // pour le départ miroir : doucement puis vite)
    if (this.launchMirror && raw > 0 && raw < 1) return 1 - RETURN_EASE(1 - raw)
    return raw
  }

  /** Retour des cartes : 1 = encore partie, 0 = à sa place, pour une carte à `dist` cartes du centre. */
  private returnLeave(now: number, dist: number): number {
    const elapsed = (1 - this.launch.value(now)) * RETURN_MS - Math.min(Math.round(dist), RETURN_STAGGER_MAX) * RETURN_STAGGER_MS
    return 1 - RETURN_EASE(Math.min(1, Math.max(0, elapsed / RETURN_CARD_MS)))
  }

  /**
   * Cache (true) ou remontre (false) la carte du jeu du centre. Au lancement, elle s'envole vers le haut : c'est une
   * image posée par-dessus (Shelf.tsx) qui le fait, car la carte 3D serait coupée net au bord du dessin de l'étagère.
   */
  setSelectedHidden(hidden: boolean): void {
    if (hidden === this.selectedHidden) return
    this.selectedHidden = hidden
    this.wake(300)
  }

  /**
   * La carte du centre est celle de ce jeu, dans le carrousel, à l'écran : elle peut passer dans la fiche du jeu
   * (pas dans le mur de jaquettes, ni pendant un lancement, ni quand elle s'envole déjà ailleurs).
   */
  handoffReady(gameId: string): boolean {
    const item = this.items[this.selected]
    return (
      !!item && item.game.id === gameId && !this.disposed && !this.gridOn && this.zoom.target === 0 &&
      this.launch.target === 0 && !this.selectedHidden
    )
  }

  /**
   * La carte du centre passe dans la fiche du jeu (true) ou en revient (false), voir coverHandoff.ts. Redessinée tout
   * de suite : la carte disparaît (ou réapparaît) dans la MÊME image que sa photo apparaît (ou s'en va).
   */
  setHandoffHidden(hidden: boolean): void {
    if (hidden === this.handoffHidden) return
    this.handoffHidden = hidden
    if (!hidden) this.shownAt = performance.now()
    if (!this.disposed && !this.compiling) this.render(performance.now())
    this.wake(800)
  }

  /**
   * Photo de la carte du centre à chaque image (null = arrêt) : sa photo en vol suit exactement la carte, qui flotte
   * au rythme de la lave. `measure` donne la découpe et le fondu du bord du moment (voir snapshotSelected).
   */
  setLiveSnapshot(live: LiveShot | null): void {
    this.liveShot = live
    if (live) this.wake(300)
  }

  /** Place à l'écran de la carte du centre telle qu'elle est dessinée (inclinaison comprise), même cachée. */
  selectedPlateRect(): { left: number; top: number; width: number; height: number } | null {
    const item = this.items[this.selected]
    if (!item) return null
    item.mesh.updateWorldMatrix(true, false)
    const box = this.localBox(item.mesh, this.boxW, this.boxH)
    const canvas = this.renderer.domElement.getBoundingClientRect()
    const sx = canvas.width / this.width
    const sy = canvas.height / this.height
    return { left: canvas.left + box.x * sx, top: canvas.top + box.y * sy, width: box.width * sx, height: box.height * sy }
  }

  /**
   * PHOTO de la carte du centre telle qu'elle est dessinée en ce moment (sa lueur et son ombre comprises), et
   * rien d'autre : la scène est redessinée avec elle seule, recopiée, puis redessinée normalement, dans la même tâche
   * (rien ne se voit à l'écran). Ce qui coupe ou estompe le dessin à l'écran est appliqué à la photo : la découpe de
   * l'étagère (`clip`) et le fondu du bord du canvas (en haut sur 100 px, sur les côtés sur `edge` px, styles.css).
   * `sheen` : avec l'éclat et le reflet de la souris du moment. Places en pixels CSS du canvas (sans les transformations
   * CSS de l'étagère) : `crop` = la photo, `card` = la carte, dans la photo.
   */
  snapshotSelected(sheen: boolean, clip: PlainRect | null, edge: number, now = performance.now()): ShelfShot | null {
    const item = this.items[this.selected]
    if (!item || this.disposed || this.compiling) return null
    this.solo = { sheen }
    try {
      this.render(now)
      const quad = this.localQuad(item.mesh, this.boxW, this.boxH)
      const card = boxOf(quad)
      // La photo : la carte, sa lueur et son ombre (+ 2 px d'arrondi), seulement ce qui est dans le canvas et la découpe
      const margin = 2 * this.auras.marginPx
      const parts = [card, this.localBox(item.aura.shadow, this.boxW + margin, this.boxH + margin)]
      let x0 = Math.min(...parts.map((r) => r.x)) - 2
      let y0 = Math.min(...parts.map((r) => r.y)) - 2
      let x1 = Math.max(...parts.map((r) => r.x + r.width)) + 2
      let y1 = Math.max(...parts.map((r) => r.y + r.height)) + 2
      x0 = Math.max(x0, 0, clip ? clip.x : 0)
      y0 = Math.max(y0, 0, clip ? clip.y : 0)
      x1 = Math.min(x1, this.width, clip ? clip.x + clip.width : Infinity)
      y1 = Math.min(y1, this.height, clip ? clip.y + clip.height : Infinity)
      if (x1 - x0 < 4 || y1 - y0 < 4) return null
      const crop = { x: Math.floor(x0), y: Math.floor(y0), width: Math.ceil(x1 - Math.floor(x0)), height: Math.ceil(y1 - Math.floor(y0)) }
      const ratio = this.renderer.getPixelRatio()
      const out = this.shotCanvas ?? (this.shotCanvas = document.createElement('canvas'))
      const outW = Math.max(1, Math.round(crop.width * ratio))
      const outH = Math.max(1, Math.round(crop.height * ratio))
      if (out.width !== outW || out.height !== outH) {
        out.width = outW
        out.height = outH
      }
      const ctx = out.getContext('2d')
      if (!ctx) return null
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.globalCompositeOperation = 'copy'
      ctx.drawImage(this.renderer.domElement, crop.x * ratio, crop.y * ratio, out.width, out.height, 0, 0, out.width, out.height)
      // Les fondus du bord du canvas (mêmes dégradés que son mask-image CSS), dessinés en pixels CSS du canvas
      ctx.globalCompositeOperation = 'destination-in'
      ctx.setTransform(ratio, 0, 0, ratio, -crop.x * ratio, -crop.y * ratio)
      const top = ctx.createLinearGradient(0, 0, 0, 100)
      top.addColorStop(0, 'rgba(0, 0, 0, 0)')
      top.addColorStop(1, 'rgba(0, 0, 0, 1)')
      ctx.fillStyle = top
      ctx.fillRect(crop.x, crop.y, crop.width, crop.height)
      const side = Math.min(edge, this.width / 2) / this.width
      if (side > 0) {
        const across = ctx.createLinearGradient(0, 0, this.width, 0)
        across.addColorStop(0, 'rgba(0, 0, 0, 0)')
        across.addColorStop(side, 'rgba(0, 0, 0, 1)')
        across.addColorStop(1 - side, 'rgba(0, 0, 0, 1)')
        across.addColorStop(1, 'rgba(0, 0, 0, 0)')
        ctx.fillStyle = across
        ctx.fillRect(crop.x, crop.y, crop.width, crop.height)
      }
      ctx.globalCompositeOperation = 'source-over'
      return { canvas: out, crop, card, quad, gameId: item.game.id }
    } finally {
      // Dessin normal tout de suite après : c'est lui qui s'affichera
      this.solo = null
      this.render(now)
    }
  }

  /** Rectangle (pixels CSS du canvas) que couvre à l'écran un plan de `width` × `height` posé sur `mesh`. */
  private localBox(mesh: Object3D, width: number, height: number): PlainRect {
    return boxOf(this.localQuad(mesh, width, height))
  }

  /** Les 4 coins à l'écran (pixels CSS du canvas) d'un plan de `width` × `height` posé sur `mesh` (ordre de ShelfShot). */
  private localQuad(mesh: Object3D, width: number, height: number): ShelfShot['quad'] {
    // (en 3D, y monte : le haut du plan est en +height/2)
    const corner = (cx: number, cy: number): [number, number] => {
      const p = new Vector3((cx * width) / 2, (cy * height) / 2, 0).applyMatrix4(mesh.matrixWorld).project(this.camera)
      return [((p.x + 1) / 2) * this.width, ((1 - p.y) / 2) * this.height]
    }
    return [corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)]
  }

  /** Passe au mur de jaquettes (true) ou revient au carrousel (false), avec l'animation. */
  setGridMode(on: boolean): void {
    if (on === this.gridOn) return
    this.wake(ZOOM_MS + 400)
    const now = performance.now()
    this.gridOn = on
    this.zoom.set(on ? 1 : 0, now)
    // Le mur s'ouvre directement sur la rangée du jeu choisi
    if (on) this.gridScroll = this.gridLayout().targetScroll
    this.setHovered(-1, now)
    this.stopTilt(now)
  }

  /**
   * Ordre des jeux dans le mur : order[case] = numéro du jeu (ex. A → Z alors que le carrousel est dans l'ordre
   * d'ajout). Sans ordre donné, le mur suit l'ordre du carrousel.
   */
  setGridOrder(order: number[]): void {
    this.slotOf = []
    order.forEach((index, slot) => (this.slotOf[index] = slot))
    this.wake()
  }

  /** Nombre de colonnes du mur (pour haut / bas à la manette, voir App.tsx). */
  get gridColumns(): number {
    return this.gridLayout().cols
  }

  private slotOfIndex(index: number): number {
    return this.slotOf[index] ?? index
  }

  /**
   * Plan du mur pour la taille actuelle : nombre de colonnes, taille des cases, position de la 1re case,
   * et la rangée à afficher en haut pour que le jeu choisi soit au milieu de l'écran.
   * Repère de l'étagère : y = 0 au sol, le haut du canvas est à y = stageH (voir setSize).
   */
  private gridLayout(): {
    cols: number
    cellW: number
    cellH: number
    firstX: number
    topY: number
    visibleRows: number
    targetScroll: number
  } {
    const boxW = this.boxW * GRID_SCALE
    const boxH = this.boxH * GRID_SCALE
    const gap = this.boxW * GRID_GAP
    const cellW = boxW + gap
    const cellH = boxH + gap
    const usable = this.width - 2 * gap - GRID_RAIL_SPACE
    const cols = Math.max(1, Math.floor((usable + gap) / cellW))
    const gridW = cols * cellW - gap
    // x = 0 au milieu du canvas : le mur est centré dans la place laissée par la colonne des lettres
    const firstX = -this.width / 2 + (this.width - GRID_RAIL_SPACE - gridW) / 2 + boxW / 2
    const topY = this.stageH - gap * 0.8
    const visibleRows = (this.height - this.topRoom - gap) / cellH
    const rows = Math.ceil(this.items.length / cols)
    const selectedRow = Math.floor(this.slotOfIndex(this.selected) / cols)
    const maxScroll = Math.max(0, rows - visibleRows + 0.15)
    const targetScroll = Math.max(0, Math.min(maxScroll, selectedRow - (visibleRows - 1) / 2))
    return { cols, cellW, cellH, firstX, topY, visibleRows, targetScroll }
  }

  /** Retire une boîte de l'étagère sans la jeter (voir `parked`). */
  private park(item: Item): void {
    item.root.removeFromParent()
    if (this.overlay.parent === item.box) this.overlay.removeFromParent()
    item.selectedAt = -1
    this.auras.turnOff(item.aura)
    this.parked.set(item.game.id, item)
  }

  /**
   * Tous les jeux qui peuvent apparaître sur l'étagère (toutes bibliothèques confondues) :
   *  - les boîtes des jeux supprimés de Gamer Room sont jetées ;
   *  - celles qui manquent sont fabriquées à l'avance, quelques-unes à la fois quand l'appli n'a rien à faire,
   *    pour que changer de bibliothèque soit immédiat.
   */
  prepare(games: Game[]): void {
    const ids = new Set(games.map((g) => g.id))
    for (const [id, item] of this.parked) {
      if (ids.has(id)) continue
      this.disposeItem(item)
      this.parked.delete(id)
    }
    // ⚠️ Une COPIE de la liste : on la vide au fur et à mesure (shift). Avant, c'était la liste des jeux de
    // l'interface elle-même (App.tsx) qui se vidait en douce : « Modifier » et « Jaquette » ne trouvaient
    // plus le jeu, et la manette restait bloquée sur une fenêtre invisible.
    this.toPrepare = [...games]
    if (this.preparing) return
    this.preparing = true
    // UNE carte à la fois : la suivante ne commence que quand la jaquette de la précédente est chargée ET dessinée,
    // puis après une petite pause. Avant, toutes les cartes étaient lancées d'un coup (240 jaquettes dans une grosse
    // bibliothèque) : la carte graphique recevait des centaines d'images en même temps et l'étagère saccadait
    // pendant 5 s (voir docs/fonctionnalites/etagere-3d.md, « Pièges et choses à savoir »).
    const next = (): void => {
      if (this.disposed) return
      const onShelf = new Set(this.items.map((item) => item.game.id))
      let game = this.toPrepare.shift()
      while (game && (onShelf.has(game.id) || this.parked.has(game.id))) game = this.toPrepare.shift()
      if (!game) {
        this.preparing = false
        return
      }
      const item = this.createItem(game, 0, performance.now(), true)
      this.park(item)
      this.loadCover(item, () => setTimeout(() => requestIdleCallback(next, { timeout: 1000 }), PREPARE_GAP_MS))
    }
    // On laisse d'abord l'étagère s'afficher (et l'apparition en cascade se jouer)
    setTimeout(() => requestIdleCallback(next, { timeout: 1000 }), 2500)
  }

  setSelected(index: number): void {
    this.wake()
    if (index === this.selected) return
    const now = performance.now()
    // Rythme des crans : nombre de jeux passés depuis le cran précédent, divisé par le temps écoulé
    const gap = now - this.lastStepAt
    if (this.gridOn) {
      // Mur de jaquettes : le carrousel est caché, il se place DIRECTEMENT sur le jeu choisi (au retour, il est déjà
      // au bon endroit). Surtout pas de « rythme des crans » ici : un cran de molette saute une rangée entière
      // (13 jeux sur un écran large), et dans l'ordre A → Z deux voisins peuvent être très loin dans le carrousel.
      // Ce faux rythme énorme rendait le ressort fou : les boîtes se tassaient en une colonne, puis disparaissaient.
      this.stepRate = 0
      this.position = this.glide = index
      this.velocity = 0
    } else if (gap < STEP_PAUSE_MS && gap > 0) {
      const rate = (Math.abs(index - this.selected) * 1000) / gap
      this.stepRate = this.stepRate ? this.stepRate * 0.3 + rate * 0.7 : rate // moyenne qui lisse les irrégularités
    } else this.stepRate = 0
    this.lastStepAt = now
    this.selected = index
    // Les boîtes bougent sous la souris immobile : pas d'effet de survol tant qu'elle ne bouge pas
    this.setHovered(-1, now)
    this.hoverEnabled = false
    if (this.reducedMotion) this.position = this.glide = index
    this.onSelectionChanged(now)
  }

  /**
   * Glisser à la souris en cours : décalage (en fraction de jeu) entre le curseur et le dernier cran.
   * L'étagère suit le curseur au lieu d'avancer seulement à chaque cran. 0 et `false` à la fin du glisser.
   */
  setDrag(offset: number, dragging: boolean): void {
    this.wake()
    this.dragOffset = dragging ? offset : 0
    this.dragging = dragging
  }

  /** Le jeu du centre a changé : pop, flottement, éclat (la position, elle, suit le ressort). */
  private onSelectionChanged(now: number): void {
    this.items.forEach((item, index) => {
      const selected = index === this.selected
      item.focus.set(selected ? 1 : 0, now)
      if (!selected) item.selectedAt = -1
      else if (item.selectedAt < 0) item.selectedAt = now
    })
    // L'éclat et le reflet de la souris suivent la boîte du centre
    const current = this.items[this.selected]
    if (current) current.box.add(this.overlay)
    else this.overlay.removeFromParent()
    this.tilting = false
    this.tiltX.set(0, now)
    this.tiltY.set(0, now)
    this.glareOpacity.jump(0)
    this.glareOpacity.set(0.45, now)
  }

  // ---------------------------------------------------------------------------
  // Souris
  // ---------------------------------------------------------------------------

  /** Numéro du jeu sous la souris (coordonnées de la fenêtre), ou -1. */
  hitTest(clientX: number, clientY: number): number {
    const rect = this.renderer.domElement.getBoundingClientRect()
    const pointer = new Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(pointer, this.camera)
    const meshes = this.items.filter((item) => item.root.visible).map((item) => item.mesh)
    const hit = this.raycaster.intersectObjects(meshes, false)[0]
    return hit ? this.items.findIndex((item) => item.mesh === hit.object) : -1
  }

  /** La souris bouge sur l'étagère : survol des boîtes de côté, inclinaison de celle du centre (jamais à plat). */
  pointerMove(clientX: number, clientY: number, dragging: boolean): number {
    this.wake()
    const now = performance.now()
    this.hoverEnabled = !dragging
    const hit = dragging ? -1 : this.hitTest(clientX, clientY)
    // (dans le mur, on peut survoler la boîte choisie aussi ; pas d'inclinaison)
    if (this.gridOn) {
      this.setHovered(hit, now)
      return hit
    }
    this.setHovered(hit !== this.selected ? hit : -1, now)

    // Carrousel à plat : la jaquette reste à plat sous la souris, sans s'incliner ni briller (demande d'Isaac)
    if (this.placement.style === 'flat') return hit

    // Inclinaison : position de la souris dans le rectangle de la boîte du centre (0..1)
    const rect = this.selectedRect()
    const inside =
      !dragging && rect && clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom
    if (inside && rect) {
      const x = (clientX - rect.left) / rect.width
      const y = (clientY - rect.top) / rect.height
      this.tilting = true
      this.tiltY.set((0.5 - x) * 2 * MAX_TILT_LEFT_RIGHT * DEG, now, 120, EASE_OUT)
      this.tiltX.set((y - 0.5) * 2 * MAX_TILT_UP_DOWN * DEG, now, 120, EASE_OUT)
      this.glare.set(x, y)
      this.glareOpacity.set(1, now)
    } else this.stopTilt(now)
    return hit
  }

  pointerLeave(): void {
    this.wake()
    const now = performance.now()
    this.setHovered(-1, now)
    this.stopTilt(now)
    this.pressed.set(1, now)
  }

  /** Bouton de la souris enfoncé / relâché sur la boîte du centre (elle s'enfonce un peu). */
  setPressed(down: boolean, clientX = 0, clientY = 0): void {
    this.wake()
    const now = performance.now()
    this.pressed.set(down && this.hitTest(clientX, clientY) === this.selected ? 0.97 : 1, now)
  }

  private setHovered(index: number, now: number): void {
    const next = this.hoverEnabled ? index : -1
    if (next === this.hovered) return
    this.items[this.hovered]?.hover.set(0, now)
    this.hovered = next
    this.items[next]?.hover.set(1, now) // la boîte survolée se soulève un peu et s'éclaircit
  }

  private stopTilt(now: number): void {
    if (!this.tilting) return
    this.tilting = false
    this.tiltX.set(0, now, 800, TILT_BACK)
    this.tiltY.set(0, now, 800, TILT_BACK)
    this.glareOpacity.set(0.45, now)
  }

  /** Rectangle à l'écran de la boîte du centre (sans son inclinaison), comme `getBoundingClientRect`. */
  selectedRect(): { left: number; right: number; top: number; bottom: number; width: number; height: number } | null {
    const item = this.items[this.selected]
    if (!item) return null
    item.snap.updateWorldMatrix(true, false)
    const canvasRect = this.renderer.domElement.getBoundingClientRect()
    const xs: number[] = []
    const ys: number[] = []
    for (const [cx, cy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1]
    ]) {
      const p = new Vector3((cx * this.boxW) / 2, (cy * this.boxH) / 2, 0).applyMatrix4(item.snap.matrixWorld)
      p.project(this.camera)
      xs.push(canvasRect.left + ((p.x + 1) / 2) * canvasRect.width)
      ys.push(canvasRect.top + ((1 - p.y) / 2) * canvasRect.height)
    }
    const left = Math.min(...xs)
    const right = Math.max(...xs)
    const top = Math.min(...ys)
    const bottom = Math.max(...ys)
    return { left, right, top, bottom, width: right - left, height: bottom - top }
  }

  // ---------------------------------------------------------------------------
  // Création des boîtes
  // ---------------------------------------------------------------------------

  /** `background` : carte préparée à l'avance pour une autre bibliothèque (voir `prepare`). */
  private createItem(game: Game, index: number, now: number, background = false): Item {
    const frontCanvas = createFrontCanvas()
    const frontTexture = toTexture(frontCanvas)
    // La carte : une simple plaque (transparente seulement hors de ses coins arrondis)
    const frontMaterial = new MeshBasicMaterial({ map: frontTexture, transparent: true })
    const mesh = new Mesh(this.frontGeometry, frontMaterial)
    const shadow = new Mesh(
      this.shadowGeometry,
      new MeshBasicMaterial({ map: this.shadowTexture, transparent: true, depthWrite: false })
    )
    const aura = this.auras.create()
    // La carte est posée là où était la face avant des anciennes boîtes (z = épaisseur), l'ombre juste derrière
    mesh.position.z = this.boxD
    shadow.position.z = this.boxD - 0.4
    this.auras.place(aura, this.boxD)

    const root = new Group()
    const wrap = new Group()
    const float = new Group()
    const snap = new Group()
    const box = new Group()
    box.rotation.order = 'XYZ'
    root.add(wrap)
    wrap.add(float)
    float.add(snap)
    snap.add(box)
    box.add(mesh, shadow, aura.shadow, aura.glow, aura.line)
    this.shelf.add(root)

    const dist = Math.abs(index - this.selected)
    const item: Item = {
      game,
      signature: this.signatureOf(game),
      img: null,
      root,
      wrap,
      float,
      snap,
      box,
      mesh,
      frontCanvas,
      frontTexture,
      frontMaterial,
      shadow,
      aura,
      fill: null,
      hover: new Tween(0, 400, SMOOTH),
      focus: new Tween(index === this.selected ? 1 : 0, 220, SMOOTH),
      selectedAt: -1,
      // Apparition en cascade au lancement de l'appli (pas pour un jeu ajouté ensuite)
      enterAt: this.firstGames && !this.reducedMotion ? now + dist * 45 : -Infinity,
      foldFrom: 0,
      stageFrom: 0
    }
    // (Préparée en arrière-plan : c'est `prepare` qui charge sa jaquette, une carte à la fois)
    if (!background) this.loadCover(item)
    return item
  }

  /**
   * Charge la jaquette (si le jeu en a une), puis redessine la face avant.
   * Sans `onDone` (carte à l'écran) : la carte est d'abord dessinée sans jaquette, pour ne pas rester vide.
   * Avec `onDone` (carte préparée en arrière-plan, invisible) : elle n'est dessinée qu'UNE fois, jaquette comprise ;
   * `onDone` est appelé ensuite (même si la jaquette n'a pas pu être chargée).
   */
  private loadCover(item: Item, onDone?: () => void): void {
    const url = coverUrl(item.game)
    item.img = null
    setAuraColor(item.aura, item.game, null) // (celle de la jaquette, dès qu'elle est chargée)
    if (!onDone || !url) this.redrawFront(item)
    if (!url) return onDone?.()
    const img = new Image()
    img.crossOrigin = 'anonymous' // nécessaire pour en faire une texture (voir main/covers.ts)
    img.src = url
    // decode() : l'image est décodée à part, sans bloquer l'interface ; la dessiner ensuite est rapide
    img
      .decode()
      .then(() => {
        if (coverUrl(item.game) !== url) return // la jaquette a changé entre-temps
        item.img = img
        this.redrawFront(item)
        setAuraColor(item.aura, item.game, img)
      })
      .catch(() => {
        if (onDone && coverUrl(item.game) === url) this.redrawFront(item) // jaquette illisible : carte sans jaquette
      })
      .finally(() => onDone?.())
  }

  /** Les téléchargements en cours (App.tsx) : la jaquette d'un jeu qui s'installe se remplit au fur et à mesure. */
  setDownloads(downloads: Downloads): void {
    this.downloads = downloads
    const now = performance.now()
    let animate = false
    for (const item of this.items) {
      const signature = this.signatureOf(item.game)
      if (signature !== item.signature) {
        item.signature = signature
        this.redrawFront(item)
        animate = true
      }
      if (this.syncFill(item, now)) animate = true
    }
    // (le niveau qui monte : trop lent pour demander toutes les images, celles du repos suffisent)
    if (animate) this.wake()
    else this.ensureLoop()
  }
  private downloads: Downloads = {}

  /** Pose, met à jour ou termine la plaque « en couleurs » d'une carte. Renvoie true si une animation commence. */
  private syncFill(item: Item, now: number): boolean {
    const download = item.game.installed === false ? this.downloads[item.game.id] : undefined
    if (!download) {
      if (!item.fill) return false
      item.fill.end(item.game.installed !== false, now)
      this.wake(3000)
      return true
    }
    if (!item.fill) {
      item.fill = new DownloadFill(this.frontGeometry)
      item.fill.resize(this.frontGeometry, this.boxW, this.boxH, this.boxD + 0.2)
      item.fill.redraw({ game: item.game, img: item.img, boxWidth: this.boxW, checked: this.checkOf(item.game) })
      item.box.add(item.fill.mesh)
    }
    return item.fill.set(download, now)
  }

  /**
   * Mode sélection : `checked` = jeux cochés, ou null pour revenir au mode normal.
   * Seules les boîtes dont la case change sont redessinées.
   */
  setChecked(checked: Set<string> | null): void {
    this.checked = checked
    this.redrawChanged()
  }

  /** Redessine les boîtes dont l'apparence a changé (case cochée). */
  redrawChanged(): void {
    for (const item of this.items) {
      const signature = this.signatureOf(item.game)
      if (signature === item.signature) continue
      item.signature = signature
      this.redrawFront(item)
    }
    this.wake()
  }

  /** Case de la boîte : undefined = pas de case (mode normal), sinon cochée ou non. */
  private checkOf(game: Game): boolean | undefined {
    return this.checked ? this.checked.has(game.id) : undefined
  }

  /** Boîtes à redessiner petit à petit (nouvelle langue), les plus proches du centre d'abord. */
  private stale: Item[] = []

  /**
   * La langue a changé (« NON INSTALLÉ », « NOUVEAU » sont écrits sur les boîtes) : on les redessine quelques-unes par
   * image. Toutes d'un coup (plus de 200 boîtes), l'écran restait figé une seconde.
   */
  redrawSoon(): void {
    const near = (item: Item): number => Math.abs(this.items.indexOf(item) - this.position)
    this.stale = this.items.filter((item) => this.signatureOf(item.game) !== item.signature).sort((a, b) => near(a) - near(b))
    this.wake()
  }

  /** Avance dans cette liste, sans dépasser quelques millisecondes par image. */
  private redrawStale(): void {
    const start = performance.now()
    while (this.stale.length > 0 && performance.now() - start < REDRAW_BUDGET_MS) {
      const item = this.stale.shift()!
      const signature = this.signatureOf(item.game)
      // (retirée de l'étagère, ou déjà redessinée entre-temps)
      if (signature === item.signature || !this.items.includes(item)) continue
      item.signature = signature
      this.redrawFront(item)
    }
  }

  /** Ce qui change l'apparence d'une boîte : si ça change, on la redessine. */
  private signatureOf(game: Game): string {
    const check = this.checkOf(game)
    return [
      game.name,
      language(), // (« NOUVEAU », « NON INSTALLÉ » sont écrits dessus)
      game.coverFile ?? '',
      game.installed !== false ? 'on' : this.downloads[game.id] ? 'arriving' : 'off',
      isNewGame(game.addedAt) ? 'new' : '',
      check === undefined ? '' : check ? 'checked' : 'unchecked'
    ].join('|')
  }

  private redrawFront(item: Item): void {
    this.staleFronts.delete(item)
    const checked = this.checkOf(item.game)
    drawFront(item.frontCanvas, item.game, item.img, this.boxW, checked, !!this.downloads[item.game.id])
    item.frontTexture.needsUpdate = true
    item.fill?.redraw({ game: item.game, img: item.img, boxWidth: this.boxW, checked })
    // Envoyée tout de suite à la carte graphique : sinon elle le serait au moment où la boîte
    // apparaît à l'écran, en plein défilement (petit à-coup)
    this.renderer.initTexture(item.frontTexture)
  }

  private disposeItem(item: Item): void {
    this.staleFronts.delete(item)
    item.root.removeFromParent()
    if (this.overlay.parent === item.box) this.overlay.removeFromParent()
    item.frontTexture.dispose()
    item.frontMaterial.dispose()
    item.fill?.dispose()
    ;(item.shadow.material as Material).dispose()
    this.auras.disposeAura(item.aura)
  }

  // ---------------------------------------------------------------------------
  // Dessin (à chaque image)
  // ---------------------------------------------------------------------------

  /** Fait avancer le ressort du défilement de `dt` secondes. */
  private stepSpring(dt: number, now: number): void {
    // (au bout de l'étagère, le glisser ne dépasse que d'un tiers de jeu)
    const last = Math.max(0, this.items.length - 1)
    const goal = Math.max(-0.33, Math.min(last + 0.33, this.selected + this.dragOffset))
    this.goal = goal
    if (now - this.lastStepAt > STEP_PAUSE_MS) this.stepRate = 0 // les crans se sont arrêtés

    // 1. Le guide avance en ligne droite vers le jeu sélectionné (pendant un glisser : il colle au curseur)
    if (this.dragging) this.glide = goal
    else {
      const remaining = goal - this.glide
      // Crans qui s'enchaînent : on avance à leur rythme (un peu plus vite, pour ne pas se laisser distancer).
      // Cran isolé : vitesse fixe, plus rapide si on est loin (clic sur une boîte éloignée, molette rapide).
      const glideSpeed =
        this.stepRate > 0
          ? Math.max(this.stepRate * GLIDE_RATE_MARGIN, Math.abs(remaining) * 3)
          : Math.max(GLIDE_MIN_SPEED, Math.abs(remaining) * 5)
      const move = glideSpeed * Math.min(dt, 0.1)
      this.glide = Math.abs(remaining) <= move ? goal : this.glide + Math.sign(remaining) * move
    }

    // 2. Le ressort suit le guide (plus raide quand ça défile vite, pour ne pas traîner derrière)
    const target = this.glide
    // (plafonnée : au-delà, le calcul par petits pas de 2 ms « explose » et l'étagère disparaît)
    const speed = this.dragging ? DRAG_SPRING_SPEED : Math.min(MAX_SPRING_SPEED, Math.max(SPRING_SPEED, this.stepRate * 4))
    // Pas de petit rebond tant que les crans s'enchaînent (sinon ça « pompe » à chaque cran)
    const damping = this.dragging || this.stepRate > 0 ? DRAG_SPRING_DAMPING : SPRING_DAMPING
    // Petits pas de calcul (2 ms max) : le ressort reste stable même si une image arrive en retard
    let left = Math.min(dt, 0.1)
    while (left > 0) {
      const step = Math.min(left, 0.002)
      const force = -speed * speed * (this.position - target) - 2 * damping * speed * this.velocity
      this.velocity += force * step
      this.position += this.velocity * step
      left -= step
    }
    // Arrivé (à un millième de jeu près) : on s'arrête net. Filet de sécurité : si le calcul a quand même déraillé
    // (nombre invalide), l'étagère se remet sur le jeu au lieu de ne plus rien afficher
    if (
      !Number.isFinite(this.position) ||
      !Number.isFinite(this.velocity) ||
      (Math.abs(this.position - target) < 0.001 && Math.abs(this.velocity) < 0.01)
    ) {
      this.position = target
      this.velocity = 0
    }
  }

  private render(now: number): void {
    // (jamais en arrière : une image dessinée hors de la boucle, ex. setHandoffHidden, a l'heure de performance.now(),
    // qui peut dépasser celle de l'image suivante de requestAnimationFrame)
    const dt = this.lastFrame ? Math.max(0, now - this.lastFrame) / 1000 : 0
    this.lastFrame = Math.max(this.lastFrame, now)
    this.stepSpring(dt, now)

    const h = this.boxH
    const w = this.boxW
    // Mur de jaquettes : z = 0 carrousel, 1 mur. Chaque valeur est un mélange des deux (`mix`).
    const z = this.zoom.value(now)
    const carousel = 1 - z
    // Lancement d'un jeu : la carte du jeu ne flotte plus, ne pivote plus, pas de reflet : elle est posée
    // comme sur l'écran de chargement du rideau (voir launchLayout.ts)
    const launching = this.launchAmount(now)
    const calm = 1 - launching
    const mix = (a: number, b: number): number => a + (b - a) * z
    const grid = this.gridLayout()
    // Repli en pile et avant-lancement : des vagues de cartes (voir Wave), calculées seulement quand il le faut
    const folding = this.isFolding(now)
    const staging = this.stageWave.target > 0 || !waveDone(this.stageWave, now)
    const stageItem = this.items[this.selected]
    this.stageSel = staging && stageItem ? waveValue(this.stageWave, stageItem.stageFrom, now, 0, true) : 0

    // L'horloge du flottement : celle de la lave quand elle bouge
    const lavaMoving = lavaClockRunning(now)
    if (lavaMoving) {
      if (!this.onLavaClock) this.clockOffset = this.floatClock - lavaLink.time
      this.floatClock = lavaLink.time + this.clockOffset
    } else this.floatClock += Math.min(dt, 0.1) * OWN_CLOCK_SPEED
    this.onLavaClock = lavaMoving
    const clock = this.floatClock
    if (this.gridOn || z > 0) {
      // Le mur défile doucement vers la rangée du jeu choisi
      const k = 1 - Math.exp(-Math.min(dt, 0.1) * 14)
      this.gridScroll += (grid.targetScroll - this.gridScroll) * k
      if (Math.abs(grid.targetScroll - this.gridScroll) < 0.001) this.gridScroll = grid.targetScroll
    }
    /** La carte du jeu choisi au repos : les autres se rangent derrière elle quand on descend dans le menu. */
    const anchor = this.restPose()
    const view = this.view()
    this.items.forEach((item, index) => {
      // Écart (avec virgule) entre cette boîte et la position de l'étagère : 0 = au centre
      const offset = index - this.position
      const dist = Math.abs(offset)
      // Case dans le mur
      const slot = this.slotOfIndex(index)
      const row = Math.floor(slot / grid.cols)
      const col = slot % grid.cols
      const rowOnScreen = row - this.gridScroll
      const inCarousel = dist <= MAX_VISIBLE_DISTANCE + 1
      const inGrid = rowOnScreen > -1.2 && rowOnScreen < grid.visibleRows + 0.2
      item.root.visible = z <= 0.001 ? inCarousel : z >= 0.999 ? inGrid : inCarousel || inGrid
      if (!item.root.visible && index !== this.selected) this.auras.turnOff(item.aura)
      if (this.selectedHidden && index === this.selected) item.root.visible = false
      if (this.solo && index !== this.selected) item.root.visible = false
      if (!item.root.visible) return
      const selected = item.selectedAt >= 0
      // Entre le centre et la 1re place de côté (|écart| < 1), on passe en douceur de l'un à l'autre
      const side = Math.max(-1, Math.min(1, offset))
      const centered = Math.max(0, 1 - dist) // 1 = pile au centre, 0 = sur le côté
      const hover = item.hover.value(now)
      const focus = item.focus.value(now)
      // Repli en pile : la vague part du centre (la carte du centre d'abord, les plus lointaines en dernier)
      const fold = folding ? waveValue(this.foldWave, item.foldFrom, now, dist) * carousel : 0 // (pas dans le mur)
      // Avant-lancement : la carte du jeu se décale, les autres s'écartent (la même vague, partie du centre)
      const stage = !staging
        ? 0
        : (index === this.selected ? this.stageSel : waveValue(this.stageWave, item.stageFrom, now, dist)) * carousel

      // Taille dans le mur (la boîte choisie est un peu plus grande, la boîte survolée aussi)
      const gridScale = GRID_SCALE * (1 + (GRID_FOCUS_SCALE - 1) * focus + 0.05 * hover)
      // Place dans le carrousel. Celui du début (3D, au milieu, en grand) : mêmes formules que l'ancien CSS, avec un
      // écart continu. Une autre place, ou à plat : carouselLayout.ts (la carte est centrée sur sa place).
      const pose = this.poseAt(offset)
      const spread = dist <= 1 ? offset * w * 1.3 : Math.sign(offset) * (w * 1.3 + (dist - 1) * w * 0.34)
      let x = pose ? pose.x : spread
      let carouselZ = pose ? pose.z : Math.min(dist, 1) * -170 - dist * 4
      let carouselTurn = pose ? pose.rotY : side * -40 * DEG
      let carouselScale = pose ? pose.scale : 1 + (FOCUS_SCALE - 1) * centered
      /** Le milieu de la carte, depuis le sol. */
      let middle = pose ? pose.y : (carouselScale * h) / 2
      // (bout du carrousel, carte d'avant quand il est à gauche : elle s'efface)
      let carouselFade = pose ? pose.fade : 1
      if (fold > 0) {
        // À l'ÉCRAN, chaque carte va tout droit de sa place à celle de la pile. (Une carte qui recule glisse vers le point
        // de fuite, le milieu de l'écran : elle partait vers le milieu pendant que le repli la tirait vers la carte
        // choisie, un trajet en zigzag. On calcule donc à l'écran, puis on revient à la profondeur où est la carte.)
        const rank = Math.max(0, Math.min(offset, PILE_FADE.length - 1))
        const seen = PERSPECTIVE / (PERSPECTIVE - carouselZ)
        carouselZ += (-Math.min(dist, PILE_FADE.length - 1) * PILE_DEPTH - carouselZ) * fold
        const unseen = (PERSPECTIVE - carouselZ) / PERSPECTIVE
        const go = (from: number, to: number): number => (from * seen + (to - from * seen) * fold) * unseen
        x = go(x, anchor.x + rank * PILE_STEP * anchor.scale * h)
        middle = go(this.floorY + middle, this.floorY + anchor.y) - this.floorY
        carouselScale = go(carouselScale, anchor.scale * (1 - PILE_SHRINK * rank))
        carouselTurn *= 1 - fold
        // (les jeux d'avant, et ceux d'après la pile, s'effacent vite : jamais un tas de cartes pâles)
        const extra = offset < 0 ? Math.min(1, -offset) : Math.max(0, Math.min(1, offset - 2))
        const fading = fold + (Math.min(1, fold * 2.2) - fold) * extra
        carouselFade += (pileFade(offset) - carouselFade) * fading
      }
      // (la carte grandit depuis son bas : son pied est posé de façon que son milieu soit à sa place)
      const carouselY = middle + h / 2 - (carouselScale * h) / 2
      // (toutes visibles dans le mur)
      let fade = mix(carouselFade, 1)
      // Place dans le mur : centre de la case, de face (la boîte « pousse » depuis le bas de sa case)
      const gridX = grid.firstX + col * grid.cellW
      const gridBottom = grid.topY - rowOnScreen * grid.cellH - this.boxH * GRID_SCALE
      item.root.position.set(
        mix(x, gridX),
        mix(carouselY, gridBottom + h / 2 - (this.boxH * (gridScale - GRID_SCALE)) / 2),
        mix(carouselZ, 30 * focus)
      )
      item.root.rotation.y = mix(carouselTurn, 0)
      if (stage > 0) {
        if (index === this.selected) {
          item.root.position.x += stage * this.stageMove.dx
          item.root.position.y += stage * this.stageMove.dy
        } else {
          // (chacune sort par son côté : le bord du dessin s'efface en fondu, elle disparaît sans être coupée)
          // (place libre : le carrousel peut être tout à gauche, les cartes vont jusqu'au bout de l'écran)
          item.root.position.x += Math.sign(offset) * stage * (this.width * (this.free ? 1 : 0.5) + w * 1.3)
          item.root.position.y -= stage * STAGE_SINK
          item.root.position.z -= stage * STAGE_BACK
          item.root.rotation.y -= Math.sign(offset) * STAGE_SIDE_TURN * stage
        }
      }

      // Agrandissement depuis le sol (+ légère pression au clic sur la boîte du centre)
      const pressed = selected ? this.pressed.value(now) : 1
      item.wrap.position.y = -h / 2
      const bump = 1 + FOLD_BUMP * Math.sin(Math.PI * Math.max(0, Math.min(1, fold))) * centered
      item.wrap.scale.setScalar(mix(carouselScale, gridScale) * pressed * bump)
      // Apparition au lancement : la boîte monte de 60 px en se redressant
      const enter = item.enterAt === -Infinity ? 1 : SMOOTH(Math.max(0, (now - item.enterAt) / 900))
      if (enter >= 1) item.enterAt = -Infinity
      item.wrap.position.y += -60 * (1 - enter)
      item.wrap.rotation.x = 12 * DEG * (1 - enter)

      // Lancement d'un jeu : les autres cartes sortent de l'écran (les plus proches d'abord), celle du jeu se pose
      // sur sa place de l'écran de chargement
      const launchL = launching
      if (launchL > 0 && z < 0.001) {
        if (index === this.selected) {
          item.root.position.x += launchL * this.launchMove.dx
          item.root.position.y += launchL * this.launchMove.dy
        } else {
          const leave =
            this.launchMirror
              ? this.returnLeave(now, dist)
              : SMOOTH(Math.min(1, Math.max(0, launchL * 1.5 - dist * 0.04)))
          item.root.position.x += (offset < 0 ? -1 : 1) * leave * (this.width * 0.8 + w * 2)
        }
      }

      // Flottement, au rythme de la lave (son horloge) : la carte du centre monte, descend et dérive un peu, comme
      // les gouttes ; les autres ondulent à peine, l'une après l'autre (une vague lente le long de l'étagère).
      // (Avant : la carte du centre avait son propre tempo, 6 px toutes les 5 s, sans rapport avec la lave.)
      // + survol : la carte se soulève
      let floatY = 12 * hover * calm
      let floatX = 0
      let snapScale = 1
      if (!this.reducedMotion) {
        // (FLOAT_RATE : un aller-retour en ~5 s avec une lave normale, comme avant ; ~12 s en « Ralenti »)
        const bob = 0.7 * Math.sin(clock * FLOAT_RATE) + 0.3 * Math.sin(clock * FLOAT_RATE * 0.57 + 2)
        const wave = Math.sin(clock * FLOAT_RATE - offset * 0.55)
        floatY += (centered * FLOAT_HEIGHT * bob + (1 - centered) * FLOAT_WAVE * wave) * calm
        floatX = centered * FLOAT_DRIFT * Math.sin(clock * FLOAT_RATE * 0.43 + 1.3) * calm
        if (selected && now - item.selectedAt < 400) snapScale = 0.93 + 0.07 * SNAP((now - item.selectedAt) / 400)
      }
      // (dans le mur : ni flottement, ni pop, ni inclinaison)
      item.float.position.set(mix(floatX, 0), mix(floatY, 0), 0)
      item.snap.position.y = h / 2
      item.snap.scale.setScalar(mix(snapScale, 1))
      if (stage > 0 && index === this.selected) item.snap.scale.multiplyScalar(1 + (this.stageGrow - 1) * stage)
      if (launchL > 0 && index === this.selected) item.snap.scale.multiplyScalar(1 + (this.launchMove.scale - 1) * launchL)

      // Inclinaison qui suit la souris (boîte du centre)
      item.box.rotation.x = selected ? -this.tiltX.value(now) * carousel * calm : 0
      item.box.rotation.y =
        (selected ? this.tiltY.value(now) : 0) * carousel * calm + (index === this.selected ? STAGE_TURN * stage * calm : 0)

      // Voile sombre des cartes qui ne sont pas choisies (sauf celle sous la souris), un peu plus fort en s'éloignant.
      // Dans le mur : toutes pareil, sauf la boîte choisie et celle sous la souris.
      // (animation de lancement : c'est elle qui dit où va la carte, film/box.ts)
      const staged = this.filmed ? stageCard(item, offset, view) : null
      if (staged) fade *= staged.alpha
      const { first, step, last } = pose ? VEIL_IN_LINE : VEIL_STACKED
      const rest = dist < 1 ? first * dist : Math.min(first + (dist - 1) * step, last)
      // (dans la pile, c'est leur pâleur qui les efface, pas un voile)
      const carouselVeil = (rest + (VEIL_HOVERED - rest) * hover * (1 - centered)) * (1 - fold)
      const veil = Math.max(staged?.veil ?? 0, mix(carouselVeil, 0.28 * (1 - Math.max(focus, hover))))
      item.frontMaterial.color.setScalar(Math.pow(1 - veil, 2.2)) // couleurs « linéaires »
      item.frontMaterial.opacity = fade
      if (item.fill && !item.fill.update(dt, now, 1 - veil, fade)) {
        item.fill.dispose()
        item.fill = null
      }
      // La carte choisie : son ombre, sa lueur et son trait clair. Les autres : une ombre, c'est tout.
      // (la carte du jeu qui se lance perd sa lueur : elle rejoint l'image fixe de l'écran de chargement)
      const chosen = mix(centered, focus) // 1 = pile à la place du jeu choisi
      ;(item.shadow.material as MeshBasicMaterial).opacity = (1 - chosen) * fade
      this.auras.update(item.aura, index === this.selected && calm > 0.5, chosen, fade, dt)
      if (staged) this.auras.dim(item.aura, staged.glow, staged.veil)
      if (fade < 0.002) item.root.visible = false // (effacée : rien à dessiner, et pas de clic dessus)
      // (passée dans la fiche du jeu : calculée comme d'habitude, mais pas dessinée)
      if (this.handoffHidden && index === this.selected && !this.solo) item.root.visible = false
    })

    // Éclat de brillance : passe sur la jaquette du centre toutes les 4,5 s
    const uniforms = this.overlay.material.uniforms
    const current = this.items[this.selected]
    uniforms.uSheenAlpha.value = 0
    if (current && current.selectedAt >= 0 && !this.reducedMotion) {
      const since = now - current.selectedAt - 600
      if (since > 0) {
        const f = (since % 4500) / 4500
        // (revenue de la fiche du jeu pendant un passage de l'éclat : il attend le suivant, pas d'éclat qui surgit)
        if (f < 0.35 && now - (since % 4500) > this.shownAt) {
          uniforms.uSheen.value = -0.7 + 1.4 * EASE_IN_OUT(f / 0.35)
          uniforms.uSheenAlpha.value = SHINE * carousel * calm
        }
      }
    }
    uniforms.uGlare.value.copy(this.glare)
    uniforms.uGlareAlpha.value =
      SHINE * this.glareOpacity.value(now) * carousel * calm * Math.min(1, Math.max(0, (now - this.shownAt) / 400))
    if (this.filmed) {
      uniforms.uSheenAlpha.value *= P.bs
      uniforms.uGlareAlpha.value *= P.bs
    }
    if (this.solo && !this.solo.sheen) {
      uniforms.uSheenAlpha.value = 0
      uniforms.uGlareAlpha.value = 0
    }

    // L'étagère flotte devant la lampe à lave : plus de sol ni de reflet (choix de la DA, voir docs apparence.md)
    this.renderer.clear()
    this.shelf.position.y = this.floorY
    this.renderer.render(this.scene, this.camera)
  }

  /**
   * Où est la carte du jeu choisi dans la fenêtre, au repos (sans son flottement) : son milieu et sa taille, en pixels.
   * `reach` : la distance jusqu'à une carte plus loin dans la rangée. Pour le passage en plein écran
   * (hubZoom/hubResized.ts) : le voile suit les cartes d'une taille à l'autre.
   */
  cardMark(): CardMark | null {
    if (this.items.length === 0) return null
    const rect = this.renderer.domElement.getBoundingClientRect()
    const { center, corner, y: cy, scale: s } = this.restFront()
    // (avant-lancement : la carte du jeu est décalée, et d'une autre taille)
    const st = this.stageSel
    const grow = 1 + (this.stageGrow - 1) * st
    const far = this.poseAt(REACH_CARDS)
    const width = (corner.x - center.x) * rect.width * grow
    const mark = {
      x: rect.left + ((center.x + 1) / 2) * rect.width + st * this.stageMove.dx,
      y: rect.top + ((1 - center.y) / 2) * rect.height - st * this.stageMove.dy,
      width,
      height: (corner.y - center.y) * rect.height * grow,
      reach: far ? (Math.abs(new Vector3(far.x, cy, this.boxD * s).project(this.camera).x - center.x) / 2) * rect.width : width
    }
    return Object.values(mark).every(Number.isFinite) ? mark : null
  }

  /** La face de la carte du jeu choisi au repos : son milieu et son coin en haut à droite, dans le repère de la caméra. */
  private restFront(): { center: Vector3; corner: Vector3; y: number; scale: number } {
    const { x, y: middle, scale } = this.restPose()
    const y = this.floorY + middle
    const front = this.boxD * scale
    return {
      center: new Vector3(x, y, front).project(this.camera),
      corner: new Vector3(x + (this.boxW * scale) / 2, y + (this.boxH * scale) / 2, front).project(this.camera),
      y,
      scale
    }
  }

  /** La même carte, dans le dessin (px) : pour la petite pile (pile.ts, foldToPile). */
  restCard(): Box | null {
    if (this.items.length === 0) return null
    const { center, corner } = this.restFront()
    const width = (corner.x - center.x) * this.width
    const height = (corner.y - center.y) * this.height
    const card = { x: ((center.x + 1) * this.width - width) / 2, y: ((1 - center.y) * this.height - height) / 2, width, height }
    return Object.values(card).every(Number.isFinite) && height > 0 ? card : null
  }

  /** La même, dans la fenêtre, sans les transformations CSS (l'étagère est peut-être en train de se déplier). */
  private restRect(): { left: number; top: number; width: number; height: number } | null {
    const card = this.restCard()
    if (!card) return null
    const place = layoutPlace(this.renderer.domElement)
    return { left: place.x + card.x, top: place.y + card.y, width: card.width, height: card.height }
  }

  dispose(): void {
    this.disposed = true
    window.clearTimeout(this.refreshTimer)
    cancelAnimationFrame(this.frame)
    this.running = false
    this.active = false
    for (const item of [...this.items, ...this.parked.values()]) this.disposeItem(item)
    this.items = []
    this.parked.clear()
    this.toPrepare = []
    this.frontGeometry.dispose()
    this.shadowGeometry.dispose()
    this.shadowTexture?.dispose()
    this.auras.dispose()
    this.overlay.material.dispose()
    this.renderer.dispose()
  }
}

