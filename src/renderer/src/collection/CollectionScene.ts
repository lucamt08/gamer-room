// L'étagère de la Collection, en 3D (WebGL, three.js) : un meuble à plusieurs étages, avec les boîtes posées
// dessus, de face (on voit les jaquettes). Les boîtes sont faites comme de vrais boîtiers (caseModel.ts) : deux
// coques arrondies, une fente qui montre l'ouverture, une tranche qui sert de charnière, un disque dedans.
// Leurs vraies proportions sont dans caseStyles.ts (la boîte PC est plus haute, la PS5 plus fine).
//
//  - la souris sur une boîte l'INCLINE un peu (comme le carrousel du hub) et fait glisser un reflet sur la jaquette,
//    sur l'étagère comme sur la boîte inspectée (ouverte ou fermée) ;
//  - DEUX VUES (setItems) : « spines », les boîtes rangées comme des LIVRES (on ne voit que leur tranche), un
//    étage par catégorie (PS4, PS5, PC) avec son nom ; « face », les boîtes de face, en grille, qu'on fait défiler.
//    En passant de l'une à l'autre, les boîtes qui restent pivotent jusqu'à leur nouvelle place ;
//  - la boîte choisie (souris, flèches, manette) avance un peu et s'éclaire d'une lueur de la palette ; en livre,
//    elle sort à moitié du rang, comme un livre qu'on attrape ;
//  - « inspecter » (clic, Entrée, A) : la boîte SORT de l'étagère, vient au premier plan à gauche, tourne doucement ;
//    on la fait pivoter au glisser de la souris ou avec gauche / droite (tranche, dos). Le reste s'assombrit ;
//  - inspectée, on peut l'OUVRIR (clic sur la boîte, Entrée, A) : le couvercle tourne sur sa charnière, le disque
//    du jeu apparaît ;
//  - les étages défilent à la molette, ou tout seuls pour garder la boîte choisie à l'écran.
//
// C'est un espace à part : pas de lampe à lave derrière (App.tsx la coupe pendant la Collection).
// Les couleurs du meuble viennent de la palette (variables CSS lues à l'ouverture), celles des boîtiers de
// caseStyles.ts. Comme l'étagère du hub (shelf3d/), 1 unité 3D = 1 pixel d'écran sur le plan z = 0.
// Les reflets viennent d'une « pièce » virtuelle (RoomEnvironment) qui se reflète dans le plastique brillant.
// L'image n'est redessinée que quand quelque chose bouge (sinon la carte graphique se repose).
// Les faces d'une boîte ne sont préparées que pour les étages proches de l'écran (beaucoup de jeux = beaucoup
// d'images), et libérées quand ils s'éloignent.

import {
  AdditiveBlending,
  AmbientLight,
  BoxGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Raycaster,
  Scene,
  Vector2,
  WebGLRenderer,
  type MeshPhysicalMaterial,
  type Vector3,
  type Object3D
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { CollectionPlatform } from '@shared/types'
import type { CollectionItem } from './buildCollection'
import { CASES } from './caseStyles'
import { drawDisc, drawFaces } from './boxTextures'
import { CaseKit, OPEN_ANGLE, buildCase, buildDisc, sleeveMaterial, toTexture, type CaseParts } from './caseModel'

/** Distance de la caméra (comme l'étagère du hub). */
const PERSPECTIVE = 1300
/** Place laissée en haut pour le titre et les filtres, et en bas pour la légende (px). */
const TOP_SPACE = 150
const BOTTOM_SPACE = 90
/** Étages préparés en plus de ceux à l'écran (au-dessus et au-dessous), et au-delà desquels on libère. */
const PREPARE_ROWS = 1
const RELEASE_ROWS = 3
/** Faces préparées en même temps (chacune charge une jaquette). */
const MAX_LOADING = 4
/** Les deux façons de ranger les boîtes : comme des livres (tranche visible) ou de face. */
export type CollectionView = 'spines' | 'face'
/** Ordre des catégories dans la vue « livres ». */
const CATEGORY_ORDER: CollectionPlatform[] = ['ps4', 'ps5', 'pc']
const CATEGORY_NAMES: Record<CollectionPlatform, string> = { ps4: 'PS4', ps5: 'PS5', pc: 'PC' }
/** Inclinaison maximale (radians) quand la souris est au bord d'une boîte (le hub : 24° et 14°). */
const MAX_TILT_LEFT_RIGHT = (20 * Math.PI) / 180
const MAX_TILT_UP_DOWN = (13 * Math.PI) / 180

interface Palette {
  accent: Color
  accentCss: string
  accent2Css: string
  wood: Color
  bg: Color
}

/** Ce qui s'anime d'une boîte. */
interface Pose {
  x: number
  y: number
  z: number
  rotY: number
  rotX: number
  scale: number
  /** Inclinaison qui suit la souris. */
  tiltX: number
  tiltY: number
  /** Ouverture du couvercle (0 = fermée, 1 = ouverte). */
  open: number
}

interface BoxItem {
  item: CollectionItem
  parts: CaseParts
  /** Matériaux propres à cette boîte : jaquette (devant), tranche, dos (le reste est commun, voir CaseKit). */
  front: MeshPhysicalMaterial
  spine: MeshPhysicalMaterial
  back: MeshPhysicalMaterial
  textured: 'no' | 'loading' | 'yes'
  /** Place sur l'étagère (scène, sans le défilement). */
  homeX: number
  homeY: number
  /** Son rang (numéro), et ce rang en pixels dans le contenu (haut, hauteur) : défilement, images préparées. */
  row: number
  rowTop: number
  rowH: number
  /** Boîte qui vient d'être créée : posée directement à sa place (elle n'arrive pas du milieu de l'écran). */
  fresh: boolean
  /** Position actuelle et visée (animées en douceur). */
  cur: Pose
  target: Pose
}

export interface CollectionSceneEvents {
  /** La souris passe sur une boîte (son numéro), ou sur rien (null). */
  onHover: (index: number | null) => void
  /** Clic sur une boîte. */
  onClick: (index: number) => void
  /** Clic sur la boîte inspectée (l'ouvrir ou la fermer). */
  onClickInspected: () => void
  /** Clic à côté de la boîte inspectée (pour la ranger). */
  onClickOutside: () => void
}

/** Lit une couleur de la palette (variable CSS « r, g, b » ou « #rrggbb »). */
function cssColor(name: string): Color {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return new Color(value.includes(',') ? `rgb(${value})` : value || '#888888')
}

function readPalette(): Palette {
  const accent = cssColor('--accent-rgb')
  const glass = cssColor('--glass-rgb')
  const bg = cssColor('--bg')
  // Le bois du meuble : la teinte du verre de la palette, éclaircie (lisible sur le fond sombre)
  const wood = glass.clone().lerp(new Color(1, 1, 1), 0.16).lerp(accent, 0.06)
  const style = getComputedStyle(document.documentElement)
  return {
    accent,
    accentCss: style.getPropertyValue('--accent').trim() || `#${accent.getHexString()}`,
    accent2Css: style.getPropertyValue('--accent-2').trim() || `#${accent.getHexString()}`,
    wood,
    bg
  }
}

/** Lueur douce (dégradé rond) posée derrière la boîte choisie. */
function glowTexture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255, 255, 255, 0.9)')
  g.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new CanvasTexture(canvas)
}

