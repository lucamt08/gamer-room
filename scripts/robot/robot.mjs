// ROBOT TESTEUR de Gamer Room (voir docs/robot-testeur.md).
//
// Il déroule des scénarios (lancer un jeu, annuler, quitter, bouton Xbox…) avec de FAUX jeux, pendant qu'un
// espion regarde l'écran image par image. À la fin, un rapport dit pour chaque scénario ce qui s'est mal passé :
// bureau aperçu, jeu apparu après une annulation, barre des tâches sortie, flash, hub pas revenu…
//
//   node scripts/robot/robot.mjs preparer          → compile les outils, crée les faux jeux et le profil de test
//   (lancer l'appli : scripts\robot\lancer-appli.cmd, dans l'onglet Terminal)
//   node scripts/robot/robot.mjs tester            → tous les scénarios
//   node scripts/robot/robot.mjs tester annuler    → seulement ceux dont le nom contient « annuler »
//   node scripts/robot/robot.mjs liste             → la liste des scénarios
//
// ⚠️ Toute commande qui touche à l'écran (tester, menus, vrais, installer) exige --accord : Claude demande d'abord
//    l'accord du joueur dans le chat (voir CLAUDE.md), puis l'ajoute. Ex. : node scripts/robot/robot.mjs tester annuler --accord
//   node scripts/robot/robot.mjs menus             → ouvre les fenêtres du hub et vérifie leur taille (menus.mjs)
//   node scripts/robot/robot.mjs vrais "elden ring" [filtres] [--oublier]
//                                                  → les scénarios de vrais-jeux.mjs avec un VRAI jeu de la
//                                                    bibliothèque (appli lancée par « lancer-appli.cmd vrais »)
//   node scripts/robot/robot.mjs installer "brawlhalla" [filtres] [--fois=3]
//                                                  → le bouton « Installer » d'un vrai jeu PAS installé : sa fenêtre
//                                                    dans le panneau, ouverte et fermée plusieurs fois (installer.mjs)
//
// ⚠️ Pendant « tester », le robot prend tout l'écran (et un fond vert couvre le bureau) : ne pas utiliser le PC.

import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROBOT_DIR } from './compiler.mjs'
import { JOURNAL, prepare } from './faux-jeux.mjs'
import { Page, listPages } from './cdp.mjs'
import { analyse, readSpy } from './analyse.mjs'
import { SCENARIOS } from './scenarios.mjs'
import { runMenus } from './menus.mjs'
import { realScenarios } from './vrais-jeux.mjs'
import { installScenarios } from './installer.mjs'

/** Port de débogage de l'interface et port de la prise de test (les mêmes que dans lancer-appli.cmd). */
const CDP_PORT = 9355
const BRIDGE_PORT = 9356

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Interroge la prise de test du processus principal (voir src/main/testBridge.ts). */
async function bridge(path, method = 'GET', body) {
  const response = await fetch(`http://127.0.0.1:${BRIDGE_PORT}${path}`, { method, body: body ? JSON.stringify(body) : undefined })
  return response.json()
}

/** Les faux programmes encore ouverts (leurs noms commencent tous par « Robot »). */
function fakeProcesses() {
  try {
    const out = execFileSync('tasklist', ['/FI', 'IMAGENAME eq Robot*', '/FO', 'CSV', '/NH'], { encoding: 'latin1' })
    return out
      .split('\n')
      .map((line) => line.match(/^"(Robot[^"]+)","(\d+)"/))
      .filter(Boolean)
      .map((match) => ({ name: match[1], pid: Number(match[2]) }))
  } catch {
    return []
  }
}

function killFakeProcesses() {
  // Une seule commande pour tous les faux programmes (avant : une commande par programme, ~0,3 s chacune)
  try {
    execFileSync('taskkill', ['/F', '/FI', 'IMAGENAME eq Robot*'], { stdio: 'ignore' })
  } catch {
    // (aucun faux programme ouvert)
  }
}

/** Le journal des faux jeux, depuis `since` : [{ t, pid, exe, what }]. */
function readJournal(since = 0) {
  if (!existsSync(JOURNAL)) return []
  return readFileSync(JOURNAL, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [t, pid, exe, ...what] = line.trim().split(';')
      return { t: Number(t), pid: Number(pid), exe, what: what.join(';') }
    })
    .filter((entry) => entry.t >= since)
}

