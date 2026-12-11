// Le moteur de la partie vocale : tourne dans la fenêtre CACHÉE de la voix (adresse « #voice », créée par
// main/social/voiceWindow.ts), jamais dans le hub. Pas d'interface ici : seulement le son.
//
// Une partie vocale à plusieurs = une connexion directe (WebRTC, intégré à Chromium) avec CHAQUE autre membre.
// Pour chacune :
//  1. on prend le micro une seule fois (getUserMedia), avec la suppression du bruit et de l'écho de Chromium ;
//  2. l'un des deux écrit une OFFRE : une « description de connexion » qui dit quel son il envoie et à quelles
//     adresses internet on peut le joindre (le main décide lequel : main/social/party.ts). Pour connaître son
//     adresse vue d'Internet (et pas celle de la box), il demande à un serveur STUN public (Google, Cloudflare) :
//     une simple question, aucune voix n'y passe ;
//  3. le main envoie l'offre à l'autre par la boîte aux lettres Nostr ; son moteur répond par une RÉPONSE, qui
//     revient par le même chemin ;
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
/** Connexion « perdue » (Wi-Fi qui coupe…) depuis ce temps : on la déclare coupée (ms). */
const DISCONNECTED_MAX_MS = 10_000
/** Niveau sonore au-dessus duquel on considère que quelqu'un parle (0 à 1). */
const SPEAKING_LEVEL = 0.04
const LEVEL_EVERY_MS = 150
/** Le voyant « parle » reste allumé ce temps après le dernier son (sinon il clignote entre deux mots). */
const SPEAKING_HOLD_MS = 350

/** La connexion avec UN membre de la partie. */
interface Link {
  pc: RTCPeerConnection
  /** Joue sa voix. */
  player: HTMLAudioElement
  /** Mesure son niveau sonore (null tant que sa voix n'est pas arrivée). */
  level: (() => number) | null
  lastLoudAt: number
  disconnectTimer: number | null
  /** Connexion remplacée ou coupée par nous : ses derniers événements ne comptent plus. */
  closed: boolean
}

const links = new Map<string, Link>()
/** Volume choisi pour chaque membre (0 à 1), même avant que sa connexion existe. */
const volumes = new Map<string, number>()
let microphone: MediaStream | null = null
/** Le micro est-il pris ? (promesse : les connexions l'attendent) */
let micReady: Promise<boolean> | null = null
let muted = false
let audioContext: AudioContext | null = null
let levelTimer: number | null = null
let myLevel: (() => number) | null = null
let myLastLoudAt = 0
/** Dernier état « qui parle » envoyé au main (pour ne le renvoyer que quand il change). */
let lastSpeaking = ''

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

async function sendLocalDescription(peer: string, link: Link, type: VoiceSignal['type']): Promise<void> {
  await gathered(link.pc)
  const sdp = link.pc.localDescription?.sdp
  if (sdp && !link.closed) emit({ kind: 'signal', peer, data: { type, sdp } })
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

/** Voyants « parle » (nous et chaque membre) : envoyés au main seulement quand ils changent. */
function watchLevels(): void {
  if (levelTimer !== null) return
  levelTimer = window.setInterval(() => {
    const now = performance.now()
    if (!muted && myLevel && myLevel() > SPEAKING_LEVEL) myLastLoudAt = now
    const me = !muted && now - myLastLoudAt < SPEAKING_HOLD_MS
    const peers: string[] = []
    for (const [peer, link] of links) {
      if (link.level && link.level() > SPEAKING_LEVEL) link.lastLoudAt = now
      if (now - link.lastLoudAt < SPEAKING_HOLD_MS) peers.push(peer)
    }
    const speaking = `${me}|${peers.join(',')}`
    if (speaking !== lastSpeaking) {
      lastSpeaking = speaking
      emit({ kind: 'speaking', me, peers })
    }
  }, LEVEL_EVERY_MS)
}

async function takeMicrophone(): Promise<boolean> {
  try {
    microphone = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false
    })
  } catch (error) {
    emit({ kind: 'error', reason: 'microphone', message: String(error) })
    return false
  }
  microphone.getAudioTracks().forEach((track) => (track.enabled = !muted))
  myLevel = meter(microphone)
  myLastLoudAt = -Infinity
  watchLevels()
  return true
}

