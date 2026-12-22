// La TOURNÉE AUTONOME : la tournée des vrais jeux (tournee.mjs) quand le joueur est parti pour des heures.
//
//   scripts\robot\tournee-autonome.cmd [options de la tournée] [--heures=4] --accord
//
// ⚠️ TOUJOURS depuis l'onglet Terminal (ce programme lance Gamer Room lui-même : lancé par les outils de Claude, il
//    lirait une autre bibliothèque, voir CLAUDE.md). Arrêt d'urgence : Ctrl + Alt + S, tenu une seconde.
//
// Personne n'est là pour réparer : ce superviseur s'en charge.
//  - il lance une COPIE FIGÉE de Gamer Room (.robot/appli), compilée au départ : le code peut changer pendant ce temps
//    (une autre session de Claude) sans la redémarrer en plein essai ;
//  - Gamer Room se fige, plante, ou un essai dépasse son temps : le robot a noté pourquoi (blocage.mjs), tout est fermé,
//    Gamer Room est relancé et la tournée REPREND à l'essai suivant. Un jeu qui l'arrête 2 fois est laissé de côté ;
//  - le robot lui-même ne donne plus signe de vie : il est arrêté et relancé ;
//  - le PC ne se met pas en veille (Garde.cs). Session verrouillée, arrêt d'urgence ou temps écoulé : tout s'arrête ;
//  - rien n'avance 3 fois de suite : il abandonne plutôt que de recommencer sans fin.
// Où il en est : .robot/autonome.json. Tout ce qui s'est dit : .robot/autonome.log et .robot/appli.log.

import { execFile, execFileSync, spawn } from 'node:child_process'
import { appendFileSync, closeSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ROBOT_DIR, compileTools } from './compiler.mjs'
import { GUARD_FILE, guardStop } from './blocage.mjs'
import { closeGame, describeClosing } from './fermeture.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const PROJECT = resolve(here, '..', '..')
const APP_DIR = join(ROBOT_DIR, 'appli')
const STATUS_FILE = join(ROBOT_DIR, 'autonome.json')
const LOG_FILE = join(ROBOT_DIR, 'autonome.log')
const TOUR_FILE = join(ROBOT_DIR, 'tournee.json')
/** Prise par laquelle le robot parle à l'interface : une libre à chaque lancement (voir freePort) */
const FIRST_CDP_PORT = 9355
let cdpPort = FIRST_CDP_PORT
const BRIDGE_PORT = 9356

/** Codes de sortie de robot.mjs (les autres : 0 / 1 = la série est allée au bout) */
export const EXIT_BROKEN = 4 // Gamer Room figé, planté, ou essai coincé : à relancer
export const EXIT_ENOUGH = 5 // le joueur, le verrouillage ou l'heure : on ne continue pas

/** Rien d'écrit par le robot depuis ce temps : il est coincé (un essai entier dure 10 min au plus). */
const ROBOT_SILENT_MS = 13 * 60_000
const NO_PROGRESS_MAX = 3
const RELAUNCH_MAX = 15

const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

/**
 * La boucle, sans rien savoir du PC (les pannes s'essaient ainsi avec une fausse appli et un faux robot).
 *  - startApp() : lance Gamer Room et attend qu'il réponde ; null si impossible ; sinon { stop() }
 *  - runRobot(resume) : un passage du robot, renvoie son code de sortie
 *  - progress() : combien d'essais sont finis ; begun() : la tournée est-elle commencée (donc à reprendre) ?
 *  - enough() : une raison de tout arrêter, ou null
 */
