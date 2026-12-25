// Ce que Steam fait EN CE MOMENT de chaque téléchargement, lu dans son journal (logs\content_log.txt) : en route, en attente, en
// pause, en train de ranger les fichiers. Il l'y note aussitôt, alors qu'il ne réécrit le fichier d'un jeu (appmanifest) que de
// temps en temps. Deux sortes de lignes nous intéressent :
//   AppID 367520 state changed : Update Required,Update Queued,Update Running,Update Started,
//   AppID 367520 App update changed : Running Update,Downloading,Staging,
// (« Shader update changed » et « Workshop update changed » : à côté du jeu, on ne les regarde pas.)

import { join } from 'node:path'
import { LogTail } from './downloads/logTail'

export interface SteamActivity {
  /** Steam s'en occupe en ce moment (sinon : il attend son tour) */
  running: boolean
  suspended: boolean
  phase: 'preparing' | 'downloading' | 'finishing' | null
}

const STATE = /\] AppID (\d+) state changed : (.*)$/
const PHASE = /\] AppID (\d+) (?:App )?update changed : (.*)$/

const tail = new LogTail(2 * 1024 * 1024)
const activities = new Map<number, SteamActivity>()

/**
 * L'ordre, vu dans de vrais journaux : Reconfiguring, Verifying Installed (jusqu'à 5 minutes : il relit ce qui est déjà là),
 * Preallocating, Downloading, Staging, Verifying Staged, Committing.
 */
function phaseOf(text: string, before: SteamActivity['phase']): SteamActivity['phase'] {
  if (/Committing|Verifying Staged/.test(text)) return 'finishing'
  if (/Downloading|Staging/.test(text)) return 'downloading'
  if (/Preallocating|Reconfiguring|Verifying/.test(text)) return 'preparing'
  return /Running Update/.test(text) ? before : null // (« Running Update, » tout seul : entre deux étapes)
}

/** Où en est chaque jeu dont le journal a parlé (numéro Steam → activité). Un jeu absent : le journal n'en dit rien. */
export function readSteamActivities(steamFolder: string): ReadonlyMap<number, SteamActivity> {
  for (const line of tail.newLines(join(steamFolder, 'logs', 'content_log.txt'))) {
    const state = STATE.exec(line)
    if (state) {
      const appId = Number(state[1])
      const running = /Update Running/.test(state[2])
      const before = activities.get(appId)
      activities.set(appId, { running, suspended: /\(Suspended\)/.test(state[2]), phase: running ? (before?.phase ?? null) : null })
      continue
    }
    const phase = PHASE.exec(line)
    if (!phase) continue
    const before = activities.get(Number(phase[1])) ?? { running: true, suspended: false, phase: null }
    activities.set(Number(phase[1]), { ...before, phase: phaseOf(phase[2], before.phase) })
  }
  return activities
}
