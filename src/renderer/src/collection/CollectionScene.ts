// L'étagère de la Collection, en 3D (WebGL, three.js) : un meuble à plusieurs étages, avec les boîtes posées
// dessus, de face (on voit les jaquettes). Les boîtes ont leurs vraies proportions (caseStyles.ts) : la boîte PC
// est plus haute que les boîtes PS4 / PS5, et la PS5 est plus fine.
//
//  - la boîte choisie (souris, flèches, manette) avance un peu et s'éclaire d'une lueur de la palette ;
//  - « inspecter » (clic, Entrée, A) : la boîte SORT de l'étagère, vient au premier plan à gauche, tourne doucement ;
//    on la fait pivoter au glisser de la souris ou avec gauche / droite (tranche, dos). Le reste s'assombrit ;
//  - les étages défilent à la molette, ou tout seuls pour garder la boîte choisie à l'écran.
//
// C'est un espace à part : pas de lampe à lave derrière (App.tsx la coupe pendant la Collection).
// Les couleurs du meuble viennent de la palette (variables CSS lues à l'ouverture), celles des boîtiers de
// caseStyles.ts. Comme l'étagère du hub (shelf3d/), 1 unité 3D = 1 pixel d'écran sur le plan z = 0.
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
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
  type Material
} from 'three'
import type { CollectionPlatform } from '@shared/types'
import type { CollectionItem } from './buildCollection'
import { CASES } from './caseStyles'
import { drawBack, drawFront, drawSpine } from './boxTextures'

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

interface Palette {
  accent: Color
  accentCss: string
  accent2Css: string
  wood: Color
  bg: Color
}

interface BoxItem {
  item: CollectionItem
  mesh: Mesh
  /** Matériaux propres à cette boîte : face avant, tranche, dos (les autres faces sont partagées). */
  front: MeshLambertMaterial
  spine: MeshLambertMaterial
  back: MeshLambertMaterial
  textured: 'no' | 'loading' | 'yes'
  /** Place sur l'étagère (scène, sans le défilement). */
  homeX: number
  homeY: number
  row: number
  /** Position actuelle et visée (animées en douceur). */
  cur: { x: number; y: number; z: number; rotY: number; rotX: number; scale: number }
  target: { x: number; y: number; z: number; rotY: number; rotX: number; scale: number }
}