export async function supervise({ startApp, runRobot, progress, begun, enough, log, pause = 5_000 }) {
  let relaunches = -1
  let noProgress = 0
  while (true) {
    const why = enough()
    if (why) return { why, relaunches: Math.max(0, relaunches) }
    if (noProgress >= NO_PROGRESS_MAX) return { why: `plus rien n'avance (${NO_PROGRESS_MAX} tentatives de suite)`, relaunches }
    if (++relaunches > RELAUNCH_MAX) return { why: `trop de relances (${RELAUNCH_MAX})`, relaunches: relaunches - 1 }
    if (relaunches) log(`Relance n°${relaunches}`)
    const before = progress()
    const app = await startApp()
    if (!app) {
      noProgress++
      log('Gamer Room ne démarre pas')
      await sleep(pause)
      continue
    }
    let code
    try {
      code = await runRobot(begun())
    } finally {
      await app.stop()
    }
    if (code === 0 || code === 1) return { why: 'tournée finie', relaunches }
    if (code === EXIT_ENOUGH) return { why: enough() ?? 'arrêt demandé', relaunches }
    log(`Le robot s'est arrêté (code ${code}) : ${progress() - before} essai(s) faits depuis la dernière relance`)
    noProgress = progress() > before ? 0 : noProgress + 1
    await sleep(pause)
  }
}

function log(text) {
  const line = `[autonome] ${new Date().toLocaleTimeString('fr-FR')} ${text}`
  console.log(line)
  appendFileSync(LOG_FILE, `${line}\n`)
}

const readJson = (file, fallback) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return fallback
  }
}

async function ask(path, method = 'GET', timeout = 3_000) {
  try {
    return await (await fetch(`http://127.0.0.1:${BRIDGE_PORT}${path}`, { method, signal: AbortSignal.timeout(timeout) })).json()
  } catch {
    return null
  }
}

/**
 * Une prise que personne ne tient. Un magasin démarré par Gamer Room HÉRITE de la sienne et la garde ouverte après
 * lui : à la relance, l'interface n'avait plus de prise et le robot attendait une réponse sans fin (Battle.net,
 * répétition du 22/12/2026).
 */
export async function freePort(from = FIRST_CDP_PORT) {
  for (let port = from; port < from + 200; port++) {
    if (port === BRIDGE_PORT) continue
    const free = await new Promise((done) => {
      const server = createServer().once('error', () => done(false))
      server.listen({ port, host: '127.0.0.1', exclusive: true }, () => server.close(() => done(true)))
    })
    if (free) return port
  }
  return from
}

async function interfaceAnswers(port) {
  try {
    return (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(3_000) })).ok
  } catch {
    return false
  }
}

function kill(pid, tree = false) {
  try {
    execFileSync('taskkill', ['/F', ...(tree ? ['/T'] : []), '/PID', String(pid)], { stdio: 'ignore' })
  } catch {
    // (déjà fermé)
  }
}

/** Compile Gamer Room dans .robot/appli (même nom : c'est la vraie bibliothèque du joueur qui est lue). */
export function buildFrozenApp() {
  mkdirSync(APP_DIR, { recursive: true })
  const { name, productName, version, main } = readJson(join(PROJECT, 'package.json'), {})
  writeFileSync(join(APP_DIR, 'package.json'), JSON.stringify({ name, productName, version, main }, null, 2))
  execFileSync(process.execPath, [join(PROJECT, 'node_modules', 'electron-vite', 'bin', 'electron-vite.js'), 'build', '--outDir', join(APP_DIR, 'out')], { cwd: PROJECT, stdio: 'ignore' })
}

