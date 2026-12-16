// Quelle manette est-ce ? À partir de ce que l'interface sait d'une manette (son nom dans la Gamepad API, ou
// celui donné par le processus principal pour une manette PlayStation relayée) et de la liste des appareils
// que Windows connaît (main : windowManager.listGameControllers) :
//  - sa FAMILLE (le dessin à montrer et la façon de nommer ses boutons, voir controllerFamily.ts) ;
//  - son MODÈLE exact quand Windows le connaît (« GameSir-G7 Pro », « DualSense Wireless Controller »…).

import type { ControllerDevice } from '@shared/types'
import type { PadReading } from '../input/relayedPads'
import type { ControllerFamily } from './controllerFamily'

const SONY = 0x054c
const NINTENDO = 0x057e
const DUALSENSE_PRODUCTS = [0x0ce6, 0x0df2] // DualSense, DualSense Edge
const DUALSHOCK4_PRODUCTS = [0x05c4, 0x09cc, 0x0ba0]
const DUALSENSE_EDGE = 0x0df2

/** Numéros de marque et de modèle écrits par Chromium dans le nom (« … Vendor: 057e Product: 2009) »). */
function idNumbers(id: string): { vendor: number; product: number } | null {
  const match = /vendor:\s*([0-9a-f]{4}).*product:\s*([0-9a-f]{4})/i.exec(id)
  return match ? { vendor: parseInt(match[1], 16), product: parseInt(match[2], 16) } : null
}

/** Famille d'après la marque et le modèle (les autres marques : disposition Xbox). */
function familyFromNumbers(vendor: number, product: number): ControllerFamily {
  if (vendor === SONY) return DUALSHOCK4_PRODUCTS.includes(product) ? 'ds4' : 'dualsense'
  if (vendor === NINTENDO) return 'switch-pro'
  return 'xbox'
}

/** La famille d'une manette lue par l'interface. */
export function familyOf(pad: PadReading): ControllerFamily {
  // Manette PlayStation relayée par le main (« DualSense (Bluetooth) », « DualShock 4 (USB) »)
  if (pad.id.startsWith('DualSense')) return 'dualsense'
  if (pad.id.startsWith('DualShock 4')) return 'ds4'
  const numbers = idNumbers(pad.id)
  if (numbers) return familyFromNumbers(numbers.vendor, numbers.product)
  return 'xbox' // XInput (« Xbox 360 Controller (XInput STANDARD GAMEPAD) ») et tout le reste
}

/** Une manette branchée, prête à être montrée dans le menu « Mes manettes ». */
export interface ConnectedController {
  /** Identifiant stable le temps que la manette reste branchée */
  key: string
  family: ControllerFamily
  /** Nom à afficher : le vrai modèle si Windows le connaît */
  name: string
  /** « Bluetooth », « USB », ou '' si on ne sait pas */
  connection: string
  pad: PadReading
}

/** Une manette Windows « d'une famille » (pour l'associer à une manette de l'interface). */
function deviceFamily(device: ControllerDevice): ControllerFamily | null {
  if (device.vendorId === SONY && [...DUALSENSE_PRODUCTS, ...DUALSHOCK4_PRODUCTS].includes(device.productId)) {
    return familyFromNumbers(device.vendorId, device.productId)
  }
  if (device.vendorId === NINTENDO) return 'switch-pro'
  return device.xinput ? 'xbox' : null
}

/** Nom d'un modèle tel que Windows le donne, un peu nettoyé (« GameSir-G7 Pro » → « GameSir G7 Pro »). */
function cleanName(name: string): string {
  return name.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim()
}

/**
 * Associe chaque manette lue par l'interface à un appareil Windows de la même famille, dans l'ordre (avec une
 * seule manette Xbox branchée, c'est forcément elle ; avec plusieurs, l'ordre peut être faux : XInput ne dit
 * pas quel appareil est derrière chaque emplacement).
 */
export function describeControllers(pads: PadReading[], devices: ControllerDevice[]): ConnectedController[] {
  const free = [...devices]
  return pads.map((pad) => {
    const family = familyOf(pad)
    const numbers = idNumbers(pad.id)
    let index = numbers
      ? free.findIndex((d) => d.vendorId === numbers.vendor && d.productId === numbers.product)
      : -1
    if (index < 0) index = free.findIndex((d) => deviceFamily(d) === family)
    const device = index >= 0 ? free.splice(index, 1)[0] : null
    const edge = device?.vendorId === SONY && device.productId === DUALSENSE_EDGE
    const name = device?.name ? cleanName(device.name) : edge ? 'DualSense Edge' : ''
    const connection = device ? (device.bluetooth ? 'Bluetooth' : 'USB') : /\(Bluetooth\)/.test(pad.id) ? 'Bluetooth' : /\(USB\)/.test(pad.id) ? 'USB' : ''
    return { key: `${pad.index}:${pad.id}`, family, name, connection, pad }
  })
}
