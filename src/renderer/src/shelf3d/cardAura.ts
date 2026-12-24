// Ce qui entoure la carte CHOISIE de l'étagère, et elle seule : son ombre, une lueur courte et un trait clair très fin.
//
// Avant, chaque carte prenait la couleur du FOND derrière elle (l'image du jeu, ou le fond animé). Deux défauts :
//  - la lueur ne disait rien du jeu, et elle n'était pas la même tout autour : jaune vif là où le fond était clair,
//    éteinte là où il était sombre (« ça ne va pas jusqu'au bout ») ;
//  - toutes les cartes s'allumaient, pas seulement celle du jeu choisi.
// Ici, on part de la CARTE. Pour chaque pixel, on calcule sa distance au bord de la carte, et la lueur ne dépend que de
// cette distance : elle est la même des quatre côtés, coins compris, et vaut exactement zéro au bout de sa largeur.
// Sa couleur vient de la jaquette. Le fond ne change plus rien : même rendu devant une image ou un fond animé.
//
// Les forces et la largeur ci-dessous sont celles qu'Isaac a choisies dans la maquette (maquettes/lueur-jaquettes).

import {
  Color,
  CustomBlending,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  Vector3
} from 'three'
import type { Game } from '@shared/types'
import { CARD_RADIUS, hueFromName, type Rgb } from './textures'

/** Force de la lueur contre la carte (0 à 1). */
const GLOW_FORCE = 0.4
/** Largeur de la lueur (part de la largeur de la carte) : au-delà, plus rien. */
const GLOW_WIDTH = 0.136
/** Force du trait clair posé sur le contour (0 à 1). */
const LINE_FORCE = 0.4
/** Ombre de la carte (parts de la largeur de la carte) : son flou, et de combien elle descend. */
const SHADOW_BLUR = 0.24
const SHADOW_DOWN = 0.09
/** Place autour de la carte pour dessiner l'ombre et la lueur (part de la largeur de la carte). */
const AURA_MARGIN = 0.36
/** Vitesse à laquelle la lueur s'allume et s'éteint (ressort sans rebond : plus grand = plus vif). */
const LIGHT_UP = 9
const LIGHT_DOWN = 13

const VERTEX = /* glsl */ `
  uniform vec2 uSize;
  uniform float uMargin;
  varying vec2 vP;   // place en pixels de la carte, depuis son centre
  void main() {
    vP = position.xy * (uSize + 2.0 * uMargin);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 0.0, 1.0);
  }`

const COMMON = /* glsl */ `
  uniform vec2 uSize;      // taille de la carte (px)
  uniform float uForce;    // 0 = rien, 1 = tout
  varying vec2 vP;
  // Distance au bord de la carte aux coins arrondis (négative dedans)
  float toCard(vec2 p) {
    vec2 q = abs(p) - uSize * 0.5 + ${CARD_RADIUS.toFixed(1)};
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - ${CARD_RADIUS.toFixed(1)};
  }
  // Un grain invisible : un long dégradé très doux ferait des bandes
  float smoothed(float a) {
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    return max(0.0, a + grain / 255.0 * step(0.002, a));
  }`

/** La lueur : forte contre la carte, elle s'éteint en douceur (la fin est à plat : on ne voit pas de bord). */
const GLOW = /* glsl */ `${COMMON}
  uniform vec3 uColor;
  void main() {
    float d = toCard(vP);
    float x = clamp(d / (uSize.x * ${GLOW_WIDTH}), 0.0, 1.0);
    float fall = exp(-2.6 * x) * (1.0 - x) * (1.0 - x);
    float a = smoothed(uForce * ${GLOW_FORCE} * fall * smoothstep(-0.75, 0.75, d));
    gl_FragColor = vec4(uColor * a, a);
  }`

