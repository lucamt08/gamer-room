// Le passage du hub de la fenêtre au plein écran (F11, « Plein écran » du bandeau), et retour : cette petite page
// transparente, posée sur tout l'écran, dessine le mouvement pendant que le vrai hub change de taille dessous.
//
// Pourquoi : une fenêtre qui change de taille d'un coup montre son ANCIENNE image dans un coin et du noir autour, le
// temps que l'interface se redessine en grand (l'étagère 3D, le fond animé…). C'était ça, le « lag ». Ici on ne voit
// jamais ce moment : l'œil suit une photo du hub qui grandit, puis le vrai hub, déjà prêt, prend sa place en fondu.
//
// Dans l'ordre (le chef d'orchestre est dans le main : main/hubZoom.ts) :
//  1. « cover »   : une photo de l'écran est posée pile dessus (rien ne change pour l'œil) ;
//  2. « go »      : le mouvement part, le hub change de taille dessous ;
//  3. « arrival » : le hub est redessiné, sa nouvelle image remplace l'ancienne en fondu, EN PLEIN mouvement ;
//  4. mouvement fini : tout s'efface en fondu sur le vrai hub.
import type { HubMark, ZoomMessage, ZoomPhoto, ZoomWindow } from '@shared/hubZoom'
import { pointsOf } from './marks'
import { ZOOM_FRAGMENT, ZOOM_VERTEX } from './zoomShader'

/** Durée du mouvement (ms) */
const MOVE_MS = 600
/** Fondu d'une photo du hub à l'autre (ms) */
const MIX_MS = 280
/** Fondu final sur le vrai hub (ms) */
const REVEAL_MS = 160
/** Versions réduites de chaque photo (chacune deux fois plus petite que la précédente) */
const LEVELS = 7

const canvas = document.getElementById('zoom') as HTMLCanvasElement
const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true })!
const program = createProgram()
const uniform = (name: string): WebGLUniformLocation | null => gl.getUniformLocation(program, name)
const at = {
  screen: uniform('uScreen'), client: uniform('uClient'), edges: uniform('uEdges'), progress: uniform('uProgress'),
  mix: uniform('uMix'), fullSeen: uniform('uFullSeen'), windowSeen: uniform('uWindowSeen'), behind: uniform('uBehind'), alpha: uniform('uAlpha'),
  windowPoints: uniform('uWindowPoints'), fullPoints: uniform('uFullPoints'), points: uniform('uPoints')
}

const textures: (WebGLTexture | null)[] = [null, null]

/** Le passage en cours (null : rien à dessiner) */
let run: {
  toFullscreen: boolean
  window: ZoomWindow | null
  /** Où sont la carte et les infos du jeu avant, et après (null = le hub n'est pas encore redessiné) : voir marks.ts */
  marksBefore: HubMark[]
  marksAfter: HubMark[] | null
  /** Début du mouvement, arrivée de la 2e photo, début du fondu final (heures ; null = pas encore) */
  movingFrom: number | null
  mixingFrom: number | null
  revealFrom: number | null
  doneId: number
  /** Pour le journal (en développement) : heure de l'image d'avant, et le plus long trou entre deux images (ms) */
  lastFrame: number
  longest: number
  frames: number
} | null = null

window.api.onHubZoom((message: ZoomMessage) => {
  if (message.step === 'cover') {
    canvas.width = message.photo.width
    canvas.height = message.photo.height
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform2f(at.screen, canvas.width, canvas.height)
    prepareTexture(0)
    prepareTexture(1)
    putPhoto(message.toFullscreen ? 0 : 1, message.photo, 0, 0)
    run = { toFullscreen: message.toFullscreen, window: message.window, marksBefore: [], marksAfter: null, movingFrom: null, mixingFrom: null, revealFrom: null, doneId: 0, lastFrame: 0, longest: 0, frames: 0 }
    draw(performance.now())
    afterPaint(message.id)
  } else if (message.step === 'go' && run) {
    run.window = message.window
    run.marksBefore = message.marks
    run.doneId = message.id
    requestAnimationFrame((now) => {
      if (run) run.movingFrom = run.lastFrame = now
      loop(now)
    })
  } else if (message.step === 'arrival' && run) {
    putPhoto(run.toFullscreen ? 1 : 0, message.photo, message.at.x, message.at.y)
    requestAnimationFrame((now) => {
      if (!run) return
      run.mixingFrom = now
      run.marksAfter = message.marks
    })
  }
})

/** Prévient le main une fois l'image VRAIMENT à l'écran (deux images plus tard). */
function afterPaint(id: number): void {
  requestAnimationFrame(() => requestAnimationFrame(() => void window.api.painted(id)))
}

function loop(now: number): void {
  if (!run) return
  run.longest = Math.max(run.longest, now - run.lastFrame)
  run.lastFrame = now
  run.frames++
  const moved = run.movingFrom !== null && now - run.movingFrom >= MOVE_MS
  const mixed = run.mixingFrom !== null && now - run.mixingFrom >= MIX_MS
  if (moved && mixed && run.revealFrom === null) run.revealFrom = now
  draw(now)
  if (run.revealFrom !== null && now - run.revealFrom >= REVEAL_MS) {
    // Fini : plus rien à l'écran (la dernière image doit être vide, Windows la remontrerait la prochaine fois)
    const { doneId, movingFrom, mixingFrom, frames, longest } = run
    console.info(`${frames} images en ${Math.round(now - movingFrom!)} ms, plus long trou ${Math.round(longest)} ms, nouvelle image du hub à ${Math.round(mixingFrom! - movingFrom!)} ms`)
    run = null
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    freeTextures()
    afterPaint(doneId)
    return
  }
  requestAnimationFrame(loop)
}

