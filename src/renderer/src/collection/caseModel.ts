// Le modèle 3D d'une boîte de la Collection, fait comme un vrai boîtier :
//  - deux COQUES aux bords arrondis : le couvercle (devant, avec la jaquette) et le fond (dos) ;
//  - entre les deux, une fine FENTE visible sur trois côtés (haut, bas, droite) : on voit que la boîte s'ouvre ;
//  - la TRANCHE (à gauche) est d'un seul morceau, collée au fond : c'est la charnière ;
//  - le couvercle tourne autour de la charnière pour OUVRIR la boîte ; dedans, le fond avec son support, et le disque.
//
// Tout est en millimètres (la scène met l'ensemble à l'échelle). Géométries et matériaux communs à toutes les boîtes
// d'un même format sont fabriqués une seule fois (CaseKit) ; chaque boîte n'a à elle que ses trois images
// (devant, tranche, dos). Voir CollectionScene.ts pour l'animation, boxTextures.ts pour les images.

import {
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type Material
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { CollectionPlatform } from '@shared/types'
import { CASES } from './caseStyles'
import { drawTray } from './boxTextures'

/** Largeur de la fente entre les deux coques (mm). */
const GAP = 0.7
/** Arrondi des bords (mm). */
const RADIUS = 1.7
/** Diamètre d'un disque : 120 mm (CD, DVD, Blu-ray). */
export const DISC_RADIUS = 60
/** Ouverture complète du couvercle (radians) : presque à plat, comme une boîte posée ouverte. */
export const OPEN_ANGLE = (170 * Math.PI) / 180

/** Jaquette imprimée sous un plastique brillant (reflets nets, comme un vrai boîtier). */
export function sleeveMaterial(color: string): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({ color: new Color(color), roughness: 0.42, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.05 })
}

export function toTexture(canvas: HTMLCanvasElement): CanvasTexture {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** Ce qui est commun à toutes les boîtes d'un format (PC, PS4, PS5). */
export class CaseKit {
  /** Une coque (le couvercle et le fond ont la même). */
  readonly shell: RoundedBoxGeometry
  readonly spine: PlaneGeometry
  readonly hub: CylinderGeometry
  /** Le plastique des bords (haut, bas, droite). */
  readonly plastic: MeshPhysicalMaterial
  /** L'intérieur : le fond avec le support du disque, et le dessous du couvercle. */
  readonly tray: MeshStandardMaterial
  readonly coverInside: MeshStandardMaterial
  readonly width: number
  readonly height: number
  readonly depth: number
  readonly shellDepth: number

  constructor(platform: CollectionPlatform) {
    const style = CASES[platform]
    this.width = style.width
    this.height = style.height
    this.depth = style.depth
    this.shellDepth = (style.depth - GAP) / 2
    this.shell = new RoundedBoxGeometry(style.width, style.height, this.shellDepth, 3, RADIUS)
    // (la tranche est un peu plus petite que la boîte : elle ne dépasse pas des coins arrondis)
    this.spine = new PlaneGeometry(style.depth - RADIUS * 0.6, style.height - RADIUS * 0.6)
    // (plus fin en haut : il passe dans le trou du disque, 15 mm)
    this.hub = new CylinderGeometry(7, 9.5, 2.6, 32)
    this.plastic = new MeshPhysicalMaterial({ color: new Color(style.caseColor), roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.12 })
    // (l'intérieur reflète moins la pièce : sinon le plastique noir des boîtes PC paraît gris)
    this.tray = new MeshStandardMaterial({ map: toTexture(drawTray(platform)), roughness: 0.6, envMapIntensity: 0.35 })
    this.coverInside = new MeshStandardMaterial({ color: new Color(style.caseColor).multiplyScalar(0.8), roughness: 0.6, envMapIntensity: 0.35 })
  }

  dispose(): void {
    this.shell.dispose()
    this.spine.dispose()
    this.hub.dispose()
    this.plastic.dispose()
    this.tray.map?.dispose()
    this.tray.dispose()
    this.coverInside.dispose()
  }
}

/** Les morceaux d'une boîte. */
export interface CaseParts {
  /** Position, taille et rotation de la boîte (animées par la scène). */
  root: Group
  /** Inclinaison qui suit la souris. */
  tilt: Group
  /** La charnière : la tourner ouvre le couvercle. */
  hinge: Group
  /** Le fond, où se pose le disque (ouverte). */
  tray: Mesh
  /** Les morceaux qu'on peut viser à la souris. */
  pickable: Mesh[]
}

/**
 * Fabrique une boîte. `front`, `spine`, `back` : les matériaux de ses trois images (à elle).
 * Ordre des faces d'une boîte three.js : droite, gauche, dessus, dessous, avant, arrière.
 */
export function buildCase(kit: CaseKit, front: Material, spine: Material, back: Material): CaseParts {
  const root = new Group()
  const tilt = new Group()
  root.add(tilt)
  const offset = kit.shellDepth / 2 + GAP / 2

  // Le fond : le dos à l'arrière, le support du disque à l'avant (vu quand la boîte est ouverte)
  const tray = new Mesh(kit.shell, [kit.plastic, kit.plastic, kit.plastic, kit.plastic, kit.tray, back])
  tray.position.z = -offset
  tilt.add(tray)

  // Le petit support rond qui tient le disque, au milieu du fond
  const hub = new Mesh(kit.hub, kit.plastic)
  hub.rotation.x = Math.PI / 2
  hub.position.z = -offset + kit.shellDepth / 2 + 1.3
  tilt.add(hub)

  // La tranche, d'un seul morceau sur toute l'épaisseur (tournée vers la gauche)
  const spineMesh = new Mesh(kit.spine, spine)
  spineMesh.rotation.y = -Math.PI / 2
  spineMesh.position.x = -kit.width / 2 - 0.05
  tilt.add(spineMesh)

  // Le couvercle, accroché à la charnière (bord gauche, côté avant)
  const hinge = new Group()
  hinge.position.set(-kit.width / 2, 0, 0)
  tilt.add(hinge)
  const cover = new Mesh(kit.shell, [kit.plastic, kit.plastic, kit.plastic, kit.plastic, front, kit.coverInside])
  cover.position.set(kit.width / 2, 0, offset)
  hinge.add(cover)

  return { root, tilt, hinge, tray, pickable: [tray, cover, spineMesh] }
}

/**
 * Le disque, posé dans la boîte ouverte (un seul pour toute la scène : seule la boîte inspectée s'ouvre).
 * Son image (dessinée par boxTextures.ts) change avec le jeu.
 */
export function buildDisc(): Mesh<CircleGeometry, MeshPhysicalMaterial> {
  const material = new MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.18,
    metalness: 0.45,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    transparent: true,
    alphaTest: 0.5 // (le trou du milieu est transparent : on voit le support)
  })
  return new Mesh(new CircleGeometry(DISC_RADIUS, 96), material)
}
