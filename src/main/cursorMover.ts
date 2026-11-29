// Côté processus principal du fil du curseur (cursorWorker.ts) : le démarre, et lui dit quoi faire à travers
// la mémoire commune (cursorShared.ts). Utilisé par panelGamepad.ts.

import { Worker } from 'node:worker_threads'
import createCursorWorker from './cursorWorker?nodeWorker'
import type { Rect } from './windowManager'
import { SLOT, SLOT_COUNT } from './cursorShared'

const shared = new Float64Array(new SharedArrayBuffer(SLOT_COUNT * Float64Array.BYTES_PER_ELEMENT))
let worker: Worker | null = null

/** Démarre le fil du curseur (une seule fois). Sans lui (erreur), le curseur ne suit pas le stick. */
export function startCursorMover(): void {
  if (worker) return
  try {
    worker = createCursorWorker({ workerData: { shared: shared.buffer } })
    worker.on('error', (error) => console.error('[curseur] Le fil du curseur s\'est arrêté', error))
    worker.unref() // (il ne retient pas Gamer Room à la fermeture)
  } catch (error) {
    console.error('[curseur] Impossible de démarrer le fil du curseur', error)
  }
}

/** Le curseur suit le stick gauche dans cette fenêtre (null = plus du tout). */
export function setCursorMoverTarget(rect: Rect | null): void {
  if (!rect) {
    shared[SLOT.enabled] = 0
    return
  }
  shared[SLOT.left] = rect.left
  shared[SLOT.top] = rect.top
  shared[SLOT.right] = rect.right
  shared[SLOT.bottom] = rect.bottom
  shared[SLOT.enabled] = 1
}

/** Stick gauche des manettes PlayStation (le fil lit lui-même les manettes Xbox). */
export function setSonyStick(x: number, y: number): void {
  shared[SLOT.sonyX] = x
  shared[SLOT.sonyY] = y
}

/** Le fil a-t-il bougé le curseur il y a moins de `ms` millisecondes ? */
export function cursorMovedRecently(ms: number): boolean {
  return Date.now() - shared[SLOT.lastMoveAt] < ms
}