/**
 * Un vrai appui sur une touche du clavier (pas une touche « glissée » dans la page) : il passe par Windows, donc par
 * les raccourcis de l'appli, comme pour le joueur. PowerShell met une demi-seconde à démarrer : on le garde ouvert.
 */
let keyboard = null
function pressRealKey(virtualKey) {
  if (!keyboard) {
    const script =
      'Add-Type -Namespace W -Name K -MemberDefinition \'[DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, System.UIntPtr e);\'; ' +
      'while (($l = [Console]::In.ReadLine()) -ne $null) { $k = [byte]$l; [W.K]::keybd_event($k, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 40; [W.K]::keybd_event($k, 0, 2, [UIntPtr]::Zero) }'
    keyboard = spawn('powershell', ['-NoProfile', '-Command', script], { stdio: ['pipe', 'ignore', 'ignore'] })
  }
  keyboard.stdin.write(`${virtualKey}\n`)
}

/** Ferme Steam proprement (sa propre commande « -shutdown ») et attend qu'il soit vraiment fermé. */
async function closeSteam(steamExe) {
  const running = () => execFileSync('tasklist', ['/FI', 'IMAGENAME eq steam.exe', '/NH'], { encoding: 'latin1' }).toLowerCase().includes('steam.exe')
  if (!running()) return
  console.log('    (Steam fermé avant le scénario)')
  spawn(steamExe, ['-shutdown'], { stdio: 'ignore', detached: true }).unref()
  for (let i = 0; i < 40 && running(); i++) await sleep(500)
  await sleep(1_500)
}

/** Tout ce dont un scénario a besoin pour piloter l'appli et noter ce qu'il attend. */
class Robot {
  constructor(folder) {
    this.folder = folder
    this.pages = new Map()
    this.marks = []
    this.failures = []
    this.warnings = []
    this.startedAt = Date.now()
    this.checks = []
  }

  /** Note une étape du scénario (elle apparaît dans le rapport, avec son heure). */
  step(label) {
    this.marks.push({ t: Date.now(), label })
    console.log(`    · ${label}`)
  }

  /** Une attente non remplie : le scénario est en échec. */
  fail(text) {
    this.failures.push(text)
    console.log(`    ✗ ${text}`)
  }

  warn(text) {
    this.warnings.push(text)
  }

  expect(ok, text) {
    if (!ok) this.fail(text)
    return ok
  }

  sleep(ms) {
    return sleep(ms)
  }

  state() {
    return bridge('/etat')
  }

  /** Attend que l'état de l'appli remplisse `test` ; échec du scénario si ça n'arrive pas à temps. */
  async until(label, test, timeout = 20_000) {
    const start = Date.now()
    let state
    while (Date.now() - start < timeout) {
      state = await this.state()
      if (test(state)) return state
      await sleep(100)
    }
    this.fail(`${label} : toujours pas après ${timeout / 1000} s (état : ${JSON.stringify(state)})`)
    return null
  }

  /** Le hub est revenu : visible, avec la main, plus de lancement, rideau levé, menu fermé. */
  untilHubBack(timeout = 25_000) {
    return this.until(
      'Retour au hub',
      (s) => !s.lancement && s.hub?.visible && s.hub.aLaMain && !s.rideau.visible && !s.menuEnJeu,
      timeout
    )
  }

  /** Une page de l'appli : 'hub', 'curtain' (le rideau) ou 'overlay' (le menu en jeu). */
  async page(name) {
    const known = this.pages.get(name)
    if (known && known.socket.readyState === 1) return known
    const hash = name === 'hub' ? '' : `#${name}`
    const targets = await listPages(CDP_PORT)
    const target = targets.find((t) => (hash ? t.url.endsWith(hash) : !t.url.includes('#')))
    if (!target) throw new Error(`Page « ${name} » introuvable (l'appli tourne-t-elle avec lancer-appli.cmd ?)`)
    const page = await new Page(target).open()
    this.pages.set(name, page)
    return page
  }

  /** Lance le VRAI jeu du scénario, comme le bouton « Jouer » (sans attendre la suite). */
  async launchReal() {
    const hub = await this.page('hub')
    this.step(`Lancer « ${this.game.name} »`)
    await hub.eval(`void window.api.launchGame(${JSON.stringify(this.game.id)}).catch((e) => { window.__robotLaunchError = String(e) })`)
  }

  /** Les programmes du vrai jeu qui tournent : [{ pid, nom, chemin, demarre }] (voir testBridge.ts). */
  gameProcesses() {
    return bridge(`/programmes/${encodeURIComponent(this.game.id)}`)
  }

