// Les deux sons de l'écran de lancement (LaunchIntro.tsx), fabriqués à la volée comme le clic de sound.ts
// (aucun fichier audio) :
//  - le CLIC : les deux « Joy-Con » s'enclenchent contre le titre. Un claquement sec (plastique qui se
//    verrouille), un petit corps qui descend, et un léger choc grave pour qu'on « sente » le contact ;
//  - le DING : juste après, deux notes de cloche claires qui montent (« di-ding »), qui résonnent ~1 s.
//    Une cloche, c'est une note pure + des harmoniques un peu « fausses » (×2,76, ×5,4) qui s'éteignent plus vite.
import { audioContext, blip } from '../sound'

/** Volume général d'un son (courbe « au carré », plus naturelle pour l'oreille). */
export function masterGain(ctx: AudioContext, volume: number, level: number): GainNode {
  const gain = ctx.createGain()
  gain.gain.value = volume * volume * level
  gain.connect(ctx.destination)
  return gain
}

/** Un souffle très court, filtré autour de `frequency` (le claquement). */
export function snap(ctx: AudioContext, output: AudioNode, t: number, frequency: number, length: number, level: number): void {
  const samples = Math.floor(ctx.sampleRate * length)
  const buffer = ctx.createBuffer(1, samples, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < samples; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / samples) ** 3
  const noise = ctx.createBufferSource()
  noise.buffer = buffer
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = frequency
  band.Q.value = 1.4
  const gain = ctx.createGain()
  gain.gain.value = level
  noise.connect(band).connect(gain).connect(output)
  noise.start(t)
}

/** Une note de cloche : fondamentale + harmoniques de cloche, chacune s'éteint à sa vitesse. */
export function bell(ctx: AudioContext, output: AudioNode, t: number, frequency: number, level: number, length: number): void {
  const partials: [ratio: number, gain: number, decay: number][] = [
    [1, 1, length],
    [2, 0.28, length * 0.55],
    [2.76, 0.16, length * 0.3],
    [5.4, 0.05, length * 0.12]
  ]
  for (const [ratio, gain, decay] of partials) {
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = frequency * ratio
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(level * gain, t + 0.004) // attaque nette (frappe)
    env.gain.exponentialRampToValueAtTime(0.0001, t + decay)
    osc.connect(env).connect(output)
    osc.start(t)
    osc.stop(t + decay + 0.02)
  }
}

/**
 * Le clic des Joy-Con qui s'enclenchent. `volume` de 0 à 1. `delay` : dans combien de secondes. Le son est
 * programmé sur l'horloge de la carte son, précise même si l'appli est occupée à ce moment-là. Les deux fonctions
 * renvoient de quoi l'annuler (s'il n'a pas encore sonné).
 */
export function playIntroClick(volume: number, delay = 0): () => void {
  if (volume <= 0) return () => {}
  const ctx = audioContext()
  const t = ctx.currentTime + delay
  const out = masterGain(ctx, volume, 0.7)
  snap(ctx, out, t, 3200, 0.007, 1) // le verrou
  snap(ctx, out, t + 0.018, 2400, 0.005, 0.5) // son écho, à peine après (deux pièces qui se calent)
  blip(ctx, out, t, 1400, 900, 0.35, 0.03) // le corps en plastique
  blip(ctx, out, t, 170, 90, 0.5, 0.06) // le petit choc grave
  return () => out.disconnect()
}

/** Le « di-ding » qui suit. `volume` de 0 à 1. */
export function playIntroDing(volume: number, delay = 0): () => void {
  if (volume <= 0) return () => {}
  const ctx = audioContext()
  const t = ctx.currentTime + delay
  const out = masterGain(ctx, volume, 0.32)
  bell(ctx, out, t, 1567.98, 0.55, 0.7) // sol (G6)
  bell(ctx, out, t + 0.085, 2093, 0.65, 1.1) // do aigu (C7), un peu plus long : c'est lui qui résonne
  return () => out.disconnect()
}
