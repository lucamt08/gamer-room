// Le moteur de la partie vocale : tourne dans la fenêtre CACHÉE de la voix (adresse « #voice », créée par
// main/social/voiceWindow.ts), jamais dans le hub. Pas d'interface ici : seulement le son.
//
// Comment la voix va d'un PC à l'autre (WebRTC, intégré à Chromium) :
//  1. on prend le micro (getUserMedia), avec la suppression du bruit et de l'écho de Chromium ;
//  2. celui qui a invité (« caller ») écrit une OFFRE : une « description de connexion » qui dit quel son il
//     envoie et à quelles adresses internet on peut le joindre. Pour connaître son adresse vue d'Internet (et pas
//     celle de la box), il demande à un serveur STUN public (Google, Cloudflare) : une simple question, aucune voix
//     n'y passe ;
//  3. le main envoie l'offre à l'ami par la boîte aux lettres Nostr (friends.ts) ; son moteur répond par une
//     RÉPONSE, qui revient par le même chemin ;
//  4. les deux PC essaient de se joindre directement, et la voix passe EN DIRECT, chiffrée (toujours, avec WebRTC).
// Les adresses sont attendues avant d'envoyer l'offre / la réponse (un seul message chacun, plus simple et plus
// sûr que de les envoyer une par une).

import type { VoiceCommand, VoiceEvent, VoiceSignal } from '@shared/types'

/** Serveurs STUN publics et gratuits : ils disent à chaque PC son adresse vue d'Internet. */
const ICE_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  { urls: 'stun:stun.cloudflare.com:3478' }
]
/** On attend les adresses au plus ce temps avant d'envoyer l'offre / la réponse (ms). */
const GATHER_MAX_MS = 3000
/** Connexion « perdue » (Wi-Fi qui coupe…) depuis ce temps : l'appel s'arrête (ms). */
const DISCONNECTED_MAX_MS = 10_000
/** Niveau sonore au-dessus duquel on considère que quelqu'un parle (0 à 1). */
const SPEAKING_LEVEL = 0.04
const LEVEL_EVERY_MS = 150

let connection: RTCPeerConnection | null = null
let microphone: MediaStream | null = null
/** Prêt à recevoir l'offre (micro pris, connexion créée). */
let started: Promise<boolean> | null = null
let audioContext: AudioContext | null = null
let levelTimer: number | null = null
let disconnectTimer: number | null = null
let speaking = { me: false, friend: false }
const player = new Audio()
player.autoplay = true

function emit(event: VoiceEvent): void {
  window.api.sendVoiceEvent(event)
}

/** Attend que toutes les adresses soient connues (ou GATHER_MAX_MS). */
function gathered(pc: RTCPeerConnection): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve()
  return new Promise((resolve) => {
    const timer = window.setTimeout(resolve, GATHER_MAX_MS)
    pc.addEventListener('icegatheringstatechange', () => {
      if (pc.iceGatheringState === 'complete') {
        window.clearTimeout(timer)
        resolve()
      }
    })
  })
}

async function sendLocalDescription(pc: RTCPeerConnection, type: VoiceSignal['type']): Promise<void> {
  await gathered(pc)
  const sdp = pc.localDescription?.sdp
  if (sdp) emit({ kind: 'signal', data: { type, sdp } })
}

/** Niveau sonore d'un son (0 à 1), mesuré en continu. */
function meter(stream: MediaStream): () => number {
  audioContext ??= new AudioContext()
  const analyser = audioContext.createAnalyser()
  analyser.fftSize = 512
  audioContext.createMediaStreamSource(stream).connect(analyser)
  const samples = new Float32Array(analyser.fftSize)
  return () => {
    analyser.getFloatTimeDomainData(samples)
    let sum = 0
    for (const value of samples) sum += value * value
    return Math.sqrt(sum / samples.length)
  }
}

let myLevel: (() => number) | null = null
let friendLevel: (() => number) | null = null

/** Voyants « parle » : envoyés au main seulement quand ils changent. */
function watchLevels(): void {
  if (levelTimer !== null) return
  levelTimer = window.setInterval(() => {
    const muted = !microphone?.getAudioTracks().some((track) => track.enabled)
    const next = {
      me: !muted && !!myLevel && myLevel() > SPEAKING_LEVEL,
      friend: !!friendLevel && friendLevel() > SPEAKING_LEVEL
    }
    if (next.me !== speaking.me || next.friend !== speaking.friend) {
      speaking = next
      emit({ kind: 'speaking', ...next })
    }
  }, LEVEL_EVERY_MS)
}

async function start(role: 'caller' | 'callee'): Promise<boolean> {
  try {
    microphone = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false
    })
  } catch (error) {
    emit({ kind: 'error', reason: 'microphone', message: String(error) })
    return false
  }
  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS })
  connection = pc
  for (const track of microphone.getAudioTracks()) pc.addTrack(track, microphone)

  pc.addEventListener('track', (event) => {
    const remote = event.streams[0] ?? new MediaStream([event.track])
    player.srcObject = remote
    void player.play().catch(() => {})
    friendLevel = meter(remote)
  })
  pc.addEventListener('connectionstatechange', () => {
    const state = pc.connectionState
    if (disconnectTimer !== null && state !== 'disconnected') {
      window.clearTimeout(disconnectTimer)
      disconnectTimer = null
    }
    if (state === 'connected') emit({ kind: 'state', state: 'connected' })
    else if (state === 'failed') emit({ kind: 'state', state: 'failed' })
    else if (state === 'disconnected') {
      // Souvent passager (Wi-Fi) : WebRTC se reconnecte tout seul. Sinon, on arrête.
      disconnectTimer = window.setTimeout(() => emit({ kind: 'state', state: 'closed' }), DISCONNECTED_MAX_MS)
    }
  })
  myLevel = meter(microphone)
  watchLevels()

  if (role === 'caller') {
    await pc.setLocalDescription(await pc.createOffer())
    await sendLocalDescription(pc, 'offer')
  }
  return true
}

async function onSignal(data: VoiceSignal): Promise<void> {
  if (!started || !(await started) || !connection) return
  const pc = connection
  try {
    await pc.setRemoteDescription({ type: data.type, sdp: data.sdp })
    if (data.type === 'offer') {
      await pc.setLocalDescription(await pc.createAnswer())
      await sendLocalDescription(pc, 'answer')
    }
  } catch (error) {
    emit({ kind: 'error', reason: 'other', message: String(error) })
  }
}

function stop(): void {
  if (levelTimer !== null) window.clearInterval(levelTimer)
  levelTimer = null
  myLevel = null
  friendLevel = null
  connection?.close()
  connection = null
  microphone?.getTracks().forEach((track) => track.stop())
  microphone = null
  player.srcObject = null
  started = null
}

/** Démarre le moteur : écoute les ordres du main. */
export function startVoiceEngine(): void {
  window.api.onVoiceCommand((command: VoiceCommand) => {
    switch (command.kind) {
      case 'start':
        if (!started) started = start(command.role)
        break
      case 'signal':
        void onSignal(command.data)
        break
      case 'mute':
        microphone?.getAudioTracks().forEach((track) => (track.enabled = !command.muted))
        break
      case 'stop':
        stop()
        break
    }
  })
  window.addEventListener('beforeunload', stop)
}