  /** Attend qu'il n'y ait plus aucun programme du vrai jeu ; renvoie ceux qui restent. */
  async untilNoGameProcess(timeout = 45_000) {
    const start = Date.now()
    let left = await this.gameProcesses()
    while (left.length && Date.now() - start < timeout) {
      await sleep(300)
      left = await this.gameProcesses()
    }
    return left
  }

  /** Ménage : ferme les programmes du vrai jeu restés ouverts, seulement ceux que CE scénario a fait démarrer. */
  async closeLeftovers() {
    for (const p of await this.gameProcesses()) {
      if (p.demarre === null || p.demarre < this.startedAt - 5_000) continue
      try {
        execFileSync('taskkill', ['/PID', String(p.pid), '/F'], { stdio: 'ignore' })
        console.log(`    (ménage : ${p.nom} fermé)`)
      } catch {
        // (déjà fermé)
      }
    }
  }

  /** Le bouton « Installer » du vrai jeu du scénario (sans attendre la suite). */
  async install(label = 'Installer') {
    const hub = await this.page('hub')
    this.step(label)
    await hub.eval(`void window.api.installGame(${JSON.stringify(this.game.id)}).catch((e) => { window.__robotInstallError = String(e) })`)
  }

  /**
   * Ouvre le panneau du HUB sur un faux launcher (prise de test), comme le menu « Musique » ouvre une appli.
   * `reste` : la fenêtre fermée, le panneau attend la suivante (comme pour une installation).
   */
  async openPanel(titre, exe, args, reste = false) {
    this.step(`Panneau du hub : ${titre}`)
    await bridge('/panneau', 'POST', { titre, exe, args, reste })
  }

  /**
   * Le clavier virtuel de la manette dans le panneau (le robot n'a pas de manette : la prise de test fait comme
   * si on avait appuyé). `order` : { ouvrir: true }, { touche: 'a' } ou { fermer: true }. Renvoie true si c'est fait.
   */
  async keyboard(order) {
    return (await bridge('/clavier', 'POST', order)).ok === true
  }

  /**
   * Prépare « Mes mails » pour un essai : `url` = la messagerie réglée ('' = pas encore choisie) ; `exe` + `args` =
   * le programme que Gamer Room ouvrira À LA PLACE du vrai navigateur (jamais la vraie boîte mail du joueur).
   * Renvoie la messagerie réglée.
   */
  async mails(order) {
    return (await bridge('/mails', 'POST', order)).messagerie
  }

  /** Tape un texte touche par touche sur le clavier virtuel du panneau (comme A sur chaque touche). */
  async typeOnKeyboard(text) {
    for (const key of text) {
      if (!(await this.keyboard({ touche: key }))) return this.fail(`Clavier virtuel : pas de touche « ${key} »`)
      await sleep(120)
    }
  }

  /** Un vrai appui sur Échap (clavier de Windows), comme le joueur. */
  escape(label = 'Échap') {
    this.step(label)
    pressRealKey(0x1b)
  }

  /** Ménage : ferme le panneau par la commande de l'appli, s'il est resté ouvert. */
  async closePanel() {
    if (!(await this.state()).panneau?.hub) return
    const hub = await this.page('hub')
    await hub.eval('window.api.closeLauncherPanel()')
    this.step('(ménage : panneau fermé par la commande)')
    await sleep(1_500)
  }

  /** Le jeu redevient « jamais lancé » : vrai .exe oublié, launcher de l'éditeur plus sauté. */
  async forget() {
    await bridge(`/oublier/${encodeURIComponent(this.game.id)}`, 'POST')
    this.step('Chemin direct du jeu oublié (comme un premier lancement)')
  }

  /** Photo de tout l'écran, rangée dans le dossier du scénario (pour voir une fenêtre d'un autre programme). */
  photo(name) {
    const file = join(this.folder, `${name}.jpg`)
    const script =
      'Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b = [System.Windows.Forms.SystemInformation]::VirtualScreen; ' +
      '$i = New-Object System.Drawing.Bitmap $b.Width, $b.Height; $g = [System.Drawing.Graphics]::FromImage($i); ' +
      `$g.CopyFromScreen($b.Left, $b.Top, 0, 0, $i.Size); $i.Save('${file.replace(/'/g, "''")}', [System.Drawing.Imaging.ImageFormat]::Jpeg)`
    try {
      execFileSync('powershell', ['-NoProfile', '-Command', script], { stdio: 'ignore' })
      this.step(`Photo : ${name}.jpg`)
    } catch {
      this.step(`Photo ${name} impossible`)
    }
    return file
  }

