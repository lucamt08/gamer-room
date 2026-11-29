// Les manettes, lues par le processus principal (même quand l'interface n'a pas la main) :
//  - manettes Xbox (et toutes celles vues comme Xbox : Steam Input, DS4Windows…) : lues à la demande ;
//  - manettes PlayStation branchées directement : chacune envoie ses « rapports » en continu, on garde le dernier.
// Le code Windows lui-même est dans windowManager.ts (section 10).
//
// Utilisé par guideButton.ts (bouton Xbox / PS) et panelGamepad.ts (manette dans les fenêtres des autres programmes).

import * as wm from './windowManager'

const SONY_SCAN_INTERVAL = 3000 // ms : on cherche les nouvelles manettes PlayStation toutes les 3 s

/** Manettes PlayStation ouvertes, par chemin Windows, avec leur dernier état. */
const sonyPads = new Map<string, { pad: wm.SonyPad; state: wm.PadState }>()
let started = false
/** Nombre de manettes vues à la dernière lecture (readMergedPad) */
let connectedCount = 0

/** Au moins une manette était-elle branchée à la dernière lecture ? */
export function isPadConnected(): boolean {
  return connectedCount > 0
}

/** Commence à chercher les manettes PlayStation (une seule fois). */
export function startGamepads(): void {
  if (started) return
  started = true
  scanSonyPads()
  setInterval(scanSonyPads, SONY_SCAN_INTERVAL)
}

/**
 * Toutes les manettes en une seule : un bouton est enfoncé s'il l'est sur au moins une manette, et pour
 * chaque stick on garde le plus poussé. Une manette PS peut être vue deux fois (lue directement + la manette
 * Xbox virtuelle de Steam Input) : comme ça, un appui ne compte qu'une fois.
 */
export function readMergedPad(): wm.PadState {
  const merged = wm.emptyPadState()
  let pads: wm.PadState[] = []
  try {
    pads = wm.readXboxPads()
  } catch (error) {
    console.warn('[manette] Lecture XInput impossible', error)
  }
  pads = pads.concat([...sonyPads.values()].map((entry) => entry.state))
  connectedCount = pads.length
  for (const pad of pads) {
    for (const key of Object.keys(merged) as (keyof wm.PadState)[]) {
      if (typeof merged[key] === 'boolean') (merged[key] as boolean) ||= pad[key] as boolean
    }
    if (Math.hypot(pad.lx, pad.ly) > Math.hypot(merged.lx, merged.ly)) [merged.lx, merged.ly] = [pad.lx, pad.ly]
    if (Math.hypot(pad.rx, pad.ry) > Math.hypot(merged.rx, merged.ry)) [merged.rx, merged.ry] = [pad.rx, pad.ry]
  }
  return merged
}

/** Le stick gauche le plus poussé des manettes PlayStation (pour le fil du curseur, cursorWorker.ts). */
export function readSonyLeftStick(): { x: number; y: number } {
  let best = { x: 0, y: 0 }
  for (const { state } of sonyPads.values()) {
    if (Math.hypot(state.lx, state.ly) > Math.hypot(best.x, best.y)) best = { x: state.lx, y: state.ly }
  }
  return best
}

/** Le bouton Guide (Xbox) est-il enfoncé, et/ou le bouton PS ? (pour le journal de guideButton.ts) */
export function readGuideButton(): { xbox: boolean; sony: boolean } {
  let xbox = false
  try {
    xbox = wm.isXboxGuidePressed()
  } catch (error) {
    console.warn('[manette] Lecture XInput impossible', error)
  }
  const sony = [...sonyPads.values()].some((entry) => entry.state.guide)
  return { xbox, sony }
}

/** Ouvre les manettes PlayStation nouvellement branchées et commence à les écouter. */
function scanSonyPads(): void {
  let pads: wm.SonyPad[] = []
  try {
    pads = wm.openSonyPads(new Set(sonyPads.keys()))
  } catch (error) {
    console.warn('[manette] Recherche des manettes PlayStation impossible', error)
  }
  for (const pad of pads) {
    console.log(`[manette] Manette PlayStation trouvée (${pad.kind}${pad.bluetooth ? ', Bluetooth' : ', USB'})`)
    const entry = { pad, state: wm.emptyPadState() }
    sonyPads.set(pad.path, entry)
    listenSonyPad(entry)
  }
}

/** Lit les rapports d'une manette PlayStation l'un après l'autre, jusqu'à ce qu'elle soit débranchée. */
function listenSonyPad(entry: { pad: wm.SonyPad; state: wm.PadState }): void {
  wm.readSonyReport(entry.pad, (state) => {
    if (state === null) {
      console.log('[manette] Manette PlayStation débranchée')
      sonyPads.delete(entry.pad.path)
      wm.closeSonyPad(entry.pad)
      return
    }
    if (state !== 'unknown') entry.state = state
    listenSonyPad(entry)
  })
}
