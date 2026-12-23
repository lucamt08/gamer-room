// Démos filmées : le robot joue des plans dans Gamer Room pendant que l'écran est enregistré, pour les vidéos courtes.
//
// Ce programme ne connaît aucun menu : TOUT vient d'un fichier d'étapes, écrit par Claude pendant le repérage :
//   ../gamer-room-studio/videos/<nom>/etapes.json
//   {
//     "accueil": "Jouer",                 ce qu'on ne voit QUE sur l'accueil, à la manette (pour y revenir entre deux plans)
//     "manette": "ps5",                   les boutons dessinés dans les légendes : xbox (d'habitude), ps5 ou ps4
//     "plans": [{
//       "plan": "A", "quoi": "L'étagère, puis la fiche du jeu",
//       "avant": [ … ],                   aller jusqu'au bon endroit (hors du plan). L'étagère garde le jeu du plan
//                                         d'avant : choisir le sien, ex. L3, « ecrire » son nom, Menu, A
//       "etapes": [ … ],                  ce qu'on veut voir, à la MANETTE (gestes : en haut de demo-manette.mjs et
//                                         de demo-gestes.mjs)
//       "clavierSouris": true,            ce plan montre la souris ou le clavier (facultatif, rare)
//       "autreFenetre": true              ce plan montre un jeu ou un launcher (facultatif). Un vrai jeu : « choisir »
//                                         Jouer, puis { "jeu": "attendre" } ; il est fermé tout seul après le plan
//     }]
//   }
//
// Usage (l'appli doit tourner : scripts\robot\lancer-appli.cmd vrais, dans l'onglet Terminal) :
//   node scripts/robot/robot.mjs demo voir ['[étapes]'] --accord     repérage : joue ces étapes (facultatif), puis
//                                                                    donne ce qui est cliquable et une image de l'écran
//   node scripts/robot/robot.mjs demo filmer <nom> --accord          filme tous les plans → demo.mp4
//   node scripts/robot/robot.mjs demo filmer <nom> --plan=B --accord refilme ce plan seulement → demo-plan-B.mp4
//   … --sans-filmer                                                  répète, sans enregistrer
//   node scripts/robot/robot.mjs demo verifier <nom>                 relit etapes.json, sans toucher à l'écran
//
// Pendant le repérage, passer une fois par CHAQUE écran du plan (ou répéter avec --sans-filmer) : ses images venues
// d'Internet sont alors déjà chargées au tournage. Sinon, elles apparaissent en noir à l'écran.
//
// Résultat, dans le dossier de la vidéo : demo.mp4 et demo-plans.json (fichier, début et fin de chaque plan, en
// secondes, pour /montage). Image et boutons d'un plan raté : dossier .robot/demo/ de ce projet.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { findFfmpeg, measureFluidity, startCamera } from './demo-camera.mjs'
import { checkSteps, Player, sleep } from './demo-gestes.mjs'
import { leaveGame } from './demo-jeu.mjs'
import { CONTROLS, PADS } from './demo-manette.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const VIDEOS = resolve(ROOT, '..', 'gamer-room-studio', 'videos')
const WORK = join(ROOT, '.robot', 'demo')
/** On filme dans la DA d'origine (l'étagère et la lave), et on y RESTE ensuite : choix de Luca, pas besoin de remettre la sienne. */
const LOOK = { homeStyle: 'classic', classicBackground: 'lava' }
/** Sans bouger avant et après chaque plan : de la marge pour couper. */
const STILL_MS = 1000

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))
const writeJson = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2))

/** Point d'entrée (appelé par robot.mjs). Renvoie true si tout a marché. */
export async function runDemo(cdpPort, args, bridge) {
  mkdirSync(WORK, { recursive: true })
  const player = new Player(cdpPort, bridge)
  const [action, name] = args.filter((arg) => !arg.startsWith('--'))
  try {
    // (un jeu déjà ouvert est une vraie partie du joueur : le robot la fermerait)
    if ((await bridge('/etat')).lancement) throw new Error('Un jeu est déjà en cours : le fermer avant de continuer.')
    if (action === 'voir') return await look(player, name)
    if (action === 'filmer' && name) {
      const only = args.find((arg) => arg.startsWith('--plan='))?.slice(7).split(',')
      return await film(player, name, only, args.includes('--sans-filmer'))
    }
    console.error('[démo] Usage : demo voir [étapes]  |  demo filmer <nom> [--plan=B] [--sans-filmer]')
    return false
  } finally {
    await player.unplug()
    player.close()
  }
}