/** La classification d'âge d'une boîte, en texte (pour voir si elle a changé). */
function ratingText(item: CollectionItem): string {
  const r = item.rating
  return r ? `${r.agency} ${r.rating} ${r.descriptors.join(',')}` : ''
}

const REST: Pose = { x: 0, y: 0, z: 0, rotY: 0, rotX: 0, scale: 1, tiltX: 0, tiltY: 0, open: 0 }

export class CollectionScene {
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(45, 1, 10, 5000)
  private palette = readPalette()
  private boxes: BoxItem[] = []
  /** Ce qui est commun aux boîtes d'un même format. */
  private kits = new Map<CollectionPlatform, CaseKit>()
  /** Morceau visé à la souris → sa boîte. */
  private pickMap = new Map<Object3D, BoxItem>()
  /** Le meuble : planches et montants (refaits quand la taille ou le nombre de jeux change). */
  private furniture: Mesh[] = []
  private woodMaterial: MeshLambertMaterial
  private edgeMaterial: MeshBasicMaterial
  private glow: Mesh
  private dim: Mesh
  /** Le disque, posé dans la boîte inspectée quand elle est ouverte. */
  private disc = buildDisc()
  private discKey: string | null = null
  /** Petite lumière qui suit la souris : un reflet qui glisse sur le plastique de la boîte survolée. */
  private glare = new PointLight(0xffffff, 0, 450, 2)
  private width = 1
  private height = 1
  /** Millimètres → pixels (la taille des boîtes suit la hauteur de l'écran). */
  private mm = 1
  private view: CollectionView = 'spines'
  /** Les rangs (numéros des boîtes de chacun), pour monter / descendre au clavier et à la manette. */
  private rows: number[][] = []
  /** Noms des catégories posés au-dessus de leurs étages (vue « livres »). */
  private labels: Mesh<PlaneGeometry, MeshBasicMaterial>[] = []
  private scroll = 0
  private scrollTarget = 0
  private maxScroll = 0
  private selected = -1
  private inspected = -1
  /** La boîte inspectée est-elle ouverte ? */
  private opened = false
  /** Boîte sous la souris (inclinée), ou -1. */
  private hovered = -1
  /** Rotation de la boîte inspectée : quarts de tour choisis (gauche / droite) + glisser de la souris. */
  private turnSteps = 0
  private dragTurn = 0
  private drag: { x: number; turn: number; moved: boolean } | null = null
  private loading = 0
  private frame = 0
  private lastTime = 0
  private stillSince = 0
  private disposed = false
  private raycaster = new Raycaster()
  private pointer = new Vector2()
  private resizeObserver: ResizeObserver

