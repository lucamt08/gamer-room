// Le VOILE (« Le titre ») : un calque transparent sur tout l'écran. Il dessine le noir, le nom du jeu et sa lumière, et les
// lettres par où l'on voit le jeu. Le dessin est fait par la carte graphique (trois petits programmes, « shaders »).
import { filmNow } from './clock'
import { P } from './engine'
import type { Letters } from './letters'
import { H, scr } from './places'

const VERTEX = `#version 300 es
in vec2 a; out vec2 v; void main() { v = a * 0.5 + 0.5; gl_Position = vec4(a, 0.0, 1.0); }`
const HEAD = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform vec2 D;          // l'écran (1440 de haut)
uniform vec4 L;          // le logo : gauche, haut, largeur, hauteur
uniform vec4 A;          // noir, lettres devenues des fenêtres (0 → 1), agrandissement, présence du logo
uniform vec4 B;          // lumière d'attente, avancement (-1 : aucun), heure (s), agrandissement (0 → 1)
uniform vec4 F;          // la lettre par où l'on entre (dans le logo), bord du champ de distance (dans le logo)
uniform vec3 G;          // la teinte du jeu
uniform sampler2D logo;
// Un point de l'écran → sa place dans le logo (0 → 1), une fois l'agrandissement défait
vec2 place(vec2 p) { vec2 c = L.xy + F.xy * L.zw; return (c + (p - c) / A.z - L.xy) / L.zw; }
// Où est la lampe qui passe derrière les lettres : pendant l'attente, puis au moment où elles s'ouvrent
float waiting() { return 0.5 - 0.74 * cos(B.z * 6.2832 / 5.6); }
float front() { return mix(-0.16, 1.16, A.y); }
float beamAt(float x, float at, float wide) { float d = (x - at) / wide; return exp(-d * d); }
`
// 1. Ce que les lettres renvoient de lumière (petit calque)
const EMIT = `${HEAD}
void main() {
  vec2 p = vec2(v.x, 1.0 - v.y) * D, u = place(p);
  vec4 c = vec4(0.0);
  if (u.x > 0.0 && u.x < 1.0 && u.y > 0.0 && u.y < 1.0) { c = textureLod(logo, u, 1.0); c.rgb *= c.a; }
  float wide = 0.13 + 60.0 / L.z;
  float lit = B.x * beamAt(u.x, waiting(), wide) + 1.5 * sin(A.y * 3.1416) * beamAt(u.x, front(), wide * 0.8);
  // (un nom tout blanc n'éblouit pas : sa lumière prend la teinte du jeu, et elle est plus douce)
  float most = max(max(c.r, c.g), c.b), white = min(min(c.r, c.g), c.b) / max(most, 1e-3);
  o = vec4(mix(c.rgb, G * most, 0.35 + 0.5 * white) * lit * (1.0 - 0.45 * white) * A.w, 1.0);
}`
// 2. Des rayons : cette lumière s'étire en s'éloignant de la lampe (trois passages : très doux, sans une seule trame)
const RAYS = `${HEAD}
uniform sampler2D from; uniform float reach; uniform float first;
void main() {
  float at = mix(waiting(), front(), step(0.001, A.y));
  vec2 lamp = vec2(L.x + at * L.z, L.y + L.w * 0.42);
  vec2 p = vec2(v.x, 1.0 - v.y) * D, way = (lamp - p) / D;
  vec3 sum = vec3(0.0); float all = 0.0;
  for (int i = 0; i < 7; i++) {
    // (le premier passage s'affaiblit avec la distance ; les deux suivants relient ses copies, sans une seule marche)
    float k = (float(i) + (1.0 - first) * 0.5) / 7.0, w = mix(1.0 - abs(2.0 * k - 1.0), 1.0 - 0.66 * k, first);
    sum += w * texture(from, v + vec2(way.x, -way.y) * k * reach).rgb; all += w;
  }
  o = vec4(sum / all, 1.0);
}`
// 3. L'image
const SHOW = `${HEAD}
uniform sampler2D field; uniform sampler2D rays; uniform vec2 S; uniform float unit; uniform float px;
// Lecture très lisse du champ de distance (sinon on verrait ses carreaux à cent fois la taille)
float smooth4(vec2 uv) {
  vec2 n = vec2(textureSize(field, 0)), x = uv * n - 0.5, f = fract(x), i = x - f;
  vec2 f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, w3 = f3 / 6.0, w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3, a = (i - 0.5 + w1 / g0) / n, b = (i + 1.5 + w3 / g1) / n;
  return mix(mix(texture(field, b).r, texture(field, vec2(a.x, b.y)).r, g0.x), mix(texture(field, vec2(b.x, a.y)).r, texture(field, a).r, g0.x), g0.y);
}
// Distance au bord des lettres, à l'écran (positive dedans)
float edge(vec2 u) {
  vec2 f = (u - F.zw) / (1.0 - 2.0 * F.zw), c = clamp(f, 0.0, 1.0);
  return (smooth4(c) - length((f - c) * vec2(textureSize(field, 0)))) * unit * A.z;
}
float noise(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec2 p = vec2(v.x, 1.0 - v.y) * D, u = place(p);
  float d = edge(u);
  // En s'approchant, le bord des lettres passe tout près des yeux : il devient flou
  float soft = 0.75 / px + 26.0 * smoothstep(0.3, 1.0, B.w);
  float letter = smoothstep(-soft, soft, d);
  vec4 c = texture(logo, clamp(u, 0.0, 1.0), -0.6);
  bool inside = u.x > 0.0 && u.x < 1.0 && u.y > 0.0 && u.y < 1.0;
  // (les détails trop fins pour le champ de distance viennent de l'image)
  // (loin d'une lettre, un trait très fin garde exactement son dessin)
  float alone = smoothstep(1.5, 4.0, -d / (unit * A.z));
  if (inside) letter = max(letter, mix(smoothstep(0.3, 0.8, c.a), c.a, alone) * (1.0 - smoothstep(0.0, 0.3, B.w)));
  // La lampe
  float wide = 0.13 + 60.0 / L.z;
  float wait = B.x * beamAt(u.x, waiting(), wide), pass = sin(A.y * 3.1416) * beamAt(u.x, front(), wide * 0.7);
  float known = step(0.0, B.y) * (1.0 - B.x);
  float lit = mix(1.0, 0.56, B.x) + 0.74 * wait;
  lit = mix(lit, 0.2 + 0.8 * smoothstep(0.012, -0.012, u.x - B.y), known);
  vec3 body = c.rgb * lit;
  // Le bord des lettres tourné vers la lampe accroche la lumière
  vec2 e = vec2(1.5 / L.z, 1.5 / L.w);
  vec2 n = vec2(edge(u + vec2(e.x, 0.0)) - d, edge(u + vec2(0.0, e.y)) - d);
  n /= max(length(n), 1e-4);
  float at = mix(waiting(), front(), step(0.001, A.y));
  vec2 to = normalize(vec2((at - u.x) * L.z, (0.3 - u.y) * L.w) + 0.001);
  float rim = smoothstep(7.0, 0.6, abs(d - 1.2)) * pow(max(dot(-n, to), 0.0), 2.0);
  body += (c.rgb * 0.5 + 0.5) * rim * (0.75 * wait + 0.9 * pass);
  // Les lettres s'ouvrent derrière la lampe
  float win = A.y <= 0.0 ? 0.0 : A.y >= 1.0 ? 1.0 : smoothstep(0.05, -0.05, u.x - front());
  float solid = letter * (1.0 - win) * A.w, hole = letter * win;
  // Le noir, et ce que la lumière y laisse
  vec3 air = texture(rays, v).rgb;
  float near = exp(-max(-d, 0.0) / (26.0 + 70.0 * B.w)), line = exp(-abs(d) / (1.3 + 5.0 * B.w));
  float open = win * sin(3.1416 * clamp(0.22 + 0.78 * B.w, 0.0, 1.0));
  vec3 dark = air * 0.55 + G * open * (0.62 * line + 0.1 * near * near);
  float alpha = A.x * (1.0 - hole);
  // (le bord des lettres fait de l'ombre sur le jeu)
  alpha = max(alpha, A.x * hole * 0.5 * exp(-max(d, 0.0) / (16.0 + 40.0 * B.w)) * smoothstep(0.0, 0.2, B.w));
  // (sur le fond du hub : la petite ombre du logo)
  float shade = 0.42 * exp(-max(-d, 0.0) / 11.0) * (1.0 - A.x) * A.w;
  alpha = max(alpha, shade);
  vec3 col = dark * A.x * (1.0 - hole);
  col = mix(col, body, solid);
  alpha = mix(alpha, 1.0, solid);
  col += (noise(gl_FragCoord.xy) - 0.5) / 255.0 * step(0.001, alpha);
  o = vec4(clamp(col, 0.0, alpha), alpha);
}`

interface Program {
  program: WebGLProgram
  at: (name: string) => WebGLUniformLocation | null
}

/** Le voile se voit-il ? */
export const veilShown = (): boolean => (P.vb > 0.003 || P.vt > 0.003) && P.vz < 0.9995

export class Veil {
  private gl: WebGL2RenderingContext
  private emit: Program
  private streak: Program
  private show: Program
  private corners: WebGLBuffer
  private logoTexture: WebGLTexture
  private fieldTexture: WebGLTexture
  /** Deux petits calques, où la lumière s'étire tour à tour. */
  private small: Array<{ texture: WebGLTexture; frame: WebGLFramebuffer; w: number; h: number }>
  /** Celles qu'on dessine ; et celles qu'on est en train d'envoyer à la carte graphique. */
  private letters: Letters | null = null
  private coming: Letters | null = null
  private tint: [number, number, number] = [1, 0.85, 0.55]

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'high-performance' })!
    this.gl = gl
    gl.getExtension('EXT_color_buffer_float')
    gl.getExtension('OES_texture_float_linear')
    this.emit = this.make(EMIT)
    this.streak = this.make(RAYS)
    this.show = this.make(SHOW)
    this.corners = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, this.corners)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    this.logoTexture = this.texture(gl.LINEAR_MIPMAP_LINEAR)
    this.fieldTexture = this.texture()
    this.small = [0, 1].map(() => ({ texture: this.texture(), frame: gl.createFramebuffer()!, w: 0, h: 0 }))
  }

  private make(fragment: string): Program {
    const { gl } = this
    const program = gl.createProgram()!
    for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, code)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error('Voile du titre :', gl.getShaderInfoLog(shader))
      gl.attachShader(program, shader)
      gl.deleteShader(shader) // (il part avec son programme)
    }
    gl.bindAttribLocation(program, 0, 'a')
    gl.linkProgram(program)
    const seen = new Map<string, WebGLUniformLocation | null>()
    return {
      program,
      at: (name) => {
        if (!seen.has(name)) seen.set(name, gl.getUniformLocation(program, name))
        return seen.get(name)!
      }
    }
  }
  private texture(min: number = this.gl.LINEAR): WebGLTexture {
    const { gl } = this
    const texture = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return texture
  }

  /**
   * Les lettres du jeu, et sa teinte : envoyées à la carte graphique, puis dessinées une fois sans qu'on les voie (la première
   * image d'un dessin est toujours lente). `pause` : à attendre entre deux envois, pour ne pas gêner une animation en cours.
   */
  async setLetters(letters: Letters, tint: [number, number, number], pause?: () => Promise<unknown>): Promise<void> {
    const { gl } = this
    this.tint = tint
    if (this.letters === letters) return
    this.coming = letters
    // (le voile se voit déjà : d'un seul coup, sinon on verrait un instant l'image d'un jeu avec la forme d'un autre)
    const calm = !!pause && !veilShown()
    if (calm) this.letters = null
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.logoTexture)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, letters.canvas)
    gl.generateMipmap(gl.TEXTURE_2D)
    if (calm) await pause()
    if (this.coming !== letters) return
    const f = letters.field
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.fieldTexture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, f.w, f.h, 0, gl.RED, gl.FLOAT, f.data)
    if (calm) await pause()
    if (this.coming !== letters) return
    this.letters = letters
    this.draw(filmNow(), true)
  }

  /** La finesse du vrai écran. */
  resize(): void {
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    const w = Math.max(2, Math.round(window.innerWidth * ratio))
    const h = Math.max(2, Math.round(window.innerHeight * ratio))
    if (this.canvas.width !== w || this.canvas.height !== h) Object.assign(this.canvas, { width: w, height: h })
  }

  /** L'agrandissement qui fait passer toute l'image à travers la lettre choisie. */
  private full(l: Letters): number {
    const f = l.field
    const cx = P.lx + f.x * l.w * P.ls
    const cy = P.ly + f.y * l.h * P.ls
    const far = Math.max(...[[0, 0], [scr.W, 0], [0, H], [scr.W, H]].map(([x, y]) => Math.hypot(x - cx, y - cy)))
    return (far + 40) / (f.deep * P.ls)
  }

  /** Dessine le voile à l'heure `t`. (`always` : même invisible, pour que la carte graphique soit prête.) */
  draw(t: number, always = false): void {
    const l = this.letters
    if (!l || (!always && !veilShown())) return
    const { gl, canvas, emit, streak, show, small } = this
    const f = l.field
    const zoom = Math.exp(Math.log(this.full(l)) * P.vz)
    const use = (p: Program): void => {
      gl.useProgram(p.program)
      gl.uniform2f(p.at('D'), scr.W, H)
      gl.uniform4f(p.at('L'), P.lx, P.ly, l.w * P.ls, l.h * P.ls)
      gl.uniform4f(p.at('A'), P.vb, P.vw, zoom, Math.min(1, P.vt * 2) * P.la)
      // (l'heure tourne sur 5,6 s, le temps d'un aller-retour de la lampe : un grand nombre perdrait sa finesse)
      gl.uniform4f(p.at('B'), P.tpu, P.tp, (t / 1000) % 5.6, P.vz)
      gl.uniform4f(p.at('F'), f.x, f.y, -f.pad / (f.w - f.pad * 2), -f.pad / (f.h - f.pad * 2))
      gl.uniform3f(p.at('G'), ...this.tint)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, this.logoTexture)
      gl.uniform1i(p.at('logo'), 0)
    }
    // La lumière des lettres, puis ses rayons
    const sw = Math.max(2, Math.round(canvas.width / 4))
    const sh = Math.max(2, Math.round(canvas.height / 4))
    for (const s of small) {
      if (s.w === sw && s.h === sh) continue
      Object.assign(s, { w: sw, h: sh })
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, s.texture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, sw, sh, 0, gl.RGBA, gl.HALF_FLOAT, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.frame)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.texture, 0)
    }
    const glow = always || (P.vb > 0.003 && (P.tpu > 0.003 || (P.vw > 0 && P.vw < 1)))
    gl.viewport(0, 0, sw, sh)
    gl.bindFramebuffer(gl.FRAMEBUFFER, small[0].frame)
    if (glow) {
      use(emit)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      use(streak)
      gl.uniform1i(streak.at('from'), 1)
      ;[0.62, (0.62 / 7) * 2, (0.62 / 49) * 4].forEach((reach, i) => {
        gl.uniform1f(streak.at('first'), i ? 0 : 1)
        gl.activeTexture(gl.TEXTURE1)
        gl.bindTexture(gl.TEXTURE_2D, small[i % 2].texture)
        gl.bindFramebuffer(gl.FRAMEBUFFER, small[(i + 1) % 2].frame)
        gl.uniform1f(streak.at('reach'), reach)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      })
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, small[1].frame)
      gl.clearColor(0, 0, 0, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
    }
    // L'image
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, canvas.width, canvas.height)
    use(show)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, small[1].texture)
    gl.uniform1i(show.at('rays'), 1)
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D, this.fieldTexture)
    gl.uniform1i(show.at('field'), 2)
    gl.uniform1f(show.at('unit'), P.ls / f.fine)
    gl.uniform1f(show.at('px'), canvas.width / scr.W)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  /**
   * Le voile n'est plus utilisé dans cette fenêtre : sa mémoire est rendue à la carte graphique. On ne « perd » JAMAIS le
   * contexte exprès (loseContext ; la lave non plus, LavaRenderer.ts) : le même calque ressert quand on rechoisit « Le titre »,
   * et en développement, où React monte tout deux fois. Un contexte perdu ne dessine plus rien.
   */
  dispose(): void {
    const { gl, small } = this
    this.coming = null
    for (const { program } of [this.emit, this.streak, this.show]) gl.deleteProgram(program)
    for (const texture of [this.logoTexture, this.fieldTexture, ...small.map((one) => one.texture)]) gl.deleteTexture(texture)
    for (const { frame } of small) gl.deleteFramebuffer(frame)
    gl.deleteBuffer(this.corners)
    Object.assign(this.canvas, { width: 1, height: 1 })
  }
}
