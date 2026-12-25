// Lire la fenêtre d'un magasin, et appuyer sur ses boutons, sans jamais attendre : le travail est fait par un petit
// programme à part (readerProcess.ts), démarré à la première demande et arrêté dès qu'on n'en a plus besoin.
//
// Rien de ce qui est lu n'est gardé ni écrit dans le journal : une fenêtre peut dire des choses privées.
//
// ⚠️ JAMAIS de lecture d'une fenêtre qui se ferme. Pour répondre au lecteur, un programme a besoin de sa fenêtre ; pour la détruire, il
// attend parfois que ses réponses soient finies : chacun attend l'autre, et il se fige pour de bon (Battle.net, le 24/12/2026).
// Arrêter le lecteur compte aussi : le programme lu range ses affaires à ce moment-là. Donc :
//  - la fenêtre où l'on se connecte à Battle.net n'est jamais lue (loginTitles.ts), ni celles qui ne font que passer (passingWindows.ts) ;
//  - avant de fermer une fenêtre : whenReaderRests() ;
//  - une boîte à qui l'on vient de répondre se ferme : la laisser partir avant de relire (storeCard.ts, questionAsk.ts) ;
//  - tant que des fenêtres de magasin sont montrées, le lecteur n'est pas arrêté (keepReader).

import { utilityProcess, type UtilityProcess } from 'electron'
import { isLoginTitle } from '../loginTitles'
import * as wm from '../windowManager'
import readerPath from './readerProcess?modulePath'
import type { BoxKind, NodeAction, NodeSearch, ReaderAnswer, ReaderRequest, WindowReading } from './windowNodes'

/** Pas de réponse après ce temps (ms) : la fenêtre est figée. On arrête le petit programme, la demande suivante en démarre un autre */
const ANSWER_MAX_MS = 6_000
/** Plus aucune demande depuis ce temps (ms) : il ne sert plus. (Assez long pour que la fenêtre lue soit fermée depuis longtemps) */
const IDLE_MS = 20_000
/** Lecture finie : temps laissé au programme lu pour en finir aussi de son côté (ms) */
const REST_MS = 60

let reader: UtilityProcess | null = null
let idle: NodeJS.Timeout | null = null
let count = 0
/** Quand la dernière réponse est arrivée */
let answeredAt = 0
const waiting = new Map<number, { answer: (result: ReaderAnswer['result']) => void; timer: NodeJS.Timeout }>()

function start(): UtilityProcess {
  if (reader) return reader
  const child = utilityProcess.fork(readerPath, [], { serviceName: 'Gamer Room (fenêtres)', stdio: 'ignore' }) // pas-a-traduire
  child.on('message', (message: ReaderAnswer) => {
    if (message.error) console.warn('[lecteur] Lecture impossible :', message.error)
    settle(message.id, message.result)
  })
  // Arrêté (par nous, ou par une erreur) : ceux qui attendaient n'auront pas de réponse
  child.on('exit', () => {
    if (reader === child) forget()
  })
  reader = child
  return child
}

function forget(): void {
  reader = null
  for (const id of [...waiting.keys()]) settle(id, null)
}

function settle(id: number, result: ReaderAnswer['result']): void {
  const asked = waiting.get(id)
  if (!asked) return
  waiting.delete(id)
  answeredAt = Date.now()
  clearTimeout(asked.timer)
  asked.answer(result)
}

/** Une fenêtre est-elle en train d'être lue (ou vient-elle juste de l'être) ? */
export function isReading(): boolean {
  return waiting.size > 0 || Date.now() - answeredAt < REST_MS
}

/** Attend que plus rien ne soit lu (au plus `maxMs`). À faire avant de demander à une fenêtre de se fermer : voir en haut du fichier. */
export async function whenReaderRests(maxMs = 500): Promise<void> {
  const end = Date.now() + maxMs
  while (isReading() && Date.now() < end) await new Promise((resolve) => setTimeout(resolve, 15))
}

/** Arrête le petit programme (la demande suivante en démarrera un autre). Jamais juste avant de fermer une fenêtre. */
function stopReader(): void {
  const child = reader
  if (!child) return
  forget()
  child.kill()
}

type Question = { hwnd: bigint } & (
  | { do: 'read'; kind: BoxKind }
  | { do: 'find'; search: NodeSearch }
  | { do: 'password' }
  | { do: NodeAction; node: number }
)

function ask(question: Question): Promise<ReaderAnswer['result']> {
  if (isLoginTitle(wm.getWindowTitle(question.hwnd))) return Promise.resolve(null) // (voir en haut du fichier)
  return new Promise((resolve) => {
    try {
      const child = start()
      const id = ++count
      const timer = setTimeout(() => {
        console.warn('[lecteur] La fenêtre ne répond pas : lecteur redémarré')
        stopReader()
      }, ANSWER_MAX_MS)
      waiting.set(id, { answer: resolve, timer })
      child.postMessage({ ...question, id, hwnd: String(question.hwnd) } as ReaderRequest)
      keepReader()
    } catch (error) {
      console.error('[lecteur] Démarrage impossible', error)
      resolve(null)
    }
  })
}

/** Des fenêtres de magasin sont montrées (ou lancent un jeu) : le lecteur ne s'arrêtera pas avant IDLE_MS. À rappeler souvent. */
export function keepReader(): void {
  if (!reader) return
  if (idle) clearTimeout(idle)
  idle = setTimeout(stopReader, IDLE_MS)
}

/**
 * Démarre le petit programme à l'avance (il met un instant à venir), avant d'avoir une fenêtre à lire.
 */
export function warmReader(): void {
  try {
    start()
  } catch (error) {
    console.error('[lecteur] Démarrage impossible', error)
  }
}

/**
 * Lit les boîtes de dialogue ouvertes dans cette fenêtre (jamais le reste de la fenêtre). null : rien à lire (pas de boîte,
 * fenêtre fermée ou qui ne répond pas).
 */
export async function readWindow(hwnd: bigint, kind: BoxKind): Promise<WindowReading | null> {
  const result = await ask({ do: 'read', hwnd, kind })
  return result && typeof result === 'object' ? result : null
}

/** Cherche un bouton précis dans la page d'un magasin, sans lire le reste. Une « boîte » par bouton trouvé. null : aucun. */
export async function findInWindow(hwnd: bigint, search: NodeSearch): Promise<WindowReading | null> {
  const result = await ask({ do: 'find', hwnd, search })
  return result && typeof result === 'object' ? result : null
}

/** Cette fenêtre demande-t-elle un mot de passe ? (Seulement s'il y a une zone pour ça : rien d'autre n'est lu.) */
export async function asksPassword(hwnd: bigint): Promise<boolean> {
  return (await ask({ do: 'password', hwnd })) === true
}

/** Appuie sur un bouton de la dernière lecture de cette fenêtre (WindowNode.id). Faux : il n'est plus là, ou il refuse. */
export async function pressNode(hwnd: bigint, node: number): Promise<boolean> {
  return (await ask({ do: 'press', hwnd, node })) === true
}

/** Coche ou décoche une case de la dernière lecture. */
export async function toggleNode(hwnd: bigint, node: number): Promise<boolean> {
  return (await ask({ do: 'toggle', hwnd, node })) === true
}

/** Choisit cet élément parmi les autres (« DirectX 11 » ou « DirectX 12 »). */
export async function selectNode(hwnd: bigint, node: number): Promise<boolean> {
  return (await ask({ do: 'select', hwnd, node })) === true
}