/** L'ombre : une courte qui pose la carte, et une longue, plus bas, qui la détache du fond. Rien sous la carte. */
const SHADOW = /* glsl */ `${COMMON}
  uniform vec3 uShadow;
  void main() {
    float blur = uSize.x * ${SHADOW_BLUR};
    float down = uSize.x * ${SHADOW_DOWN};
    float near = 1.0 - smoothstep(-blur * 0.16, blur * 0.3, toCard(vP + vec2(0.0, down * 0.25)));
    float far = 1.0 - smoothstep(-blur * 0.9, blur, toCard(vP + vec2(0.0, down)));
    float a = 1.0 - (1.0 - 0.34 * near) * (1.0 - 0.62 * far * far);
    a = smoothed(uForce * a * smoothstep(-0.75, 0.75, toCard(vP)));
    gl_FragColor = vec4(uShadow * a, a);
  }`

/** Le trait clair, juste à l'intérieur du bord : toujours aussi fin à l'écran (~1,5 pixel), partout pareil. */
const LINE = /* glsl */ `${COMMON}
  void main() {
    float d = toCard(vP);
    float px = max(fwidth(d), 1e-4);
    gl_FragColor = vec4((1.0 - smoothstep(0.6, 1.5, abs(d / px + 1.0))) * uForce * ${LINE_FORCE});
  }`

type AuraMesh = Mesh<PlaneGeometry, ShaderMaterial>

/** L'ombre, la lueur et le trait d'une carte (éteints tant qu'elle n'est pas choisie). */
export interface CardAura {
  shadow: AuraMesh
  glow: AuraMesh
  line: AuraMesh
  /** Où en est la lueur (0 = éteinte, 1 = allumée) et sa vitesse. */
  lit: number
  speed: number
}

/** Fabrique et anime les auras des cartes. Ce qui est commun à toutes (taille, couleur de l'ombre) n'existe qu'une fois. */
export class CardAuras {
  private plane = new PlaneGeometry(1, 1) // (agrandi par VERTEX à la taille de la carte et de sa marge)
  private size = { value: new Vector2(1, 1) }
  private margin = { value: 1 }
  private shadowColor = { value: new Vector3(0, 0, 0) }

  /** Taille d'une carte (px). */
  setCardSize(width: number, height: number): void {
    this.size.value.set(width, height)
    this.margin.value = width * AURA_MARGIN
  }

  /** Place occupée autour de la carte (px). */
  get marginPx(): number {
    return this.margin.value
  }

  /** Couleur de l'ombre (r, g, b de 0 à 255) : une teinte très sombre de la palette. */
  setShadowColor([r, g, b]: Rgb): void {
    this.shadowColor.value.set(r / 255, g / 255, b / 255)
  }

  create(): CardAura {
    const mesh = (fragmentShader: string, uniforms: ShaderMaterial['uniforms'], depthTest: boolean): AuraMesh => {
      const material = new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest,
        // (couleurs déjà multipliées par leur opacité : la lueur ne laisse pas de contour sombre)
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        uniforms: { uSize: this.size, uMargin: this.margin, uForce: { value: 0 }, ...uniforms },
        vertexShader: VERTEX,
        fragmentShader
      })
      const result = new Mesh(this.plane, material)
      result.frustumCulled = false // (three.js ne connaît pas sa vraie taille : c'est le shader qui l'agrandit)
      result.visible = false
      return result
    }
    const shadow = mesh(SHADOW, { uShadow: this.shadowColor }, true)
    const glow = mesh(GLOW, { uColor: { value: new Vector3(1, 1, 1) } }, false)
    // Dessinée avant toutes les cartes : elle passe DERRIÈRE les voisines, jamais une trace de couleur sur elles
    glow.renderOrder = -1
    const line = mesh(LINE, { uMargin: { value: 0 } }, true)
    return { shadow, glow, line, lit: 0, speed: 0 }
  }

  /** Pose l'aura contre la face de la carte (`z` = profondeur de la face). */
  place(aura: CardAura, z: number): void {
    aura.shadow.position.z = z - 0.3
    aura.glow.position.z = z - 0.3
    aura.line.position.z = z + 0.2
  }

  /**
   * À chaque image. `chosen` : c'est la carte du jeu choisi ; `near` : 1 = pile à sa place, 0 = à côté ; `fade` : la
   * carte s'efface au bout du carrousel (1 = bien là).
   *
   * La lueur s'allume et s'éteint en partant de l'arrêt. En défilant vite, une carte n'est choisie qu'un instant : elle
   * n'a pas le temps de s'allumer, rien ne clignote.
   */
  update(aura: CardAura, chosen: boolean, near: number, fade: number, dt: number): void {
    const target = chosen ? 1 : 0
    const pull = chosen ? LIGHT_UP : LIGHT_DOWN
    // (petits pas de calcul : le ressort reste stable même si une image arrive en retard)
    for (let left = Math.min(dt, 0.1); left > 0; left -= 0.004) {
      const step = Math.min(left, 0.004)
      aura.speed += (pull * pull * (target - aura.lit) - 2 * pull * aura.speed) * step
      aura.lit += aura.speed * step
    }
    show(aura.shadow, near * fade)
    const lit = Math.max(0, Math.min(1, aura.lit)) * fade
    show(aura.glow, lit)
    show(aura.line, lit)
  }

  /** Animation de lancement (film/box.ts) : la force de sa lueur et de son ombre, et l'obscurité qui éteint tout. */
  dim(aura: CardAura, glow: number, veil: number): void {
    const weaken = (mesh: AuraMesh, by: number): void => {
      if (by < 1) show(mesh, mesh.material.uniforms.uForce.value * by)
    }
    weaken(aura.shadow, glow)
    weaken(aura.glow, glow * (1 - veil))
    weaken(aura.line, 1 - veil)
  }

  /** La carte n'est plus à l'écran : éteinte tout de suite (elle ne doit pas revenir encore allumée). */
  turnOff(aura: CardAura): void {
    aura.lit = aura.speed = 0
  }

  disposeAura(aura: CardAura): void {
    for (const mesh of [aura.shadow, aura.glow, aura.line]) mesh.material.dispose()
  }

  dispose(): void {
    this.plane.dispose()
  }
}