function draw(now: number): void {
  if (!run) return
  const part = (from: number | null, ms: number): number => (from === null ? 0 : Math.min(1, Math.max(0, (now - from) / ms)))
  const moved = ease(part(run.movingFrom, MOVE_MS))
  const mixed = smooth(part(run.mixingFrom, MIX_MS))
  const screen = { x: 0, y: 0, width: canvas.width, height: canvas.height }
  const { client, frame } = run.window ?? { client: screen, frame: screen }
  gl.uniform4f(at.client, client.x, client.y, client.width, client.height)
  gl.uniform4f(at.edges, client.x - frame.x, client.y - frame.y, frame.x + frame.width - client.x - client.width, frame.y + frame.height - client.y - client.height)
  const [from, to] = run.toFullscreen ? [client, screen] : [screen, client]
  const points = pointsOf(run.marksBefore, run.marksAfter, mixed, moved, from, to)
  gl.uniform3fv(at.windowPoints, run.toFullscreen ? points.from : points.to)
  gl.uniform3fv(at.fullPoints, run.toFullscreen ? points.to : points.from)
  gl.uniform3fv(at.points, points.now)
  gl.uniform1f(at.progress, run.toFullscreen ? moved : 1 - moved)
  gl.uniform1f(at.mix, run.toFullscreen ? mixed : 1 - mixed)
  gl.uniform1f(at.fullSeen, run.toFullscreen ? smooth(part(run.mixingFrom, MIX_MS * 0.5)) : 1)
  gl.uniform1f(at.windowSeen, run.toFullscreen ? 1 : mixed)
  gl.uniform1f(at.behind, run.toFullscreen ? 1 : 0)
  gl.uniform1f(at.alpha, 1 - smooth(part(run.revealFrom, REVEAL_MS)))
  gl.drawArrays(gl.TRIANGLES, 0, 3)
}

/** Départ doux, puis longue arrivée qui se pose sans à-coup (courbe cubic-bezier(0.45, 0, 0.1, 1)). */
function ease(t: number): number {
  let low = 0
  let high = 1
  for (let i = 0; i < 18; i++) {
    const s = (low + high) / 2
    if (3 * (1 - s) * (1 - s) * s * 0.45 + 3 * (1 - s) * s * s * 0.1 + s * s * s < t) low = s
    else high = s
  }
  const s = (low + high) / 2
  return 3 * (1 - s) * s * s + s * s * s
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t)
}

/** Une photo de la taille de l'écran, vide, dans la carte graphique (0 = hub en fenêtre, 1 = en plein écran). */
function prepareTexture(unit: 0 | 1): void {
  gl.activeTexture(gl.TEXTURE0 + unit)
  if (textures[unit]) gl.deleteTexture(textures[unit])
  textures[unit] = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, textures[unit])
  gl.texStorage2D(gl.TEXTURE_2D, LEVELS, gl.RGBA8, canvas.width, canvas.height)
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
}

function freeTextures(): void {
  textures.forEach((texture) => gl.deleteTexture(texture))
  textures.fill(null)
}

/** Range une photo à sa place sur l'écran (ce qui dépasse de l'écran est coupé). */
function putPhoto(unit: 0 | 1, photo: ZoomPhoto, x: number, y: number): void {
  const left = Math.max(0, -x)
  const top = Math.max(0, -y)
  const width = Math.min(photo.width - left, canvas.width - Math.max(0, x))
  const height = Math.min(photo.height - top, canvas.height - Math.max(0, y))
  if (width <= 0 || height <= 0) return
  gl.activeTexture(gl.TEXTURE0 + unit)
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, photo.width)
  gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, left)
  gl.pixelStorei(gl.UNPACK_SKIP_ROWS, top)
  gl.texSubImage2D(gl.TEXTURE_2D, 0, Math.max(0, x), Math.max(0, y), width, height, gl.RGBA, gl.UNSIGNED_BYTE, photo.pixels)
  gl.generateMipmap(gl.TEXTURE_2D) // (ses versions réduites : nette quand elle rapetisse, et le flou des côtés)
}

/** Compile le dessin, et prépare le grand triangle qui couvre tout l'écran. */
function createProgram(): WebGLProgram {
  const made = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, ZOOM_VERTEX], [gl.FRAGMENT_SHADER, ZOOM_FRAGMENT]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error('[plein écran]', gl.getShaderInfoLog(shader))
    gl.attachShader(made, shader)
  }
  gl.bindAttribLocation(made, 0, 'position')
  gl.linkProgram(made)
  gl.useProgram(made)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.uniform1i(gl.getUniformLocation(made, 'uWindow'), 0)
  gl.uniform1i(gl.getUniformLocation(made, 'uFull'), 1)
  return made
}