  /** Un vrai clic de souris à cet endroit de l'écran (pour un bouton d'un autre programme, ex. « Jouer » d'un launcher). */
  clickScreen(x, y) {
    const script =
      'Add-Type -Namespace W -Name M -MemberDefinition \'[DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y); ' +
      '[DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, System.UIntPtr e);\'; ' +
      `[W.M]::SetCursorPos(${Math.round(x)}, ${Math.round(y)}); Start-Sleep -Milliseconds 250; [W.M]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 60; [W.M]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero)`
    this.step(`Clic de souris en ${Math.round(x)}, ${Math.round(y)}`)
    execFileSync('powershell', ['-NoProfile', '-Command', script], { stdio: 'ignore' })
  }

  /** La couleur d'un point de l'écran : [rouge, vert, bleu]. */
  pixelAt(x, y) {
    const script =
      'Add-Type -AssemblyName System.Drawing; $b = New-Object System.Drawing.Bitmap 1,1; $g = [System.Drawing.Graphics]::FromImage($b); ' +
      `$g.CopyFromScreen(${Math.round(x)}, ${Math.round(y)}, 0, 0, $b.Size); $c = $b.GetPixel(0,0); "$($c.R),$($c.G),$($c.B)"`
    return execFileSync('powershell', ['-NoProfile', '-Command', script], { encoding: 'utf8' }).trim().split(',').map(Number)
  }

  /** Lance un faux jeu, comme le bouton « Jouer » (sans attendre la suite). */
  async launch(id) {
    const hub = await this.page('hub')
    this.step(`Lancer « ${id} »`)
    this.launchedAt = Date.now()
    await hub.eval(`void window.api.launchGame('robot-${id}').catch((e) => { window.__robotLaunchError = String(e) })`)
  }

  /**
   * Attend que `ms` se soient écoulées depuis le LANCEMENT (et non depuis maintenant) : pour laisser au faux jeu le temps
   * d'ouvrir sa fenêtre s'il le voulait, sans compter deux fois le temps déjà passé (annulation, retour du hub).
   */
  async sleepSinceLaunch(ms) {
    await sleep(Math.max(0, (this.launchedAt ?? Date.now()) + ms - Date.now()))
  }

  /** « Annuler » de l'écran de chargement : clic sur le bouton s'il est là, sinon la même commande directement. */
  async cancel() {
    const curtain = await this.page('curtain')
    const find = `[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Annuler')`
    // La fenêtre d'un launcher est montrée dans le panneau : le bouton « Annuler » est dessous, hors d'atteinte. Comme
    // le joueur, le robot ferme d'abord le panneau (Échap / B), en insistant : juste après son ouverture, le panneau
    // ignore la touche un instant. (Avant, le robot cliquait « à travers » le panneau et croyait avoir annulé.)
    if ((await this.state()).panneau?.rideau) {
      this.step('Échap : ferme le panneau du launcher')
      for (let i = 0; i < 12 && (await this.state()).panneau?.rideau; i++) {
        await curtain.key('Escape')
        await sleep(300)
      }
      this.expect(!(await this.state()).panneau?.rideau, 'Le panneau du launcher ne se ferme pas avec Échap')
    }
    const clicked = await curtain.click(find)
    if (!clicked) await curtain.eval('window.api.killGame()')
    this.step(clicked ? 'Clic sur « Annuler »' : 'Annuler (bouton absent : commande directe)')
  }

  /** Raccourci « fermer le jeu » (Ctrl+Alt+F4) : la même commande que le raccourci global. */
  async kill() {
    const hub = await this.page('hub')
    this.step('Fermeture forcée (comme Ctrl+Alt+F4)')
    await hub.eval('window.api.killGame()')
  }

  async shortPress() {
    this.step('Bouton Xbox / PS : appui court')
    await bridge('/bouton-court', 'POST')
  }

  async longPress() {
    this.step('Bouton Xbox / PS : appui long')
    await bridge('/bouton-long', 'POST')
  }