export interface CollectionSceneEvents {
  /** La souris passe sur une boîte (son numéro), ou sur rien (null). */
  onHover: (index: number | null) => void
  /** Clic sur une boîte. */
  onClick: (index: number) => void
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

function toTexture(canvas: HTMLCanvasElement): CanvasTexture {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

export class CollectionScene {
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(45, 1, 10, 5000)
  private palette = readPalette()
  private boxes: BoxItem[] = []
  /** Géométrie et matériaux partagés, par format de boîte. */
  private geometries = new Map<CollectionPlatform, BoxGeometry>()
  private caseMaterials = new Map<CollectionPlatform, MeshLambertMaterial>()
  /** Le meuble : planches et montants (refaits quand la taille ou le nombre de jeux change). */
  private furniture: Mesh[] = []
  private woodMaterial: MeshLambertMaterial
  private edgeMaterial: MeshBasicMaterial
  private glow: Mesh
  private dim: Mesh
  private width = 1
  private height = 1
  /** Millimètres → pixels (la taille des boîtes suit la hauteur de l'écran). */
  private mm = 1
  private rowHeight = 1
  private slotWidth = 1
  private cols = 1
  private scroll = 0
  private scrollTarget = 0
  private maxScroll = 0
  private selected = -1
  private inspected = -1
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

    this.scene.add(new AmbientLight(0xffffff, 1.6))
    const light = new DirectionalLight(0xffffff, 1.5)
    light.position.set(-0.45, 0.8, 1)
    this.scene.add(light)

    this.woodMaterial = new MeshLambertMaterial({ color: this.palette.wood })
    this.edgeMaterial = new MeshBasicMaterial({ color: this.palette.accent, transparent: true, opacity: 0.35 })
    for (const platform of Object.keys(CASES) as CollectionPlatform[]) {
      this.caseMaterials.set(platform, new MeshLambertMaterial({ color: new Color(CASES[platform].caseColor) }))
    }

    this.glow = new Mesh(
      new PlaneGeometry(1, 1),
      new MeshBasicMaterial({ map: glowTexture(), color: this.palette.accent, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false })
    )
    this.scene.add(this.glow)
    // Voile qui assombrit l'étagère pendant l'inspection (couleur du fond de la palette)
    this.dim = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: this.palette.bg, transparent: true, opacity: 0, depthWrite: false }))
    this.dim.position.z = 300
    this.scene.add(this.dim)

    const canvas = this.renderer.domElement
    canvas.addEventListener('pointermove', this.onPointerMove)
    canvas.addEventListener('pointerdown', this.onPointerDown)
    window.addEventListener('pointerup', this.onPointerUp)
    canvas.addEventListener('wheel', this.onWheel, { passive: false })
    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(container)
    this.resize()
  }

  /** Nombre de boîtes par étage (pour monter / descendre d'un étage au clavier et à la manette). */
  get columns(): number {
    return this.cols
  }

  /** Remplace les boîtes affichées (filtre changé, jeux arrivés…). */
  setItems(items: CollectionItem[]): void {
    // On garde les boîtes déjà préparées des jeux toujours présents (mêmes jaquette et format)
    const inspectedKey = this.boxes[this.inspected]?.item.key
    const old = new Map(this.boxes.map((b) => [b.item.key, b]))
    const kept = new Set<BoxItem>()
    this.boxes = items.map((item) => {
      const previous = old.get(item.key)
      if (previous && previous.item.coverUrl === item.coverUrl && previous.item.box === item.box) {
        previous.item = item
        kept.add(previous)
        return previous
      }
      return this.createBox(item)
    })
    for (const box of old.values()) if (!kept.has(box)) this.disposeBox(box)
    this.selected = Math.min(this.selected, this.boxes.length - 1)
    // (la boîte inspectée reste dehors si son jeu est toujours là : une jaquette qui arrive ne la range pas)
    this.inspected = inspectedKey ? this.boxes.findIndex((b) => b.item.key === inspectedKey) : -1
    this.layout(true)
  }

  private createBox(item: CollectionItem): BoxItem {
    const style = CASES[item.box]
    let geometry = this.geometries.get(item.box)
    if (!geometry) {
      geometry = new BoxGeometry(style.width, style.height, style.depth) // (en mm : mis à l'échelle par `scale`)
      this.geometries.set(item.box, geometry)
    }
    const plain = this.caseMaterials.get(item.box)!
    const front = new MeshLambertMaterial({ color: new Color(style.caseColor) })
    const spine = new MeshLambertMaterial({ color: new Color(style.caseColor) })
    const back = new MeshLambertMaterial({ color: new Color(style.caseColor) })
    // Ordre des faces d'une boîte three.js : droite, gauche (tranche), dessus, dessous, avant, arrière
    const materials: Material[] = [plain, spine, plain, plain, front, back]
    const mesh = new Mesh(geometry, materials)
    this.scene.add(mesh)
    const zero = { x: 0, y: 0, z: 0, rotY: 0, rotX: 0, scale: 1 }
    return { item, mesh, front, spine, back, textured: 'no', homeX: 0, homeY: 0, row: 0, cur: { ...zero }, target: { ...zero } }
  }

  private disposeBox(box: BoxItem): void {
    this.scene.remove(box.mesh)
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

  /** Place les boîtes et refait le meuble. `instant` : sans animation. */
  private layout(instant: boolean): void {
    const boxH = Math.min(340, Math.max(150, this.height * 0.27)) // hauteur d'une boîte PC à l'écran
    this.mm = boxH / CASES.pc.height
    const boxW = CASES.pc.width * this.mm
    const gap = boxW * 0.2
    this.slotWidth = boxW + gap
    const usable = this.width * 0.86
    this.cols = Math.max(1, Math.floor((usable + gap) / this.slotWidth))
    const plank = Math.max(10, boxH * 0.06)
    this.rowHeight = boxH + plank + boxH * 0.3
    const rows = Math.max(1, Math.ceil(this.boxes.length / this.cols))
    const contentHeight = rows * this.rowHeight
    this.maxScroll = Math.max(0, contentHeight - (this.height - TOP_SPACE - BOTTOM_SPACE))
    this.scrollTarget = Math.min(this.scrollTarget, this.maxScroll)
    if (instant) this.scroll = this.scrollTarget

    const totalW = this.cols * this.slotWidth
    // y (repère de la page, vers le bas) du dessus de la planche de l'étage r
    const plankTop = (row: number): number => TOP_SPACE + row * this.rowHeight + boxH + boxH * 0.12
    this.boxes.forEach((box, index) => {
      const row = Math.floor(index / this.cols)
      const col = index % this.cols
      const style = CASES[box.item.box]
      box.row = row
      box.homeX = -totalW / 2 + this.slotWidth * (col + 0.5)
      // Repère de la scène (vers le haut, 0 = milieu de l'écran) : la boîte est posée sur sa planche
      box.homeY = this.height / 2 - plankTop(row) + (style.height * this.mm) / 2
    })

    // Le meuble : une planche par étage, deux montants, et un fin liseré de lumière au bord des planches
    for (const mesh of this.furniture) {
      this.scene.remove(mesh)
      mesh.geometry.dispose()
    }
    this.furniture = []
    const depth = Math.max(60, boxW * 0.55)
    for (let row = 0; row < rows; row++) {
      const y = this.height / 2 - plankTop(row) - plank / 2
      const board = new Mesh(new BoxGeometry(totalW + plank * 2, plank, depth), this.woodMaterial)
      board.position.set(0, y, 0)
      board.userData.homeY = y
      const edge = new Mesh(new PlaneGeometry(totalW + plank * 2, 1.5), this.edgeMaterial)
      edge.position.set(0, y + plank / 2 - 1, depth / 2 + 0.5)
      edge.userData.homeY = y + plank / 2 - 1
      this.furniture.push(board, edge)
    }
    const top = this.height / 2 - TOP_SPACE + boxH * 0.15
    const bottom = this.height / 2 - plankTop(rows - 1) - plank
    for (const side of [-1, 1]) {
      const post = new Mesh(new BoxGeometry(plank, top - bottom, depth), this.woodMaterial)
      post.position.set(side * (totalW / 2 + plank * 1.5), (top + bottom) / 2, 0)
      post.userData.homeY = (top + bottom) / 2
      this.furniture.push(post)
    }
    for (const mesh of this.furniture) this.scene.add(mesh)

    this.updateTargets()
    if (instant) for (const box of this.boxes) Object.assign(box.cur, box.target)
    this.wake()
  }

  /** Où chaque boîte doit aller (étagère, choisie, ou inspectée). */
  private updateTargets(): void {
    this.boxes.forEach((box, index) => {
      const t = box.target
      if (index === this.inspected) {
        // Au premier plan, à gauche (la fiche est à droite), assez grande pour bien voir la jaquette
        const wanted = this.height * 0.66
        const size = CASES[box.item.box].height * this.mm
        t.z = PERSPECTIVE * (1 - size / wanted)
        const depthScale = (PERSPECTIVE - t.z) / PERSPECTIVE
        t.x = -this.width * 0.2 * depthScale
        t.y = 0
        t.scale = this.mm
        t.rotX = 0
        t.rotY = this.turnSteps * (Math.PI / 2) + this.dragTurn
        return
      }
      const chosen = index === this.selected && this.inspected < 0
      t.x = box.homeX
      t.y = box.homeY + (chosen ? 10 : 0)
      t.z = chosen ? 46 : 0
      t.scale = this.mm * (chosen ? 1.05 : 1)
      t.rotY = chosen ? -0.12 : 0
      t.rotX = 0
    })
  }

  /** Choisit une boîte (souris, flèches, manette) et fait défiler les étages pour la garder à l'écran. */
  setSelected(index: number): void {
    if (index === this.selected) return
    this.selected = index
    const box = this.boxes[index]
    if (box) {
      const rowTop = box.row * this.rowHeight
      const view = this.height - TOP_SPACE - BOTTOM_SPACE
      if (rowTop < this.scrollTarget) this.scrollTarget = rowTop
      else if (rowTop + this.rowHeight > this.scrollTarget + view) this.scrollTarget = rowTop + this.rowHeight - view
      this.scrollTarget = Math.max(0, Math.min(this.maxScroll, this.scrollTarget))
    }
    this.updateTargets()
    this.wake()
  }

  /** Sort une boîte de l'étagère pour l'inspecter (-1 : la remettre à sa place). */
  inspect(index: number): void {
    this.inspected = index
    this.turnSteps = 0
    this.dragTurn = 0
    this.updateTargets()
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
  /** Numéro de la boîte sous la souris, ou -1. */
  private pick(event: PointerEvent | WheelEvent): number {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const meshes = this.inspected >= 0 ? [this.boxes[this.inspected].mesh] : this.boxes.map((b) => b.mesh)
    const hit = this.raycaster.intersectObjects(meshes, false)[0]
    return hit ? this.boxes.findIndex((b) => b.mesh === hit.object) : -1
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
    if (this.inspected >= 0) return
    const index = this.pick(event)
    this.renderer.domElement.style.cursor = index >= 0 ? 'pointer' : ''
    if (index >= 0) this.events.onHover(index)
  }

  private onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0) return
    if (this.inspected >= 0) {
      // Glisser pour tourner la boîte ; un clic simple à côté la range
      this.drag = { x: event.clientX, turn: this.dragTurn, moved: false }
      return
    }
    const index = this.pick(event)
    if (index >= 0) this.events.onClick(index)
  }

  private onPointerUp = (event: PointerEvent): void => {
    const drag = this.drag
    this.drag = null
    if (drag && !drag.moved && this.inspected >= 0 && this.pick(event) < 0) this.events.onClickOutside()
  }

  private onWheel = (event: WheelEvent): void => {
    event.preventDefault()
    if (this.inspected >= 0) return
    this.scrollBy(event.deltaY)
  }

  // --- Faces des boîtes (préparées seulement près de l'écran) ---
  private updateTextures(): void {
    const firstRow = Math.floor(this.scroll / this.rowHeight)
    const lastRow = Math.ceil((this.scroll + this.height) / this.rowHeight)
    for (const box of this.boxes) {
      const near = box.row >= firstRow - PREPARE_ROWS && box.row <= lastRow + PREPARE_ROWS
      const far = box.row < firstRow - RELEASE_ROWS || box.row > lastRow + RELEASE_ROWS
      if (near && box.textured === 'no' && this.loading < MAX_LOADING) void this.prepare(box)
      else if (far && box.textured === 'yes' && this.boxes[this.inspected] !== box) this.release(box)
    }
  }

  private async prepare(box: BoxItem): Promise<void> {
    box.textured = 'loading'
    this.loading++
    try {
      const front = await drawFront(box.item, this.palette.accentCss, this.palette.accent2Css)
      if (this.disposed || !this.boxes.includes(box)) return
      for (const [material, canvas] of [
        [box.front, front],
        [box.spine, drawSpine(box.item)],
        [box.back, drawBack(box.item)]
      ] as const) {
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
    let moving = Math.abs(this.scrollTarget - this.scroll) > 0.3
    this.scroll += (this.scrollTarget - this.scroll) * ease

    // Boîte inspectée : elle se balance très doucement (on voit que c'est un objet en 3D)
    const sway = this.inspected >= 0 && !this.drag ? Math.sin(now / 1400) * 0.16 : 0

    this.boxes.forEach((box, index) => {
      const { cur, target } = box
      const inspected = index === this.inspected
      // Sur l'étagère, la boîte suit le défilement ; inspectée, elle reste fixe au premier plan
      const ty = inspected ? target.y : target.y + this.scroll
      for (const key of ['x', 'z', 'rotY', 'rotX', 'scale'] as const) {
        const goal = key === 'rotY' ? target.rotY + (inspected ? sway : 0) : target[key]
        const diff = goal - cur[key]
        if (Math.abs(diff) > (key === 'scale' ? 0.0005 : 0.05)) moving = true
        cur[key] += diff * ease
      }
      const dy = ty - cur.y
      if (Math.abs(dy) > 0.05) moving = true
      cur.y += dy * ease
      box.mesh.position.set(cur.x, cur.y, cur.z)
      box.mesh.rotation.set(cur.rotX, cur.rotY, 0)
      box.mesh.scale.setScalar(cur.scale)
      box.mesh.renderOrder = inspected ? 2 : 0
    })
    for (const mesh of this.furniture) mesh.position.y = (mesh.userData.homeY as number) + this.scroll

    // Lueur derrière la boîte choisie, voile pendant l'inspection
    const chosen = this.boxes[this.inspected >= 0 ? this.inspected : this.selected]
    const glow = this.glow.material as MeshBasicMaterial
    const glowGoal = chosen ? (this.inspected >= 0 ? 0.55 : 0.4) : 0
    glow.opacity += (glowGoal - glow.opacity) * ease
    if (chosen) {
      const size = CASES[chosen.item.box].height * chosen.cur.scale * 1.9
      this.glow.position.set(chosen.cur.x, chosen.cur.y, chosen.cur.z - 30)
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
    canvas.removeEventListener('pointerdown', this.onPointerDown)
    window.removeEventListener('pointerup', this.onPointerUp)
    canvas.removeEventListener('wheel', this.onWheel)
    for (const box of this.boxes) this.disposeBox(box)
    for (const mesh of this.furniture) mesh.geometry.dispose()
    for (const geometry of this.geometries.values()) geometry.dispose()
    for (const material of this.caseMaterials.values()) material.dispose()
    this.woodMaterial.dispose()
    this.edgeMaterial.dispose()
    ;(this.glow.material as MeshBasicMaterial).map?.dispose()
    ;(this.glow.material as MeshBasicMaterial).dispose()
    ;(this.dim.material as MeshBasicMaterial).dispose()
    this.renderer.dispose()
    canvas.remove()
  }
}
