// L'étagère en 3D, dessinée par la carte graphique (WebGL, avec la bibliothèque three.js).
//
// Avant, chaque boîte était faite de <div> en 3D CSS : le processeur devait recalculer ~500 éléments
// à chaque image, et l'appli ramait sur les grands écrans rapides (174 Hz). Ici, tout est envoyé à la
// carte graphique : le processeur ne fait plus que quelques calculs de position par image.
//
// Chaque jeu est une CARTE EN VERRE (plus une boîte de jeu) : une plaque aux coins arrondis, comme les boutons et
// les fenêtres de l'appli, avec la jaquette posée dedans (dessinée par textures.ts) :
//  - le jeu sélectionné au centre, de face et agrandi ; les autres de chaque côté, tournés vers le centre,
//  - la carte du centre flotte, un éclat de brillance la balaie, elle pivote pour suivre la souris,
//  - des ombres douces, teintées par la palette (pas de sol : l'étagère flotte dans la lampe à lave, voir lava/).
//
// L'étagère et la lave ne font qu'une image (voir lava/lavaLink.ts) :
//  - la lave éclaire les cartes : bord en verre, reflet, et « brume » sur les cartes loin du centre (cardLight.ts) ;
//  - la lueur aux couleurs de la jaquette, derrière la carte du centre, c'est la LAVE qui la fait (on lui dit où
//    est la carte) ; l'ancienne image floue de la jaquette ne reste qu'en léger renfort ;
//  - la carte du centre flotte au rythme de la lave (son horloge), les autres ondulent à peine.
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
import type { Game } from '@shared/types'
import { language } from '@shared/i18n'
import { cubicBezier, EASE_IN_OUT, EASE_OUT, Tween } from './tween'
import { LAUNCH_COVER_WIDTH, LAUNCH_OFFSET, STAGE_LIFT, STAGE_OFFSET, STAGE_SCALE } from '../launchLayout'
import { centerFlatPose, freePose, isFreePlace, TODAY_PLACEMENT, type CardPose, type Placement } from './carouselLayout'
import { lavaClockRunning, lavaLink, notifyLava } from '../lava/lavaLink'
import { CardLight } from './cardLight'
import {
  CARD_RADIUS,
  coverUrl,
  createAmbientTexture,
  createFrontCanvas,
  createShadowTexture,
  drawFront,
  isNewGame,
  toTexture,
  type Rgb
} from './textures'

/** Distance de la « caméra » (comme `perspective: 1300px` en CSS). */
const PERSPECTIVE = 1300
/** Agrandissement de la boîte du centre. */
const FOCUS_SCALE = 1.32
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
/** La carte dont on donne la distance au jeu choisi (lavaLink.card.reach) : la 6e, assez loin pour bien mesurer l'écart. */
const REACH_CARDS = 6

/**
 * Brume : la part du voile sombre des cartes loin du centre qui devient de la couleur de la lave (le reste
 * assombrit encore un peu la carte). Avant, tout le voile était noir : les cartes du fond avaient l'air éteintes,
 * posées devant la lave au lieu d'être dedans.
 */
const HAZE_AMOUNT = 0.7
const HAZE_DARK = 0.45
/**
 * Sans brume (une image du jeu est derrière le carrousel, pas la lave) : la part du voile qui assombrit la carte.
 * La brume prenait la couleur de l'image : sur une image claire, un voile blanc délavait les jaquettes de côté.
 */
const VEIL_DARK_NO_HAZE = 0.85
/**
 * Voile le plus fort d'une carte loin du jeu choisi. Carrousel du début : les cartes du fond s'empilent et se
 * fondent dans la lave (0,6). Autres dispositions (carouselLayout.ts) : les cartes sont côte à côte, toutes
 * lisibles ; un voile qui grandit avec la distance rendait les dernières grises.
 */
const FAR_SHADE = 0.6
const FAR_SHADE_POSED = 0.22
/** Carrousel du début devant une image du jeu : sans brume, un voile de 0,6 rendait les cartes du fond toutes noires. */
const FAR_SHADE_NO_HAZE = 0.3
/** Force de l'ancienne lueur (image floue de la jaquette) quand c'est la lave qui fait la lueur : un léger renfort. */
const AMBIENT_WITH_LAVA = 0.3
/** Cette lueur est posée derrière la carte, à cette distance (px). */
const AMBIENT_BACK = 60
/** Flottement de la carte du centre (px) et légère ondulation des autres, au rythme de la lave. */
const FLOAT_HEIGHT = 7
const FLOAT_DRIFT = 3
const FLOAT_WAVE = 2
/** Vitesse du flottement, par seconde de lave (la lave compte 0,5 s par seconde en normal, 0,2 en « Ralenti »). */
const FLOAT_RATE = 2.6
/** Sans lave qui bouge (fond « Fixe ») : l'horloge du flottement avance toute seule, à la vitesse d'une lave normale. */
const OWN_CLOCK_SPEED = 0.5
/** La place de l'étagère dans la fenêtre est remesurée au plus toutes les 250 ms (voir measureScreen). */
const MEASURE_EVERY_MS = 250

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

