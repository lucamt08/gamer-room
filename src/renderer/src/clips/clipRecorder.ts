// Le moteur des CLIPS : il tourne dans la fenêtre cachée « #clips » (main/clips/clipWindow.ts) et filme l'écran du
// jeu, pour pouvoir garder « les 30 dernières secondes » à la demande (shared/clips.ts).
//
// Le problème : une vidéo en cours d'enregistrement ne se coupe pas par le début (son tout premier morceau contient
// ce qu'il faut pour la lire). On ne peut donc pas filmer sans fin et jeter « tout sauf la fin ».
// La solution : DEUX enregistreurs sur la même image, décalés de 30 s, qui repartent chacun de zéro toutes les 60 s.
// À tout moment, le plus ancien des deux a filmé entre 30 et 60 s : c'est lui qu'on garde quand on demande un clip.
// Le fichier contient donc un peu plus que le clip ; on note quel passage jouer (`start` → `end`), et le lecteur du
// carnet ne joue que ça.
//
// Quand le menu en jeu s'ouvre, le main dit « freeze » : les deux enregistreurs se mettent en pause. Le clip finit
// donc juste avant le menu. À ce moment-là on prend aussi l'image du clip (la dernière image du jeu).
import type { ClipCommand, ClipEvent } from '@shared/clips'
import { t } from '@shared/i18n'
import { CLIP_SECONDS } from '@shared/clips'

/** Un enregistreur repart de zéro quand il a filmé ça (ms). */
const PERIOD_MS = CLIP_SECONDS * 2 * 1000
/** Taille de l'image filmée, et débit de la vidéo : assez pour un clip net, léger pour la carte graphique. */
const WIDTH = 1280
const HEIGHT = 720
const FPS = 30
const VIDEO_BITS = 5_000_000
/** Formats essayés, le plus léger à fabriquer d'abord (H.264 : fait par la carte graphique). */
const FORMATS = ['video/webm;codecs=h264,opus', 'video/webm;codecs=vp8,opus', 'video/webm']

interface Slot {
  recorder: MediaRecorder | null
  chunks: Blob[]
  /** Temps filmé (ms), sans les pauses. */
  filmed: number
  /** Moment de la dernière (re)mise en route (performance.now), 0 : en pause ou arrêté. */
  runningSince: number
}

const send = (event: ClipEvent): void => window.api.clipEvent(event)

let stream: MediaStream | null = null
/** Une <video> cachée qui montre le film en direct : on y prend l'image du clip. */
let preview: HTMLVideoElement | null = null
let slots: Slot[] = []
let frozen = false
let ticker: number | null = null
/** L'image (640 px) et la vignette (320 px) prises au dernier gel. */
let poster = ''
let thumb = ''

const filmedNow = (slot: Slot): number => slot.filmed + (slot.runningSince ? performance.now() - slot.runningSince : 0)

function newSlot(): Slot {
  return { recorder: null, chunks: [], filmed: 0, runningSince: 0 }
}

function startSlot(slot: Slot): void {
  if (!stream) return
  const mimeType = FORMATS.find((format) => MediaRecorder.isTypeSupported(format))
  const recorder = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: VIDEO_BITS })
  slot.recorder = recorder
  slot.chunks = []
  slot.filmed = 0
  slot.runningSince = performance.now()
  recorder.ondataavailable = (event) => {
    // (un enregistreur remplacé entre-temps : ses derniers morceaux ne nous intéressent plus)
    if (slot.recorder === recorder && event.data.size > 0) slot.chunks.push(event.data)
  }
  recorder.start(1000)
}

/** Arrête un enregistreur et jette ce qu'il avait filmé. */
function dropSlot(slot: Slot): void {
  const recorder = slot.recorder
  slot.recorder = null
  slot.chunks = []
  slot.filmed = 0
  slot.runningSince = 0
  if (recorder && recorder.state !== 'inactive') recorder.stop()
}

function pauseSlot(slot: Slot): void {
  if (!slot.recorder || slot.recorder.state !== 'recording') return
  slot.filmed = filmedNow(slot)
  slot.runningSince = 0
  slot.recorder.pause()
}

function resumeSlot(slot: Slot): void {
  if (!slot.recorder || slot.recorder.state !== 'paused') return
  slot.runningSince = performance.now()
  slot.recorder.resume()
}

/** Toutes les secondes : met en route le 2e enregistreur après 30 s, et fait repartir de zéro celui qui a fait son temps. */
function tick(): void {
  if (!stream || frozen) return
  const [first, second] = slots
  if (!first.recorder) return startSlot(first)
  if (!second.recorder) {
    if (filmedNow(first) >= PERIOD_MS / 2) startSlot(second)
    return
  }
  for (const slot of slots) {
    const other = slot === first ? second : first
    // (seulement si l'autre a déjà ses 30 s : il y a toujours de quoi faire un clip)
    if (filmedNow(slot) >= PERIOD_MS && filmedNow(other) >= PERIOD_MS / 2) {
      dropSlot(slot)
      startSlot(slot)
    }
  }
}