/** Lit et vérifie le fichier d'étapes d'une vidéo : une erreur se voit AVANT de prendre l'écran. */
function readScript(name, only) {
  const file = join(VIDEOS, name, 'etapes.json')
  if (!existsSync(file)) throw new Error(`Pas de fichier d'étapes : ${file}`)
  const script = readJson(file)
  const plans = (script.plans ?? []).filter((plan) => !only || only.includes(plan.plan))
  if (!plans.length || !script.accueil) throw new Error('etapes.json : il faut « accueil » et au moins un plan (vérifier aussi --plan)')
  const names = script.plans.map((plan) => plan.plan)
  if (names.some((plan, i) => !plan || names.indexOf(plan) !== i)) throw new Error('etapes.json : chaque plan a son propre nom (« plan »)')
  if (script.manette && !PADS[script.manette]) throw new Error(`etapes.json : manette inconnue (${Object.keys(PADS).join(', ')})`)
  for (const plan of plans) {
    if (!plan.etapes?.length) throw new Error(`Plan ${plan.plan} : « etapes » est vide`)
    checkSteps(plan.avant, `Plan ${plan.plan}, « avant »`, plan.clavierSouris)
    checkSteps(plan.etapes, `Plan ${plan.plan}`, plan.clavierSouris)
    if (plan.etapes.some((step) => step.jeu) && !plan.autreFenetre) throw new Error(`Plan ${plan.plan} : « jeu » demande "autreFenetre": true dans le plan`)
  }
  return { script, plans }
}

/** « demo verifier <nom> » : ne touche ni à l'appli ni à l'écran. */
export function verifyScript(name) {
  try {
    if (!name) throw new Error('Usage : demo verifier <nom>')
    const { plans } = readScript(name)
    console.log(`[démo] etapes.json est bien écrit : ${plans.length} plan(s) (${plans.map((plan) => plan.plan).join(', ')})`)
    return true
  } catch (error) {
    console.error(`[démo] ${error.message}`)
    return false
  }
}

/** Garde une image de l'écran et la liste de ce qui est cliquable. */
async function photograph(player, name) {
  const { data } = await (await player.page()).send('Page.captureScreenshot', { format: 'jpeg', quality: 70 })
  const image = join(WORK, `${name}.jpg`)
  writeFileSync(image, Buffer.from(data, 'base64'))
  return { image, buttons: await player.ask({}, 'list') }
}

/** Attend que l'écran ne change plus (ouverture de l'appli, fenêtre qui arrive…) : mêmes boutons deux fois de suite. */
async function settled(player) {
  let before = ''
  for (let i = 0; i < 16; i++) {
    const now = (await player.ask({}, 'list')).join('|')
    if (now === before && now.includes('|')) return
    before = now
    await sleep(500)
  }
}

/** Repérage : jouer quelques étapes, puis dire ce qu'on voit. */
async function look(player, json) {
  const steps = json ? JSON.parse(json) : []
  checkSteps(steps, 'Repérage', true)
  await setStage(player) // (repérer dans la même DA que le tournage : les menus n'y sont pas au même endroit)
  await player.ask({}, 'device', true)
  player.quick = true
  let ok = true
  try {
    await player.play(steps)
  } catch (error) {
    ok = false
    console.log(`RATÉ : ${error.message}`)
  }
  await leaveGame(player) // (hub caché pendant un jeu : il n'y aurait rien à photographier)
  await settled(player)
  const { image, buttons } = await photograph(player, 'vue')
  console.log(`Image : ${image}\nÀ l'écran (« → » : choisi à la manette) :\n  ${buttons.join('\n  ')}`)
  return ok
}

const hubState = async (player) => (await player.bridge('/etat')).hub
const toggleFullscreen = async (player) => (await player.page()).eval('window.api.toggleFullscreen()')