// Étages du hub (setDimmed) : pendant que le carrousel remonte, les cartes se REPLIENT derrière celle du centre,
// comme un jeu de cartes qu'on rassemble, l'une après l'autre en partant du centre ; au retour, elles se
// redéploient en glissant jusqu'à leur place (sans rebond). Le repli part de l'arrêt en douceur (SETTLE) : avec
// SMOOTH, qui démarre à pleine vitesse, les premières cartes « sautaient » derrière celle du centre (16/12/2026).
// Le dépli aussi part de l'arrêt (SETTLE) : les cartes repliées sont à l'écran, et avec RETURN_EASE (fait pour des
// cartes qui reviennent de HORS de l'écran) elles repartaient d'un coup à pleine vitesse (19/12/2026).
const FOLD_IN = { cardMs: 720, staggerMs: 50, maxRank: 4, ease: SETTLE }
const FOLD_OUT = { cardMs: 800, staggerMs: 40, maxRank: 6, ease: SETTLE }
/** Repliées : les cartes de côté se rapprochent du centre (part de leur écart), reculent et tournent un peu plus. */
const FOLD_GATHER = 0.6
const FOLD_DEPTH = 110
/**
 * Autres dispositions que le carrousel du début (carouselLayout.ts) : les cartes repliées forment un PAQUET serré
 * derrière la carte choisie. Elles ne dépassent pas de plus de `FOLD_REACH` largeurs de carte (une rangée à plat
 * fait toute la largeur de l'écran : rapprochée de 60 % seulement, elle restait une longue bande de cartes
 * entassées). Elles reculent moins (`FOLD_DEPTH_POSED`), chacune un peu plus que la précédente (`FOLD_STACK`) :
 * la plus proche reste devant.
 */
