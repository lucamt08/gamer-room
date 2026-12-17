// Boucle d'animation du fond animé : prépare WebGL2, puis dessine à chaque image le shader du fond choisi (la lampe
// à lave de lavaShader.ts, ou un autre : la liste est dans backgroundStyles.ts). Ce fichier ne sait PAS à quoi
// ressemble le fond : il fait vivre ce qui est commun à tous (couleurs, lancement, dispersion, lueur, étagère).
// Tout change en douceur : couleurs, teinte du jeu, glissement de l'étagère et « énergie » du lancement
// glissent vers leur nouvelle valeur au lieu de sauter (calme, sereine).
// Dessin en pleine résolution (bords des gouttes nets), réduite tout seul si la carte graphique n'arrive pas à
// suivre (voir `adapt`), et arrêt complet quand le hub n'est pas à l'écran (pendant une partie, autre fenêtre devant).
//
// Dans le hub, la lave parle avec l'étagère (voir lavaLink.ts) : elle lui donne son horloge et une toute petite
// photo d'elle-même (`readLight`), et elle fait la lueur du jeu choisi derrière sa carte (`halo`).

import { LAUNCH_TIMELINE } from '@shared/launchTimeline'
import { LAVA_VERTEX } from './lavaShader'
import { DEFAULT_BACKGROUND_STYLE, fragmentOf, type BackgroundStyle } from './backgroundStyles'
import { LIGHT_H, LIGHT_W, lavaLink, onLinkChange } from './lavaLink'

type Rgb = [number, number, number]

/** Vitesse du fond (Paramètres → Apparence) : normal, ralenti, ou fixe (une seule image). */
export type LavaMotion = 'normal' | 'slow' | 'still'

/**
 * Part de la taille de l'écran réellement calculée. On commence en pleine résolution (1 = chaque pixel de l'écran :
 * des bords de gouttes nets, sans escalier quand on regarde de près). Si la carte graphique est trop lente (moins de
 * ~45 images/s), on descend par paliers jusqu'à MIN_RESOLUTION (0.75 = 56 % des pixels : presque 2 fois moins de
 * travail, un peu moins net). Avant, c'était toujours 0.75 : les bords étaient agrandis, donc en escalier.
 */
const MAX_RESOLUTION = 1
const MIN_RESOLUTION = 0.6
const RESOLUTION_STEP = 0.125
/** Au-delà de cette durée moyenne entre deux images (ms), la carte graphique ne suit pas. */
const SLOW_FRAME_MS = 1000 / 45
/**
 * La lave est dessinée au plus 60 fois par seconde, même sur un écran 144 / 174 Hz : elle bouge lentement, la
 * différence ne se voit pas, et la carte graphique travaille ~3 fois moins dans le hub. (L'étagère, elle, suit
 * l'écran : elle reste fluide.)
 */
const MAX_FPS = 60
const DRAW_INTERVAL_MS = 1000 / MAX_FPS

/** La petite photo de la lave pour l'étagère est refaite une image sur 3 (~20 fois par seconde) : la lave est lente. */
const LIGHT_EVERY = 3

const UNIFORMS = ['R', 'T', 'E', 'D', 'TA', 'C0', 'C1', 'C2', 'C3', 'BG', 'TINT', 'LG', 'HP', 'HC', 'HA'] as const

