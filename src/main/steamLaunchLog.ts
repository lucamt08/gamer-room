// Où en est le lancement d'un jeu, d'après Steam lui-même : il écrit chaque étape dans son journal (logs/console_log.txt).
//
//   [2026-12-23 19:26:03] GameAction [AppID 1245620, ActionID 1] : LaunchApp waiting for user response to ShowInterstitials ""
//   [2026-12-23 19:26:03] GameAction [AppID 1245620, ActionID 1] : LaunchApp continues with user response "ShowInterstitials"
//
// Les deux lignes se suivent presque toujours dans la même seconde : Steam n'a rien demandé. Quand la deuxième ne vient pas, il a
// ouvert une petite fenêtre et attend la réponse du joueur (« Ta manette n'est pas compatible… OK », « Lancer le jeu, ou son mode
// sans échec ? », un contrat à accepter), cachée derrière l'écran de chargement : voir launchQuestions.ts.
//
// Seules ces lignes-là sont lues (ce journal contient des identifiants), et rien n'en est recopié.

import { join } from 'node:path'
import { LogTail } from './downloads/logTail'
import { findSteamFolder } from './steamLibrary'

/** Les dernières lignes relues la première fois (octets) : Steam a pu commencer avant nous */
const RECENT_BYTES = 24_000
/** L'heure écrite dans le journal est arrondie à la seconde (ms) */
const CLOCK_MARGIN = 2_000

const LINE = /^\[(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d):(\d\d)\] GameAction \[AppID (\d+), ActionID \d+\] : LaunchApp (.*)$/

export class SteamLaunchLog {
  private readonly tail = new LogTail(RECENT_BYTES)
  private readonly path: string | null
  /** Steam a reçu la demande de lancer ce jeu */
  taken = false
  /** Il a refusé, et le dit dans une petite fenêtre (« déjà en cours d'exécution », « fichier manquant »…) */
  failed = false
  /** Il attend une réponse depuis cette heure-là (0 : il n'attend rien) */
  private waitingSince = 0

  /** `since` : l'heure du lancement (ce qui est plus vieux concerne une partie d'avant). */
  constructor(
    private readonly appId: number,
    private readonly since: number
  ) {
    const steam = findSteamFolder()
    this.path = steam && join(steam, 'logs', 'console_log.txt')
  }

  /** Depuis combien de temps Steam attend le joueur (ms ; 0 : il n'attend rien). À appeler régulièrement. */
  waitingFor(): number {
    if (this.path) for (const line of this.tail.newLines(this.path)) this.read(line)
    return this.waitingSince ? Date.now() - this.waitingSince : 0
  }

  private read(line: string): void {
    const found = LINE.exec(line)
    if (!found || Number(found[7]) !== this.appId) return
    const [year, month, day, hour, minute, second] = found.slice(1, 7).map(Number)
    if (new Date(year, month - 1, day, hour, minute, second).getTime() < this.since - CLOCK_MARGIN) return
    const step = found[8]
    this.taken = true
    if (step.startsWith('failed') || step.startsWith('changed task to Failed')) {
      this.failed = true
      this.waitingSince ||= Date.now()
    } else if (step.startsWith('waiting for user response')) this.waitingSince = Date.now()
    else {
      this.waitingSince = 0
      this.failed = false
    }
  }
}
