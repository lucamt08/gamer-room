// Quand GAMER ROOM SE FIGE pendant un scénario : comprendre pourquoi, puis continuer ou libérer le PC.
//
// Figé = son processus principal ne répond plus (plus de souris, de clavier ni de manette). Le 22/12/2026,
// l'anti-triche d'Inazuma Eleven l'a figé pour de bon : le robot attendait sans fin, et le jeu annulé a démarré.
//  1. après 5 s sans réponse, l'ENQUÊTE, pendant que c'est encore bloqué (après, il n'y a plus rien à voir) : photo de
//     l'écran, ce que Gamer Room attend et de quel programme, les programmes qui ne répondent plus (Enquete.cs) ;
//  2. il se réveille : le blocage est noté (sa durée, sa cause) et la série CONTINUE ;
//  3. 45 s après, toujours rien (ou il s'est fermé) : la série s'arrête, et le PC est rendu au joueur : Gamer Room et
//     le jeu de l'essai sont fermés, la barre des tâches et le curseur remis. Jamais Steam, Epic… (ils restent ouverts).
//     Le robot ne relance pas Gamer Room lui-même (toujours depuis l'onglet Terminal, voir CLAUDE.md) : une tournée
//     reprend ensuite où elle en était avec « tournee --reprendre ».

import { execFile, execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROBOT_DIR } from './compiler.mjs'
import { closeGame, describeClosing, isAlive } from './fermeture.mjs'

/** Sans réponse depuis ce temps : figé (c'est aussi le délai de Windows pour dire « ne répond pas »). */
export const FROZEN_AFTER_MS = 5_000
/** Toujours figé après ce temps : il ne reviendra pas. */
export const GIVE_UP_AFTER_MS = 45_000

/** Un essai dure au plus ce temps (le plus long : 4 min pour voir le jeu, puis le quitter) : au-delà, il est coincé. */
export const SCENARIO_MAX_MS = 10 * 60_000

/** Ce que la garde de la tournée autonome a vu (Garde.cs) : une ligne « heure;événement ». */
export const GUARD_FILE = join(ROBOT_DIR, 'garde.txt')

export function guardEvents(since = 0) {
  try {
    return readFileSync(GUARD_FILE, 'utf8').split('\n').filter(Boolean).map((line) => line.split(';')).map(([t, what]) => ({ t: Number(t), what })).filter((e) => e.t >= since)
  } catch {
    return []
  }
}

