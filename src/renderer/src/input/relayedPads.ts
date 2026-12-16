// Les manettes que l'interface écoute : celles de Chromium (Gamepad API) + les manettes PlayStation lues
// par le processus principal et relayées ici (main/padRelay.ts).
//
// Pourquoi deux sources ? Une DualSense en Bluetooth qui envoie son gyroscope (après Steam, un jeu, ou le
// clavier virtuel de Gamer Room) n'est plus comprise par Chromium : elle disparaît de la Gamepad API. Le
// processus principal la lit toujours. Quand il en relaie au moins une, on ignore les manettes Sony de
// Chromium : sinon, une manette en USB (comprise des deux côtés) compterait chaque appui deux fois.

import type { RelayedPad } from '@shared/types'

/** Une manette, avec les mêmes champs que les objets Gamepad de Chromium (ceux dont on se sert). */
export interface PadReading {
  id: string
  index: number
  mapping: string
  buttons: readonly { pressed: boolean; value: number }[]
  axes: readonly number[]
}

/** Numéro des manettes relayées (loin des numéros de Chromium, qui vont de 0 à 3). */
const RELAYED_INDEX = 100
/** Manette Sony vue par Chromium (son nom contient « Vendor: 054c »). */
const SONY_IN_CHROMIUM = /vendor:\s*054c/i

let relayed: RelayedPad[] = []
let listening = false

/** S'abonne aux manettes relayées par le main (une seule fois, au premier usage). */
function listen(): void {
  if (listening || !window.api?.onSonyPads) return
  listening = true
  window.api.onSonyPads((pads) => {
    relayed = pads
  })
}

/** Toutes les manettes branchées, à lire à chaque image (comme navigator.getGamepads()). */
export function readGamepads(): PadReading[] {
  listen()
  const chromium: PadReading[] = navigator.getGamepads().filter((pad): pad is Gamepad => pad !== null)
  if (relayed.length === 0) return chromium
  const fromMain: PadReading[] = relayed.map((pad, i) => ({
    id: pad.id,
    index: RELAYED_INDEX + i,
    mapping: 'standard',
    buttons: pad.buttons.map((value) => ({ pressed: value >= 0.5, value })),
    axes: pad.axes
  }))
  return [...chromium.filter((pad) => !SONY_IN_CHROMIUM.test(pad.id)), ...fromMain]
}

/** Une manette PlayStation est-elle branchée (lue par le main) ? Elle peut alors viser au gyroscope. */
export function hasRelayedPad(): boolean {
  listen()
  return relayed.length > 0
}