/** Lance la copie figée et attend qu'elle réponde. `extra` : options et variables en plus (essais). */
export async function startFrozenApp(tools, { args = [], env = {}, settle = 12_000, needsHub = true } = {}) {
  const electron = createRequire(join(PROJECT, 'package.json'))('electron')
  const output = openSync(join(ROBOT_DIR, 'appli.log'), 'a')
  const childEnv = { ...process.env, GAMER_ROOM_TEST_PORT: String(BRIDGE_PORT), ...env }
  delete childEnv.ELECTRON_RENDERER_URL // (l'interface compilée, jamais celle d'un « npm run dev » ouvert à côté)
  delete childEnv.ELECTRON_RUN_AS_NODE
  if (!env.GAMER_ROOM_PROFILE) delete childEnv.GAMER_ROOM_PROFILE
  cdpPort = await freePort()
  const child = spawn(electron, [APP_DIR, `--remote-debugging-port=${cdpPort}`, ...args], { cwd: PROJECT, env: childEnv, stdio: ['ignore', output, output] })
  closeSync(output)
  let gone = false
  child.once('exit', () => (gone = true))
  child.once('error', () => (gone = true))
  const stop = async () => {
    if (!gone) await ask('/quitter', 'POST')
    for (let i = 0; i < 40 && !gone; i++) await sleep(250)
    if (!gone) kill(child.pid) // (seul : Steam peut être un de ses « enfants »)
    execFileSync(tools.inquiry, ['--liberer'], { stdio: 'ignore' })
  }
  for (let i = 0; i < 120 && !gone; i++) {
    const state = await ask('/etat', 'GET', 2_000)
    if (state?.pid === child.pid && (state.hub || !needsHub) && (await interfaceAnswers(cdpPort))) {
      await sleep(settle) // (la bibliothèque et les magasins finissent de se charger)
      return gone ? null : { pid: child.pid, port: cdpPort, stop }
    }
    await sleep(500)
  }
  await stop()
  return null
}

/** Un passage du robot. Son texte va dans la console et le journal ; sans un mot pendant longtemps, il est arrêté. */
function runRobot(args) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [join(here, 'robot.mjs'), 'tournee', ...args], { cwd: PROJECT, env: { ...process.env, GAMER_ROOM_CDP_PORT: String(cdpPort) }, stdio: ['ignore', 'pipe', 'pipe'] })
    let heard = Date.now()
    const listen = (chunk) => {
      heard = Date.now()
      process.stdout.write(chunk)
      appendFileSync(LOG_FILE, chunk)
    }
    child.stdout.on('data', listen)
    child.stderr.on('data', listen)
    let stopSince = null
    let killed = false
    const timer = setInterval(() => {
      // (Arrêt d'urgence : le robot range lui-même en quelques secondes ; sinon, on l'arrête : le joueur attend)
      stopSince ??= guardStop() ? Date.now() : null
      const late = stopSince && Date.now() - stopSince > 20_000
      if (killed || (!late && Date.now() - heard < ROBOT_SILENT_MS)) return
      killed = true
      log(late ? 'Arrêt d’urgence : robot fermé' : 'Le robot ne donne plus signe de vie : arrêté')
      kill(child.pid, true) // (avec son espion et son fond vert)
    }, 1_000)
    child.once('exit', (code) => {
      clearInterval(timer)
      done(killed ? EXIT_BROKEN : (code ?? EXIT_BROKEN)) // (arrêté de force, son code vaut 1, comme « fini »)
    })
  })
}

/** Ferme les jeux de la tournée restés ouverts (le robot arrêté en plein essai, ou un magasin qui en démarre un tard). */
export async function closeTourGames(tools, tour, polite) {
  if (!tour) return []
  const found = await Promise.all(
    Object.values(tour.places ?? {}).map(async (game) => describeClosing(await closeGame({ tool: tools.inquiry, game, since: tour.startedAt, polite })))
  )
  return found.filter(Boolean)
}

/** Ce qui empêcherait la tournée de marcher, vérifié AVANT que le joueur parte. */
async function problemsBeforeStart() {
  const problems = []
  if (await ask('/etat')) problems.push('Une Gamer Room de test tourne déjà : la fermer d’abord.')
  const names = await new Promise((done) => execFile('tasklist', ['/FO', 'CSV', '/NH'], { encoding: 'latin1' }, (error, out) => done(out ?? '')))
  if (/^"Gamer Room\.exe"/im.test(names)) problems.push('Gamer Room est ouvert (peut-être près de l’horloge) : le quitter d’abord, une seule peut tourner à la fois.')
  if (/^"electron\.exe"/im.test(names)) problems.push('Une Gamer Room de développement (electron.exe) est ouverte : la fermer d’abord.')
  const power = execFileSync('powershell', ['-NoProfile', '-Command', 'Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SystemInformation]::PowerStatus.PowerLineStatus'], { encoding: 'utf8', windowsHide: true }).trim()
  if (power === 'Offline') problems.push('Le PC est sur batterie : le brancher.')
  return problems
}