/**
 * Prépare le plateau : la bonne DA, Gamer Room devant et en plein écran (derrière une autre fenêtre, il se met en
 * veille : rien ne bouge plus).
 */
async function setStage(player) {
  await player.bridge('/hub-devant', 'POST')
  const changed = await (await player.page()).eval(`window.api.getSettings().then((now) => {
    const look = ${JSON.stringify(LOOK)}
    if (Object.keys(look).every((key) => now[key] === look[key])) return false
    return window.api.saveSettings(look).then(() => true)
  })`)
  if (changed) await reload(player)
  if (!(await hubState(player))?.pleinEcran) await toggleFullscreen(player)
  await settled(player)
}

async function reload(player) {
  await (await player.page()).eval('setTimeout(() => location.reload(), 50), true')
  await sleep(1500)
}

/** Revient à l'accueil : B jusqu'à y être ; sinon, recharger le hub (il s'ouvre toujours sur l'accueil). */
async function goHome(player, home) {
  const atHome = () => player.ask({}, 'locate', home)
  await player.ask({}, 'device', true)
  for (let i = 0; i < 6; i++) {
    if (await atHome()) return
    await player.ask({}, 'press', CONTROLS.B, 70, player.pad)
    await sleep(600)
  }
  await reload(player)
  await player.until(atHome, `Accueil introuvable (« ${home} »)`, 12_000)
  await sleep(1500) // (l'animation d'ouverture se termine)
}

async function film(player, name, only, rehearsal) {
  const folder = join(VIDEOS, name)
  const { script, plans } = readScript(name, only)
  player.pad = PADS[script.manette ?? 'xbox']
  const ffmpeg = findFfmpeg()
  const videoName = only ? `demo-plan-${only.join('-')}.mp4` : 'demo.mp4'
  const temp = join(folder, 'demo-en-cours.mp4')
  rmSync(temp, { force: true }) // (reste d'un tournage interrompu : illisible)

  const onCtrlC = () => (player.stop = player.cancelled = 'arrêté par le joueur')
  process.on('SIGINT', onCtrlC)

  const results = []
  let camera = null
  let watch = null
  let filmed = false
  const startedAt = Date.now()
  try {
    await setStage(player)
    await reload(player) // (toujours partir d'un hub neuf : l'étagère se souvient du dernier jeu choisi)
    await settled(player)
    await goHome(player, script.accueil)
    const inFront = async () => {
      const hub = await hubState(player)
      return !!hub?.aLaMain && !!hub.pleinEcran
    }
    if (!(await inFront())) throw new Error("Gamer Room n'est pas devant, en plein écran : rien n'a été filmé.")
    if (!rehearsal) camera = await startCamera(ffmpeg, temp)

    // Pendant TOUTE la prise : une autre fenêtre passe devant → le plan est raté (et refait plus tard)
    let watching = false
    watch = setInterval(async () => {
      if (!watching || player.stop) return
      const ok = await inFront().catch(() => false)
      if (!ok && watching) player.stop = 'une autre fenêtre est passée devant Gamer Room'
    }, 400)

    // Un jeu qui refuse de se fermer arrête le tournage : les plans suivants seraient filmés par-dessus
    const closeGame = () => leaveGame(player).catch((error) => {
      player.cancelled ??= error.message
      console.error(`[démo] ${error.message}`)
    })

    for (const plan of plans) {
      if (player.cancelled) break
      if (camera && !camera.running()) throw new Error("ffmpeg s'est arrêté pendant le tournage")
      const result = { plan: plan.plan, quoi: plan.quoi, ok: false }
      results.push(result)
      player.stop = player.cancelled ?? null
      player.notes = []
      try {
        await player.parkMouse() // (d'abord : une souris qui bouge ferait quitter le mode manette)
        await goHome(player, script.accueil)
        if (plan.clavierSouris) await player.ask({}, 'device', false)
        watching = !plan.autreFenetre
        player.quick = true
        await player.play(plan.avant)
        await player.play([{ attendreImages: true }])
        player.quick = false
        await sleep(STILL_MS)
        await player.ask({}, 'countFrames', true)
        result.debut = camera?.now() ?? (Date.now() - startedAt) / 1000
        await player.play(plan.etapes)
        result.fin = camera?.now() ?? (Date.now() - startedAt) / 1000
        // (hub caché pendant un jeu : il ne dessine plus, ça ne dit rien de la fluidité)
        result.imagesAppli = plan.autreFenetre ? null : await player.ask({}, 'countFrames', false)
        await sleep(STILL_MS)
        if (player.stop) throw new Error(player.stop)
        result.ok = true
      } catch (error) {
        result.raison = error.message
        watching = false
        await closeGame() // (avant la photo : le hub est caché pendant un jeu)
        const seen = await photograph(player, `echec-${name}-plan-${plan.plan}`).catch(() => null)
        if (seen) Object.assign(result, { image: seen.image, boutons: seen.buttons })
      }
      watching = false
      await closeGame()
      if (player.notes.length) result.notes = player.notes
      console.log(`[démo] Plan ${plan.plan} : ${result.ok ? `bon, ${(result.fin - result.debut).toFixed(1)} s` : `RATÉ, ${result.raison}`}`)
      if (!result.ok && !player.cancelled) await player.bridge('/hub-devant', 'POST').catch(() => {})
    }
    filmed = true
  } finally {
    clearInterval(watch)
    player.stop = null
    if (camera) await camera.stop().catch((error) => { filmed = false; if (!player.cancelled) console.error(`[démo] ${error.message}`) })
    if (!filmed) rmSync(temp, { force: true })
    // Rendre l'écran au joueur : retour à l'accueil, et plus de plein écran
    try {
      await goHome(player, script.accueil)
      await player.parkMouse()
      if ((await hubState(player))?.pleinEcran) await toggleFullscreen(player)
    } catch (error) {
      console.error(`[démo] L'écran n'a pas été rendu proprement : ${error.message}`)
    }
    process.off('SIGINT', onCtrlC)
  }
  if (camera && filmed) await save(ffmpeg, folder, temp, videoName, results, !only)
  report(results, camera ? join(folder, videoName) : null, Date.now() - startedAt)
  return results.length === plans.length && results.every((result) => result.ok)
}

