// L'ambiance sonore de la DA « Cinéma » : une nappe très douce et très basse qui tient pendant qu'on est sur
// l'accueil (comme un salon calme), faite de quatre notes tenues qui respirent lentement et d'un peu d'air.
// Fabriquée par la Web Audio API (aucun fichier audio). Réglage : Paramètres → Apparence → « Ambiance sonore ».
//
// Elle arrive et repart en fondu (jamais d'un coup), et AppConsole.tsx la coupe dès que le hub n'est plus à
// l'écran, qu'un jeu tourne, ou qu'une fenêtre fait son propre son (bande-annonce, musique).

import { audioContext } from '../sound'
import { noiseLoop } from '../home/synth'

/** Les notes de la nappe (Hz) : ré, la, mi, fa dièse : un accord ouvert, ni triste ni joyeux. */
const NOTES = [146.83, 220, 329.63, 369.99]
/** Durée du fondu d'arrivée et de départ (secondes). */
const FADE_IN = 2.5
const FADE_OUT = 0.9

/** La nappe en train de jouer : son volume général, et de quoi tout arrêter. */
let playing: { gain: GainNode; stop: () => void } | null = null

function start(ctx: AudioContext): { gain: GainNode; stop: () => void } {
  const gain = ctx.createGain()
  gain.gain.value = 0.0001
  // Un filtre qui s'ouvre et se referme très lentement : la nappe « respire »
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 620
  const sources: (OscillatorNode | AudioBufferSourceNode)[] = []
  const slow = (rate: number, depth: number, target: AudioParam): void => {
    const lfo = ctx.createOscillator()
    lfo.frequency.value = rate
    const amount = ctx.createGain()
    amount.gain.value = depth
    lfo.connect(amount).connect(target)
    sources.push(lfo)
  }
  slow(0.045, 240, filter.frequency)

  NOTES.forEach((note, index) => {
    // Chaque note = deux sons à peine désaccordés (ça « ondule »), et son propre volume qui va et vient
    const level = ctx.createGain()
    level.gain.value = 0.2 - index * 0.03
    slow(0.06 + index * 0.023, 0.07, level.gain)
    for (const detune of [-4, 5]) {
      const osc = ctx.createOscillator()
      osc.type = index === 0 ? 'triangle' : 'sine'
      osc.frequency.value = note
      osc.detune.value = detune
      osc.connect(level)
      sources.push(osc)
    }
    level.connect(filter)
  })

  // Un peu d'air, très loin derrière
  const air = noiseLoop(ctx)
  const airBand = ctx.createBiquadFilter()
  airBand.type = 'bandpass'
  airBand.frequency.value = 4200
  airBand.Q.value = 0.4
  const airLevel = ctx.createGain()
  airLevel.gain.value = 0.012
  air.connect(airBand).connect(airLevel).connect(gain)
  sources.push(air)

  filter.connect(gain).connect(ctx.destination)
  sources.forEach((source) => source.start())
  return {
    gain,
    stop: () => {
      sources.forEach((source) => source.stop())
      gain.disconnect()
    }
  }
}

/** Allume ou éteint la nappe, en fondu. `volume` : de 0 à 1. */
export function setAmbience(on: boolean, volume = 0): void {
  const ctx = audioContext()
  const now = ctx.currentTime
  if (on && volume > 0) {
    playing ??= start(ctx)
    const target = Math.min(1, volume) ** 2 * 0.09
    playing.gain.gain.cancelScheduledValues(now)
    playing.gain.gain.setTargetAtTime(target, now, FADE_IN / 3)
    return
  }
  if (!playing) return
  const ending = playing
  playing = null
  ending.gain.gain.cancelScheduledValues(now)
  ending.gain.gain.setTargetAtTime(0.0001, now, FADE_OUT / 3)
  window.setTimeout(ending.stop, FADE_OUT * 1000 + 300)
}