async function main() {
  const args = process.argv.slice(2)
  if (!args.includes('--accord')) {
    console.error("[autonome] Accord du joueur nécessaire : le robot prend tout l'écran pendant des heures. Le demander dans le chat, puis ajouter --accord.")
    process.exit(3)
  }
  const hours = Number(args.find((a) => a.startsWith('--heures='))?.slice(9)) || 4
  const options = args.filter((a) => a !== '--accord' && !a.startsWith('--heures='))
  const startedAt = Date.now()
  const deadline = startedAt + hours * 3_600_000
  mkdirSync(ROBOT_DIR, { recursive: true })
  writeFileSync(LOG_FILE, '')
  writeFileSync(join(ROBOT_DIR, 'appli.log'), '')
  writeFileSync(GUARD_FILE, '')
  const status = (more) => writeFileSync(STATUS_FILE, JSON.stringify({ debut: new Date(startedAt).toISOString(), heures: hours, ...more }, null, 2))

  const problems = await problemsBeforeStart()
  if (problems.length) {
    for (const p of problems) log(`⚠️ ${p}`)
    status({ etat: 'refusé', pourquoi: problems })
    process.exit(2)
  }
  try {
    execFileSync('reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\WindowsUpdate\\Auto Update\\RebootRequired'], { stdio: 'ignore' })
    log('⚠️ Une mise à jour de Windows attend un redémarrage : Windows pourrait redémarrer le PC pendant la tournée.')
  } catch {
    // (rien en attente)
  }
  const tools = compileTools()
  log(`Copie de Gamer Room compilée, tournée de ${hours} h au plus. Arrêt d'urgence : Ctrl + Alt + S, tenu une seconde.`)
  buildFrozenApp()
  const guard = spawn(tools.guard, [GUARD_FILE], { stdio: ['pipe', 'ignore', 'ignore'] })
  status({ etat: 'en cours' })

  // La tournée de CETTE fois (pas une ancienne, arrêtée un autre jour)
  const tour = () => {
    const saved = readJson(TOUR_FILE, null)
    return saved && saved.startedAt >= startedAt ? saved : null
  }
  const results = () => (tour() ? readJson(join(tour().reportDir, 'resultats.json'), []) : [])
  let end
  try {
    end = await supervise({
      startApp: () => startFrozenApp(tools),
      runRobot: async (resume) => {
        const code = await runRobot([...(resume ? ['--reprendre'] : options), '--autonome', `--jusqua=${deadline}`, '--accord'])
        for (const text of await closeTourGames(tools, tour(), guardStop() !== 'player')) log(`Jeu qui traînait : ${text}`)
        return code
      },
      progress: () => results().length,
      begun: () => !!tour(),
      enough: () => ({ player: 'arrêt d’urgence du joueur', locked: 'session verrouillée' })[guardStop()] ?? (Date.now() >= deadline ? `temps écoulé (${hours} h)` : null),
      log
    })
  } catch (error) {
    end = { why: `erreur du superviseur : ${error.stack}`, relaunches: 0 }
  }
  guard.kill()
  const all = results()
  const bad = all.filter((r) => r.failures.length).length
  log(`Terminé : ${end.why}. ${all.length} essai(s), ${bad} avec un problème, ${end.relaunches} relance(s).`)
  status({ etat: 'fini', pourquoi: end.why, essais: all.length, problemes: bad, relances: end.relaunches, fin: new Date().toISOString(), rapport: tour() ? join(tour().reportDir, 'rapport.md') : null })
  process.exit(0)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main()
