// La caméra des démos filmées (demo.mjs) : ffmpeg enregistre l'écran, puis on mesure si la vidéo est fluide.
//
// gfxcapture = la capture officielle de Windows. gdigrab ne donnait que 11 images par seconde en 2880×1800, et
// ddagrab est refusée sur les portables à deux cartes graphiques. Mesuré le 22/12/2026 avec l'étagère et la lave :
// 59 images différentes par seconde dans le fichier, et l'appli reste à 59 pendant la capture.
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const FPS = 60
/** Le montage (Gamer Room Studio) sort en 30 images par seconde : c'est là-dessus qu'on juge. */
const EDIT_FPS = 30

/** Trouve ffmpeg : dans le PATH, sinon là où winget le range (le PATH de l'onglet Terminal n'est pas toujours à jour). */
export function findFfmpeg() {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' })
    return 'ffmpeg'
  } catch {
    const packages = join(process.env.LOCALAPPDATA ?? '', 'Microsoft', 'WinGet', 'Packages')
    const found = existsSync(packages) && readdirSync(packages, { recursive: true }).find((file) => /[\\/]ffmpeg\.exe$/i.test(file))
    if (found) return join(packages, found)
    throw new Error('ffmpeg introuvable. Installer : winget install Gyan.FFmpeg (puis rouvrir le Terminal).')
  }
}

/** La carte Nvidia si le PC en a une (elle suit sans ralentir l'appli), sinon le processeur. */
function encoder(ffmpeg) {
  const nvidia = ['-c:v', 'h264_nvenc', '-preset', 'p5', '-cq', '19']
  try {
    execFileSync(ffmpeg, ['-v', 'error', '-f', 'lavfi', '-i', 'color=s=640x360:d=0.1', ...nvidia, '-f', 'null', '-'], { stdio: 'ignore' })
    return nvidia
  } catch {
    return ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '16', '-pix_fmt', 'yuv420p']
  }
}

/** Commence à filmer. `now()` : où on en est dans la vidéo, en secondes. `stop()` : termine le fichier proprement. */
export async function startCamera(ffmpeg, file) {
  const source = `gfxcapture=monitor_idx=0:max_framerate=${FPS}:capture_cursor=0,hwdownload,format=bgra`
  const recorder = spawn(
    ffmpeg,
    ['-y', '-v', 'error', '-progress', 'pipe:1', '-stats_period', '0.1', '-filter_complex', source, '-r', String(FPS), '-fps_mode', 'cfr', ...encoder(ffmpeg), file],
    { stdio: ['pipe', 'pipe', 'pipe'] }
  )
  let errors = ''
  let running = true
  let zero = Infinity // l'heure du PC qui correspond au tout début de la vidéo (ffmpeg dit où il en est)
  recorder.stderr.on('data', (text) => (errors += text))
  recorder.stdin.on('error', () => {}) // (ffmpeg déjà arrêté)
  recorder.stdout.on('data', (text) => {
    for (const [, time] of String(text).matchAll(/out_time_us=(\d+)/g)) zero = Math.min(zero, Date.now() - time / 1000)
  })
  const finished = new Promise((resolve) => recorder.once('exit', (code) => { running = false; resolve(code) }))
  const deadline = Date.now() + 8000
  while (zero === Infinity && running && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 50))
  if (zero === Infinity) {
    recorder.kill()
    throw new Error(`La capture ne démarre pas. ${errors.slice(0, 300)}`)
  }
  return {
    running: () => running,
    now: () => (Date.now() - zero) / 1000,
    async stop() {
      // « q » = ffmpeg termine le fichier (le tuer d'un coup le laisserait illisible)
      recorder.stdin.write('q')
      const slow = setTimeout(() => recorder.kill(), 15_000)
      const code = await finished
      clearTimeout(slow)
      if (code !== 0) throw new Error(`L'enregistrement s'est arrêté avec une erreur. ${errors.slice(0, 300)}`)
    }
  }
}

/** Entre `from` et `to` (secondes) : combien d'images vraiment différentes par seconde, une fois monté en 30 ? */
export function measureFluidity(ffmpeg, file, from, to) {
  return new Promise((resolve) => {
    const [width, height] = [720, 450]
    const size = width * height
    const filter = `fps=${EDIT_FPS},scale=${width}:${height}:flags=area,format=gray`
    const reader = spawn(ffmpeg, ['-v', 'error', '-ss', String(from), '-t', String(to - from), '-i', file, '-vf', filter, '-f', 'rawvideo', '-'], { stdio: ['ignore', 'pipe', 'ignore'] })
    let parts = []
    let waiting = 0
    let previous = null
    let total = 0
    let fresh = 0
    reader.stdout.on('data', (data) => {
      parts.push(data)
      waiting += data.length
      if (waiting < size) return
      let buffer = Buffer.concat(parts)
      for (; buffer.length >= size; buffer = buffer.subarray(size)) {
        const image = buffer.subarray(0, size)
        if (previous) {
          let changed = 0
          for (let i = 0; i < size; i++) if (Math.abs(image[i] - previous[i]) > 1) changed++
          total++
          if (changed > size * 0.0002) fresh++
        }
        previous = image
      }
      parts = [buffer]
      waiting = buffer.length
    })
    reader.on('close', () => resolve(total ? Math.round((fresh / total) * EDIT_FPS) : null))
  })
}
