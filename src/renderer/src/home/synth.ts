// Les briques qui fabriquent les sons des DA « Cinéma » et « Pop » (cinema/cinemaSounds.ts, pop/popSounds.ts).
// Comme le clic de sound.ts : aucun fichier audio, tout est calculé à la volée avec la Web Audio API.
// Deux briques suffisent :
//  - une NOTE (`tone`) : un son pur dont la hauteur peut glisser, avec une attaque et une extinction réglables ;
//  - un SOUFFLE (`breath`) : du bruit (comme « chhh ») filtré autour d'une hauteur, qui peut glisser elle aussi.

import { audioContext } from '../sound'

/** Une seconde de bruit, fabriquée une fois et réutilisée par tous les souffles. */
let noise: AudioBuffer | null = null
function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (!noise || noise.sampleRate !== ctx.sampleRate) {
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  return noise
}

/** De quoi jouer un son maintenant : le moteur audio, sa sortie (au bon volume) et l'heure de départ. */
export interface Voice {
  ctx: AudioContext
  out: GainNode
  t: number
}

/** Prépare un son. `volume` : de 0 à 1 (réglage du joueur). `level` : niveau propre à ce son. */
export function voice(volume: number, level: number): Voice {
  const ctx = audioContext()
  const out = ctx.createGain()
  // (courbe « au carré » : plus naturelle pour l'oreille, comme sound.ts)
  out.gain.value = volume * volume * level
  out.connect(ctx.destination)
  return { ctx, out, t: ctx.currentTime }
}

interface ToneOptions {
  /** Hauteur au départ (Hz). */
  from: number
  /** Hauteur à la fin (Hz). Absente : la note ne glisse pas. */
  to?: number
  /** Durée (secondes). */
  length: number
  level: number
  /** Temps de montée (secondes). Court = frappé, long = doux. */
  attack?: number
  /** Dans combien de secondes. */
  delay?: number
  type?: OscillatorType
}

/** Une note. */
export function tone({ ctx, out, t }: Voice, o: ToneOptions): void {
  const start = t + (o.delay ?? 0)
  const osc = ctx.createOscillator()
  osc.type = o.type ?? 'sine'
  osc.frequency.setValueAtTime(o.from, start)
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, start + o.length)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, start)
  env.gain.exponentialRampToValueAtTime(o.level, start + (o.attack ?? 0.002))
  env.gain.exponentialRampToValueAtTime(0.0001, start + o.length)
  osc.connect(env).connect(out)
  osc.start(start)
  osc.stop(start + o.length + 0.02)
}

interface BreathOptions {
  /** Hauteur du filtre au départ (Hz) : aigu = « tss », grave = « fff ». */
  from: number
  /** Hauteur à la fin (Hz). Absente : le souffle ne glisse pas. */
  to?: number
  length: number
  level: number
  attack?: number
  delay?: number
  /** Finesse du filtre : petit = souffle large, grand = presque une note. */
  q?: number
}

/** Un souffle. */
export function breath({ ctx, out, t }: Voice, o: BreathOptions): void {
  const start = t + (o.delay ?? 0)
  const source = ctx.createBufferSource()
  source.buffer = noiseBuffer(ctx)
  source.loop = true
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.setValueAtTime(o.from, start)
  if (o.to) band.frequency.exponentialRampToValueAtTime(o.to, start + o.length)
  band.Q.value = o.q ?? 1
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, start)
  env.gain.exponentialRampToValueAtTime(o.level, start + (o.attack ?? 0.003))
  env.gain.exponentialRampToValueAtTime(0.0001, start + o.length)
  source.connect(band).connect(env).connect(out)
  // (on part d'un endroit au hasard dans le bruit : deux souffles ne sont jamais identiques)
  source.start(start, Math.random() * 0.9)
  source.stop(start + o.length + 0.02)
}

/** Le bruit en boucle, pour un son qui dure (l'ambiance de cinema/ambience.ts). */
export function noiseLoop(ctx: AudioContext): AudioBufferSourceNode {
  const source = ctx.createBufferSource()
  source.buffer = noiseBuffer(ctx)
  source.loop = true
  return source
}
