// Les manettes, lues par le processus principal (même quand l'interface n'a pas la main) :
//  - manettes Xbox (et toutes celles vues comme Xbox : Steam Input, DS4Windows…) : lues à la demande ;
//  - manettes PlayStation branchées directement : chacune envoie ses « rapports » en continu, on garde le dernier.
// Le code Windows lui-même est dans windowManager.ts (section 10).
//
// Utilisé par guideButton.ts (bouton Xbox / PS), panelGamepad.ts (manette dans les fenêtres des autres programmes),
// padRelay.ts (manettes PlayStation envoyées à l'interface) et padMotion.ts (gyroscope).

import * as wm from './windowManager'
import { addGyroSample, forgetPad } from './padMotion'

const SONY_SCAN_INTERVAL = 3000 // ms : on cherche les nouvelles manettes PlayStation toutes les 3 s

/** Une manette PlayStation ouverte, avec ce qu'elle a dit dans son dernier rapport. */
interface SonyEntry {
  pad: wm.SonyPad
  state: wm.PadState
  extra: wm.SonyExtra | null
  /** Demande de rapports « complets » (avec le gyroscope) déjà faite pour cette connexion ? */
  fullReportsAsked: boolean
}

/** Manettes PlayStation ouvertes, par chemin Windows. */
const sonyPads = new Map<string, SonyEntry>()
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

/** Les boutons qui ferment un menu. (Une gâchette ou la croix, déjà tenues pour la suite du jeu, ne font attendre personne.) */
const CHOOSING: wm.PadButton[] = ['a', 'b', 'x', 'y', 'start']

/**
 * Attend que ces boutons soient relâchés, au plus `maxMs`. Pour un jeu figé qui va repartir : celui qui vient de fermer notre menu, encore
 * enfoncé, compterait aussi pour lui.
 */
export async function buttonsReleased(maxMs: number): Promise<void> {
  const end = Date.now() + maxMs
  while (Date.now() < end) {
    const pad = readMergedPad()
    if (!CHOOSING.some((button) => pad[button])) return
    await new Promise((resolve) => setTimeout(resolve, 16))
  }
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
    const entry: SonyEntry = { pad, state: wm.emptyPadState(), extra: null, fullReportsAsked: false }
    sonyPads.set(pad.path, entry)
    listenSonyPad(entry)
  }
}

/** Lit les rapports d'une manette PlayStation l'un après l'autre, jusqu'à ce qu'elle soit débranchée. */
function listenSonyPad(entry: SonyEntry): void {
  wm.readSonyReport(entry.pad, (report) => {
    if (report === null) {
      console.log('[manette] Manette PlayStation débranchée')
      sonyPads.delete(entry.pad.path)
      forgetPad(entry.pad.path)
      wm.closeSonyPad(entry.pad)
      return
    }
    if (report !== 'unknown') {
      entry.state = report.state
      entry.extra = report.extra
      if (report.extra.gyro) addGyroSample(entry.pad.path, report.extra.gyro, report.extra.sensorTime)
    }
    listenSonyPad(entry)
  })
}

/** Une manette PlayStation telle que l'interface la reçoit (padRelay.ts). */
export interface SonyPadReading {
  path: string
  kind: wm.SonyPad['kind']
  bluetooth: boolean
  state: wm.PadState
  extra: wm.SonyExtra
}

/** Les manettes PlayStation lues en ce moment (seulement celles qui ont déjà envoyé un rapport). */
export function readSonyPads(): SonyPadReading[] {
  const list: SonyPadReading[] = []
  for (const { pad, state, extra } of sonyPads.values()) {
    if (extra) list.push({ path: pad.path, kind: pad.kind, bluetooth: pad.bluetooth, state, extra })
  }
  return list
}

/**
 * Le gyroscope est demandé (clavier virtuel ouvert) : les manettes en Bluetooth « simple » (sans gyroscope)
 * passent en rapports complets. Une seule demande par connexion (voir wm.enableSonyFullReports).
 */
export function askSonyGyro(): void {
  for (const entry of sonyPads.values()) {
    if (entry.fullReportsAsked || !entry.extra || entry.extra.gyro) continue
    entry.fullReportsAsked = true
    wm.enableSonyFullReports(entry.pad, (ok) =>
      console.log(`[manette] Gyroscope demandé à la manette PlayStation : ${ok ? 'oui' : 'refusé'}`)
    )
  }
}