/** '#ff7a45' → [1, 0.48, 0.27] (couleur pour la carte graphique, de 0 à 1). */
function toGl(hex: string): Rgb {
  const n = parseInt(hex.replace('#', ''), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

type Uniforms = Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>

const approach = (from: number, to: number, k: number): number => from + (to - from) * k

export class LavaRenderer {
  private gl: WebGL2RenderingContext | null
  private uniforms = {} as Uniforms
  /**
   * Un programme de dessin par fond déjà utilisé (préparé la première fois qu'on le choisit, puis gardé : revenir
   * à un fond déjà vu est immédiat).
   */
  private programs = new Map<BackgroundStyle, { program: WebGLProgram; uniforms: Uniforms }>()
  /** Moment où un état a été reçu d'une autre lave, pour rattraper le temps écoulé depuis (voir applyState). */
  private catchUpFrom: number | null = null
  private frame = 0
  private last = 0
  /** Moment (ms) où la prochaine image peut être dessinée (voir MAX_FPS). */
  private nextDraw = 0
  /** Temps de la lave : on part de 30 s pour que les gouttes soient déjà étirées au démarrage. */
  private time = 30
  private active = false
  private motion: LavaMotion = 'normal'
  /** Image à redessiner même en mode « fixe » (taille ou couleurs changées). */
  private dirty = true
  /** Résolution actuelle (voir MAX_RESOLUTION), taille de la fenêtre, et mesure de la vitesse (voir adapt). */
  private resolution = MAX_RESOLUTION
  private cssSize = { width: 2, height: 2 }
  private measure = { samples: [] as number[], slowSeries: 0, from: 0 }

  /** Palette du thème, teinte voulue (jeu choisi) et couleur de la jaquette du jeu en cours de lancement. */
  private base = { colors: [] as Rgb[], bg: [0, 0, 0] as Rgb, glow: [0, 0, 0] as Rgb }
  private tintWanted = 0
  private launchColor: Rgb | null = null
  /**
   * Les 4 couleurs de la jaquette du jeu choisi (coverPalette.ts), ou null : le fond animé prend alors celles du jeu
   * au lieu de celles de la palette (Paramètres → Apparence → « Derrière le carrousel » → « Fond animé »).
   */
  private gameColors: Rgb[] | null = null
  /** Fin de l'animation de lancement : la lave se disperse (0 → 1 en DISPERSE_MS) jusqu'au noir absolu. */
  private disperse = 0
  private dispersing = false
  /** Durée de la dispersion (ms) : celle du lancement, ou plus courte pour « Reprendre le jeu ». */
  private disperseMs: number = LAUNCH_TIMELINE.DISPERSE_MS
  /**
   * La lave redescend d'un lancement (couleurs du jeu → thème, gouttes géantes → normales) : plus vite que les
   * changements de tous les jours (teinte du jeu choisi), sinon le retour au hub traînait plusieurs secondes.
   */
  private calming = false
  /** Arrête d'écouter l'étagère (voir le constructeur). */
  private stopLink: () => void = () => {}

  /** Lueur du jeu choisi (voir lavaLink.ts) : couleur de la jaquette voulue, couleur et force actuelles (elles glissent). */
  private haloWanted: Rgb | null = null
  private halo = { color: [0, 0, 0] as Rgb, amount: 0 }
  /**
   * Petite photo de la lave pour l'étagère : un dessin minuscule à part (`fbo`), recopié dans une mémoire de la carte
   * graphique (`buffer`) qu'on lit QUAND ELLE EST PRÊTE (`sync`), une ou deux images plus tard. Lire le dessin tout
   * de suite obligerait le processeur à attendre la carte graphique à chaque fois : des à-coups dans le défilement.
   */
  private lightShot: { fbo: WebGLFramebuffer | null; buffer: WebGLBuffer | null; sync: WebGLSync | null; wait: number } = {
    fbo: null,
    buffer: null,
    sync: null,
    wait: 0
  }

  // Valeurs visées, et valeurs actuelles qui glissent vers elles
  private target = { colors: [] as Rgb[], bg: [0, 0, 0] as Rgb, glow: [0, 0, 0] as Rgb, tint: [1, 1, 1] as Rgb, tintAmount: 0, energy: 0 }
  private now = { colors: [] as Rgb[], bg: [0, 0, 0] as Rgb, glow: [0, 0, 0] as Rgb, tint: [1, 1, 1] as Rgb, tintAmount: 0, energy: 0 }

  constructor(
    private canvas: HTMLCanvasElement,
    private style: BackgroundStyle = DEFAULT_BACKGROUND_STYLE
  ) {
    this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' })
    if (this.gl) this.setup(this.gl)
    // La carte graphique peut « perdre » le dessin (pilote mis à jour, veille) : on le refait quand il revient
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault())
    canvas.addEventListener('webglcontextrestored', () => {
      if (this.gl) this.setup(this.gl)
      this.dirty = true
      this.wake()
    })
    // L'étagère vient d'arriver (ou de changer de taille) : en lave fixe, il faut redessiner pour elle
    this.stopLink = onLinkChange(() => {
      this.dirty = true
      this.wake()
    })
  }

  /** La carte graphique sait-elle dessiner la lave ? (sinon le fond reste uni, voir styles.css) */
  get supported(): boolean {
    return this.gl !== null
  }

  /** Prend le programme de dessin du fond choisi (en le préparant si c'est la première fois). */
  private useStyle(gl: WebGL2RenderingContext): void {
    let entry = this.programs.get(this.style)
    if (!entry) {
      const compile = (type: number, source: string): WebGLShader => {
        const shader = gl.createShader(type)!
        gl.shaderSource(shader, source)
        gl.compileShader(shader)
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(`Fond animé « ${this.style} » :`, gl.getShaderInfoLog(shader))
        return shader
      }
      const program = gl.createProgram()!
      gl.attachShader(program, compile(gl.VERTEX_SHADER, LAVA_VERTEX))
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentOf(this.style)))
      // (le triangle est toujours branché à la même place, la 0, quel que soit le fond)
      gl.bindAttribLocation(program, 0, 'a')
      gl.linkProgram(program)
      const uniforms = {} as Uniforms
      for (const name of UNIFORMS) uniforms[name] = gl.getUniformLocation(program, name)
      entry = { program, uniforms }
      this.programs.set(this.style, entry)
    }
    gl.useProgram(entry.program)
    this.uniforms = entry.uniforms
  }

  /** Change de fond (Paramètres → Apparence). Tout le reste continue : temps, couleurs, lancement en cours. */
  setStyle(style: BackgroundStyle): void {
    if (style === this.style) return
    this.style = style
    if (this.gl) this.useStyle(this.gl)
    this.dirty = true
    this.wake()
  }

  private setup(gl: WebGL2RenderingContext): void {
    // (après une perte du dessin par la carte graphique, les anciens programmes ne valent plus rien)
    this.programs.clear()
    this.useStyle(gl)
    // Un seul grand triangle qui couvre tout l'écran : le shader fait le reste
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

    // De quoi prendre la petite photo de la lave (voir lightShot)
    const fbo = gl.createFramebuffer()
    const target = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, target)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, LIGHT_W, LIGHT_H)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer)
    gl.bufferData(gl.PIXEL_PACK_BUFFER, LIGHT_W * LIGHT_H * 4, gl.STREAM_READ)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    this.lightShot = { fbo, buffer, sync: null, wait: 0 }
    lavaLink.drawn = true
  }

  /** Couleurs de la palette (fond, 4 gouttes, lueur de la lampe). La première fois, elles sont posées directement. */
  setPalette(background: string, lava: string[], lampGlow: string): void {
    this.base = { bg: toGl(background), glow: toGl(lampGlow), colors: lava.map(toGl) }
    this.applyTargets()
    if (this.now.colors.length === 0) {
      this.now.bg = [...this.target.bg]
      this.now.glow = [...this.target.glow]
      this.now.colors = this.target.colors.map((c) => [...c] as Rgb)
    }
    this.dirty = true
    this.wake()
  }

  /**
   * Dessine une image tout de suite, en minuscule (le shader est compilé par la carte graphique au PREMIER dessin :
   * fait à l'avance, le rideau n'a pas de blocage quand il apparaît pour la première fois).
   */
  warmup(): void {
    const gl = this.gl
    if (!gl || this.now.colors.length < 4) return
    const { width, height } = this.canvas
    this.canvas.width = 8
    this.canvas.height = 8
    this.draw(false)
    this.canvas.width = width
    this.canvas.height = height
    this.dirty = true
  }

  /** Temps et énergie de la lave, pour la donner à l'autre fenêtre (voir main/lavaSync.ts). */
  getState(): { time: number; energy: number; color?: Rgb } {
    const color = this.launchColor ? (this.launchColor.map((v) => v * 255) as Rgb) : undefined
    return { time: this.time, energy: this.now.energy, color }
  }

  /** Reprend l'état d'une autre lave : mêmes gouttes au même endroit, même énergie (sans glissement). */
  applyState(state: { time: number; energy: number }): void {
    this.time = state.time
    this.now.energy = state.energy
    // (l'autre lave continue de bouger pendant que celle-ci attend d'être à l'écran : on rattrape au premier dessin)
    this.catchUpFrom = performance.now()
    this.dirty = true
    this.wake()
  }

  /**
   * Le fond prend les couleurs du jeu choisi (4 couleurs de sa jaquette, 0 à 255, de la plus sombre à la plus claire),
   * ou null pour celles de la palette. Elles glissent doucement (comme la teinte) : pas de saut d'un jeu à l'autre.
   */
  setGameColors(colors: Rgb[] | null): void {
    this.gameColors = colors && colors.length > 0 ? colors.map((c) => c.map((v) => v / 255) as Rgb) : null
    this.applyTargets()
    this.wake()
  }

  /** Teinte du jeu choisi (couleur de sa jaquette), ou null pour aucune. */
  setTint(rgb: Rgb | null): void {
    if (rgb) this.target.tint = rgb.map((v) => v / 255) as Rgb
    this.tintWanted = rgb ? 0.2 : 0
    this.applyTargets()
    this.wake()
  }

  /**
   * Couleur de la jaquette du jeu choisi, pour la lueur derrière sa carte (null : jeu sans jaquette, la lueur prend
   * la couleur de la lampe). Où est la carte et faut-il l'éclairer : c'est l'étagère qui le dit (lavaLink.ts).
   */
  setHaloColor(rgb: Rgb | null): void {
    this.haloWanted = rgb ? (rgb.map((v) => v / 255) as Rgb) : null
    this.wake()
  }

  /**
   * La couleur de la lueur : celle de la jaquette, rendue un peu plus vive qu'au lancement (une lueur douce et peu
   * colorée ressemblait à du brouillard gris ; trop vive, elle faisait « discothèque »), sinon une couleur chaude de la palette.
   */
  private haloTarget(): Rgb {
    const wanted = this.haloWanted
    if (!wanted) return this.base.colors[2] ?? [1, 1, 1]
    const mean = (wanted[0] + wanted[1] + wanted[2]) / 3
    const vivid = wanted.map((v) => Math.max(0, mean + (v - mean) * 1.8)) as Rgb
    const peak = Math.max(vivid[0], vivid[1], vivid[2], 0.01)
    return vivid.map((v) => v / peak) as Rgb
  }

  /**
   * Lancement d'un jeu : TOUTE la lave prend la palette de sa jaquette (au lieu d'une simple teinte),
   * ou null pour revenir à la palette du thème.
   */
  setLaunchColor(rgb: Rgb | null, instant = false): void {
    // Fin d'un lancement (retour au hub, menu pendant la partie) : la lave revient au calme plus vite (voir step)
    if (!rgb && this.launchColor) this.calming = true
    this.launchColor = rgb ? (rgb.map((v) => v / 255) as Rgb) : null
    this.applyTargets()
    // instant : pas de glissement (le rideau apparaît déjà « embrasé », dans la suite du hub)
    if (instant && this.now.colors.length > 0) {
      this.now.colors = this.target.colors.map((c) => [...c] as Rgb)
      this.now.bg = [...this.target.bg] as Rgb
      this.now.glow = [...this.target.glow] as Rgb
      this.now.tintAmount = this.target.tintAmount
      this.dirty = true
    }
    this.wake()
  }

  /** Les couleurs visées : celles du thème, ou celles de la jaquette pendant un lancement. */
  private applyTargets(): void {
    const launch = this.launchColor
    const game = this.gameColors
    if (!launch && game) {
      // Couleurs du jeu choisi : la TEINTE de chaque couleur de la jaquette, avec la luminosité de la couleur de la
      // palette à la même place (la lave garde ainsi son allure : sombre loin de l'ampoule, claire près d'elle)
      const pick = (i: number): Rgb => game[Math.min(i, game.length - 1)]
      this.target.colors = this.base.colors.map((b, i) => recolor(b, pick(i)))
      this.target.glow = recolor(this.base.glow, pick(game.length - 1))
      this.target.bg = this.base.bg.map((v, j) => v * 0.8 + pick(0)[j] * 0.06) as Rgb
      this.target.tintAmount = 0
    } else if (!launch) {
      this.target.colors = this.base.colors
      this.target.bg = this.base.bg
      this.target.glow = this.base.glow
      this.target.tintAmount = this.tintWanted
    } else {
      // Couleur de la jaquette un peu plus vive, puis du plus sombre (loin de l'ampoule) au plus clair (le plus chaud)
      const mean = (launch[0] + launch[1] + launch[2]) / 3
      const vivid = launch.map((v) => Math.max(0, mean + (v - mean) * 1.45)) as Rgb
      const peak = Math.max(vivid[0], vivid[1], vivid[2], 0.01)
      const c = vivid.map((v) => v / peak) as Rgb
      const scale = (k: number): Rgb => c.map((v) => v * k) as Rgb
      this.target.colors = [scale(0.22), scale(0.62), scale(1), c.map((v) => v + (1 - v) * 0.4) as Rgb]
      this.target.glow = scale(0.6)
      this.target.bg = this.base.bg.map((v, j) => v * 0.5 + c[j] * 0.03) as Rgb
      this.target.tintAmount = 0
    }
  }

  /** Lancement d'un jeu : la lave s'illumine et accélère (1), puis se calme (0). */
  setEnergy(energy: number, instant = false): void {
    this.target.energy = energy
    if (instant) {
      this.now.energy = energy
      this.dirty = true
    }
    this.wake()
  }

  /**
   * Fin du lancement (true) : les gouttes filent vers les bords et tout s'éteint jusqu'au noir absolu
   * (voir shared/launchTimeline.ts). false : la lave revient tout de suite (le hub est alors caché derrière le rideau).
   */
  setDisperse(on: boolean, ms: number = LAUNCH_TIMELINE.DISPERSE_MS): void {
    this.dispersing = on
    this.disperseMs = ms
    if (!on && this.disperse !== 0) {
      this.disperse = 0
      this.dirty = true
    }
    this.wake()
  }

  setMotion(motion: LavaMotion): void {
    this.motion = motion
    this.dirty = true
    this.wake()
  }

  /** Le hub est-il à l'écran ? Sinon on arrête complètement de dessiner. */
  setActive(active: boolean): void {
    this.active = active
    if (active) this.wake()
  }

  /** Taille de la fenêtre (pixels CSS). */
  resize(width: number, height: number): void {
    this.cssSize = { width, height }
    // (écran avec mise à l'échelle Windows, ex. 150 % : on suit les vrais pixels, sans dépasser 1,5)
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5) * this.resolution
    this.canvas.width = Math.max(2, Math.round(width * ratio))
    this.canvas.height = Math.max(2, Math.round(height * ratio))
    this.dirty = true
    this.wake()
  }

  /**
   * Mesure la vitesse réelle (temps entre deux images) par séries de 120 images (~2 s). On garde la valeur
   * MÉDIANE : quelques images lentes (jaquettes qui chargent, fenêtre qui s'ouvre) ne comptent pas, seul un PC
   * vraiment trop lent est repéré. Deux séries lentes de suite → la résolution baisse d'un palier. Rien n'est mesuré
   * pendant les 5 premières secondes (démarrage du hub, toujours chargé). La résolution ne remonte jamais toute seule
   * (sinon elle ferait le yoyo) : seulement au prochain lancement.
   */
  private adapt(frameMs: number, now: number): void {
    if (this.resolution <= MIN_RESOLUTION || now < this.measure.from) return
    this.measure.samples.push(frameMs)
    if (this.measure.samples.length < 120) return
    const sorted = [...this.measure.samples].sort((a, b) => a - b)
    const median = sorted[sorted.length >> 1]
    this.measure.samples = []
    this.measure.slowSeries = median > SLOW_FRAME_MS ? this.measure.slowSeries + 1 : 0
    if (this.measure.slowSeries < 2) return
    this.measure.slowSeries = 0
    this.resolution = Math.max(MIN_RESOLUTION, this.resolution - RESOLUTION_STEP)
    console.info(`Lampe à lave : ${median.toFixed(1)} ms par image, résolution réduite à ${Math.round(this.resolution * 100)} %`)
    this.resize(this.cssSize.width, this.cssSize.height)
  }

  private wake(): void {
    if (this.frame || !this.active || !this.gl) return
    this.last = performance.now()
    this.nextDraw = 0
    // (on ne mesure qu'à partir de 5 s après une pause ou le démarrage : voir adapt)
    this.measure = { samples: [], slowSeries: 0, from: this.last + 5000 }
    this.frame = requestAnimationFrame(this.loop)
  }

  private loop = (timestamp: number): void => {
    this.frame = 0
    // Pas encore l'heure de la prochaine image (60 par seconde au plus) : on attend le rafraîchissement suivant.
    // (1 ms de marge : sur un écran 60 Hz, les images arrivent parfois un poil avant les 16,7 ms)
    if (timestamp < this.nextDraw - 1) {
      if (this.active) this.frame = requestAnimationFrame(this.loop)
      return
    }
    // Prochaine image dans 16,7 ms (sans prendre de retard qui s'accumule, ni rattraper d'un coup après une pause)
    this.nextDraw = Math.max(this.nextDraw + DRAW_INTERVAL_MS, timestamp + DRAW_INTERVAL_MS * 0.5)
    if (this.catchUpFrom !== null) {
      this.time += ((performance.now() - this.catchUpFrom) / 1000) * (this.motion === 'slow' ? 0.2 : 0.5) * (1 + this.now.energy * 2.5)
      this.catchUpFrom = null
    }
    const frameMs = timestamp - this.last
    const dt = Math.min(0.1, frameMs / 1000)
    this.last = timestamp
    if (this.motion !== 'still') this.adapt(frameMs, timestamp)
    const moving = this.step(dt)
    if (moving || this.dirty) this.draw()
    else if (this.gl) this.collectLight(this.gl)
    this.dirty = false
    // (lave fixe : on continue encore un peu, le temps que la petite photo pour l'étagère soit prête)
    if (this.active && (moving || this.lightShot.sync)) this.frame = requestAnimationFrame(this.loop)
  }

  /** Fait avancer le temps et glisser les valeurs. Renvoie true s'il faut continuer à animer. */
  private step(dt: number): boolean {
    const { now, target } = this
    // Les couleurs glissent plus vite pendant un lancement (la lave « s'embrase » en une ou deux secondes), et au
    // retour d'un lancement (elle se calme en ~1,5 s)
    const k = 1 - Math.exp(-dt * (this.launchColor ? 3.2 : this.calming ? 2.3 : 1.2))
    now.colors = now.colors.map((c, i) => c.map((v, j) => approach(v, target.colors[i][j], k)) as Rgb)
    now.bg = now.bg.map((v, j) => approach(v, target.bg[j], k)) as Rgb
    now.glow = now.glow.map((v, j) => approach(v, target.glow[j], k)) as Rgb
    now.tint = now.tint.map((v, j) => approach(v, target.tint[j], k * 0.6)) as Rgb
    now.tintAmount = approach(now.tintAmount, target.tintAmount, k * 0.6)
    now.energy = approach(now.energy, target.energy, 1 - Math.exp(-dt * (this.calming ? 3.2 : 2.5)))
    // Revenue au calme : les changements reprennent leur lenteur habituelle
    if (this.calming && now.energy < 0.01 && now.colors.every((c, i) => c.every((v, j) => Math.abs(v - target.colors[i][j]) < 0.004))) {
      this.calming = false
    }
    // Lueur du jeu choisi : sa force suit ce que demande l'étagère, sa couleur glisse d'une jaquette à l'autre
    const haloColor = this.haloTarget()
    const haloAmount = lavaLink.card ? lavaLink.halo : 0
    const haloMoving = Math.abs(this.halo.amount - haloAmount) > 0.002 || this.halo.color.some((v, j) => Math.abs(v - haloColor[j]) > 0.002)
    // (la première fois, la couleur est posée directement : pas de glissement depuis le noir)
    if (this.halo.amount < 0.002) this.halo.color = [...haloColor] as Rgb
    else this.halo.color = this.halo.color.map((v, j) => approach(v, haloColor[j], 1 - Math.exp(-dt * 1.1))) as Rgb
    this.halo.amount = approach(this.halo.amount, haloAmount, 1 - Math.exp(-dt * 5))
    const dispersingNow = this.dispersing && this.disperse < 1
    if (dispersingNow) this.disperse = Math.min(1, this.disperse + (dt * 1000) / this.disperseMs)

    if (this.motion === 'still') {
      // Fond fixe : on dessine seulement tant que les couleurs changent encore
      const settling = dispersingNow || haloMoving || Math.abs(now.tintAmount - target.tintAmount) > 0.002 || Math.abs(now.energy - target.energy) > 0.002 ||
        now.colors.some((c, i) => c.some((v, j) => Math.abs(v - target.colors[i][j]) > 0.002))
      return settling
    }
    // Vitesse de la lave (montée, déformations, particules) : 0.5 en normal, 0.2 en « Ralenti »
    const speed = this.motion === 'slow' ? 0.2 : 0.5
    this.time += dt * speed * (1 + now.energy * 2.5)
    // L'horloge de la lave, pour l'étagère : la carte du centre flotte à son rythme
    lavaLink.time = this.time
    lavaLink.timeAt = performance.now()
    return true
  }

  /** `light` : prendre aussi la petite photo pour l'étagère (pas pendant le dessin d'échauffement). */
  private draw(light = true): void {
    const gl = this.gl
    const u = this.uniforms
    if (!gl || this.now.colors.length < 4) return
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.uniform2f(u.R, this.canvas.width, this.canvas.height)
    gl.uniform1f(u.T, this.time)
    gl.uniform1f(u.E, this.now.energy)
    gl.uniform1f(u.D, this.disperse)
    gl.uniform1f(u.TA, this.now.tintAmount)
    gl.uniform3fv(u.C0, this.now.colors[0])
    gl.uniform3fv(u.C1, this.now.colors[1])
    gl.uniform3fv(u.C2, this.now.colors[2])
    gl.uniform3fv(u.C3, this.now.colors[3])
    gl.uniform3fv(u.BG, this.now.bg)
    gl.uniform3fv(u.TINT, this.now.tint)
    gl.uniform3fv(u.LG, this.now.glow)
    // Lueur du jeu choisi : place de sa carte, convertie des pixels de la fenêtre au repère du dessin
    // (0 au milieu de l'écran, la hauteur de l'écran vaut 2, y vers le haut)
    const card = lavaLink.card
    const { width, height } = this.cssSize
    if (card) gl.uniform4f(u.HP, (2 * card.x - width) / height, (height - 2 * card.y) / height, card.width / height, card.height / height)
    else gl.uniform4f(u.HP, 0, 0, 1, 1)
    gl.uniform3fv(u.HC, this.halo.color)
    gl.uniform1f(u.HA, card ? this.halo.amount : 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (light) this.readLight(gl)
  }

  /**
   * La petite photo de la lave pour l'étagère (voir lightShot) : on récupère la précédente si elle est prête, puis
   * on en demande une nouvelle (le même dessin, en tout petit : presque aucun travail pour la carte graphique).
   */
  private readLight(gl: WebGL2RenderingContext): void {
    const shot = this.lightShot
    if (lavaLink.listeners === 0 || !shot.fbo) return
    this.collectLight(gl)
    if (shot.sync || --shot.wait > 0) return
    shot.wait = this.motion === 'still' ? 0 : LIGHT_EVERY
    gl.bindFramebuffer(gl.FRAMEBUFFER, shot.fbo)
    gl.viewport(0, 0, LIGHT_W, LIGHT_H)
    gl.uniform2f(this.uniforms.R, LIGHT_W, LIGHT_H)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, shot.buffer)
    gl.readPixels(0, 0, LIGHT_W, LIGHT_H, gl.RGBA, gl.UNSIGNED_BYTE, 0)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    shot.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
  }

  /** La photo demandée est-elle prête ? Si oui, on la range dans lavaLink (sans jamais attendre la carte graphique). */
  private collectLight(gl: WebGL2RenderingContext): void {
    const shot = this.lightShot
    if (!shot.sync) return
    const status = gl.clientWaitSync(shot.sync, 0, 0)
    if (status === gl.TIMEOUT_EXPIRED) return
    gl.deleteSync(shot.sync)
    shot.sync = null
    if (status === gl.WAIT_FAILED) return
    // (lave cachée par une image du jeu : c'est le fond du hub qui donne la photo aux cartes, voir lavaLink.covered)
    if (lavaLink.covered) return
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, shot.buffer)
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, lavaLink.light)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    lavaLink.lightVersion++
  }

  /**
   * Arrête la boucle. On ne « perd » PAS le contexte WebGL exprès (loseContext) : en développement, React détruit
   * puis recrée le composant aussitôt, sur le MÊME canvas, et un contexte perdu ne revient jamais (fond mort).
   * Le contexte est libéré tout seul quand le canvas quitte la page.
   */
  dispose(): void {
    cancelAnimationFrame(this.frame)
    this.frame = 0
    this.active = false
    this.stopLink()
  }
}

/**
 * La couleur `hue` (une couleur de la jaquette), à la luminosité de `palette` (la couleur de la palette à cette
 * place). Un peu plus vive que l'image (une jaquette fade donnait une lave grise), et un peu de la palette gardée.
 */
function recolor(palette: Rgb, hue: Rgb): Rgb {
  const value = Math.max(palette[0], palette[1], palette[2])
  const mean = (hue[0] + hue[1] + hue[2]) / 3
  const vivid = hue.map((v) => Math.max(0, mean + (v - mean) * 1.35)) as Rgb
  const peak = Math.max(vivid[0], vivid[1], vivid[2], 0.01)
  return vivid.map((v, j) => (v / peak) * value * 0.85 + palette[j] * 0.15) as Rgb
}
