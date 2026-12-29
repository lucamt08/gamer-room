// La jaquette d'un jeu qui s'installe reprend ses couleurs de bas en haut, au rythme de son téléchargement.
// Pas installé, sa carte est grise. Une « plaque » posée juste devant montre la même jaquette en couleurs, jusqu'au niveau déjà
// arrivé, avec un trait fin de la palette qui monte (celui qu'on voit avancer sous « Installation 42 % »), et le pourcentage à la
// place de « NON INSTALLÉ ».
// Fini : la plaque arrive en haut et s'efface. Dessous, la carte est déjà en couleurs : rien ne saute.
//
// Tout se calcule ici avec les couleurs telles qu'on les voit (pas « linéaires » comme le reste de three.js) : c'est aussi comme
// ça que le badge gris est mélangé à la jaquette, sur les autres cartes (textures.ts).

import { CanvasTexture, Mesh, ShaderMaterial, Vector2, Vector3, type BufferGeometry } from 'three'
import type { Download } from '@shared/downloads'
import { hexToRgb } from '@shared/palettes'
import { locale } from '@shared/i18n'
import type { Game } from '@shared/types'
import { downloadBadge } from '../downloads/downloadTexts'
import { currentPalette } from '../theme/theme'
import { BADGE_STRIP_H, createFrontCanvas, createStripCanvas, drawBottomBadge, drawFront, FRONT_H } from './textures'
import { Tween } from './tween'

/** Le niveau rejoint le vrai pourcentage en douceur : temps (s) pour en faire les deux tiers */
const FOLLOW_S = 0.9
/** Hauteur du bord doux entre le gris et les couleurs, sous le trait (px à l'écran) */
const SOFT_PX = 16

/** Dessin d'une jaquette, pour redessiner la plaque comme la carte (même taille, même case cochée). */
interface Look {
  game: Game
  img: HTMLImageElement | null
  boxWidth: number
  checked?: boolean
}

export class DownloadFill {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>
  private coverCanvas = createFrontCanvas()
  private cover = new CanvasTexture(this.coverCanvas)
  private badgeCanvas = createStripCanvas()
  private badge = new CanvasTexture(this.badgeCanvas)
  /** Niveau montré, et celui à rejoindre (0 = en bas, 1 = en haut) */
  private level: number | null = null
  private goal = 0
  /** Le trait qui monte : éteint en pause ou en attente */
  private light = new Tween(0, 700)
  private badgeShown = new Tween(1, 400)
  /** Toute la plaque */
  private shown = new Tween(0, 450)
  private text = ''
  private boxWidth = 1
  private ending = false