  /** Un choix du menu en jeu : 'resume', 'fullscreen' ou 'quit'. */
  async overlayChoice(action) {
    // Comme un joueur : il choisit une fois le menu à l'écran. Un choix fait dans ses premiers instants est
    // ignoré, exprès (CHOICE_GRACE de gameOverlay.ts), et la fenêtre existe avant d'être dessinée.
    await this.until('Menu en jeu prêt', (s) => s.menuPret, 8_000)
    const overlay = await this.page('overlay')
    this.step(`Menu en jeu : ${action}`)
    await overlay.eval(`window.api.overlayAction('${action}')`)
  }

  async resume() {
    const hub = await this.page('hub')
    this.step('« Reprendre le jeu »')
    await hub.eval('window.api.resumeGame()')
  }

  /** Appuie sur Entrée dans la fenêtre qui a la main (pour répondre à une boîte de dialogue de Windows). */
  pressEnterOnForeground() {
    this.step('Entrée dans la fenêtre qui a la main')
    execFileSync('powershell', ['-NoProfile', '-Command', "(New-Object -ComObject WScript.Shell).SendKeys('{ENTER}')"], { stdio: 'ignore' })
  }

  /** Ce que les faux jeux ont noté depuis le début du scénario. */
  journal() {
    return readJournal(this.startedAt)
  }

  /** Attend qu'un faux jeu note quelque chose (ex. /fenetre-visible/). */
  async untilJournal(pattern, timeout = 20_000) {
    const start = Date.now()
    while (Date.now() - start < timeout) {
      const entry = this.journal().find((e) => pattern.test(e.what))
      if (entry) return entry
      await sleep(100)
    }
    this.fail(`Le faux jeu n'a jamais noté ${pattern} en ${timeout / 1000} s`)
    return null
  }

  fakeProcesses() {
    return fakeProcesses()
  }

  /** Cette étape a-t-elle été notée ? */
  has(label) {
    return this.marks.some((mark) => mark.label.includes(label))
  }

  /** Heure d'une étape notée avec step() (la dernière qui contient ce texte). */
  timeOf(label) {
    return this.marks.findLast((mark) => mark.label.includes(label))?.t ?? this.startedAt
  }

  /**
   * Vérification faite APRÈS le scénario, sur ce que l'espion a vu. `check(vu, robot)` reçoit une fonction :
   * vu({ from, to, after }) → l'analyse entre deux étapes (voir analyse.mjs).
   */
  afterwards(check) {
    this.checks.push(check)
  }
}

/** Démarre l'espion pour un scénario ; renvoie la fonction qui l'arrête et rend ses images. */
function startSpy(tools, folder) {
  const output = join(folder, 'espion.jsonl')
  const child = spawn(tools.spy, ['--sortie', output, '--images', join(folder, 'images')], { stdio: 'ignore' })
  return async () => {
    writeFileSync(`${output}.stop`, '')
    await new Promise((resolve) => {
      child.once('exit', resolve)
      setTimeout(resolve, 3_000)
    })
    return readSpy(output)
  }
}

const seconds = (ms) => `${(ms / 1000).toFixed(2)} s`