const FOLD_REACH = 1.1
const FOLD_DEPTH_POSED = 60
const FOLD_STACK = 7
const FOLD_TURN = 0.45
const FOLD_SINK = 14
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
  /** La lueur de la lave se rallume derrière la carte (sa photo revient vers elle). */
  halo: boolean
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
  shadow: Mesh // ombre normale
  glow: Mesh // ombre + halo bleu de la boîte du centre
  light: Mesh<PlaneGeometry, ShaderMaterial> // lumière de la lave sur la carte + brume (cardLight.ts)
  ambient: Mesh | null // lueur colorée (créée la première fois que la boîte passe au centre)
  // Valeurs animées (la place dans l'étagère, elle, vient de la position du ressort)
  /** Survol à la souris (0 = non, 1 = oui) : la boîte se soulève et s'éclaircit. */
  hover: Tween
  ambientOpacity: Tween
  /** Mur de jaquettes : 1 = c'est la boîte choisie (un peu plus grande, avec son halo). */
  focus: Tween
  /** Moment où la boîte est arrivée au centre (pour le pop, le flottement et l'éclat). */
  selectedAt: number
  /** Début de l'animation d'apparition (au lancement de l'appli). */
  enterAt: number
  /** Repli des étages et avant-lancement : valeur de la carte au début de la vague en cours (voir Wave). */
  foldFrom: number
  stageFrom: number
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
  private floorY = 0
  /**
   * Style et place du carrousel (Paramètres → Apparence, voir carouselLayout.ts). Au milieu, en grand, en 3D : le
   * carrousel du début. Les autres places : canvas plein écran (`free`), haut de la place libre à `freeTopInset` px.
   */
  private placement: Placement = TODAY_PLACEMENT
  private free = false
  /** Part de brume dans le voile des cartes de côté : 1 devant la lave, 0 devant une image du jeu (en douceur). */
  private hazeShare = lavaLink.covered ? 0 : 1
  private freeTopInset = 0
  private frontGeometry = new PlaneGeometry(1, 1)
  private shadowGeometry = new PlaneGeometry(1, 1)
  private shadowTexture: Texture | null = null
  private glowTexture: Texture | null = null
  /** Couleur du halo (r, g, b de 0 à 255), celle de la palette choisie. */
  private glowRgb: Rgb = [255, 122, 69]
  /** Couleur du verre des cartes (r, g, b de 0 à 255), celle de la palette choisie. */
  private glassRgb: Rgb = [40, 20, 30]
  /** Couleur des ombres (r, g, b de 0 à 255) : une teinte très sombre de la palette, plus du noir pur. */
  private shadowRgb: Rgb = [20, 4, 8]

  // Lien avec la lampe à lave (voir lava/lavaLink.ts)
  private cardLight = new CardLight()
  /** Horloge du flottement : celle de la lave quand elle bouge, sinon la sienne (sans saut quand on passe de l'une à l'autre). */
  private floatClock = 0
  private clockOffset = 0
  private onLavaClock = false
  private measuredAt = -Infinity
  /** Carrousel remonté en haut de l'écran (étages du hub, voir setDimmed). */
  private dimmed = false
  /** Repli des cartes (0 = déployées, 1 = repliées) : une vague, chaque carte a son retard (voir Wave). */
  private foldWave: Wave = { target: 0, start: -Infinity, ...FOLD_OUT }
  /** Avant-lancement (0 = étagère normale, 1 = carte du jeu à gauche, les autres parties), même principe. */
  private stageWave: Wave = { target: 0, start: -Infinity, ...STAGE_IN }
  /** Trajet de la carte du jeu vers sa place de l'avant-lancement, et cette place à l'écran (voir setStaged). */
  private stageMove = { dx: 0, dy: 0 }
  /** Agrandissement de la carte du jeu dans l'avant-lancement (dans une petite place, elle grandit beaucoup plus). */
  private stageGrow = STAGE_SCALE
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

    // La lave sait qu'une étagère l'écoute : elle prend sa petite photo et fera la lueur du jeu choisi
    lavaLink.listeners++
    notifyLava()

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

  /**
   * On est descendu dans les étages du hub (floors/) : le carrousel remonte en petit en haut de l'écran. La lave
   * ne fait plus la lueur derrière sa carte (elle s'éteint en douceur) : sinon elle suivrait la carte par à-coups,
   * à chaque nouvelle mesure de sa place (toutes les 250 ms).
   */
  setDimmed(dimmed: boolean): void {
    if (dimmed === this.dimmed) return
    this.dimmed = dimmed
    // (animations réduites, réglage de Windows : les cartes restent en place, seul le carrousel remonte)
    if (!this.reducedMotion) this.restartWave('fold', dimmed ? 1 : 0, dimmed ? FOLD_IN : FOLD_OUT)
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
      this.stageGrow = this.free ? (this.boxH * FOCUS_SCALE * STAGE_SCALE) / Math.max(1, rest.height) : STAGE_SCALE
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
   * de la fenêtre), pour les places du haut. Le canvas plein écran des places libres est réglé par Shelf.tsx (setSize).
   */
  setPlacement(placement: Placement, topInset: number): void {
    this.placement = placement
    this.freeTopInset = topInset
    this.wake(400)
    this.measureScreen()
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
      vx: this.width / 2,
      vy: this.height / 2,
      floorY: this.floorY,
      boxH: this.boxH
    })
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
    this.boxD = boxWidth * 0.14
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(this.width, this.height, false)

    // Caméra : même perspective qu'en CSS, avec le point de fuite à 50 % de la largeur
    // et 40 % de la hauteur de la zone des cartes (`perspective-origin: 50% 40%`), sous la place du haut
    // (place libre, canvas plein écran : le point de fuite au milieu de l'écran, comme dans la maquette ; le mur de
    // jaquettes garde sa zone sous les onglets, `topRoom` = sa marge en haut)
    this.free = free
    const vx = this.width / 2
    const vy = free ? this.height / 2 : topRoom + stageHeight * 0.4
    const near = 10
    const far = 6000
    const k = near / PERSPECTIVE
    this.camera.position.set(0, 0, PERSPECTIVE)
    this.camera.projectionMatrix.makePerspective(-vx * k, (this.width - vx) * k, vy * k, (vy - this.height) * k, near, far)
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert()
    this.camera.updateMatrixWorld()
    this.floorY = vy - topRoom - stageHeight

    if (boxChanged) this.rebuildSizes()
    this.measureScreen()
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
    if (!this.fence) return true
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

  /** Halo de la boîte du centre : ombre + lueur de la couleur de la palette (voir shared/palettes.ts). */
  private createGlowTexture(): Texture {
    const [r, g, b] = this.glowRgb
    return createShadowTexture(
      this.boxW,
      this.boxH,
      SHADOW_MARGIN,
      [
        { offsetY: 30, blur: 60, color: `rgba(${this.shadowRgb.join(', ')}, 0.75)` },
        { offsetY: 0, blur: 50, color: `rgba(${r}, ${g}, ${b}, 0.35)` }
      ],
      `rgba(${r}, ${g}, ${b}, 0.3)`
    )
  }

  /** Ombre d'une carte : teintée par la palette (une ombre noire sur un fond lumineux et coloré sonnait faux). */
  private createCardShadowTexture(): Texture {
    return createShadowTexture(this.boxW, this.boxH, SHADOW_MARGIN, [
      { offsetY: 18, blur: 40, color: `rgba(${this.shadowRgb.join(', ')}, 0.66)` }
    ])
  }

  /**
   * Couleurs de la palette (quand on en choisit une autre dans les Paramètres) : `glow` = halo de la carte du centre,
   * `glass` = teinte du verre des cartes, `shadow` = couleur des ombres (une teinte très sombre de la palette).
   */
  setColors(glow: Rgb, glass: Rgb, shadow: Rgb): void {
    const same = (a: Rgb, b: Rgb): boolean => a.every((v, i) => v === b[i])
    const shadowChanged = !same(shadow, this.shadowRgb)
    const glowChanged = !same(glow, this.glowRgb) || shadowChanged
    const glassChanged = !same(glass, this.glassRgb)
    this.glowRgb = glow
    this.glassRgb = glass
    this.shadowRgb = shadow
    if (!this.glowTexture) return // les textures seront créées à la première mise à la taille
    if (glowChanged) {
      this.glowTexture.dispose()
      this.glowTexture = this.createGlowTexture()
    }
    if (shadowChanged) {
      this.shadowTexture?.dispose()
      this.shadowTexture = this.createCardShadowTexture()
    }
    for (const item of [...this.items, ...this.parked.values()]) {
      if (glowChanged) {
        ;(item.glow.material as MeshBasicMaterial).map = this.glowTexture
        ;(item.glow.material as MeshBasicMaterial).needsUpdate = true
      }
      if (shadowChanged) {
        ;(item.shadow.material as MeshBasicMaterial).map = this.shadowTexture
        ;(item.shadow.material as MeshBasicMaterial).needsUpdate = true
      }
      if (glassChanged) this.redrawFront(item)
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
    // (déjà des ombres : elles restent, étirées, le temps que refreshFronts les refasse)
    this.shadowTexture ??= this.createCardShadowTexture()
    this.glowTexture ??= this.createGlowTexture()
    this.overlay.geometry = this.frontGeometry
    this.overlay.material.uniforms.uSize.value.set(w, h)
    this.overlay.position.z = d + 0.4
    this.cardLight.setCardSize(w, h)

    for (const item of [...this.items, ...this.parked.values()]) {
      item.mesh.geometry = this.frontGeometry
      item.shadow.geometry = this.shadowGeometry
      item.glow.geometry = this.shadowGeometry
      item.light.geometry = this.frontGeometry
      item.light.position.z = d + 0.2
      item.mesh.position.z = d
      item.shadow.position.z = d - 0.4
      item.glow.position.z = d - 0.3
      this.staleFronts.add(item)
      if (item.selectedAt < 0) this.disposeAmbient(item)
    }
  }

  /** Refait l'ombre et le halo des cartes à la nouvelle taille. */
  private rebuildShadows(which: 'shadow' | 'glow'): void {
    const old = which === 'shadow' ? this.shadowTexture : this.glowTexture
    const texture = which === 'shadow' ? this.createCardShadowTexture() : this.createGlowTexture()
    if (which === 'shadow') this.shadowTexture = texture
    else this.glowTexture = texture
    for (const item of [...this.items, ...this.parked.values()]) (item[which].material as MeshBasicMaterial).map = texture
    old?.dispose()
  }

  /**
   * Redessine les cartes à la nouvelle taille. Leur dessin a toujours le même nombre de pixels (FRONT_W × FRONT_H) : seule
   * l'épaisseur du bord en verre et des badges change un peu, l'ancien reste donc très présentable en attendant.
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
      () => this.rebuildShadows('shadow'),
      () => this.rebuildShadows('glow'),
      () => current && this.items.includes(current) && this.refreshAmbient(current),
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
          else this.redrawFront(item)
          this.refreshAmbient(item)
        }
      } else {
        item = this.createItem(game, index, now)
      }
      next.push(item)
    })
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
      this.prepareAmbients()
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
      const rect = this.selectedRect()
      if (!rect || this.gridOn) return
      // (l'écran du hub = l'écran : la boîte est mesurée en pixels d'écran, 1 unité 3D = 1 pixel)
      // (la carte flotte : on ajoute son flottement du moment, qui est ramené à 0 pendant le lancement ; il est
      // agrandi comme la carte du centre)
      const floating = this.items[this.selected]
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
   * et dont la lumière bouge avec la lave. `measure` donne la découpe et le fondu du bord du moment (voir snapshotSelected).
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
   * PHOTO de la carte du centre telle qu'elle est dessinée en ce moment (lueur et lumière de la lave comprises), et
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
      const parts = [card, this.localBox(item.glow, this.boxW + 2 * SHADOW_MARGIN, this.boxH + 2 * SHADOW_MARGIN)]
      if (item.ambient?.visible) parts.push(this.localBox(item.ambient, this.boxW * 0.92 + 220, this.boxH * 0.92 + 220))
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

  /** Le jeu du centre a changé : pop, flottement, lueur, éclat (la position, elle, suit le ressort). */
  private onSelectionChanged(now: number): void {
    this.items.forEach((item, index) => {
      const selected = index === this.selected
      item.ambientOpacity.set(selected ? 0.6 : 0, now)
      item.focus.set(selected ? 1 : 0, now)
      if (selected && item.selectedAt < 0) {
        item.selectedAt = now
        if (!item.ambient) this.createAmbient(item)
      }
      if (!selected) item.selectedAt = -1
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

  /**
   * Lueurs colorées préparées à l'avance, une par une quand l'appli n'a rien à faire :
   * sinon chaque jeu qui passe au centre pour la première fois la fabrique pendant le défilement (petit à-coup).
   */
  private prepareAmbients(): void {
    const next = (): void => {
      const item = this.items.find((candidate) => !candidate.ambient && candidate.img)
      if (!item) return
      this.createAmbient(item)
      requestIdleCallback(next)
    }
    // On attend un peu que les jaquettes soient chargées
    setTimeout(() => requestIdleCallback(next), 1500)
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

  /** La souris bouge sur l'étagère : survol des boîtes de côté, inclinaison de celle du centre. */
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
    // La carte : une simple plaque (le verre est à moitié transparent : la lave se voit à travers son bord)
    const frontMaterial = new MeshBasicMaterial({ map: frontTexture, transparent: true })
    const mesh = new Mesh(this.frontGeometry, frontMaterial)
    const shadowMaterial = (map: Texture | null): MeshBasicMaterial =>
      new MeshBasicMaterial({ map, transparent: true, depthWrite: false })
    const shadow = new Mesh(this.shadowGeometry, shadowMaterial(this.shadowTexture))
    const glow = new Mesh(this.shadowGeometry, shadowMaterial(this.glowTexture))
    // La carte est posée là où était la face avant des anciennes boîtes (z = épaisseur), l'ombre juste derrière
    mesh.position.z = this.boxD
    shadow.position.z = this.boxD - 0.4
    glow.position.z = this.boxD - 0.3
    // La lumière de la lave, posée juste devant la carte (sous l'éclat de brillance)
    const light = new Mesh(this.frontGeometry, this.cardLight.createMaterial())
    light.position.z = this.boxD + 0.2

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
    box.add(mesh, shadow, glow, light)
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
      glow,
      light,
      ambient: null,
      hover: new Tween(0, 400, SMOOTH),
      ambientOpacity: new Tween(0, 800),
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
        this.refreshAmbient(item)
      })
      .catch(() => {
        if (onDone && coverUrl(item.game) === url) this.redrawFront(item) // jaquette illisible : carte sans jaquette
      })
      .finally(() => onDone?.())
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
      game.installed === false ? 'off' : 'on',
      isNewGame(game.addedAt) ? 'new' : '',
      check === undefined ? '' : check ? 'checked' : 'unchecked'
    ].join('|')
  }

  private redrawFront(item: Item): void {
    this.staleFronts.delete(item)
    drawFront(item.frontCanvas, item.game, item.img, this.boxW, this.glassRgb, this.checkOf(item.game))
    item.frontTexture.needsUpdate = true
    // Envoyée tout de suite à la carte graphique : sinon elle le serait au moment où la boîte
    // apparaît à l'écran, en plein défilement (petit à-coup)
    this.renderer.initTexture(item.frontTexture)
  }

  /** Lueur colorée derrière la boîte (une copie floue de la jaquette), comme `.box-ambient`. */
  private createAmbient(item: Item): void {
    const w = this.boxW * 0.92
    const h = this.boxH * 0.92
    const margin = 110
    const texture = createAmbientTexture(item.game, item.img, w, h, margin)
    const ambient = new Mesh(
      new PlaneGeometry(w + 2 * margin, h + 2 * margin),
      new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, opacity: 0 })
    )
    // Placée un peu derrière la boîte, légèrement plus grande, alignée sur le bas
    ambient.position.set(0, -this.boxH * 0.04, -AMBIENT_BACK)
    ambient.scale.setScalar(1.05)
    item.snap.add(ambient)
    item.ambient = ambient
  }

  /** Refait la lueur (nouvelle jaquette, nouvelle taille) si la boîte est au centre. */
  private refreshAmbient(item: Item): void {
    this.disposeAmbient(item)
    if (item.selectedAt >= 0) this.createAmbient(item)
  }

  private disposeAmbient(item: Item): void {
    if (!item.ambient) return
    item.ambient.removeFromParent()
    item.ambient.geometry.dispose()
    const material = item.ambient.material as MeshBasicMaterial
    material.map?.dispose()
    material.dispose()
    item.ambient = null
  }

  private disposeItem(item: Item): void {
    this.staleFronts.delete(item)
    item.root.removeFromParent()
    if (this.overlay.parent === item.box) this.overlay.removeFromParent()
    this.disposeAmbient(item)
    item.frontTexture.dispose()
    item.frontMaterial.dispose()
    ;(item.shadow.material as Material).dispose()
    ;(item.glow.material as Material).dispose()
    item.light.material.dispose()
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
    // Repli des étages et avant-lancement : des vagues de cartes (voir Wave), calculées seulement quand il le faut
    const folding = !this.reducedMotion && (this.foldWave.target > 0 || !waveDone(this.foldWave, now))
    const staging = this.stageWave.target > 0 || !waveDone(this.stageWave, now)
    const stageItem = this.items[this.selected]
    this.stageSel = staging && stageItem ? waveValue(this.stageWave, stageItem.stageFrom, now, 0, true) : 0

    // Lien avec la lave : l'horloge du flottement (celle de la lave quand elle bouge), la photo de la lave pour
    // la lumière des cartes, et la lueur derrière la carte du centre (pas dans le mur, ni pendant un lancement)
    const lavaMoving = lavaClockRunning(now)
    if (lavaMoving) {
      if (!this.onLavaClock) this.clockOffset = this.floatClock - lavaLink.time
      this.floatClock = lavaLink.time + this.clockOffset
    } else this.floatClock += Math.min(dt, 0.1) * OWN_CLOCK_SPEED
    this.onLavaClock = lavaMoving
    const clock = this.floatClock
    this.cardLight.update(clock)
    // (pendant l'avant-lancement, la carte du jeu bouge : on la suit à chaque image, la lueur de la lave aussi)
    if (now - this.measuredAt > MEASURE_EVERY_MS || !waveDone(this.stageWave, now)) this.measureScreen(now)
    // (carte passée dans la fiche du jeu : la lueur s'éteint en douceur, elle se rallume à son retour)
    const away = this.handoffHidden && !this.liveShot?.halo
    const halo = this.items.length > 0 && !this.dimmed && !away ? carousel * calm : 0
    if (Math.abs(halo - lavaLink.halo) > 0.004 || (halo === 0) !== (lavaLink.halo === 0)) {
      lavaLink.halo = halo
      notifyLava()
    }
    // (la lave fait la lueur : l'ancienne image floue de la jaquette n'est plus qu'un léger renfort)
    // (lave cachée par une image du jeu, components/HubBackdrop.tsx : la lueur ne vient plus d'elle)
    const ambientScale = lavaLink.drawn && !lavaLink.covered ? AMBIENT_WITH_LAVA : 1
    if (this.gridOn || z > 0) {
      // Le mur défile doucement vers la rangée du jeu choisi
      const k = 1 - Math.exp(-Math.min(dt, 0.1) * 14)
      this.gridScroll += (grid.targetScroll - this.gridScroll) * k
      if (Math.abs(grid.targetScroll - this.gridScroll) < 0.001) this.gridScroll = grid.targetScroll
    }
    // Autre place que celle du début (carouselLayout.ts) : où est la carte du jeu choisi au repos (les cartes s'y
    // replient quand on descend dans les étages)
    const restPose = this.poseAt(0)
    const anchorX = restPose?.x ?? 0
    /** Jusqu'où dépasse le paquet de cartes repliées (px) : un peu plus que la largeur de la carte choisie. */
    const foldReach = (restPose?.scale ?? 1) * w * FOLD_REACH
    // Brume seulement devant la lave : devant une image du jeu, le voile des cartes de côté redevient sombre
    this.hazeShare += ((lavaLink.covered ? 0 : 1) - this.hazeShare) * (1 - Math.exp(-Math.min(dt, 0.1) * 6))
    if (Math.abs((lavaLink.covered ? 0 : 1) - this.hazeShare) < 0.002) this.hazeShare = lavaLink.covered ? 0 : 1
    const hazeShare = this.hazeShare
    const veilDark = HAZE_DARK + (VEIL_DARK_NO_HAZE - HAZE_DARK) * (1 - hazeShare)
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
      if (this.selectedHidden && index === this.selected) item.root.visible = false
      if (this.solo && index !== this.selected) item.root.visible = false
      if (!item.root.visible) return
      const selected = item.selectedAt >= 0
      // Entre le centre et la 1re place de côté (|écart| < 1), on passe en douceur de l'un à l'autre
      const side = Math.max(-1, Math.min(1, offset))
      const centered = Math.max(0, 1 - dist) // 1 = pile au centre, 0 = sur le côté
      const hover = item.hover.value(now)
      const focus = item.focus.value(now)
      // Repli des étages : la vague part du centre (la carte du centre d'abord, les plus lointaines en dernier)
      const fold = folding ? waveValue(this.foldWave, item.foldFrom, now, dist) * carousel : 0 // (pas dans le mur)
      // Avant-lancement : la carte du jeu se décale, les autres s'écartent (la même vague, partie du centre)
      const stage = !staging
        ? 0
        : (index === this.selected ? this.stageSel : waveValue(this.stageWave, item.stageFrom, now, dist)) * carousel
      const aside = Math.min(dist, 1) // 0 = la carte du centre, 1 = une carte de côté

      // Taille dans le mur (la boîte choisie est un peu plus grande, la boîte survolée aussi)
      const gridScale = GRID_SCALE * (1 + (GRID_FOCUS_SCALE - 1) * focus + 0.05 * hover)
      // Place dans le carrousel. Celui du début (3D, au milieu, en grand) : mêmes formules que l'ancien CSS, avec un
      // écart continu. Une autre place, ou à plat : carouselLayout.ts (la carte est centrée sur sa place).
      const pose = this.poseAt(offset)
      const spread = dist <= 1 ? offset * w * 1.3 : Math.sign(offset) * (w * 1.3 + (dist - 1) * w * 0.34)
      let x = spread * (1 - FOLD_GATHER * fold)
      if (pose) {
        // (paquet serré : plus une carte est loin, plus elle se rapproche ; l'ordre des cartes ne change jamais)
        const away = pose.x - anchorX
        const packed = Math.sign(away) * foldReach * (1 - Math.exp(-Math.abs(away) / foldReach))
        x = anchorX + away + (packed - away) * fold
      }
      const carouselScale = pose ? pose.scale : 1 + (FOCUS_SCALE - 1) * centered
      // (la carte grandit depuis son bas : son pied est posé de façon que son CENTRE soit à sa place)
      let carouselY = (pose ? pose.y + h / 2 - (carouselScale * h) / 2 : h / 2) - FOLD_SINK * fold * aside * (pose ? pose.scale / FOCUS_SCALE : 1)
      const foldBack = pose ? (FOLD_DEPTH_POSED + Math.min(dist, 10) * FOLD_STACK) * fold * aside : FOLD_DEPTH * fold * aside
      const carouselZ = (pose ? pose.z : Math.min(dist, 1) * -170 - dist * 4) - foldBack
      if (pose && foldBack > 0) {
        // Une carte qui recule glisse vers le point de fuite (le milieu de l'écran). Carrousel dans un coin : elle
        // partait vers le milieu pendant que le repli la tirait vers la carte choisie (trajet en zigzag). On la
        // repousse d'autant : à l'écran, elle ne bouge que par le repli.
        const k = (PERSPECTIVE - carouselZ) / (PERSPECTIVE - pose.z)
        const centerY = this.floorY + carouselY - h / 2 + (carouselScale * h) / 2
        x *= k
        carouselY += centerY * (k - 1)
      }
      const carouselTurn = (pose ? pose.rotY : side * -40 * DEG) * (1 + FOLD_TURN * fold)
      // (bout du carrousel, carte d'avant quand il est à gauche : elle s'efface ; toutes visibles dans le mur)
      const fade = pose ? mix(pose.fade, 1) : 1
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

      // Voile sombre : plus une boîte est loin du centre, plus elle est sombre (sauf survolée).
      // Dans le mur : toutes un peu voilées, sauf la boîte choisie et celle sous la souris.
      // Ce voile n'est plus tout noir : une part est de la BRUME, de la couleur de la lave derrière la carte
      // (cardLight.ts), l'autre assombrit encore un peu la carte. Une carte du fond se fond dans la lampe.
      const farShade = pose ? FAR_SHADE_POSED : FAR_SHADE_NO_HAZE + (FAR_SHADE - FAR_SHADE_NO_HAZE) * hazeShare
      const shade = dist < 1 ? 0.155 * dist : Math.min(dist * 0.035 + 0.12, farShade)
      // (Dans le mur, toutes les cartes sont à la même distance : pas de brume, le voile reste sombre comme avant.)
      const carouselVeil = shade + (0.02 - shade) * hover * (1 - centered)
      const veil = mix(carouselVeil, 0.28 * (1 - Math.max(focus, hover)))
      item.frontMaterial.color.setScalar(Math.pow(1 - mix(carouselVeil * veilDark, veil), 2.2)) // couleurs « linéaires »
      const lightUniforms = item.light.material.uniforms
      lightUniforms.uHaze.value = carouselVeil * HAZE_AMOUNT * hazeShare * carousel
      // (la carte du jeu qui se lance perd sa lumière : elle rejoint l'image fixe de l'écran de chargement)
      lightUniforms.uLight.value = (1 - veil * 0.5) * (index === this.selected ? calm : 1)
      lightUniforms.uSide.value = Math.abs(side) * carousel
      const glow = mix(centered, focus)
      ;(item.glow.material as MeshBasicMaterial).opacity = glow * fade
      ;(item.shadow.material as MeshBasicMaterial).opacity = (1 - glow) * fade
      item.frontMaterial.opacity = fade
      lightUniforms.uFade.value = fade
      item.glow.visible = glow * fade > 0.001
      if (fade < 0.002) item.root.visible = false // (effacée : rien à dessiner, et pas de clic dessus)
      if (item.ambient) {
        const opacity = item.ambientOpacity.value(now) * carousel * ambientScale * fade // (pas de lueur dans le mur)
        ;(item.ambient.material as MeshBasicMaterial).opacity = opacity
        item.ambient.visible = opacity > 0.001
        // Autre place que le milieu de l'écran : la carte est loin du point de fuite, et la lueur, plus loin
        // qu'elle, se voyait décalée vers le milieu (tache claire d'un seul côté de la carte). On la pousse
        // d'autant vers l'extérieur : elle reste pile derrière la carte.
        const pull = this.free ? AMBIENT_BACK / (PERSPECTIVE - item.root.position.z) : 0
        const centerY = this.floorY + item.root.position.y - h / 2 + (item.wrap.scale.x * h) / 2
        item.ambient.position.x = item.root.position.x * pull
        item.ambient.position.y = -this.boxH * 0.04 + centerY * pull
      }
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
          uniforms.uSheenAlpha.value = carousel * calm
        }
      }
    }
    uniforms.uGlare.value.copy(this.glare)
    uniforms.uGlareAlpha.value =
      this.glareOpacity.value(now) * carousel * calm * Math.min(1, Math.max(0, (now - this.shownAt) / 400))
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
   * Où est l'étagère dans la fenêtre ? Sert à deux choses (voir lava/lavaLink.ts) : les cartes savent quel morceau
   * de la photo de la lave est derrière elles, et la lave sait où est la carte du centre pour faire sa lueur.
   * (La place « au repos » de la carte du centre : la lueur ne suit ni son flottement ni son inclinaison.)
   */
  private measureScreen(now = performance.now()): void {
    this.measuredAt = now
    const rect = this.renderer.domElement.getBoundingClientRect()
    const ratio = this.renderer.getPixelRatio()
    this.cardLight.setScreen(rect.left * ratio, (window.innerHeight - rect.bottom) * ratio, window.innerWidth * ratio, window.innerHeight * ratio)
    // (autre place que celle du début : la carte du jeu choisi, au repos, est là où carouselLayout.ts la pose)
    const rest = this.poseAt(0)
    const s = rest ? rest.scale : FOCUS_SCALE
    const cx = rest ? rest.x : 0
    const cy = rest ? this.floorY + rest.y : this.floorY + (this.boxH * s) / 2
    const center = new Vector3(cx, cy, this.boxD * s).project(this.camera)
    const corner = new Vector3(cx + (this.boxW * s) / 2, cy + (this.boxH * s) / 2, this.boxD * s).project(this.camera)
    const x = rect.left + ((center.x + 1) / 2) * rect.width
    const y = rect.top + ((1 - center.y) / 2) * rect.height
    // (avant-lancement : la carte du jeu est décalée, et un peu plus grande)
    const st = this.stageSel
    const grow = 1 + (STAGE_SCALE - 1) * st
    const card = {
      x: x + st * this.stageMove.dx,
      y: y - st * this.stageMove.dy,
      width: (corner.x - center.x) * rect.width * grow,
      height: (corner.y - center.y) * rect.height * grow,
      reach: 0
    }
    const far = this.poseAt(REACH_CARDS)
    card.reach = far ? (Math.abs(new Vector3(far.x, cy, this.boxD * s).project(this.camera).x - center.x) / 2) * rect.width : card.width
    const old = lavaLink.card
    const moved = !old || [old.x - card.x, old.y - card.y, old.width - card.width, old.height - card.height, old.reach - card.reach].some((d) => Math.abs(d) > 0.5)
    if (!moved || !Number.isFinite(x + y + card.width + card.height)) return
    lavaLink.card = card
    notifyLava()
  }

  dispose(): void {
    this.disposed = true
    window.clearTimeout(this.refreshTimer)
    lavaLink.listeners = Math.max(0, lavaLink.listeners - 1)
    if (lavaLink.listeners === 0) {
      lavaLink.card = null
      lavaLink.halo = 0
    }
    notifyLava()
    this.cardLight.dispose()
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
    this.glowTexture?.dispose()
    this.overlay.material.dispose()
    this.renderer.dispose()
  }
}