/** La dernière image filmée, en JPEG (« data: »), à cette largeur ('' : pas d'image). */
function snapshot(width: number, quality: number): string {
  if (!preview || preview.videoWidth === 0) return ''
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = Math.round((width * preview.videoHeight) / preview.videoWidth)
  const context = canvas.getContext('2d')
  if (!context) return ''
  context.drawImage(preview, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', quality)
}

/** Demande à Chromium l'image de l'écran (avec le son du PC si possible). */
async function openStream(sourceId: string): Promise<MediaStream> {
  try {
    // Le main choisit l'écran (clipWindow.ts : setDisplayMediaRequestHandler)
    return await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: FPS, max: FPS }, width: { max: WIDTH }, height: { max: HEIGHT } },
      audio: true
    })
  } catch (first) {
    // Ancienne façon de demander un écran à Chromium (toujours acceptée par Electron), sans le son
    const legacy = {
      audio: false,
      video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: sourceId, maxWidth: WIDTH, maxHeight: HEIGHT, maxFrameRate: FPS } }
    } as unknown as MediaStreamConstraints
    try {
      return await navigator.mediaDevices.getUserMedia(legacy)
    } catch {
      throw first
    }
  }
}

async function start(sourceId: string): Promise<void> {
  if (stream) return
  try {
    const opened = await openStream(sourceId)
    stream = opened
    preview = document.createElement('video')
    preview.muted = true
    preview.srcObject = new MediaStream(opened.getVideoTracks())
    void preview.play().catch(() => {})
    slots = [newSlot(), newSlot()]
    // (l'écran n'est plus capturable : écran débranché, session verrouillée…)
    opened.getVideoTracks()[0]?.addEventListener('ended', () => {
      stop()
      send({ kind: 'error', message: t('la capture de l’écran s’est arrêtée') })
    })
    ticker = window.setInterval(tick, 1000)
    tick()
    send({ kind: 'recording' })
  } catch (error) {
    send({ kind: 'error', message: error instanceof Error ? `${error.name} ${error.message}` : String(error) })
  }
}

function stop(): void {
  if (ticker) window.clearInterval(ticker)
  ticker = null
  for (const slot of slots) dropSlot(slot)
  slots = []
  stream?.getTracks().forEach((track) => track.stop())
  stream = null
  preview = null
}

function freeze(): void {
  frozen = true
  // L'image du clip : la dernière du jeu, avant que le menu arrive
  poster = snapshot(640, 0.72)
  thumb = snapshot(320, 0.5)
  slots.forEach(pauseSlot)
}

function resume(): void {
  frozen = false
  slots.forEach(resumeSlot)
  tick()
}

/** Fait un fichier de ce qu'a filmé le plus ancien des deux enregistreurs. */
function save(id: string): void {
  const slot = [...slots].filter((s) => s.recorder).sort((a, b) => filmedNow(b) - filmedNow(a))[0]
  const recorder = slot?.recorder
  if (!slot || !recorder || filmedNow(slot) < 1500) return send({ kind: 'empty', id })
  if (!frozen) {
    poster = snapshot(640, 0.72)
    thumb = snapshot(320, 0.5)
  }
  const end = filmedNow(slot) / 1000
  const startAt = Math.max(0, end - CLIP_SECONDS)
  const chunks = slot.chunks
  recorder.onstop = () => {
    void new Blob(chunks, { type: recorder.mimeType || 'video/webm' })
      .arrayBuffer()
      .then((buffer) => send({ kind: 'clip', id, bytes: new Uint8Array(buffer), start: startAt, end, poster, thumb }))
      .catch(() => send({ kind: 'empty', id }))
  }
  // (son dernier morceau arrive juste avant « onstop »)
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data)
  }
  slot.recorder = null
  slot.chunks = []
  slot.filmed = 0
  slot.runningSince = 0
  recorder.stop()
  // Cet enregistreur repartira de zéro à la reprise ; l'autre a gardé son film
  if (!frozen) tick()
}

/** Démarre le moteur : il attend les ordres du main. */
export function startClipRecorder(): void {
  window.api.onClipCommand((command: ClipCommand) => {
    switch (command.kind) {
      case 'start':
        void start(command.sourceId)
        break
      case 'freeze':
        freeze()
        break
      case 'resume':
        resume()
        break
      case 'save':
        save(command.id)
        break
      case 'stop':
        stop()
        break
    }
  })
}