/** Déroule un scénario et renvoie son résultat. */
async function runScenario(scenario, tools, reportDir) {
  const folder = join(reportDir, scenario.name)
  mkdirSync(folder, { recursive: true })
  const robot = new Robot(folder)
  robot.game = scenario.game ?? null // (scénario avec un VRAI jeu : { id, name }, voir vrais-jeux.mjs)
  console.log(`\n▶ ${scenario.name} — ${scenario.title}`)

  // État de départ : hub seul à l'écran, aucun faux jeu ouvert
  killFakeProcesses()
  const ready = await robot.untilHubBack(15_000)
  if (!ready) {
    return { name: scenario.name, title: scenario.title, failures: ['État de départ incorrect : scénario non déroulé'], warnings: [], marks: [] }
  }
  robot.failures = []
  if (robot.game) {
    const running = await robot.gameProcesses()
    if (running.length) {
      const names = running.map((p) => p.nom).join(', ')
      return { name: scenario.name, title: scenario.title, failures: [`« ${robot.game.name} » tourne déjà (${names}) : scénario non déroulé`], warnings: [], marks: [] }
    }
    if (scenario.forget) await robot.forget()
    if (scenario.closeStore) await closeSteam(scenario.closeStore)
  }
  const stopSpy = startSpy(tools, folder)
  await sleep(400)
  robot.startedAt = Date.now()
  robot.step('Début')

  // L'état de l'appli, noté à chaque changement (pour comprendre après coup)
  let lastState = ''
  const statePoller = setInterval(async () => {
    try {
      const s = await bridge('/etat')
      const text = `lancement=${s.lancement} enJeu=${s.enJeu} hub=${s.hub?.visible ? (s.hub.aLaMain ? 'devant' : 'visible') : 'caché'} rideau=${s.rideau.visible ? (s.rideau.couvre ? 'couvre' : 'fond') : 'caché'}${s.menuEnJeu ? ' menu' : ''}${s.panneau.hub || s.panneau.rideau ? (s.panneau.montree ? ' panneau(fenêtre montrée)' : ' panneau') : ''}`
      if (text !== lastState) robot.marks.push({ t: Date.now(), label: `[état] ${text}`, quiet: true })
      lastState = text
    } catch {
      // (appli occupée ou fermée : la vérification finale le dira)
    }
  }, 150)

  try {
    await scenario.run(robot)
    robot.step('Fin du scénario')
    // Règles communes de fin : le hub est revenu et plus aucun faux jeu ne tourne
    if (!scenario.endsElsewhere) {
      await robot.untilHubBack(robot.game ? 75_000 : 25_000) // (un vrai jeu met plus longtemps à se fermer)
      await sleep(1_500)
      // (un faux magasin reste ouvert après la partie, comme Steam : `mayRemain`)
      const left = robot.game
        ? (await robot.untilNoGameProcess()).map((p) => ({ name: p.nom }))
        : fakeProcesses().filter((p) => !scenario.mayRemain?.test(p.name))
      robot.expect(left.length === 0, `Programmes du jeu encore ouverts à la fin : ${left.map((p) => p.name).join(', ')}`)
    }
  } catch (error) {
    robot.fail(`Erreur du robot : ${error.message}`)
  }
  clearInterval(statePoller)
  await sleep(600)
  const frames = await stopSpy()
  killFakeProcesses()
  if (robot.game) await robot.closeLeftovers().catch(() => {})

  // Ce que l'espion a vu entre deux étapes : vu({ from: 'étape', to: 'étape', after: ms en plus après `from` })
  const seen = ({ from, to, after = 0 } = {}) =>
    analyse(frames, (from ? robot.timeOf(from) : robot.startedAt) + after, to ? robot.timeOf(to) : Infinity)
  const all = seen()
  // Règles communes : jamais le bureau, jamais la barre des tâches (sauf scénario qui le prévoit)
  if (!scenario.desktopAllowed) {
    for (const e of all.bureau) {
      robot.fail(`Bureau visible pendant ${seconds(e.duration)} (${e.images} image(s), jusqu'à ${(e.max * 100).toFixed(1)} % de l'écran), ${seconds(e.start - robot.startedAt)} après le début${e.photos.length ? ` — photo ${e.photos[0]}` : ''}`)
    }
    for (const e of all.barre) robot.fail(`Barre des tâches sortie pendant ${seconds(e.duration)}, ${seconds(e.start - robot.startedAt)} après le début`)
  }
  for (const flash of all.flashs) robot.warn(`Saut de lumière (${flash.jump > 0 ? '+' : ''}${flash.jump}) pendant ${flash.duration} ms, ${seconds(flash.t - robot.startedAt)} après le début`)
  if (all.gaps > 5) robot.warn(`L'espion a pris du retard ${all.gaps} fois (images manquées)`)
  for (const check of robot.checks) {
    try {
      check(seen, robot)
    } catch (error) {
      robot.fail(`Vérification impossible : ${error.message}`)
    }
  }
  // Erreurs écrites par l'interface pendant le scénario
  for (const [name, page] of robot.pages) {
    for (const error of page.consoleErrors) robot.fail(`Erreur dans la page « ${name} » : ${String(error.text).slice(0, 300)}`)
    page.close()
  }

  const result = {
    name: scenario.name,
    title: scenario.title,
    failures: robot.failures,
    warnings: robot.warnings,
    marks: robot.marks.map((mark) => ({ ...mark, at: mark.t - robot.startedAt })),
    seen: { jeu: all.jeu, launcher: all.launcher, accueil: all.accueil, bureau: all.bureau, barre: all.barre, main: all.main, images: all.images },
    journal: robot.journal()
  }
  console.log(result.failures.length ? `  ❌ ${result.failures.length} problème(s)` : '  ✅ rien à signaler')
  return result
}

