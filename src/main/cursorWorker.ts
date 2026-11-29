// Le fil du curseur : bouge le curseur avec le stick gauche, environ 250 fois par seconde, dans un fil à lui.
//
// Pourquoi un fil séparé ? Dans le processus principal, une minuterie de 16 ms tombe en réalité toutes les
// 15,6 ou 31 ms (Windows arrondit) et attend dès que l'appli fait autre chose : le curseur avançait par
// à-coups (ça se voyait beaucoup sur un écran 144 / 174 Hz). Ici, rien d'autre ne tourne, et on demande à
// Windows une minuterie précise (1 ms) seulement pendant qu'on s'en sert.
//
// Il reçoit du processus principal (cursorMover.ts, mémoire commune décrite dans cursorShared.ts) : s'il doit
// bouger le curseur, dans quelle fenêtre, et le stick des manettes PlayStation. Il lit lui-même les manettes
// Xbox (XInput). Le code Windows est dans windowManager.ts.

import { workerData } from 'node:worker_threads'
import * as wm from './windowManager'
import { SLOT } from './cursorShared'

/** Le stick doit être poussé au moins de ça pour compter (comme panelGamepad.ts) */
const STICK_DEADZONE = 0.18
/** Vitesse maximale, en largeurs de la fenêtre par seconde, bornée en pixels par seconde */
const MOUSE_SPEED_WINDOWS = 1.1
const MOUSE_SPEED_MIN = 500
const MOUSE_SPEED_MAX = 2000
/** Attente entre deux déplacements (ms) quand le curseur suit le stick, et quand il ne fait rien */
const ACTIVE_WAIT = 4
const IDLE_WAIT = 50

const shared = new Float64Array(workerData.shared as SharedArrayBuffer)
// (Atomics.wait sert seulement à dormir précisément : personne ne réveille ce tableau)
const sleeper = new Int32Array(new SharedArrayBuffer(4))

let fineTimer = false
let last = performance.now()
let carryX = 0
let carryY = 0

for (;;) {
  const enabled = shared[SLOT.enabled] === 1
  if (enabled !== fineTimer) {
    wm.setFineTimer(enabled)
    fineTimer = enabled
  }
  Atomics.wait(sleeper, 0, 0, enabled ? ACTIVE_WAIT : IDLE_WAIT)
  const now = performance.now()
  const dt = Math.min(0.05, (now - last) / 1000) // (secondes depuis la dernière fois, jamais un grand saut)
  last = now
  if (!enabled) {
    carryX = 0
    carryY = 0
    continue
  }
  try {
    step(dt)
  } catch {
    // (une lecture ratée : on réessaie au tour suivant)
  }
}

/** Un déplacement du curseur. */
function step(dt: number): void {
  // Le stick le plus poussé : manettes Xbox (lues ici) ou PlayStation (données par le processus principal)
  let x = shared[SLOT.sonyX]
  let y = shared[SLOT.sonyY]
  for (const pad of wm.readXboxPads()) {
    if (Math.hypot(pad.lx, pad.ly) > Math.hypot(x, y)) [x, y] = [pad.lx, pad.ly]
  }
  const magnitude = Math.min(1, Math.hypot(x, y))
  if (magnitude <= STICK_DEADZONE) {
    carryX = 0
    carryY = 0
    return
  }
  const force = (magnitude - STICK_DEADZONE) / (1 - STICK_DEADZONE)
  const rect = { left: shared[SLOT.left], top: shared[SLOT.top], right: shared[SLOT.right], bottom: shared[SLOT.bottom] }
  const cursor = wm.getCursorPos()
  // Curseur hors de la fenêtre : c'est le processus principal qui le remet au milieu
  if (cursor.x < rect.left || cursor.x >= rect.right || cursor.y < rect.top || cursor.y >= rect.bottom) return

  const maxSpeed = Math.min(MOUSE_SPEED_MAX, Math.max(MOUSE_SPEED_MIN, (rect.right - rect.left) * MOUSE_SPEED_WINDOWS))
  // Courbe « au carré » : précis quand on pousse un peu, rapide quand on pousse fort
  const speed = maxSpeed * force * force
  carryX += (x / magnitude) * speed * dt
  carryY += (-y / magnitude) * speed * dt // (stick vers le haut = curseur vers le haut de l'écran)
  const dx = Math.trunc(carryX)
  const dy = Math.trunc(carryY)
  carryX -= dx
  carryY -= dy
  if (!dx && !dy) return
  // Le curseur reste dans la fenêtre (on ne clique pas à côté par erreur)
  const nx = Math.min(rect.right - 3, Math.max(rect.left + 2, cursor.x + dx))
  const ny = Math.min(rect.bottom - 3, Math.max(rect.top + 2, cursor.y + dy))
  wm.setCursorPos(nx, ny)
  shared[SLOT.lastX] = nx
  shared[SLOT.lastY] = ny
  shared[SLOT.lastMoveAt] = Date.now() // (Date.now : même horloge que le processus principal)
}
