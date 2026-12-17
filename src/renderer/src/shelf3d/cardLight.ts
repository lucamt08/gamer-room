// La lumière de la lampe à lave SUR les cartes de l'étagère.
//
// Sans elle, les cartes ont le même éclairage quelle que soit la lave derrière : elles ont l'air collées devant.
// Ici, chaque carte reçoit une fine couche dessinée par la carte graphique, qui regarde la petite photo de la lave
// (lava/lavaLink.ts) à l'endroit de l'écran où se trouve la carte :
//  - le bord en verre prend la couleur de la lave qui passe juste derrière ;
//  - le bas de la carte est réchauffé par l'amas de lave du fond (là où est l'ampoule) ;
//  - un reflet de la couleur de la lave glisse très lentement en biais sur le verre, au rythme de la lave ;
//  - la « brume » : une carte loin du centre se fond dans la couleur de la lave (avant : elle noircissait).
//
// La couche est la même pour toutes les cartes (`shared`) ; seules trois valeurs changent d'une carte à l'autre
// (lumière reçue, brume, carte de côté).

import {
  CustomBlending,
  DataTexture,
  LinearFilter,
  OneFactor,
  OneMinusSrcAlphaFactor,
  RGBAFormat,
  ShaderMaterial,
  UnsignedByteType,
  Vector2,
  Vector4
} from 'three'
import { LIGHT_H, LIGHT_W, lavaLink } from '../lava/lavaLink'
import { CARD_RADIUS, CARD_RIM } from './textures'

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`

const FRAGMENT = /* glsl */ `
  uniform sampler2D uLava;  // la petite photo de la lave
  uniform vec4 uToLava;     // pour passer d'un pixel de l'étagère à sa place dans la photo (décalage, puis 1 / taille)
  uniform vec2 uSize;       // taille de la carte (px)
  uniform float uRadius;    // coins arrondis (px)
  uniform float uRim;       // épaisseur du bord en verre (px)
  uniform float uTime;      // horloge de la lave
  uniform float uLight;     // lumière reçue par cette carte (0 à 1)
  uniform float uHaze;      // brume sur cette carte (0 = aucune)
  uniform float uSide;      // carte tournée, sur le côté (0 = de face) : son verre reflète davantage
  uniform float uFade;      // carte qui s'efface (bout du carrousel, places sur le côté : carouselLayout.ts) : 1 = là
  varying vec2 vUv;

  // Couleur de la lave autour d'un point de la photo (moyenne de 5 points : plus \`spread\` est grand, plus c'est flou)
  vec3 lava(vec2 at, float spread) {
    vec2 e = spread / vec2(${LIGHT_W}.0, ${LIGHT_H}.0);
    vec3 c = texture2D(uLava, at).rgb * 2.0;
    c += texture2D(uLava, at + vec2(e.x, 0.0)).rgb + texture2D(uLava, at - vec2(e.x, 0.0)).rgb;
    c += texture2D(uLava, at + vec2(0.0, e.y)).rgb + texture2D(uLava, at - vec2(0.0, e.y)).rgb;
    return c / 6.0;
  }

  void main() {
    // Position en pixels dans la carte, depuis le coin en haut à gauche, et distance à son bord (négative dedans)
    vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uSize;
    vec2 q = abs(p - uSize * 0.5) - uSize * 0.5 + uRadius;
    float toEdge = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
    float inside = 1.0 - smoothstep(-0.75, 0.75, toEdge);

    // Où est ce pixel dans la photo de la lave
    vec2 at = (gl_FragCoord.xy + uToLava.xy) * uToLava.zw;
    vec3 behind = lava(at, 1.2);                  // la lave juste derrière
    vec3 around = lava(at, 3.5);                  // la lumière des alentours
    vec3 pool = lava(vec2(at.x, 0.1), 4.0);       // l'amas du fond, sous la carte (au-dessus de l'ampoule)

    // 1. Le bord en verre s'allume de la couleur de la lave derrière lui (plus fort sur l'arête)
    float rim = smoothstep(-uRim * 1.6, 0.0, toEdge);
    float edge = smoothstep(-2.6, -0.6, toEdge);
    vec3 light = behind * (rim * 0.32 + edge * 0.55);
    // 2. Le bas de la carte, réchauffé par l'amas du fond
    light += pool * pow(1.0 - vUv.y, 3.0) * 0.15;
    // 3. Un reflet coloré glisse lentement en biais sur le verre (aller et retour, au rythme de la lave)
    float along = dot(p / uSize, vec2(0.45, 0.89));
    float where = 0.67 + 0.95 * sin(uTime * 0.8);
    float band = exp(-pow((along - where) / 0.2, 2.0));
    light += (around * 0.6 + pool * 0.4) * band * 0.2;
    // 4. Une carte de côté est vue de biais : son verre reflète un peu plus les alentours
    light += around * uSide * 0.08;
    light *= uLight;

    // La lumière s'AJOUTE à la carte ; la brume, elle, la recouvre de la couleur de la lave
    gl_FragColor = vec4((light + around * uHaze) * inside, uHaze * inside) * uFade;
  }`

export class CardLight {
  /** La petite photo de la lave, envoyée à la carte graphique (c'est le MÊME tableau que lavaLink.light). */
  private texture = new DataTexture(lavaLink.light, LIGHT_W, LIGHT_H, RGBAFormat, UnsignedByteType)
  private version = -1
  /** Valeurs communes à toutes les cartes. */
  private shared = {
    uLava: { value: this.texture },
    uToLava: { value: new Vector4(0, 0, 1, 1) },
    uSize: { value: new Vector2(1, 1) },
    uRadius: { value: CARD_RADIUS },
    uRim: { value: CARD_RIM },
    uTime: { value: 0 }
  }

  constructor() {
    this.texture.magFilter = LinearFilter
    this.texture.minFilter = LinearFilter
    this.texture.needsUpdate = true
  }

  /** La couche de lumière d'une carte (à poser juste devant elle). */
  createMaterial(): ShaderMaterial {
    return new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      // (couleur ajoutée + voile : « ce que j'écris » + « ce qu'il y avait » × (1 - opacité))
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      uniforms: { ...this.shared, uLight: { value: 1 }, uHaze: { value: 0 }, uSide: { value: 0 }, uFade: { value: 1 } },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT
    })
  }

  /** Taille d'une carte (px). */
  setCardSize(width: number, height: number): void {
    this.shared.uSize.value.set(width, height)
  }

  /**
   * Où est le dessin de l'étagère dans la fenêtre, en pixels du dessin : son coin en bas à gauche (`left`, `bottom`,
   * comptés depuis le bas de la fenêtre) et la taille de la fenêtre.
   */
  setScreen(left: number, bottom: number, screenWidth: number, screenHeight: number): void {
    this.shared.uToLava.value.set(left, bottom, 1 / Math.max(1, screenWidth), 1 / Math.max(1, screenHeight))
  }

  /** À chaque image : l'horloge de la lave, et la photo si elle a changé. */
  update(time: number): void {
    this.shared.uTime.value = time
    if (lavaLink.lightVersion === this.version) return
    this.version = lavaLink.lightVersion
    this.texture.needsUpdate = true
  }

  dispose(): void {
    this.texture.dispose()
  }
}