/** (trop faible pour se voir : pas dessinée du tout) */
function show(mesh: AuraMesh, force: number): void {
  mesh.material.uniforms.uForce.value = force
  mesh.visible = force > 0.002
}

/** Petit dessin où l'on réduit la jaquette pour lire ses couleurs (le même pour toutes les cartes). */
const SAMPLE_W = 24
const SAMPLE_H = 36
let sample: CanvasRenderingContext2D | null = null

/**
 * Couleur de la lueur : la teinte de la jaquette, douce et claire (jamais un néon). `img` : la jaquette chargée, ou null
 * (la carte a alors un fond coloré d'après le nom du jeu, voir textures.ts : la lueur prend la même teinte).
 */
export function setAuraColor(aura: CardAura, game: Game, img: HTMLImageElement | null): void {
  const [r, g, b] = (img && vividMean(img, game.installed === false)) || new Color().setHSL(hueFromName(game.name) / 360, 0.5, 0.45).toArray()
  // Éclaircie au maximum, puis adoucie vers le blanc
  const peak = Math.max(r, g, b, 0.01)
  const soft = (v: number): number => (v / peak) * 0.66 + 0.34
  aura.glow.material.uniforms.uColor.value.set(soft(r), soft(g), soft(b))
}

/** Moyenne des couleurs d'une image (0 à 1), en écoutant surtout les pixels vifs ET clairs (sinon : du brun). */
function vividMean(img: HTMLImageElement, grey: boolean): [number, number, number] | null {
  if (!sample) {
    const canvas = document.createElement('canvas')
    canvas.width = SAMPLE_W
    canvas.height = SAMPLE_H
    sample = canvas.getContext('2d', { willReadFrequently: true })
    if (!sample) return null
  }
  sample.clearRect(0, 0, SAMPLE_W, SAMPLE_H)
  // (jeu pas installé : sa jaquette est grisée sur l'étagère, sa lueur aussi)
  sample.filter = grey ? 'grayscale(0.85)' : 'none'
  sample.drawImage(img, 0, 0, SAMPLE_W, SAMPLE_H)
  const data = sample.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data
  const sum: [number, number, number] = [0, 0, 0]
  let total = 0
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255]
    const top = Math.max(r, g, b)
    const weight = ((top - Math.min(r, g, b)) * top) ** 2 + 0.004
    sum[0] += r * weight
    sum[1] += g * weight
    sum[2] += b * weight
    total += weight
  }
  return [sum[0] / total, sum[1] / total, sum[2] / total]
}