/** Range la vidéo et note où commence chaque plan. Une demo.mp4 déjà là est gardée de côté, jamais effacée. */
async function save(ffmpeg, folder, temp, videoName, results, whole) {
  const good = results.filter((result) => result.ok)
  if (!good.length) {
    rmSync(temp, { force: true })
    return
  }
  const file = join(folder, videoName)
  if (existsSync(file)) renameSync(file, file.replace(/\.mp4$/, `-avant-${Date.now()}.mp4`))
  renameSync(temp, file)
  await Promise.all(good.map(async (result) => (result.fluidite = await measureFluidity(ffmpeg, file, result.debut, result.fin))))
  const timesFile = join(folder, 'demo-plans.json')
  const times = !whole && existsSync(timesFile) ? readJson(timesFile) : {}
  for (const { plan, quoi, debut, fin } of good) times[plan] = { quoi, fichier: videoName, debut: +debut.toFixed(2), fin: +fin.toFixed(2) }
  writeJson(timesFile, times)
}

function report(results, file, duration) {
  console.log(`\n[démo] BILAN : ${results.filter((r) => r.ok).length} plan(s) bon(s) sur ${results.length}, en ${Math.round(duration / 1000)} s`)
  for (const r of results) {
    if (!r.ok) {
      console.log(`  ${r.plan}  RATÉ  ${r.raison}\n      image : ${r.image ?? 'aucune'}\n      cliquable : ${(r.boutons ?? []).slice(0, 40).join(' ; ')}`)
      continue
    }
    const smooth = r.fluidite === undefined ? '' : `, fluidité ${r.fluidite}/30${r.fluidite < 25 ? ' (à regarder ; normal si rien ne bouge)' : ''}`
    const slow = r.imagesAppli !== null && r.imagesAppli < 50 ? `, l'appli a ralenti (${r.imagesAppli} images/s)` : ''
    console.log(`  ${r.plan}  bon   ${r.debut.toFixed(1)} → ${r.fin.toFixed(1)} s${smooth}${slow}${r.notes ? `, ${r.notes.join(', ')}` : ''}`)
  }
  if (file && results.some((r) => r.ok)) console.log(`  Vidéo : ${file}`)
}
