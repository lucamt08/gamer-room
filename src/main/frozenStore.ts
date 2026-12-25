// Un magasin FIGÉ. Battle.net s'est bloqué pour de bon en se fermant (chez Isaac, le 24/12/2026 : windowReader/index.ts dit pourquoi). Il
// tournait toujours, sans rien à l'écran, et n'entendait plus rien : ni un clic sur son icône près de l'horloge, ni un nouveau
// démarrage (il se croit déjà ouvert), ni Gamer Room, qui attendait sa fenêtre pour rien. Il fallait l'arrêter soi-même, dans le
// Gestionnaire des tâches.
//
// Ici : le reconnaître, et le redémarrer. On n'arrête un programme que si TOUT est vrai :
//  - Windows dit lui-même qu'aucune de ses fenêtres ne répond (depuis 5 s), et ça dure encore SURE_MS ;
//  - aucune n'est à l'écran (sinon il est peut-être en plein travail : c'est au joueur de décider) ;
//  - il tourne depuis un moment (STARTED_MS) : en démarrant, sur un PC lent, il lui arrive de ne pas répondre ;
//  - c'est Battle.net : ses téléchargements sont faits par un autre programme (Agent.exe), qu'on ne touche pas. Steam et Epic
//    téléchargent eux-mêmes : on prévient seulement le joueur (launcherEmbed.ts).

import { programsOf } from './storeStart'
import * as wm from './windowManager'

/** Les magasins qu'on peut arrêter sans rien abîmer */
const SAFE_TO_STOP = new Set(['Battle.net'])
/** On regarde toutes les … (ms) */
const LOOK_EVERY_MS = 500
/** Figé depuis ce temps, en plus des 5 s de Windows : il ne reviendra pas (ms) */
const SURE_MS = 2_500
/** Démarré depuis moins que ça : il a peut-être seulement beaucoup à faire (ms) */
const STARTED_MS = 20_000
/** Temps laissé à Windows pour l'arrêter (ms) */
const STOP_MAX_MS = 3_000

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/** Il tourne, rien de lui ne se voit, et rien ne répond ? */
const isFrozen = (store: string): boolean => frozenOf(store).length > 0
function frozenOf(store: string): number[] {
  const frozen = wm.frozenOutOfSight(new Set(programsOf(store)))
  return frozen.every((pid) => Date.now() - (wm.getProcessStartTime(pid) ?? 0) >= STARTED_MS) ? frozen : []
}

/** Guette un magasin figé. À interroger souvent, tant qu'aucune de ses fenêtres n'est là. */
export class FreezeWatch {
  private since = 0
  private lookedAt = 0

  constructor(private readonly store: string) {}

  /** Figé pour de bon ? */
  check(): boolean {
    const now = Date.now()
    if (now - this.lookedAt >= LOOK_EVERY_MS) {
      this.lookedAt = now
      this.since = isFrozen(this.store) ? this.since || now : 0
    }
    return this.since !== 0 && now - this.since >= SURE_MS
  }
}

/** Arrête ce magasin figé. 'awake' : il répond de nouveau, rien à faire ; 'refused' : ce n'est pas à nous de l'arrêter, ou Windows refuse. */
export async function stopFrozenStore(store: string): Promise<'stopped' | 'awake' | 'refused'> {
  const frozen = frozenOf(store)
  if (frozen.length === 0) return 'awake'
  if (!SAFE_TO_STOP.has(store)) return 'refused'
  console.log(`[magasin] ${store} est figé (bloqué en se fermant) : arrêté, pour le redémarrer`)
  // (Lui d'abord, puis ses propres morceaux : même programme, démarrés par lui. Jamais Agent.exe, ni un autre Battle.net)
  const own = new Set(programsOf(store))
  const parts = new Set(frozen.flatMap((pid) => [pid, ...wm.getProcessTree(pid)]).filter((pid) => own.has(pid)))
  for (const pid of parts) wm.terminateProcess(pid)
  const until = Date.now() + STOP_MAX_MS
  const left = (): boolean => programsOf(store).some((pid) => parts.has(pid))
  while (left() && Date.now() < until) await wait(100)
  return left() ? 'refused' : 'stopped'
}

/** Avant de lui demander un jeu : s'il est figé, l'arrête. Vrai : il est maintenant fermé, à ouvrir de nouveau. */
export async function clearFrozenStore(store: string, cancelled: () => boolean): Promise<boolean> {
  const watch = new FreezeWatch(store)
  while (isFrozen(store) && !cancelled()) {
    if (watch.check()) return (await stopFrozenStore(store)) === 'stopped'
    await wait(250)
  }
  return false
}