/** La garde demande-t-elle d'arrêter ? 'player' (Ctrl + Alt + S), 'locked' (session verrouillée), ou null. */
export function guardStop() {
  const events = guardEvents()
  if (events.some((e) => e.what === 'stop')) return 'player'
  return events.some((e) => e.what === 'verrouille') ? 'locked' : null
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`

/** Demande à l'enquêteur ce que Gamer Room attend (null : enquête impossible). */
export function investigate(tool, pid) {
  return new Promise((resolve) => {
    execFile(tool, [String(pid)], { encoding: 'utf8', timeout: 20_000, windowsHide: true }, (error, out) => {
      try {
        resolve(JSON.parse(out))
      } catch {
        resolve(null)
      }
    })
  })
}

/** L'enquête en français : une phrase sur ce que Gamer Room attend, puis les programmes qui ne répondent plus. */
export function explain(found, pid) {
  if (!found) return 'enquête impossible'
  const chain = found.fils.find((t) => t.principal)?.chaine ?? []
  const other = chain.findIndex((node) => node.type === 'fil' && node.pid !== pid && node.pid !== 0)
  const waited = chain.find((node) => node.type !== 'fil')
  const parts = []
  if (other > 0) parts.push(`Gamer Room attend « ${waited?.type ?? 'quelque chose'} » de ${chain[other].exe}`)
  else if (waited) parts.push(`Gamer Room attend « ${waited.type} », sans autre programme en cause`)
  else parts.push('Gamer Room n’attend aucun autre programme (une boucle ou une commande lente chez lui : lire son journal dans l’onglet Terminal)')
  const silent = [...new Set(found.muettes.filter((w) => w.pid !== pid).map((w) => w.exe))]
  if (silent.length) parts.push(`programmes qui ne répondent plus : ${silent.join(', ')}`)
  return parts.join(' ; ')
}

/** Surveille le pouls de Gamer Room pendant un scénario. `answered()` est à appeler à chacune de ses réponses. */
export class FreezeWatch {
  constructor({ tool, pid, robot, giveUpAfter = GIVE_UP_AFTER_MS, maxTime = SCENARIO_MAX_MS, guarded = false }) {
    Object.assign(this, { tool, pid, robot, giveUpAfter, maxTime, guarded })
    this.startedAt = Date.now()
    this.lastAnswer = Date.now()
    this.lastTick = Date.now()
    /** Le blocage en cours : { since, cause (promesse) } */
    this.freeze = null
    /** Pourquoi la série doit s'arrêter (null : tout va bien) */
    this.stopped = null
    /** Tenue quand il n'y a plus rien à attendre de Gamer Room */
    this.over = new Promise((resolve) => (this.giveUp = resolve))
    this.timer = setInterval(() => this.tick(), 500)
  }

  answered() {
    this.lastAnswer = Date.now()
  }

  tick() {
    const now = Date.now()
    // (C'est le robot qui était occupé, ex. une photo : Gamer Room n'y est pour rien)
    if (now - this.lastTick > 2_500) this.lastAnswer = Math.max(this.lastAnswer, now - 1_000)
    this.lastTick = now
    if (this.stopped) return
    const asked = this.guarded ? guardStop() : null
    if (asked) return this.stop(asked)
    if (now - this.startedAt > this.maxTime) return this.stop('stuck')
    const silent = now - this.lastAnswer
    if (silent > 1_500 && !isAlive(this.pid)) return this.stop('closed')
    if (!this.freeze && silent >= FROZEN_AFTER_MS) this.freeze = this.begin()
    else if (this.freeze && silent < FROZEN_AFTER_MS) this.wakeUp()
    else if (this.freeze && silent >= this.giveUpAfter) this.stop('frozen')
  }

  begin() {
    this.robot.step('Gamer Room ne répond plus : enquête')
    this.robot.photoSoon('blocage')
    return { since: this.lastAnswer, cause: this.look('blocage.json') }
  }

  async look(file) {
    const found = await investigate(this.tool, this.pid)
    if (found) writeFileSync(join(this.robot.folder, file), JSON.stringify(found, null, 2))
    const text = explain(found, this.pid)
    this.robot.step(`(enquête) ${text}`)
    return text
  }

  /** Il répond de nouveau : le blocage est noté, la série continue. */
  wakeUp() {
    const { since, cause } = this.freeze
    const lasted = this.lastAnswer - since
    this.robot.step(`Gamer Room répond de nouveau (figé ${seconds(lasted)})`)
    this.pending = cause.then((text) => this.robot.fail(`Gamer Room figé pendant ${seconds(lasted)} : ${text} (photo blocage.jpg)`))
    this.freeze = null
  }

  stop(why) {
    this.stopped = why
    const cause = this.freeze?.cause
    this.pending = (async () => {
      if (why === 'player' || why === 'locked') {
        this.robot.step(why === 'player' ? 'Arrêt d’urgence du joueur (Ctrl + Alt + S)' : 'Session Windows verrouillée')
      } else if (why === 'stuck') {
        this.robot.step(`Essai coincé : abandonné après ${Math.round(this.maxTime / 60_000)} min`)
        this.robot.photoSoon('coince')
        this.robot.fail(`Essai abandonné : pas fini en ${Math.round(this.maxTime / 60_000)} min (photo coince.jpg)${cause ? ` ; ${await cause}` : ''}`)
        await sleep(2_500) // (le temps de la photo, avant de tout fermer)
      } else if (why === 'closed') {
        this.robot.step('Gamer Room s’est fermé')
        const before = cause ? `, après être resté figé : ${await cause}` : ''
        this.robot.fail(`Gamer Room s'est fermé pendant l'essai (planté, ou fermé à la main)${before}`)
      } else {
        await cause
        const text = await this.look('blocage-fin.json') // (toujours la même chose, 40 s après ?)
        this.robot.fail(`Gamer Room figé pour de bon (plus de ${this.giveUpAfter / 1000} s) : ${text} (photo blocage.jpg)`)
      }
      this.giveUp()
    })()
  }

  /** Attend la fin du blocage en cours, s'il y en a un (il se réveille, ou on abandonne). */
  async settled() {
    while (this.freeze && !this.stopped) await sleep(200)
    await this.pending
  }

  end() {
    clearInterval(this.timer)
  }
}

/**
 * Rend le PC au joueur après un blocage sans retour : ferme Gamer Room (SEUL : Steam ou Epic peuvent être ses
 * « enfants »), puis le jeu de l'essai (fermeture.mjs), qu'un magasin démarre parfois encore après. Renvoie ce qui a
 * été fait, et si le jeu est resté ouvert.
 */
export async function freePc({ tool, pid, game, since, polite = true, passes = [0, 5_000, 7_000] }) {
  const done = []
  if (isAlive(pid)) {
    try {
      execFileSync('taskkill', ['/F', '/PID', String(pid)], { stdio: 'ignore' })
      done.push('Gamer Room fermé')
    } catch {
      if (isAlive(pid)) done.push('Gamer Room IMPOSSIBLE à fermer')
    }
  }
  execFileSync(tool, ['--liberer'], { stdio: 'ignore' })
  done.push('barre des tâches et curseur remis')
  let leftOpen = false
  if (game?.dossier || game?.vrai) {
    for (const wait of passes) {
      await sleep(wait)
      const closing = await closeGame({ tool, game, since, polite })
      const text = describeClosing(closing)
      if (text && !done.includes(text)) done.push(text)
      leftOpen = closing.restent.length > 0
    }
  }
  return { done, leftOpen }
}