  constructor(geometry: BufferGeometry) {
    this.cover.anisotropy = this.badge.anisotropy = 8 // (reste net quand la carte est vue de biais)
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uCover: { value: this.cover },
          uBadge: { value: this.badge },
          uStrip: { value: BADGE_STRIP_H / FRONT_H },
          uSize: { value: new Vector2(1, 1) },
          uLevel: { value: 0 },
          uLight: { value: 0 },
          uBadgeAlpha: { value: 1 },
          uAccent: { value: new Vector3(1, 1, 1) },
          uSoft: { value: SOFT_PX },
          uDim: { value: 1 },
          uOpacity: { value: 0 }
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D uCover;
          uniform sampler2D uBadge;
          uniform float uStrip;
          uniform vec2 uSize;
          uniform float uLevel;
          uniform float uLight;
          uniform float uBadgeAlpha;
          uniform vec3 uAccent;
          uniform float uSoft;
          uniform float uDim;
          uniform float uOpacity;
          varying vec2 vUv;
          // Pose une couche par-dessus une autre
          vec4 over(vec4 top, vec4 under) {
            float a = top.a + under.a * (1.0 - top.a);
            return vec4((top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 0.0001), a);
          }
          void main() {
            vec4 cover = texture2D(uCover, vUv);
            // En pixels, depuis le bas de la carte. (Tout en haut, le bord doux est sorti de la carte : plus rien de gris.)
            float y = vUv.y * uSize.y;
            float level = uLevel * (uSize.y + uSoft);
            float below = 1.0 - smoothstep(level - uSoft, level, y);
            // Le trait, et sa lueur douce, surtout dessous. Rien tant que ça n'a pas commencé, ni une fois en haut.
            float d = y - (level - uSoft * 0.5);
            float line = 1.0 - smoothstep(0.6, 1.6, abs(d));
            float glow = 0.42 * exp(-abs(d) / (d > 0.0 ? 5.0 : 16.0));
            float started = smoothstep(0.0, 0.03, uLevel) * (1.0 - smoothstep(0.97, 1.0, uLevel));
            float light = max(line, glow) * uLight * started;
            vec4 color = over(vec4(uAccent, light), vec4(cover.rgb, below));
            // Le pourcentage
            vec4 badge = texture2D(uBadge, vec2(vUv.x, clamp(vUv.y / uStrip, 0.0, 1.0)));
            badge.a *= step(vUv.y, uStrip) * uBadgeAlpha;
            color = over(badge, color);
            gl_FragColor = vec4(color.rgb * uDim, color.a * cover.a * uOpacity);
          }`
      })
    )
  }

  /** Où en est le téléchargement. Renvoie true si quelque chose d'autre que le niveau a changé (à animer à chaque image). */
  set(download: Download, now: number): boolean {
    this.goal = download.state === 'finishing' ? 1 : (download.percent ?? 0) / 100
    this.level ??= this.goal // (déjà commencé quand la carte arrive : directement à sa place)
    const lit = download.state === 'downloading' || download.state === 'finishing' ? 1 : 0
    const changed = this.ending || this.shown.target === 0 || this.light.target !== lit
    this.ending = false
    this.light.set(lit, now)
    this.shown.set(1, now)
    this.badgeShown.jump(1)
    this.recolor()
    const text = downloadBadge(download).toLocaleUpperCase(locale())
    if (text !== this.text) {
      this.text = text
      this.drawBadge()
    }
    return changed
  }

  /** Plus de téléchargement : fini (`installed` : la jaquette achève de se remplir) ou arrêté (elle redevient grise). */
  end(installed: boolean, now: number): void {
    if (this.ending) return
    this.ending = true
    this.goal = installed ? 1 : 0
    // (Arrêté : « NON INSTALLÉ » est de nouveau écrit sur la carte, dessous)
    if (installed) this.badgeShown.set(0, now)
    else this.badgeShown.jump(0)
  }

  /** Redessine la jaquette en couleurs, comme la carte (jaquette chargée, taille, case cochée…). */
  redraw({ game, img, boxWidth, checked }: Look): void {
    this.boxWidth = boxWidth
    drawFront(this.coverCanvas, { ...game, installed: true }, img, boxWidth, checked)
    this.cover.needsUpdate = true
    this.drawBadge()
  }

  private drawBadge(): void {
    drawBottomBadge(this.badgeCanvas, this.text, this.boxWidth)
    this.badge.needsUpdate = true
  }

  /** La taille des cartes a changé. `z` : la place de la plaque, juste devant la carte. */
  resize(geometry: BufferGeometry, width: number, height: number, z: number): void {
    this.mesh.geometry = geometry
    this.mesh.position.z = z
    this.mesh.material.uniforms.uSize.value.set(width, height)
  }

  /** La couleur du trait : celle du bouton « Jouer » (theme/roles.css, « act »). */
  recolor(): void {
    const [r, g, b] = hexToRgb(currentPalette().roles.act)
    this.mesh.material.uniforms.uAccent.value.set(r / 255, g / 255, b / 255)
  }

  /** À chaque image. `dim` : le voile des cartes qui ne sont pas choisies (1 = aucun). Renvoie false une fois effacée. */
  update(dt: number, now: number, dim: number, opacity: number): boolean {
    const level = this.level ?? 0
    this.level = level + (this.goal - level) * (1 - Math.exp(-dt / FOLLOW_S))
    if (this.ending && Math.abs(this.goal - this.level) < 0.01) this.shown.set(0, now)
    const uniforms = this.mesh.material.uniforms
    uniforms.uLevel.value = this.level
    uniforms.uLight.value = this.light.value(now)
    uniforms.uBadgeAlpha.value = this.badgeShown.value(now)
    uniforms.uDim.value = dim
    const shown = this.shown.value(now)
    uniforms.uOpacity.value = opacity * shown
    return !this.ending || shown > 0
  }

  dispose(): void {
    this.mesh.removeFromParent()
    this.mesh.material.dispose()
    this.cover.dispose()
    this.badge.dispose()
  }
}