/** Écrit le rapport lisible (rapport.md) et les résultats complets (resultats.json). */
function writeReport(reportDir, results) {
  const lines = ['# Rapport du robot testeur', '', `${results.filter((r) => !r.failures.length).length} scénario(s) sans problème sur ${results.length}.`, '']
  for (const r of results) {
    lines.push(`## ${r.failures.length ? '❌' : '✅'} ${r.name} — ${r.title}`, '')
    for (const failure of r.failures) lines.push(`- **Problème** : ${failure}`)
    for (const warning of r.warnings) lines.push(`- À regarder : ${warning}`)
    if (r.marks?.length) {
      lines.push('', '| Moment | Ce qui se passe |', '| --- | --- |')
      const events = [
        ...r.marks.map((mark) => ({ at: mark.at, text: mark.label })),
        ...(r.journal ?? []).map((entry) => ({ at: entry.t - (r.marks[0].t - r.marks[0].at), text: `[${entry.exe}] ${entry.what.split(' ')[0]}` })),
        ...(r.seen?.jeu ?? []).map((e) => ({ at: e.start - (r.marks[0].t - r.marks[0].at), text: `[écran] jeu visible pendant ${seconds(e.duration)}` })),
        ...(r.seen?.launcher ?? []).map((e) => ({ at: e.start - (r.marks[0].t - r.marks[0].at), text: `[écran] launcher visible pendant ${seconds(e.duration)}` })),
        ...(r.seen?.main ?? []).map((e) => ({ at: e.t - (r.marks[0].t - r.marks[0].at), text: `[main] ${e.exe} « ${e.titre} »` }))
      ].sort((a, b) => a.at - b.at)
      for (const event of events) lines.push(`| ${seconds(event.at)} | ${event.text} |`)
    }
    lines.push('')
  }
  writeFileSync(join(reportDir, 'rapport.md'), lines.join('\n'))
  writeFileSync(join(reportDir, 'resultats.json'), JSON.stringify(results, null, 2))
}