function closeLink(peer: string): void {
  const link = links.get(peer)
  if (!link) return
  links.delete(peer)
  link.closed = true
  if (link.disconnectTimer !== null) window.clearTimeout(link.disconnectTimer)
  link.pc.close()
  link.player.srcObject = null
}

/** Crée une connexion neuve avec ce membre (l'ancienne, s'il y en avait une, est coupée). */
async function openLink(peer: string, offer: boolean): Promise<void> {
  closeLink(peer)
  if (!micReady || !(await micReady) || !microphone) return
  closeLink(peer) // (deux ordres coup sur coup pendant qu'on attendait le micro)
  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS })
  const player = new Audio()
  player.autoplay = true
  player.volume = Math.min(1, Math.max(0, volumes.get(peer) ?? 1))
  const link: Link = { pc, player, level: null, lastLoudAt: -Infinity, disconnectTimer: null, closed: false }
  links.set(peer, link)
  for (const track of microphone.getAudioTracks()) pc.addTrack(track, microphone)

  pc.addEventListener('track', (event) => {
    if (link.closed) return
    const remote = event.streams[0] ?? new MediaStream([event.track])
    player.srcObject = remote
    void player.play().catch(() => {})
    link.level = meter(remote)
  })
  pc.addEventListener('connectionstatechange', () => {
    if (link.closed) return
    const state = pc.connectionState
    if (link.disconnectTimer !== null && state !== 'disconnected') {
      window.clearTimeout(link.disconnectTimer)
      link.disconnectTimer = null
    }
    if (state === 'connected') emit({ kind: 'state', peer, state: 'connected' })
    else if (state === 'failed') emit({ kind: 'state', peer, state: 'failed' })
    else if (state === 'disconnected') {
      // Souvent passager (Wi-Fi) : WebRTC se reconnecte tout seul. Sinon, on le dit au main.
      link.disconnectTimer = window.setTimeout(() => {
        if (!link.closed) emit({ kind: 'state', peer, state: 'closed' })
      }, DISCONNECTED_MAX_MS)
    }
  })

  if (!offer) return
  try {
    await pc.setLocalDescription(await pc.createOffer())
    await sendLocalDescription(peer, link, 'offer')
  } catch (error) {
    if (!link.closed) emit({ kind: 'error', reason: 'other', message: String(error), peer })
  }
}

/** L'offre ou la réponse de ce membre vient d'arriver. */
async function onSignal(peer: string, data: VoiceSignal): Promise<void> {
  const link = links.get(peer)
  if (!link) return
  try {
    await link.pc.setRemoteDescription({ type: data.type, sdp: data.sdp })
    if (data.type === 'offer') {
      await link.pc.setLocalDescription(await link.pc.createAnswer())
      await sendLocalDescription(peer, link, 'answer')
    }
  } catch (error) {
    if (!link.closed) emit({ kind: 'error', reason: 'other', message: String(error), peer })
  }
}

function stop(): void {
  if (levelTimer !== null) window.clearInterval(levelTimer)
  levelTimer = null
  myLevel = null
  for (const peer of [...links.keys()]) closeLink(peer)
  microphone?.getTracks().forEach((track) => track.stop())
  microphone = null
  micReady = null
}

/** Démarre le moteur : écoute les ordres du main, exécutés dans l'ordre (l'un attend la fin du précédent). */
export function startVoiceEngine(): void {
  let queue: Promise<void> = Promise.resolve()
  const run = (task: () => Promise<void> | void): void => {
    queue = queue.then(task).catch(() => {})
  }
  window.api.onVoiceCommand((command: VoiceCommand) => {
    switch (command.kind) {
      case 'start':
        micReady ??= takeMicrophone()
        break
      case 'peer':
        run(() => openLink(command.peer, command.offer))
        break
      case 'signal':
        run(() => onSignal(command.peer, command.data))
        break
      case 'drop':
        run(() => closeLink(command.peer))
        break
      case 'mute':
        muted = command.muted
        microphone?.getAudioTracks().forEach((track) => (track.enabled = !muted))
        break
      case 'volume': {
        // (toujours borné entre 0 et 1 : hors de ces bornes, Chromium lève une erreur)
        const level = Math.min(1, Math.max(0, Number.isFinite(command.level) ? command.level : 1))
        volumes.set(command.peer, level)
        const link = links.get(command.peer)
        if (link) link.player.volume = level
        break
      }
      case 'stop':
        stop()
        break
    }
  })
  window.addEventListener('beforeunload', stop)
}
