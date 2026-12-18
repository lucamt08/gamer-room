// Envoie aux fenêtres de Gamer Room les manettes PlayStation lues par le processus principal (gamepads.ts),
// et leur gyroscope à la fenêtre qui le demande (clavier virtuel ouvert).
//
// Pourquoi ? L'interface lit normalement les manettes avec la Gamepad API de Chromium. Mais une DualSense
// (ou DualShock 4) en Bluetooth change de « langue » dès qu'un programme lui demande son gyroscope (Steam,
// un jeu comme Zelda, ou Gamer Room lui-même) : elle envoie alors des rapports « complets » que Chromium ne
// comprend pas. La manette disparaissait du hub (constaté le 16/12/2026 après une partie de Zelda). Le
// processus principal, lui, lit les deux langues : il fait donc le relais. Côté interface :
// renderer/src/input/relayedPads.ts (qui ignore alors la version Chromium de ces manettes, pour ne rien
// compter deux fois).

import { BrowserWindow, ipcMain, type WebContents } from 'electron'
import type { PadMotion, RelayedPad } from '@shared/types'
import { IPC } from '@shared/ipc'
import { askSonyGyro, readSonyPads, startGamepads, type SonyPadReading } from './gamepads'
import { takeMotion } from './padMotion'
import { getSettings } from './settings'

const TICK = 16 // ms : ~60 envois par seconde au plus (seulement quand quelque chose change)

/** Fenêtres qui ont demandé le gyroscope. */
const motionWanted = new Set<WebContents>()
let lastSent = '[]'
let lastSentAt = 0
/** Même sans changement, on renvoie la liste de temps en temps : une fenêtre tout juste ouverte la reçoit aussi. */
const RESEND = 1000
let started = false

/** Démarre le relais (une seule fois, au démarrage de l'appli). */
export function startPadRelay(): void {
  if (started) return
  started = true
  startGamepads()
  ipcMain.on(IPC.padMotionWanted, (event, on: boolean) => {
    const contents = event.sender
    if (on) {
      if (!motionWanted.has(contents)) contents.once('destroyed', () => motionWanted.delete(contents))
      motionWanted.add(contents)
    } else {
      motionWanted.delete(contents)
    }
  })
  setInterval(tick, TICK)
}

function tick(): void {
  const readings = readSonyPads()
  const pads = readings.map(toRelayedPad)
  const json = JSON.stringify(pads)
  const now = Date.now()
  if (json !== lastSent || (pads.length > 0 && now - lastSentAt > RESEND)) {
    lastSent = json
    lastSentAt = now
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win.isDestroyed()) win.webContents.send(IPC.sonyPads, pads)
    }
  }

  // Gyroscope : seulement si l'option est cochée et qu'une fenêtre le demande
  const motion = takeMotion()
  if (motionWanted.size === 0 || !getSettings().gyroKeyboard) return
  askSonyGyro() // (manette en Bluetooth « simple » : on lui demande ses rapports complets, une fois)
  if (motion.right === 0 && motion.up === 0) return
  const payload: PadMotion = motion
  for (const contents of motionWanted) {
    if (!contents.isDestroyed()) contents.send(IPC.padMotion, payload)
  }
}

/**
 * Prise de test (testBridge.ts) : comme si la manette avait tourné de ces degrés (le robot n'a pas de gyroscope).
 * Renvoie à combien de fenêtres le mouvement est parti (0 : aucun clavier virtuel ouvert ne le demande).
 */
export function sendMotionForTests(motion: PadMotion): number {
  let sent = 0
  for (const contents of motionWanted) {
    if (contents.isDestroyed()) continue
    contents.send(IPC.padMotion, motion)
    sent++
  }
  return sent
}

/** Arrondi des sticks : un stick au repos tremble un peu, inutile d'envoyer chaque tremblement. */
const round = (v: number): number => Math.round(v * 50) / 50

/** Une manette PlayStation dans la disposition « standard » de la Gamepad API (voir RelayedPad). */
function toRelayedPad(reading: SonyPadReading): RelayedPad {
  const { state, extra } = reading
  const on = (pressed: boolean): number => (pressed ? 1 : 0)
  return {
    id: `${reading.kind === 'dualsense' ? 'DualSense' : 'DualShock 4'} (${reading.bluetooth ? 'Bluetooth' : 'USB'})`,
    buttons: [
      on(state.a), on(state.b), on(state.x), on(state.y),
      on(state.lb), on(state.rb), round(extra.l2), round(extra.r2),
      on(extra.back), on(state.start), on(extra.ls), on(extra.rs),
      on(state.up), on(state.down), on(state.left), on(state.right),
      on(state.guide), on(extra.touchpad)
    ],
    // (PadState : y vers le HAUT positif ; Gamepad API : vers le BAS positif)
    axes: [round(state.lx), round(-state.ly), round(state.rx), round(-state.ry)],
    gyro: extra.gyro !== null
  }
}