async function main() {
  const accord = process.argv.includes('--accord')
  const [command = 'tester', ...filters] = process.argv.slice(2).filter((a) => a !== '--accord')
  if (command === 'liste') {
    for (const scenario of SCENARIOS) console.log(`${scenario.name.padEnd(34)} ${scenario.title}`)
    return
  }
  if (command !== 'preparer' && !accord) {
    // Le robot prend tout l'écran et dure longtemps : Claude doit d'abord demander l'accord du joueur dans le chat
    // (règle de CLAUDE.md), puis relancer avec --accord.
    console.error("[robot] Accord du joueur nécessaire : le robot prend tout l'écran. Le demander dans le chat, puis ajouter --accord à la commande.")
    process.exit(3)
  }
  const tools = prepare()
  if (command === 'preparer') {
    console.log(`[robot] Faux jeux et profil de test prêts dans ${ROBOT_DIR}`)
    console.log("[robot] Lancer l'appli : scripts\\robot\\lancer-appli.cmd (onglet Terminal), puis « node scripts/robot/robot.mjs tester »")
    return
  }

  // (Un scénario « onlyWhenAsked » touche à un vrai programme du joueur, son navigateur : seulement s'il est demandé par son nom)
  let wanted = SCENARIOS.filter((s) => (filters.length === 0 ? !s.onlyWhenAsked : filters.some((f) => s.name.includes(f))))
  if (command === 'installer') {
    // Un VRAI jeu pas installé : node robot.mjs installer "brawlhalla" [filtres] [--fois=3]
    const [search = '', ...rest] = filters
    const names = rest.filter((f) => !f.startsWith('--'))
    const page = await new Page((await listPages(CDP_PORT)).find((t) => !t.url.includes('#'))).open()
    const games = (await page.eval('window.api.getGames()')).filter((g) => g.installed === false)
    page.close()
    const wantedName = search.toLowerCase()
    const game = games.find((g) => g.name.toLowerCase() === wantedName) ?? games.find((g) => g.name.toLowerCase().includes(wantedName))
    if (!search || !game) {
      console.error(`[robot] Jeu pas installé « ${search} » introuvable dans la bibliothèque.`)
      process.exit(2)
    }
    console.log(`[robot] Jeu pas installé : « ${game.name} » (${game.source ?? game.launchKind})`)
    const times = Number(rest.find((f) => f.startsWith('--fois='))?.slice(7)) || 3
    const at = rest.find((f) => f.startsWith('--annuler='))?.slice(10).split(',').map(Number)
    const maxClicks = Number(rest.find((f) => f.startsWith('--clics='))?.slice(8) ?? 1)
    wanted = installScenarios(game, { times, cancelAt: at?.length === 2 ? { x: at[0], y: at[1] } : null, maxClicks }).filter((s) => (names.length === 0 ? !s.onRequest : names.some((f) => s.name.includes(f))))
  }
  if (command === 'vrais') {
    // Un VRAI jeu de la bibliothèque du joueur, trouvé à son nom : node robot.mjs vrais "elden ring" [filtres] [--oublier]
    const [search = '', ...rest] = filters
    const names = rest.filter((f) => !f.startsWith('--'))
    const page = await new Page((await listPages(CDP_PORT)).find((t) => !t.url.includes('#'))).open()
    const games = await page.eval('window.api.getGames()')
    page.close()
    const installed = games.filter((g) => g.installed !== false)
    const game = installed.find((g) => g.name.toLowerCase() === search.toLowerCase()) ?? installed.find((g) => g.name.toLowerCase().includes(search.toLowerCase()))
    if (!search || !game) {
      console.error(`[robot] Jeu « ${search} » introuvable dans la bibliothèque. Jeux : ${games.map((g) => g.name).join(', ')}`)
      process.exit(2)
    }
    console.log(`[robot] Vrai jeu : « ${game.name} » (${game.launchKind}${game.realExePath ? ', vrai .exe appris' : ''}${game.skipLauncher ? ', launcher sauté' : ''})`)
    const at = rest.find((f) => f.startsWith('--jouer='))?.slice(8).split(',').map(Number)
    wanted = realScenarios(game, { forget: rest.includes('--oublier'), storeClosed: rest.includes('--magasin-ferme'), play: at?.length === 2 ? { x: at[0], y: at[1] } : null }).filter((s) => (names.length === 0 ? !s.onRequest : names.some((f) => s.name.includes(f))))
  }
  try {
    await bridge('/etat')
  } catch {
    console.error("[robot] L'appli ne répond pas : la lancer d'abord avec scripts\\robot\\lancer-appli.cmd (onglet Terminal).")
    process.exit(2)
  }
  if (command === 'menus') {
    await bridge('/hub-devant', 'POST')
    await sleep(800)
    process.exit((await runMenus(CDP_PORT, filters)) ? 1 : 0)
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  const reportDir = join(ROBOT_DIR, 'rapports', stamp)
  mkdirSync(reportDir, { recursive: true })
  writeFileSync(JOURNAL, '')

  // Fond témoin : vert, tout l'écran, derrière Gamer Room (voir FauxJeu.cs). Tout vert aperçu = « bureau visible ».
  const witness = spawn(tools.fakeGame, ['--temoin', '--journal', JOURNAL], { stdio: 'ignore', detached: true })
  await sleep(800)
  await bridge('/hub-devant', 'POST')
  await sleep(800)
  // Le hub doit couvrir tout l'écran (comme sur une console) : sinon le fond témoin se voit autour de lui
  let wasWindowed = false
  if (!(await bridge('/etat')).hub?.pleinEcran) {
    const hub = await new Page((await listPages(CDP_PORT)).find((t) => !t.url.includes('#'))).open()
    await hub.eval('window.api.toggleFullscreen()')
    hub.close()
    console.log('[robot] Hub passé en plein écran (remis en fenêtre à la fin)')
    wasWindowed = true
    await sleep(1_500)
  }

  const results = []
  try {
    for (const scenario of wanted) {
      results.push(await runScenario(scenario, tools, reportDir))
      writeReport(reportDir, results)
    }
  } finally {
    witness.kill()
    killFakeProcesses()
    keyboard?.kill()
    if (wasWindowed) {
      try {
        const hub = await new Page((await listPages(CDP_PORT)).find((t) => !t.url.includes('#'))).open()
        if ((await bridge('/etat')).hub?.pleinEcran) await hub.eval('window.api.toggleFullscreen()')
        hub.close()
      } catch {
        // (appli fermée entre-temps)
      }
    }
  }
  const bad = results.filter((r) => r.failures.length)
  console.log(`\n[robot] ${results.length - bad.length} / ${results.length} scénario(s) sans problème. Rapport : ${join(reportDir, 'rapport.md')}`)
  process.exit(bad.length ? 1 : 0)
}

main().catch((error) => {
  console.error('[robot] Erreur :', error)
  process.exit(2)
})