  constructor(
    private container: HTMLElement,
    private events: CollectionSceneEvents
  ) {
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setClearColor(0x000000, 0)
    container.appendChild(this.renderer.domElement)

    // Les reflets : une pièce virtuelle éclairée, qui se reflète dans le plastique brillant des boîtes
    const pmrem = new PMREMGenerator(this.renderer)
    const room = new RoomEnvironment()
    this.scene.environment = pmrem.fromScene(room, 0.04).texture
    this.scene.environmentIntensity = 0.3
    room.dispose()
    pmrem.dispose()

    this.scene.add(new AmbientLight(0xffffff, 0.55))
    const light = new DirectionalLight(0xffffff, 1.4)
    light.position.set(-0.45, 0.8, 1)
    this.scene.add(light)
    this.scene.add(this.glare)

    this.woodMaterial = new MeshLambertMaterial({ color: this.palette.wood })
    this.edgeMaterial = new MeshBasicMaterial({ color: this.palette.accent, transparent: true, opacity: 0.35 })
    for (const platform of Object.keys(CASES) as CollectionPlatform[]) this.kits.set(platform, new CaseKit(platform))

    this.glow = new Mesh(
      new PlaneGeometry(1, 1),
      new MeshBasicMaterial({ map: glowTexture(), color: this.palette.accent, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false })
    )
    this.scene.add(this.glow)
    // Voile qui assombrit l'étagère pendant l'inspection (couleur du fond de la palette)
    this.dim = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: this.palette.bg, transparent: true, opacity: 0, depthWrite: false }))
    this.dim.position.z = 300
    this.scene.add(this.dim)
    this.disc.visible = false

    const canvas = this.renderer.domElement
    canvas.addEventListener('pointermove', this.onPointerMove)
    canvas.addEventListener('pointerleave', this.onPointerLeave)
    canvas.addEventListener('pointerdown', this.onPointerDown)
    window.addEventListener('pointerup', this.onPointerUp)
    canvas.addEventListener('wheel', this.onWheel, { passive: false })
    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(container)
    this.resize()
  }

  /** La boîte du rang du dessus / du dessous la plus proche (clavier, manette), ou la même s'il n'y en a pas. */
  neighbor(index: number, direction: 'up' | 'down'): number {
    const box = this.boxes[index]
    if (!box) return index
    const row = this.rows[box.row + (direction === 'up' ? -1 : 1)]
    if (!row || row.length === 0) return index
    let best = row[0]
    for (const i of row) if (Math.abs(this.boxes[i].homeX - box.homeX) < Math.abs(this.boxes[best].homeX - box.homeX)) best = i
    return best
  }

  /** La boîte inspectée est-elle ouverte ? */
  get isOpen(): boolean {
    return this.opened
  }

  /**
   * Remplace les boîtes affichées (filtre changé, jeux arrivés…) et choisit la vue. Changer de vue anime les boîtes
   * qui restent (elles pivotent jusqu'à leur nouvelle place) ; sinon tout est remis en place d'un coup.
   */
  setItems(items: CollectionItem[], view: CollectionView = this.view): void {
    const viewChanged = view !== this.view
    this.view = view
    // On garde les boîtes déjà préparées des jeux toujours présents (mêmes jaquette et format)
    const inspectedKey = this.boxes[this.inspected]?.item.key
    const old = new Map(this.boxes.map((b) => [b.item.key, b]))
    const kept = new Set<BoxItem>()
    this.boxes = items.map((item) => {
      const previous = old.get(item.key)
      if (previous && previous.item.coverUrl === item.coverUrl && previous.item.box === item.box) {
        // Sa classification d'âge vient d'arriver (ou a changé) : ses faces seront redessinées avec le PEGI
        const ratingChanged = ratingText(previous.item) !== ratingText(item)
        previous.item = item
        // (l'ancienne image reste affichée jusqu'à la nouvelle : pas de boîte vide entre les deux)
        if (ratingChanged && previous.textured === 'yes') previous.textured = 'no'
        kept.add(previous)
        return previous
      }
      return this.createBox(item)
    })
    for (const box of old.values()) if (!kept.has(box)) this.disposeBox(box)
    this.selected = Math.min(this.selected, this.boxes.length - 1)
    this.hovered = -1
    // (la boîte inspectée reste dehors si son jeu est toujours là : une jaquette qui arrive ne la range pas)
    this.inspected = inspectedKey ? this.boxes.findIndex((b) => b.item.key === inspectedKey) : -1
    if (this.inspected < 0) this.setOpen(false)
    // (boîte refaite pendant qu'elle est ouverte, ex. nouvelle jaquette : le disque y revient)
    else if (this.opened && !this.disc.parent) void this.putDisc(this.boxes[this.inspected])
    if (viewChanged) {
      this.selected = -1 // (le prochain setSelected refait défiler jusqu'à la boîte choisie)
      this.scrollTarget = 0
    }
    this.layout(!viewChanged)
  }

  private createBox(item: CollectionItem): BoxItem {
    const style = CASES[item.box]
    const front = sleeveMaterial(style.caseColor)
    const spine = sleeveMaterial(style.caseColor)
    const back = sleeveMaterial(style.caseColor)
    const parts = buildCase(this.kits.get(item.box)!, front, spine, back)
    this.scene.add(parts.root)
    const box: BoxItem = { item, parts, front, spine, back, textured: 'no', homeX: 0, homeY: 0, row: 0, rowTop: 0, rowH: 1, fresh: true, cur: { ...REST }, target: { ...REST } }
    for (const mesh of parts.pickable) this.pickMap.set(mesh, box)
    return box
  }

  private disposeBox(box: BoxItem): void {
    if (this.disc.parent && this.disc.parent === box.parts.tilt) box.parts.tilt.remove(this.disc)
    if (this.discKey === box.item.key) this.discKey = null // (nouvelle jaquette : le disque sera redessiné)
    this.scene.remove(box.parts.root)
    for (const mesh of box.parts.pickable) this.pickMap.delete(mesh)
    for (const material of [box.front, box.spine, box.back]) {
      material.map?.dispose()
      material.dispose()
    }
  }

  /** Taille de la fenêtre changée : tout est recalculé. */
  private resize(): void {
    const rect = this.container.getBoundingClientRect()
    this.width = Math.max(1, rect.width)
    this.height = Math.max(1, rect.height)
    this.renderer.setSize(this.width, this.height, false)
    this.renderer.domElement.style.width = '100%'
    this.renderer.domElement.style.height = '100%'
    this.camera.aspect = this.width / this.height
    this.camera.fov = (2 * Math.atan(this.height / 2 / PERSPECTIVE) * 180) / Math.PI
    this.camera.position.set(0, 0, PERSPECTIVE)
    this.camera.updateProjectionMatrix()
    this.dim.scale.set(this.width * 2, this.height * 2, 1)
    this.layout(true)
  }

  /** Place les boîtes et refait le meuble. `instant` : sans animation (les boîtes neuves, elles, ne volent jamais). */
  private layout(instant: boolean): void {
    // Hauteur d'une boîte PC à l'écran. Les livres sont vus de plus loin (on voit plus d'étages d'un coup).
    const boxH =
      this.view === 'spines'
        ? Math.min(250, Math.max(120, this.height * 0.2))
        : Math.min(340, Math.max(150, this.height * 0.27))
    this.mm = boxH / CASES.pc.height
    const plank = Math.max(10, boxH * 0.06)
    const usable = this.width * 0.86
    // Chaque rang : ses boîtes, le haut de sa planche (repère de la page, vers le bas), et le nom de sa catégorie
    const rows: { indices: number[]; start: number; plankTop: number; label: string | null }[] = []
    let cursor = TOP_SPACE // (repère de la page : y vers le bas)
    let shelfW: number

    if (this.view === 'face') {
      // De face : une grille de boîtes, toutes la même place
      const boxW = CASES.pc.width * this.mm
      const gap = boxW * 0.2
      const slot = boxW + gap
      const cols = Math.max(1, Math.floor((usable + gap) / slot))
      shelfW = cols * slot
      for (let first = 0; first < this.boxes.length; first += cols) {
        const indices = Array.from({ length: Math.min(cols, this.boxes.length - first) }, (_, i) => first + i)
        const plankTop = cursor + boxH + boxH * 0.12
        rows.push({ indices, start: cursor, plankTop, label: null })
        indices.forEach((index, col) => (this.boxes[index].homeX = -shelfW / 2 + slot * (col + 0.5)))
        cursor = plankTop + plank + boxH * 0.18
      }
    } else {
      // Comme des livres : serrés les uns contre les autres, un nouveau rang à chaque catégorie (ou rang plein)
      shelfW = usable
      const left = -shelfW / 2 + plank
      const gap = 1.2 * this.mm
      let x = left
      let row: (typeof rows)[number] | null = null
      let rowMaxH = 0
      let category: CollectionPlatform | null = null
      const closeRow = (): void => {
        if (!row) return
        row.plankTop = cursor + rowMaxH + boxH * 0.03
        cursor = row.plankTop + plank + boxH * 0.16
        row = null
      }
      this.boxes.forEach((box, index) => {
        const style = CASES[box.item.box]
        const bookW = style.depth * this.mm
        const newCategory = box.item.box !== category
        if (!row || newCategory || x + bookW > left + shelfW - 2 * plank) {
          closeRow()
          const label = newCategory ? this.categoryLabel(box.item.box) : null
          const start = cursor
          if (label) cursor += boxH * 0.2 // (la place du nom de la catégorie, au-dessus de son premier rang)
          row = { indices: [], start, plankTop: 0, label }
          rows.push(row)
          rowMaxH = 0
          x = left
          category = box.item.box
        }
        row.indices.push(index)
        box.homeX = x + bookW / 2
        x += bookW + gap
        rowMaxH = Math.max(rowMaxH, style.height * this.mm)
      })
      closeRow()
    }
    if (rows.length === 0) rows.push({ indices: [], start: TOP_SPACE, plankTop: TOP_SPACE + boxH, label: null })

    const contentHeight = cursor - TOP_SPACE
    this.maxScroll = Math.max(0, contentHeight - (this.height - TOP_SPACE - BOTTOM_SPACE))
    this.scrollTarget = Math.min(this.scrollTarget, this.maxScroll)
    if (instant) this.scroll = this.scrollTarget

    this.rows = rows.map((r) => r.indices)
    rows.forEach((r, rowIndex) => {
      const next = rows[rowIndex + 1]?.start ?? cursor
      for (const index of r.indices) {
        const box = this.boxes[index]
        box.row = rowIndex
        box.rowTop = r.start - TOP_SPACE
        box.rowH = next - r.start
        // Repère de la scène (vers le haut, 0 = milieu de l'écran) : la boîte est posée sur sa planche
        box.homeY = this.height / 2 - r.plankTop + (CASES[box.item.box].height * this.mm) / 2
      }
    })

    // Le meuble : une planche par rang, deux montants, un fin liseré de lumière au bord des planches.
    // En livres, les boîtes sont tournées : leur largeur va vers nous, les planches sont plus profondes.
    for (const mesh of this.furniture) {
      this.scene.remove(mesh)
      mesh.geometry.dispose()
    }
    this.furniture = []
    this.clearLabels()
    const depth = this.view === 'spines' ? CASES.pc.width * this.mm * 1.06 : Math.max(60, CASES.pc.width * this.mm * 0.55)
    for (const r of rows) {
      const y = this.height / 2 - r.plankTop - plank / 2
      const board = new Mesh(new BoxGeometry(shelfW + plank * 2, plank, depth), this.woodMaterial)
      board.position.set(0, y, 0)
      board.userData.homeY = y
      const edge = new Mesh(new PlaneGeometry(shelfW + plank * 2, 1.5), this.edgeMaterial)
      edge.position.set(0, y + plank / 2 - 1, depth / 2 + 0.5)
      edge.userData.homeY = y + plank / 2 - 1
      this.furniture.push(board, edge)
      if (r.label) {
        // Le nom de la catégorie, à gauche, au-dessus de son premier rang
        const label = this.makeLabel(r.label, boxH * 0.11)
        const labelY = this.height / 2 - (r.start + boxH * 0.1)
        label.position.set(-shelfW / 2 + plank + label.scale.x / 2, labelY, depth / 2)
        label.userData.homeY = labelY
        this.labels.push(label)
        this.scene.add(label)
      }
    }
    const top = this.height / 2 - TOP_SPACE + boxH * 0.15
    const bottom = this.height / 2 - rows[rows.length - 1].plankTop - plank
    for (const side of [-1, 1]) {
      const post = new Mesh(new BoxGeometry(plank, top - bottom, depth), this.woodMaterial)
      post.position.set(side * (shelfW / 2 + plank * 1.5), (top + bottom) / 2, 0)
      post.userData.homeY = (top + bottom) / 2
      this.furniture.push(post)
    }
    for (const mesh of this.furniture) this.scene.add(mesh)

    this.updateTargets()
    for (const box of this.boxes) {
      if (instant || box.fresh) Object.assign(box.cur, box.target)
      box.fresh = false
    }
    this.wake()
  }

  /** Le nom d'une catégorie et son nombre de jeux, ex. « PS4 · 23 jeux ». */
  private categoryLabel(platform: CollectionPlatform): string {
    const count = this.boxes.filter((b) => b.item.box === platform).length
    return `${CATEGORY_NAMES[platform]} · ${count} jeu${count > 1 ? 'x' : ''}`
  }

  /** Un texte posé dans la scène (couleur du texte de la palette), haut de `height` pixels. */
  private makeLabel(text: string, height: number): Mesh<PlaneGeometry, MeshBasicMaterial> {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!
    const font = `700 64px ${getComputedStyle(document.body).fontFamily || 'sans-serif'}`
    ctx.font = font
    canvas.width = Math.ceil(ctx.measureText(text).width) + 16
    canvas.height = 88
    ctx.font = font
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#ffffff'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, 8, 46)
    const material = new MeshBasicMaterial({ map: toTexture(canvas), transparent: true, depthWrite: false })
    const mesh = new Mesh(new PlaneGeometry(1, 1), material)
    mesh.scale.set((height * canvas.width) / canvas.height, height, 1)
    return mesh
  }

  private clearLabels(): void {
    for (const label of this.labels) {
      this.scene.remove(label)
      label.geometry.dispose()
      label.material.map?.dispose()
      label.material.dispose()
    }
    this.labels = []
  }

  /** Où chaque boîte doit aller (étagère, choisie, ou inspectée), et son ouverture. */
  private updateTargets(): void {
    this.boxes.forEach((box, index) => {
      const t = box.target
      const style = CASES[box.item.box]
      if (index === this.inspected) {
        // Au premier plan, à gauche (la fiche est à droite), assez grande pour bien voir la jaquette.
        // Ouverte, elle est deux fois plus large : un peu plus petite, et décalée pour que tout reste à l'écran.
        // (ouverte : sa largeur à l'écran, deux boîtes côte à côte, ne dépasse pas la moitié gauche)
        const openWidthLimit = (this.width * 0.5 * style.height) / (2 * style.width)
        const wanted = this.opened ? Math.min(this.height * 0.58, openWidthLimit) : this.height * 0.66
        const size = style.height * this.mm
        t.z = PERSPECTIVE * (1 - size / wanted)
        const depthScale = (PERSPECTIVE - t.z) / PERSPECTIVE
        if (this.opened) {
          // Le couvercle ouvert part à gauche de la charnière : le milieu de l'ensemble est au quart gauche
          const openWidth = (2 * style.width * wanted) / style.height // (px à l'écran)
          const middle = -this.width / 2 + this.width * 0.05 + openWidth / 2
          t.x = middle * depthScale + (style.width * this.mm) / 2
        } else t.x = -this.width * 0.2 * depthScale
        t.y = 0
        t.scale = this.mm
        t.rotX = 0
        t.rotY = this.turnSteps * (Math.PI / 2) + this.dragTurn
        // (l'inclinaison à la souris marche aussi sur la boîte inspectée, ouverte ou fermée)
        if (index !== this.hovered) {
          t.tiltX = 0
          t.tiltY = 0
        }
        t.open = this.opened ? 1 : 0
        return
      }
      const chosen = index === this.selected && this.inspected < 0
      t.rotX = 0
      t.open = 0
      if (this.view === 'spines') {
        // Un livre : la tranche face à nous (quart de tour). Choisi, il sort à moitié du rang.
        // (plus près de nous, il paraîtrait glisser de côté : on le recale pour qu'il sorte droit du rang. Pas en hauteur :
        // sa place suivrait mal le défilement)
        t.z = chosen ? style.width * this.mm * 0.25 : 0
        const depthScale = (PERSPECTIVE - t.z) / PERSPECTIVE
        t.x = box.homeX * depthScale
        t.y = box.homeY
        t.scale = this.mm
        t.rotY = Math.PI / 2
        t.tiltX = 0
        t.tiltY = 0
        return
      }
      t.x = box.homeX
      t.y = box.homeY + (chosen ? 10 : 0)
      t.z = chosen ? 46 : 0
      t.scale = this.mm * (chosen ? 1.05 : 1)
      t.rotY = chosen && index !== this.hovered ? -0.12 : 0
      if (index !== this.hovered) {
        t.tiltX = 0
        t.tiltY = 0
      }
    })
  }

  /** Choisit une boîte (souris, flèches, manette) et fait défiler les étages pour la garder à l'écran. */
  setSelected(index: number): void {
    if (index === this.selected) return
    this.selected = index
    const box = this.boxes[index]
    if (box) {
      const view = this.height - TOP_SPACE - BOTTOM_SPACE
      if (box.rowTop < this.scrollTarget) this.scrollTarget = box.rowTop
      else if (box.rowTop + box.rowH > this.scrollTarget + view) this.scrollTarget = box.rowTop + box.rowH - view
      this.scrollTarget = Math.max(0, Math.min(this.maxScroll, this.scrollTarget))
    }
    this.updateTargets()
    this.wake()
  }

  /** Sort une boîte de l'étagère pour l'inspecter (-1 : la remettre à sa place, fermée). */
  inspect(index: number): void {
    // (une boîte qui sort de l'étagère, ou y retourne, change de repère : on garde sa place à l'écran)
    const leaving = this.boxes[this.inspected]
    if (leaving && this.inspected !== index) leaving.cur.y -= this.scroll
    const coming = this.boxes[index]
    if (coming && this.inspected !== index) coming.cur.y += this.scroll
    this.inspected = index
    this.turnSteps = 0
    this.dragTurn = 0
    this.hovered = -1
    this.setOpen(false)
    this.updateTargets()
    this.wake()
  }

  /** Ouvre ou ferme la boîte inspectée (elle se remet de face pour qu'on voie le disque). */
  setOpen(open: boolean): void {
    if (open && this.inspected < 0) return
    this.opened = open
    if (open) {
      this.turnSteps = 0
      this.dragTurn = 0
      void this.putDisc(this.boxes[this.inspected])
    }
    this.updateTargets()
    this.wake()
  }

  /** Pose le disque du jeu dans la boîte (son image est dessinée une fois par jeu). */
  private async putDisc(box: BoxItem): Promise<void> {
    box.parts.tilt.add(this.disc)
    // Juste au-dessus du fond, au milieu (le support passe dans son trou)
    this.disc.position.set(0, 0, 0.1) // (le dessus du fond est à -0,35 mm : la moitié de la fente)
    this.disc.visible = true
    if (this.discKey === box.item.key) return
    this.discKey = box.item.key
    const canvas = await drawDisc(box.item, this.palette.accentCss, this.palette.accent2Css)
    if (this.disposed || this.discKey !== box.item.key) return
    this.disc.material.map?.dispose()
    this.disc.material.map = toTexture(canvas)
    this.disc.material.needsUpdate = true
    this.wake()
  }

  /** Tourne la boîte inspectée d'un quart de tour (gauche / droite : tranche, dos…). */
  turn(direction: -1 | 1): void {
    if (this.inspected < 0) return
    this.turnSteps += direction
    this.updateTargets()
    this.wake()
  }

  /** Fait défiler les étages (en pixels). */
  scrollBy(delta: number): void {
    this.scrollTarget = Math.max(0, Math.min(this.maxScroll, this.scrollTarget + delta))
    this.wake()
  }

  // --- Souris ---
  /** La boîte sous la souris (et le point touché), ou null. */
  private pick(event: PointerEvent | WheelEvent): { index: number; point: Vector3 } | null {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const targets = this.inspected >= 0 ? [this.boxes[this.inspected].parts.root] : this.boxes.map((b) => b.parts.root)
    for (const hit of this.raycaster.intersectObjects(targets, true)) {
      const box = this.pickMap.get(hit.object)
      if (box) return { index: this.boxes.indexOf(box), point: hit.point }
    }
    return null
  }

  /** Incline la boîte survolée vers la souris (comme le carrousel du hub), et y fait glisser un reflet. */
  private setHoverTilt(hit: { index: number; point: Vector3 } | null): void {
    const previous = this.hovered
    this.hovered = hit ? hit.index : -1
    if (hit) {
      const box = this.boxes[hit.index]
      const kit = this.kits.get(box.item.box)!
      // Où est la souris sur la boîte (0..1), mesuré sans son inclinaison (sinon elle se poursuivrait elle-même)
      const local = box.parts.root.worldToLocal(hit.point.clone())
      // (boîte inspectée ouverte : le couvercle est à gauche, l'ensemble va de -1,5 à +0,5 largeur)
      const open = hit.index === this.inspected && this.opened
      const x = Math.max(0, Math.min(1, open ? (local.x / kit.width + 1.5) / 2 : local.x / kit.width + 0.5))
      const y = Math.max(0, Math.min(1, 0.5 - local.y / kit.height))
      box.target.tiltY = (0.5 - x) * 2 * MAX_TILT_LEFT_RIGHT
      box.target.tiltX = -(y - 0.5) * 2 * MAX_TILT_UP_DOWN
      this.glare.position.set(hit.point.x, hit.point.y, hit.point.z + 140)
    }
    if (previous !== this.hovered) this.updateTargets()
    this.wake()
  }

  private onPointerMove = (event: PointerEvent): void => {
    if (this.drag) {
      const dx = event.clientX - this.drag.x
      if (Math.abs(dx) > 4) this.drag.moved = true
      this.dragTurn = this.drag.turn + dx * 0.012
      this.updateTargets()
      this.wake()
      return
    }
    const hit = this.pick(event)
    this.renderer.domElement.style.cursor = hit ? 'pointer' : ''
    // (un livre de profil ne s'incline pas : on ne voit que sa tranche)
    this.setHoverTilt(hit && (this.view === 'face' || hit.index === this.inspected) ? hit : null)
    // (sur l'étagère, la boîte survolée devient la boîte choisie ; inspectée, on la fait seulement bouger)
    if (hit && this.inspected < 0) this.events.onHover(hit.index)
  }

  private onPointerLeave = (): void => {
    if (this.hovered >= 0) this.setHoverTilt(null)
  }

  private onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0) return
    if (this.inspected >= 0) {
      // Glisser pour tourner la boîte ; un clic simple dessus l'ouvre / la ferme, à côté la range
      this.drag = { x: event.clientX, turn: this.dragTurn, moved: false }
      return
    }
    const hit = this.pick(event)
    if (hit) this.events.onClick(hit.index)
  }

  private onPointerUp = (event: PointerEvent): void => {
    const drag = this.drag
    this.drag = null
    if (!drag || drag.moved || this.inspected < 0) return
    if (this.pick(event)) this.events.onClickInspected()
    else this.events.onClickOutside()
  }

  private onWheel = (event: WheelEvent): void => {
    event.preventDefault()
    if (this.inspected >= 0) return
    this.scrollBy(event.deltaY)
    if (this.hovered >= 0) this.setHoverTilt(null)
  }

  // --- Faces des boîtes (préparées seulement près de l'écran) ---
  private updateTextures(): void {
    // (en pixels du contenu : les rangs n'ont pas tous la même hauteur)
    const unit = this.height * 0.4
    for (const box of this.boxes) {
      const top = box.rowTop - this.scroll
      const bottom = top + box.rowH
      const near = bottom > -PREPARE_ROWS * unit && top < this.height + PREPARE_ROWS * unit
      const far = bottom < -RELEASE_ROWS * unit || top > this.height + RELEASE_ROWS * unit
      if (near && box.textured === 'no' && this.loading < MAX_LOADING) void this.prepare(box)
      else if (far && box.textured !== 'loading' && box.front.map && this.boxes[this.inspected] !== box) this.release(box)
    }
  }

  private async prepare(box: BoxItem): Promise<void> {
    box.textured = 'loading'
    this.loading++
    try {
      const faces = await drawFaces(box.item, this.palette.accentCss, this.palette.accent2Css)
      if (this.disposed || !this.boxes.includes(box)) return
      for (const [material, canvas] of [
        [box.front, faces.front],
        [box.spine, faces.spine],
        [box.back, faces.back]
      ] as const) {
        material.map?.dispose()
        material.map = toTexture(canvas)
        material.color.set(0xffffff) // (la couleur multiplie l'image : blanc = l'image telle quelle)
        material.needsUpdate = true
      }
      box.textured = 'yes'
    } finally {
      this.loading--
      this.wake()
    }
  }

  private release(box: BoxItem): void {
    const color = new Color(CASES[box.item.box].caseColor)
    for (const material of [box.front, box.spine, box.back]) {
      material.map?.dispose()
      material.map = null
      material.color.copy(color)
      material.needsUpdate = true
    }
    box.textured = 'no'
  }

  // --- Animation ---
  /** Relance l'animation (elle s'arrête toute seule quand plus rien ne bouge). */
  private wake(): void {
    this.stillSince = 0
    if (this.frame || this.disposed) return
    this.lastTime = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }

  private tick = (now: number): void => {
    this.frame = 0
    const dt = Math.min(0.05, (now - this.lastTime) / 1000)
    this.lastTime = now
    const ease = 1 - Math.exp(-dt * 9)
    const quick = 1 - Math.exp(-dt * 14) // (l'inclinaison suit la souris de plus près)
    const slow = 1 - Math.exp(-dt * 5) // (le couvercle s'ouvre posément)
    let moving = Math.abs(this.scrollTarget - this.scroll) > 0.3
    this.scroll += (this.scrollTarget - this.scroll) * ease

    // Boîte inspectée : elle se balance très doucement (on voit que c'est un objet en 3D), moins quand elle est ouverte
    const sway = this.inspected >= 0 && !this.drag ? Math.sin(now / 1400) * (this.opened ? 0.07 : 0.16) : 0

    this.boxes.forEach((box, index) => {
      const { cur, target } = box
      const inspected = index === this.inspected
      // Sur l'étagère, cur.y est la place SUR le meuble : le défilement est ajouté seulement à l'affichage, comme pour
      // les planches (l'ajouter à la place visée la faisait arriver en retard : boîtes et étagère se décalaient).
      // Inspectée, elle reste fixe au premier plan.
      const shift = inspected ? 0 : this.scroll
      const ty = target.y
      for (const key of ['x', 'z', 'rotY', 'rotX', 'scale', 'tiltX', 'tiltY', 'open'] as const) {
        const goal = key === 'rotY' ? target.rotY + (inspected ? sway : 0) : target[key]
        const diff = goal - cur[key]
        if (Math.abs(diff) > (key === 'scale' ? 0.0005 : key === 'x' || key === 'z' ? 0.05 : 0.0005)) moving = true
        cur[key] += diff * (key === 'tiltX' || key === 'tiltY' ? quick : key === 'open' ? slow : ease)
      }
      const dy = ty - cur.y
      if (Math.abs(dy) > 0.05) moving = true
      cur.y += dy * ease
      const { root, tilt, hinge } = box.parts
      root.position.set(cur.x, cur.y + shift, cur.z)
      root.rotation.set(cur.rotX, cur.rotY, 0)
      root.scale.setScalar(cur.scale)
      tilt.rotation.set(cur.tiltX, cur.tiltY, 0)
      hinge.rotation.y = -cur.open * OPEN_ANGLE
      root.renderOrder = inspected ? 2 : 0
    })
    for (const mesh of [...this.furniture, ...this.labels]) mesh.position.y = (mesh.userData.homeY as number) + this.scroll

    // Le disque n'est là que dans la boîte inspectée, et seulement tant qu'elle est (un peu) ouverte
    const inspectedBox = this.boxes[this.inspected]
    if (this.disc.visible && (!inspectedBox || (!this.opened && inspectedBox.cur.open < 0.02))) {
      this.disc.visible = false
      this.disc.parent?.remove(this.disc)
    }

    // Reflet qui suit la souris : allumé seulement sur une boîte survolée
    const glareGoal = this.hovered >= 0 ? 16000 : 0 // (intensité physique : elle baisse avec le carré de la distance)
    if (Math.abs(glareGoal - this.glare.intensity) > 20) moving = true
    this.glare.intensity += (glareGoal - this.glare.intensity) * quick

    // Lueur derrière la boîte choisie, voile pendant l'inspection
    const chosen = this.boxes[this.inspected >= 0 ? this.inspected : this.selected]
    const glow = this.glow.material as MeshBasicMaterial
    const glowGoal = chosen ? (this.inspected >= 0 ? 0.55 : 0.4) : 0
    glow.opacity += (glowGoal - glow.opacity) * ease
    if (chosen) {
      const size = CASES[chosen.item.box].height * chosen.cur.scale * 1.9
      const glowShift = this.boxes.indexOf(chosen) === this.inspected ? 0 : this.scroll
      this.glow.position.set(chosen.cur.x, chosen.cur.y + glowShift, chosen.cur.z - 30)
      this.glow.scale.set(size, size, 1)
    }
    const dim = this.dim.material as MeshBasicMaterial
    const dimGoal = this.inspected >= 0 ? 0.86 : 0
    if (Math.abs(dimGoal - dim.opacity) > 0.005) moving = true
    dim.opacity += (dimGoal - dim.opacity) * ease
    this.dim.visible = dim.opacity > 0.01

    this.updateTextures()
    this.renderer.render(this.scene, this.camera)

    // On continue tant que ça bouge (et pendant l'inspection : la boîte se balance), puis on s'arrête
    if (moving || this.inspected >= 0 || this.loading > 0) this.stillSince = 0
    else if (!this.stillSince) this.stillSince = now
    if (!this.stillSince || now - this.stillSince < 300) this.frame = requestAnimationFrame(this.tick)
  }

  dispose(): void {
    this.disposed = true
    cancelAnimationFrame(this.frame)
    this.resizeObserver.disconnect()
    const canvas = this.renderer.domElement
    canvas.removeEventListener('pointermove', this.onPointerMove)
    canvas.removeEventListener('pointerleave', this.onPointerLeave)
    canvas.removeEventListener('pointerdown', this.onPointerDown)
    window.removeEventListener('pointerup', this.onPointerUp)
    canvas.removeEventListener('wheel', this.onWheel)
    for (const box of this.boxes) this.disposeBox(box)
    for (const mesh of this.furniture) mesh.geometry.dispose()
    this.clearLabels()
    for (const kit of this.kits.values()) kit.dispose()
    this.disc.geometry.dispose()
    this.disc.material.map?.dispose()
    this.disc.material.dispose()
    this.scene.environment?.dispose()
    this.woodMaterial.dispose()
    this.edgeMaterial.dispose()
    ;(this.glow.material as MeshBasicMaterial).map?.dispose()
    ;(this.glow.material as MeshBasicMaterial).dispose()
    ;(this.dim.material as MeshBasicMaterial).dispose()
    this.renderer.dispose()
    canvas.remove()
  }
}
