// Les petits sons de l'interface (hors défilement, qui a son clic dans sound.ts) : valider, revenir en arrière,
// refus, lancement d'un jeu, retour au hub, notification. Comme le reste, aucun fichier audio : tout est fabriqué
// à la volée avec la Web Audio API, avec les mêmes briques que l'écran de lancement (intro/introSound.ts).
//
// Le volume est réglé UNE fois (setUiSoundVolume, depuis les paramètres) : les endroits qui jouent un son
// n'ont pas à le connaître. Volume 0 = tous les sons sont coupés.
import { audioContext, blip } from './sound'
import { bell, masterGain, snap } from './intro/introSound'

/** Volume général de l'interface, de 0 (muet) à 1. */
let volume = 0.5

/** Règle le volume de tous les sons de l'interface (0 = muet, 1 = fort). */
export function setUiSoundVolume(v: number): void {
  volume = Math.max(0, Math.min(1, v))
}

/** Le volume des sons de l'interface (0 = coupés), pour ceux qui fabriquent leurs propres sons (carnet/carnetSounds.ts). */
export function uiSoundVolume(): number {
  return volume
}

/** Moment (en ms) du dernier son joué, pour ne pas empiler deux sons identiques à la même seconde. */
const lastPlayed = new Map<string, number>()
function tooSoon(name: string, gapMs = 60): boolean {
  const now = performance.now()
  if (now - (lastPlayed.get(name) ?? 0) < gapMs) return true
  lastPlayed.set(name, now)
  return false
}

/** Valider / ouvrir : deux notes courtes qui montent (« ti-tic »). */
export function playConfirm(): void {
  if (volume <= 0 || tooSoon('confirm')) return
  const ctx = audioContext()
  const t = ctx.currentTime
  const out = masterGain(ctx, volume, 0.5)
  snap(ctx, out, t, 4200, 0.005, 0.7)
  blip(ctx, out, t, 1500, 1500, 0.35, 0.045)
  blip(ctx, out, t + 0.05, 2250, 2250, 0.4, 0.06)
}

/** Retour / fermer : une note courte qui descend (l'inverse de « valider », un peu plus douce). */
export function playBack(): void {
  if (volume <= 0 || tooSoon('back')) return
  const ctx = audioContext()
  const t = ctx.currentTime
  const out = masterGain(ctx, volume, 0.45)
  snap(ctx, out, t, 3000, 0.005, 0.5)
  blip(ctx, out, t, 1900, 1100, 0.4, 0.07)
}

/**
 * Changer d'étage dans le hub (floors/) : un petit « fwip » qui descend quand on descend, qui monte quand on
 * remonte. Plus discret que « valider » : on passe souvent d'un étage à l'autre.
 */
export function playFloor(down: boolean): void {
  if (volume <= 0 || tooSoon('floor', 90)) return
  const ctx = audioContext()
  const t = ctx.currentTime
  const out = masterGain(ctx, volume, 0.38)
  snap(ctx, out, t, down ? 2400 : 3400, 0.004, 0.3)
  blip(ctx, out, t, down ? 1350 : 900, down ? 820 : 1500, 0.28, 0.09)
}

/** Refus (action impossible) : un « bonk » grave et doux, sans agressivité. */
export function playDeny(): void {
  if (volume <= 0 || tooSoon('deny', 200)) return
  const ctx = audioContext()
  const t = ctx.currentTime
  const out = masterGain(ctx, volume, 0.5)
  blip(ctx, out, t, 220, 150, 0.6, 0.11)
  blip(ctx, out, t + 0.09, 196, 130, 0.5, 0.14)
}

/** Lancement d'un jeu : un petit accord de cloches qui monte (do – mi – sol), qui résonne un instant. */
export function playLaunch(): void {
  if (volume <= 0 || tooSoon('launch', 500)) return
  const ctx = audioContext()
  const t = ctx.currentTime
  const out = masterGain(ctx, volume, 0.3)
  bell(ctx, out, t, 1046.5, 0.5, 0.8) // do (C6)
  bell(ctx, out, t + 0.09, 1318.5, 0.5, 0.9) // mi (E6)
  bell(ctx, out, t + 0.18, 1568, 0.6, 1.3) // sol (G6), c'est lui qui résonne
}

/** Retour au hub après une partie : l'inverse du lancement, plus doux (sol – mi – do, qui descend). */
export function playReturn(): void {
  if (volume <= 0 || tooSoon('return', 500)) return
  const ctx = audioContext()
  const t = ctx.currentTime
  const out = masterGain(ctx, volume, 0.25)
  bell(ctx, out, t, 1568, 0.45, 0.6)
  bell(ctx, out, t + 0.1, 1318.5, 0.45, 0.7)
  bell(ctx, out, t + 0.2, 1046.5, 0.55, 1.2)
}

/** Notification (message d'ami, appel entrant) : une seule cloche discrète. */
export function playNotify(): void {
  if (volume <= 0 || tooSoon('notify', 400)) return
  const ctx = audioContext()
  const t = ctx.currentTime
  const out = masterGain(ctx, volume, 0.3)
  bell(ctx, out, t, 1760, 0.5, 0.9) // la (A6)
}
