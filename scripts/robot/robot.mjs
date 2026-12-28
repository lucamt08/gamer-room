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
//     --animation=line      toute la série avec cette animation de lancement (Paramètres → Apparence ; les noms sont dans
//                           src/shared/launchAnimations.ts), puis celle d'avant est remise
//     --avant-lancement     lancer chaque jeu comme un joueur : Entrée sur le carrousel, puis Entrée sur « Jouer »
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
//   node scripts/robot/robot.mjs tournee liste     → la TOURNÉE des vrais jeux : quelques jeux de chaque magasin,
//   node scripts/robot/robot.mjs tournee --accord     magasin fermé avant chaque essai (tournee.mjs). « liste » dit
//                                                    les jeux choisis et la durée, sans rien toucher (pas d'accord)
//   node scripts/robot/robot.mjs tournee --reprendre [--refaire] --accord
//                                                  → reprend une tournée arrêtée, là où elle en était (même rapport) ;
//                                                    --refaire : aussi les essais qui avaient un problème
//
// Gamer Room qui se fige pendant un essai : le robot cherche pourquoi, puis continue ou rend le PC (blocage.mjs).
//
// ⚠️ Pendant « tester », le robot prend tout l'écran (et un fond vert couvre le bureau) : ne pas utiliser le PC.

import { execFile, execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROBOT_DIR } from './compiler.mjs'
import { FAKE_GAMES, JOURNAL, prepare } from './faux-jeux.mjs'
import { Page, listPages } from './cdp.mjs'
import { analyse, readSpy } from './analyse.mjs'
import { SCENARIOS } from './scenarios.mjs'
import { runMenus } from './menus.mjs'
import { realScenarios } from './vrais-jeux.mjs'
import { installScenarios } from './installer.mjs'
import { describePlan, parseTourOptions, planTour, remainingScenarios, setAside, tourScenarios, whyAside } from './tournee.mjs'
import { runningStores } from './magasins.mjs'
import { FreezeWatch, freePc, guardEvents, guardStop } from './blocage.mjs'
import { closeGame, describeClosing, isAlive } from './fermeture.mjs'

/** Port de débogage de l'interface et port de la prise de test (les mêmes que dans lancer-appli.cmd). */
const CDP_PORT = Number(process.env.GAMER_ROOM_CDP_PORT) || 9355 // (tournée autonome : une autre à chaque relance)
const BRIDGE_PORT = 9356

/** Options de « tester » : voir l'en-tête. */
const ANIMATION = process.argv.find((a) => a.startsWith('--animation='))?.slice(12)
const LIKE_PLAYER = process.argv.includes('--avant-lancement')

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Où en est la tournée (pour « --reprendre ») : { reportDir, args, ids, startedAt, tries, places }. `places` : où sont
 * les jeux déjà essayés, pour que la tournée autonome ferme ceux qui traînent si le robot lui-même est arrêté.
 */
const TOUR_FILE = join(ROBOT_DIR, 'tournee.json')
/** Codes de sortie lus par la tournée autonome (autonome.mjs, qui importe tout : recopiés ici pour ne pas la lancer) */
const EXIT_BROKEN = 4
const EXIT_ENOUGH = 5
const STOP_REASONS = {
  closed: "Gamer Room s'est fermé",
  frozen: 'Gamer Room est resté figé',
  stuck: 'un essai était coincé',
  'left-open': "un jeu refuse de se fermer, Gamer Room l'attend toujours",
  'bad-start': "Gamer Room n'était pas revenu au hub",
  broken: 'le robot a eu une erreur',
  player: 'arrêt d’urgence du joueur',
  locked: 'session Windows verrouillée'
}
/** Une demande à la prise de test qui n'a pas de réponse après ce temps est abandonnée (enregistrer un clip est la plus longue). */
const BRIDGE_TIMEOUT_MS = 30_000

/** Interroge la prise de test du processus principal (voir src/main/testBridge.ts). */
async function bridge(path, method = 'GET', body) {
  const response = await fetch(`http://127.0.0.1:${BRIDGE_PORT}${path}`, {
    method,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(BRIDGE_TIMEOUT_MS)
  })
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

/** La page du hub, pour une commande hors d'un scénario. */
const openHubPage = async () => new Page((await listPages(CDP_PORT)).find((t) => !t.url.includes('#'))).open()

/**
 * Choisit l'animation de lancement (« --animation=… »), et rend celle d'avant. Le hub relit ses réglages comme à l'ouverture :
 * sa page est rechargée.
 */
async function chooseAnimation(id) {
  const source = readFileSync(join(ROBOT_DIR, '..', 'src', 'shared', 'launchAnimations.ts'), 'utf8')
  const known = source.match(/LAUNCH_ANIMATIONS = \[(.*?)\]/)?.[1].match(/\w+/g) ?? []
  if (!known.includes(id)) throw new Error(`Animation de lancement « ${id} » inconnue (${known.join(', ')})`)
  const hub = await openHubPage()
  const before = await hub.eval('window.api.getSettings().then((s) => s.launchAnimation)')
  if (before !== id) {
    await hub.eval(`window.api.saveSettings({ launchAnimation: '${id}' }).then(() => { window.__beforeReload = true; location.reload() })`)
    const ready = `!window.__beforeReload && document.documentElement.classList.contains('dav-la-${id}') && !!document.querySelector('.details-title')`
    for (let i = 0; i < 60 && !(await hub.eval(ready).catch(() => false)); i++) await sleep(250)
    await sleep(2_000) // (les boîtes du carrousel, le fond, et le rideau refait pour cette animation)
  }
  hub.close()
  console.log(`[robot] Animation de lancement : ${id}${before === id ? '' : ` (avant : ${before})`}`)
  return before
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
    /** Ce qu'on a VU (pas un problème) : repris dans le résumé du rapport (voir note) */
    this.notes = []
    /** Les fenêtres que le joueur a vues dans le panneau, dans l'ordre : { t, fin, hwnd, titre, taille, hote, photo } */
    this.panelSeen = []
    /** Les fenêtres des launchers pendant le scénario (montrées ou cachées), par numéro : voir trackWindows */
    this.storeWindows = new Map()
  }

  /**
   * Photo de ce que le joueur voit VRAIMENT dans le panneau : avec son masque (la bande du haut, et ce qu'il cache),
   * absent des photos normales.
   */
  async photoWithMask(name) {
    await bridge('/masque/photo', 'POST').catch(() => {})
    await this.sleep(300)
    this.photo(name)
    await this.sleep(500)
    await bridge('/masque/fini', 'POST').catch(() => {})
  }

  /** Note ce qu'on a vu (un fait, pas forcément un problème) : dans le résumé du rapport. */
  note(text) {
    this.notes.push(text)
    this.step(`(vu) ${text}`)
  }

  /**
   * Suit le panneau des fenêtres à chaque lecture de l'état (toutes les 150 ms) : quelle fenêtre le JOUEUR voit
   * (la vitrine née, avec la fenêtre ou sa photo dedans), et à chaque nouvelle fenêtre (ou nouvelle taille), une
   * photo de l'écran. C'est ce qui dit « plusieurs fenêtres de tailles différentes à la suite ».
   */
  trackPanel(s) {
    const p = s.panneau && (s.panneau.hub || s.panneau.rideau) ? s.panneau : null
    const visible = p && p.vitrine && p.hwnd && (p.montree || p.photo) ? p : null
    // (`partie` : la seule partie de la fenêtre que le joueur voit, ex. la boîte « Installer » d'Epic)
    const place = visible?.partie ?? visible?.place
    const size = place ? [place[2] - place[0], place[3] - place[1]] : null
    const key = visible ? `${visible.hwnd}|${size ? size.join('x') : '?'}` : null
    const last = this.panelSeen.at(-1)
    const open = last && !last.fin ? last : null
    if (key === (open?.key ?? null)) return
    const t = Date.now()
    if (open) open.fin = t
    if (!visible) return
    const name = `panneau-${this.panelSeen.length + 1}`
    this.panelSeen.push({ t, key, hwnd: visible.hwnd, titre: visible.fenetre ?? '?', taille: size, hote: visible.hote, photo: name })
    this.step(`[panneau] le joueur voit « ${visible.fenetre ?? '?'} » ${size ? size.join(' × ') : ''} (${visible.hote === 'hub' ? 'hub' : 'écran de chargement'})`)
    this.photoSoon(name, 700) // (le temps qu'elle finisse d'apparaître)
  }

  /** Note les fenêtres des launchers (prise de test, /fenetres) : quand chacune est là, sa taille, si elle se voit. */
  trackWindows(list, elapsed) {
    const t = Date.now()
    for (const w of list) {
      const size = w.taille
      const known = this.storeWindows.get(w.hwnd)
      if (!known) {
        this.storeWindows.set(w.hwnd, { hwnd: w.hwnd, exe: w.exe, titre: w.titre, tailles: [size], from: t, to: t, devantMs: 0, jeu: w.jeu })
        continue
      }
      known.to = t
      if (w.titre) known.titre = w.titre
      if (!known.tailles.some((x) => x[0] === size[0] && x[1] === size[1])) known.tailles.push(size)
      if (w.devant) known.devantMs += elapsed
    }
  }

  /** Photo de tout l'écran SANS bloquer le robot (le suivi de l'état continue pendant qu'elle se prend). */
  photoSoon(name, delay = 0) {
    const file = join(this.folder, `${name}.jpg`)
    const script =
      'Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b = [System.Windows.Forms.SystemInformation]::VirtualScreen; ' +
      '$i = New-Object System.Drawing.Bitmap $b.Width, $b.Height; $g = [System.Drawing.Graphics]::FromImage($i); ' +
      `$g.CopyFromScreen($b.Left, $b.Top, 0, 0, $i.Size); $i.Save('${file.replace(/'/g, "''")}', [System.Drawing.Imaging.ImageFormat]::Jpeg)`
    setTimeout(() => execFile('powershell', ['-NoProfile', '-Command', script], { windowsHide: true }, () => {}), delay)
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
      atHub,
      timeout
    )
  }

  /**
   * Le hub est revenu, ou on l'aide : une fenêtre de magasin restée par-dessus lui garde la main sans fin, un joueur
   * cliquerait sur le hub. (Le problème lui-même est déjà noté par l'essai qui l'a causé.) false : il faut relancer.
   */
  async recoverHub(timeout) {
    const start = Date.now()
    let helped = 0
    while (Date.now() - start < timeout && !(this.patient && guardStop())) {
      try {
        const s = await this.state()
        if (atHub(s)) return true
        if (!s.lancement && s.hub && !s.hub.aLaMain && Date.now() - start > 3_000 * (helped + 1)) {
          helped++
          await bridge('/hub-devant', 'POST')
          await sleep(500)
          if (!(await this.state()).hub?.aLaMain) this.clickHub(s.pid) // (Windows a refusé : un vrai clic, comme un joueur)
        }
      } catch {
        if (Date.now() - start > 5_000) return false // (plus personne au bout du fil)
      }
      await sleep(200)
    }
    return false
  }

  /**
   * Un vrai clic dans un coin vide du hub, comme un joueur qui revient dessus : Windows refuse parfois à un programme de
   * passer tout seul devant les autres. Seulement là où c'est bien le hub (`pid`) qui est sous la souris : jamais un
   * clic dans la fenêtre d'un autre programme. (Sans effet si un programme « administrateur » a la main : closeFlawless.)
   */
  clickHub(pid) {
    const script =
      "Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition 'using System; using System.Runtime.InteropServices; public static class C { " +
      '[DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); [DllImport("user32.dll")] public static extern int GetSystemMetrics(int i); ' +
      '[DllImport("user32.dll")] static extern IntPtr WindowFromPoint(System.Drawing.Point p); [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p); ' +
      '[DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y); [DllImport("user32.dll")] static extern void mouse_event(uint f, uint x, uint y, uint d, UIntPtr e); ' +
      'public static bool Try(int x, int y, uint pid) { uint p; GetWindowThreadProcessId(WindowFromPoint(new System.Drawing.Point(x, y)), out p); if (p != pid) return false; ' +
      "SetCursorPos(x, y); System.Threading.Thread.Sleep(150); mouse_event(2, 0, 0, 0, UIntPtr.Zero); System.Threading.Thread.Sleep(60); mouse_event(4, 0, 0, 0, UIntPtr.Zero); return true; } }'; " +
      `[void][C]::SetProcessDPIAware(); $w = [C]::GetSystemMetrics(0); $h = [C]::GetSystemMetrics(1); ` +
      `foreach ($p in @(@(4, ($h - 5)), @(($w - 5), ($h - 5)), @(4, [int]($h * 0.7)), @(($w - 5), [int]($h * 0.7)))) { if ([C]::Try($p[0], $p[1], ${Number(pid)})) { 'clic'; break } }`
    const done = execFileSync('powershell', ['-NoProfile', '-Command', script], { encoding: 'utf8', timeout: 15_000 }).includes('clic')
    this.step(done ? 'Hub remis devant par un clic (une fenêtre d’un autre programme était devant)' : 'Une fenêtre d’un autre programme couvre tout le hub')
    return done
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

  /** Les fenêtres du vrai jeu à l'écran (une fenêtre réduite n'y est pas) ; `devant` : par-dessus Gamer Room, donc visible. */
  async gameWindows() {
    return (await bridge(`/fenetres/${encodeURIComponent(this.game.id)}`)).filter((w) => w.jeu)
  }

  /** Où cliquer dans la fenêtre montrée dans le panneau (fenêtre classique de Windows) : [{ x, y, liste }]. */
  panelElements() {
    return bridge('/elements')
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

  /**
   * Ménage : ferme le vrai jeu s'il est resté ouvert, même s'il refuse (fermeture.mjs) ; seulement ses programmes
   * démarrés depuis `since`. Renvoie true s'il est TOUJOURS là.
   */
  async closeLeftovers(place, since = this.startedAt - 5_000) {
    const closing = await closeGame({ tool: this.inquiry, game: place, since })
    const text = describeClosing(closing)
    if (text) {
      this.step(`Ménage : ${text}`)
      this.note(`Le jeu ne s'est pas fermé tout seul : ${text}`)
    }
    return closing.restent.length > 0
  }

  /**
   * Ménage : Gamer Room ouvre Flawless Widescreen avec certains jeux (Persona 5) et le laisse ouvert après. Sa fenêtre
   * « administrateur » finissait devant le hub quand le robot fermait un magasin, et Windows ne laisse personne passer
   * devant elle : tous les essais d'après étaient faussés. Fermé par la tâche que Gamer Room utilise lui-même, et
   * seulement s'il a été ouvert depuis `since` (jamais celui du joueur).
   */
  async closeFlawless(since) {
    const open = () => {
      const script = "(Get-Process FlawlessWidescreen -ErrorAction SilentlyContinue | ForEach-Object { [DateTimeOffset]::new($_.StartTime).ToUnixTimeMilliseconds() }) -join ' '"
      return execFileSync('powershell', ['-NoProfile', '-Command', script], { encoding: 'utf8', timeout: 15_000 }).trim().split(/\s+/).filter(Boolean).map(Number)
    }
    try {
      const started = open()
      if (!started.length || started.some((t) => t < since)) return
      execFileSync('schtasks', ['/Run', '/TN', '\\Gamer Room\\Flawless Widescreen - Fermer'], { stdio: 'ignore', timeout: 15_000 })
      for (let i = 0; i < 10 && open().length; i++) await sleep(400)
      this.step('Ménage : Flawless Widescreen, ouvert avec le jeu, est refermé')
    } catch {
      this.step('Ménage : Flawless Widescreen ne se ferme pas')
    }
  }

  /** Le bouton « Installer » du vrai jeu du scénario (sans attendre la suite). */
  async install(label = 'Installer', game = this.game) {
    const hub = await this.page('hub')
    this.step(label)
    await hub.eval(`void window.api.installGame(${JSON.stringify(game.id)}).catch((e) => { window.__robotInstallError = String(e) })`)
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

  /**
   * Lance un faux jeu, comme le bouton « Jouer » (sans attendre la suite). Avec « --avant-lancement » : comme un joueur, depuis
   * le carrousel (`direct` : jamais).
   */
  async launch(id, { direct = false } = {}) {
    const hub = await this.page('hub')
    const staged = LIKE_PLAYER && !direct && (await this.openStage(id))
    this.step(`Lancer « ${id} »${staged ? ' par l’avant-lancement' : ''}`)
    this.launchedAt = Date.now()
    if (staged) await hub.key('Enter')
    else await hub.eval(`void window.api.launchGame('robot-${id}').catch((e) => { window.__robotLaunchError = String(e) })`)
  }

  /** Choisit ce faux jeu dans le carrousel, aux flèches, et ouvre son avant-lancement (Entrée). false : pas trouvé (noté). */
  async openStage(id) {
    const hub = await this.page('hub')
    const { name } = FAKE_GAMES.find((game) => game.id === id)
    // D'abord revenir sur le carrousel (une fiche ou un avant-lancement laissé ouvert)
    await hub.key('Escape')
    await sleep(300)
    if (await hub.eval(`!!document.querySelector('.launch-stage, .app.staging, html.film-on')`)) await sleep(1_300) // (le temps qu'il se range)
    const onGame = async () => (await hub.eval(`document.querySelector('.details-title')?.textContent ?? ''`)) === name
    for (let i = 0; i < 180 && !(await onGame()); i++) {
      await hub.key(i < 60 ? 'ArrowRight' : 'ArrowLeft') // (vers la droite, puis vers la gauche)
      await sleep(220)
    }
    if (!(await onGame())) {
      this.fail(`« ${name} » introuvable dans le carrousel (DA principale ? bibliothèque du robot ?)`)
      return false
    }
    await hub.key('Enter')
    await sleep(1_200) // (l'avant-lancement s'installe ; un 2e appui trop rapproché ne compte pas)
    return true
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
    // (il peut n'arriver qu'après une seconde d'attente, selon l'animation de lancement : comme un joueur, on attend de le voir)
    const seen = `(() => { const b = ${find}; if (!b) return true; const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) })()`
    for (let i = 0; i < 20 && !(await curtain.eval(seen)); i++) await sleep(100)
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

/** Le hub seul à l'écran, avec la main : plus de lancement, rideau levé, menu fermé. */
const atHub = (s) => !s.lancement && s.hub?.visible && s.hub.aLaMain && !s.rideau.visible && !s.menuEnJeu

const seconds = (ms) => `${(ms / 1000).toFixed(2)} s`

/** Déroule un scénario et renvoie son résultat. */
async function runScenario(scenario, tools, reportDir, { guarded = false, tourStart = null, onPlace = null } = {}) {
  const folder = join(reportDir, scenario.name)
  mkdirSync(folder, { recursive: true })
  const robot = new Robot(folder)
  robot.inquiry = tools.inquiry
  robot.patient = guarded // (tournée autonome : on a le temps d'attendre la fin d'un téléchargement)
  robot.game = scenario.game ?? null // (scénario avec un VRAI jeu : { id, name }, voir vrais-jeux.mjs)
  console.log(`\n▶ ${scenario.name} — ${scenario.title}`)

  // État de départ : hub seul à l'écran, aucun faux jeu ouvert
  killFakeProcesses()
  const ready = await robot.recoverHub(15_000)
  // (group / gameName : pour le résumé de la tournée, voir tournee.mjs)
  const about = { name: scenario.name, title: scenario.title, group: scenario.group, gameName: scenario.gameName, kind: scenario.kind }
  if (!ready) {
    // (Tournée autonome : Gamer Room est relancé, et l'essai retenté une fois)
    return { ...about, stopped: guarded ? 'bad-start' : null, notRun: true, failures: ['État de départ incorrect : scénario non déroulé'], warnings: [], marks: [] }
  }
  robot.failures = []
  const gamePlace = robot.game ? await bridge(`/dossier/${encodeURIComponent(robot.game.id)}`) : null
  if (robot.game) {
    onPlace?.(robot.game.id, gamePlace)
    let running = await robot.gameProcesses()
    if (running.length && tourStart) {
      // Laissé par un essai d'avant (un magasin l'a démarré trop tard) : fermé. Jamais un jeu ouvert avant la tournée.
      if (await robot.closeLeftovers(gamePlace, tourStart)) {
        const why = `« ${robot.game.name} » est encore ouvert et refuse de se fermer`
        console.log(`  ⏭ sauté : ${why}`)
        return { ...about, skipped: why, leftOpen: true, failures: [], warnings: [], marks: [] }
      }
      running = await robot.untilNoGameProcess(15_000)
    }
    if (running.length) {
      const names = running.map((p) => p.nom).join(', ')
      return { ...about, failures: [`« ${robot.game.name} » tourne déjà (${names}) : scénario non déroulé`], warnings: [], marks: [] }
    }
    if (scenario.forget) await robot.forget()
    if (scenario.closeStore) await closeSteam(scenario.closeStore)
  }
  // Ce qu'il faut faire avant (tournée : fermer complètement le magasin). Une raison = scénario sauté.
  if (scenario.prepare) {
    const why = await scenario.prepare(robot)
    if (why) {
      console.log(`  ⏭ sauté : ${why}`)
      return { ...about, skipped: why, failures: [], warnings: [], marks: robot.marks.map((mark) => ({ ...mark, at: mark.t - robot.startedAt })) }
    }
  }
  // Fermer un magasin donne la main à une fenêtre qui traînait derrière (un outil que le jeu d'avant a ouvert, comme
  // Flawless Widescreen avec Persona 5) : elle reste alors devant le hub, et tout l'essai est faussé. Un joueur, lui,
  // lance son jeu depuis le hub : on le remet donc devant.
  if (!atHub(await robot.state())) {
    if (!(await robot.recoverHub(12_000))) {
      return { ...about, stopped: guarded ? 'bad-start' : null, notRun: true, failures: ["Une fenêtre d'un autre programme reste devant le hub : scénario non déroulé"], warnings: [], marks: [] }
    }
    robot.failures = []
  }
  const stopSpy = startSpy(tools, folder)
  await sleep(400)
  robot.startedAt = Date.now()
  robot.step('Début')

  // L'état de l'appli, noté à chaque changement (pour comprendre après coup). C'est aussi son POULS : sans réponse,
  // Gamer Room est figé (voir blocage.mjs).
  let lastState = ''
  const pid = (await robot.state()).pid
  const pulse = new FreezeWatch({ tool: tools.inquiry, pid, robot, guarded })
  let asking = false
  const statePoller = setInterval(async () => {
    if (asking) return // (la demande d'avant attend encore sa réponse : pas d'embouteillage)
    asking = true
    try {
      const s = await bridge('/etat')
      pulse.answered()
      const text = `lancement=${s.lancement} enJeu=${s.enJeu} hub=${s.hub?.visible ? (s.hub.aLaMain ? 'devant' : 'visible') : 'caché'} rideau=${s.rideau.visible ? (s.rideau.couvre ? 'couvre' : 'fond') : 'caché'}${s.menuEnJeu ? ' menu' : ''}${s.panneau.hub || s.panneau.rideau ? (s.panneau.montree ? ' panneau(fenêtre montrée)' : ' panneau') : ''}`
      if (text !== lastState) robot.marks.push({ t: Date.now(), label: `[état] ${text}`, quiet: true })
      lastState = text
      robot.trackPanel(s)
    } catch {
      // (appli occupée ou fermée : la vérification finale le dira)
    } finally {
      asking = false
    }
  }, 150)
  // Les fenêtres des launchers, montrées ou cachées derrière Gamer Room (tournée : ce qu'un magasin ouvre en démarrant)
  let windowsAt = Date.now()
  const windowsPoller = scenario.watchWindows
    ? setInterval(async () => {
        try {
          const list = await bridge(`/fenetres/${encodeURIComponent(robot.game.id)}`)
          robot.trackWindows(list, Date.now() - windowsAt)
          windowsAt = Date.now()
        } catch {
          // (appli occupée : la fois suivante)
        }
      }, 400)
    : null

  try {
    const unfold = async () => {
      await scenario.run(robot)
      if (pulse.stopped) return
      robot.step('Fin du scénario')
      // Règles communes de fin : le hub est revenu et plus aucun faux jeu ne tourne
      if (scenario.endsElsewhere) return
      await robot.untilHubBack(robot.game ? 75_000 : 25_000) // (un vrai jeu met plus longtemps à se fermer)
      await sleep(1_500)
      // (un faux magasin reste ouvert après la partie, comme Steam : `mayRemain`)
      const left = robot.game
        ? (await robot.untilNoGameProcess()).map((p) => ({ name: p.nom }))
        : fakeProcesses().filter((p) => !scenario.mayRemain?.test(p.name))
      robot.expect(left.length === 0, `Programmes du jeu encore ouverts à la fin : ${left.map((p) => p.name).join(', ')}`)
    }
    // (Figé pour de bon, ou arrêt d'urgence : les attentes ne finiraient jamais, on s'arrête là, règles de fin
    //  comprises. Figé un moment seulement : l'essai continue)
    await Promise.race([unfold(), pulse.over])
    if (pulse.stopped) throw new Error('arrêt')
  } catch (error) {
    // (Gamer Room planté : le robot ne peut plus lui parler, un instant avant que le pouls le remarque)
    if (!pulse.stopped && !isAlive(pid)) pulse.stop('closed')
    await pulse.settled()
    if (!pulse.stopped) robot.fail(`Erreur du robot : ${error.message}`)
  }
  await pulse.settled()
  pulse.end()
  clearInterval(statePoller)
  if (windowsPoller) clearInterval(windowsPoller)
  await sleep(600)
  const frames = await stopSpy()
  killFakeProcesses()
  let leftOpen = false
  let stopped = pulse.stopped
  if (stopped) {
    // (Arrêt d'urgence : le joueur attend son PC, tout est fermé de force tout de suite)
    const freed = await freePc({ tool: tools.inquiry, pid, game: gamePlace, since: robot.startedAt, ...(stopped === 'player' ? { polite: false, passes: [0, 3_000] } : {}) })
    leftOpen = freed.leftOpen
    robot.step(`PC libéré : ${freed.done.join(', ')}`)
    if (robot.game) await robot.closeFlawless(robot.startedAt)
  } else if (robot.game) {
    leftOpen = await robot.closeLeftovers(gamePlace)
    await robot.closeFlawless(robot.startedAt)
    // Le jeu fermé (ou pas), Gamer Room doit être revenu au hub. Sinon la tournée autonome le relance tout de suite :
    // c'est CE jeu qui l'a bloqué, pas l'essai suivant
    if (guarded && !(await robot.recoverHub(40_000))) stopped = leftOpen ? 'left-open' : 'bad-start'
  }
  if (leftOpen) robot.fail(`« ${robot.game.name} » refuse de se fermer, même de force : laissé ouvert derrière, ses autres essais sont sautés`)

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

  if (guarded && guardEvents(robot.startedAt).some((e) => e.what === 'autorisation')) {
    robot.note('Windows a demandé une autorisation (« Voulez-vous autoriser… ? ») : personne n’était là pour répondre')
  }

  const result = {
    ...about,
    stopped,
    leftOpen,
    // (Arrêté par le joueur ou le verrouillage : l'essai n'a rien prouvé, il sera refait à la reprise)
    notRun: pulse.stopped === 'player' || pulse.stopped === 'locked',
    failures: robot.failures,
    warnings: robot.warnings,
    notes: robot.notes,
    marks: robot.marks.map((mark) => ({ ...mark, at: mark.t - robot.startedAt })),
    seen: { jeu: all.jeu, launcher: all.launcher, accueil: all.accueil, bureau: all.bureau, barre: all.barre, main: all.main, images: all.images },
    journal: robot.journal()
  }
  console.log(result.failures.length ? `  ❌ ${result.failures.length} problème(s)` : '  ✅ rien à signaler')
  return result
}

/** Écrit le rapport lisible (rapport.md) et les résultats complets (resultats.json). */
function writeReport(reportDir, results, intro = []) {
  const done = results.filter((r) => !r.skipped)
  const lines = ['# Rapport du robot testeur', '', `${done.filter((r) => !r.failures.length).length} scénario(s) sans problème sur ${done.length}${results.length > done.length ? ` (${results.length - done.length} sauté(s))` : ''}.`, '', ...intro]
  // Tournée (tournee.mjs) : d'abord un résumé, magasin par magasin, de ce qui s'est passé
  if (results.some((r) => r.group)) {
    const cell = (text) => String(text).replace(/\|/g, '/').replace(/\n/g, ' ')
    lines.push('## Résumé par magasin', '', '| Magasin | Jeu | Essai | Résultat | Ce qu’on a vu |', '| --- | --- | --- | --- | --- |')
    for (const r of results) {
      const verdict = r.skipped ? `⏭ sauté : ${r.skipped}` : r.failures.length ? `❌ ${r.failures.length} problème(s) : ${r.failures[0]}${r.failures.length > 1 ? ' …' : ''}` : '✅'
      lines.push(`| ${cell(r.group ?? '')} | ${cell(r.gameName ?? '')} | ${cell(r.kind ?? r.name)} | ${cell(verdict)} | ${cell((r.notes ?? []).join(' · ') || '')} |`)
    }
    lines.push('', 'Les photos (`panneau-1.jpg`, `installer-1.jpg`, `…-demande-1.jpg`…) sont dans le dossier de chaque essai.', '')
  }
  for (const r of results) {
    lines.push(`## ${r.skipped ? '⏭' : r.failures.length ? '❌' : '✅'} ${r.name} — ${r.title}`, '')
    if (r.skipped) lines.push(`- **Sauté** : ${r.skipped}`)
    for (const failure of r.failures) lines.push(`- **Problème** : ${failure}`)
    for (const warning of r.warnings) lines.push(`- À regarder : ${warning}`)
    for (const note of r.notes ?? []) lines.push(`- Vu : ${note}`)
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

/**
 * Tournée (tournee.mjs) : lit la vraie bibliothèque dans l'appli, choisit les jeux. Renvoie { options, plan,
 * scenarios, running } ou null (appli pas lancée, ou lancée sans la vraie bibliothèque).
 */
async function planTourFromApp(args) {
  // Reprise : les options et les jeux de la tournée arrêtée, et ses résultats (voir TOUR_FILE)
  const resume = args.includes('--reprendre')
  const saved = resume && existsSync(TOUR_FILE) ? JSON.parse(readFileSync(TOUR_FILE, 'utf8')) : null
  if (resume && !saved) {
    console.error('[robot] Aucune tournée à reprendre.')
    return null
  }
  const before = saved ? JSON.parse(readFileSync(join(saved.reportDir, 'resultats.json'), 'utf8')) : []
  const kept = args.includes('--refaire') ? before.filter((r) => !r.failures.length) : before
  const options = { ...parseTourOptions(saved ? saved.args : args), list: args.includes('liste'), ids: saved?.ids }
  let page
  try {
    page = await new Page((await listPages(CDP_PORT)).find((t) => !t.url.includes('#'))).open()
  } catch {
    console.error("[robot] L'appli ne répond pas : la lancer d'abord avec « scripts\\robot\\lancer-appli.cmd vrais » (onglet Terminal).")
    return null
  }
  const games = await page.eval('window.api.getGames()')
  const downloads = await page.eval('window.api.getInstallProgress()').catch(() => ({}))
  // (Échelle de Windows : une « petite fenêtre » se mesure en points à 100 %, comme dans launcherEmbed.ts)
  const scale = await page.eval('window.devicePixelRatio')
  page.close()
  if (!games.some((g) => !String(g.id).startsWith('robot-'))) {
    console.error("[robot] La bibliothèque ne contient que les faux jeux : relancer l'appli avec « scripts\\robot\\lancer-appli.cmd vrais ».")
    return null
  }
  // Un jeu qui se télécharge dans Steam : on n'y touche pas (la tournée fermerait Steam en plein téléchargement)
  const busy = new Set(Object.keys(downloads ?? {}))
  const plan = planTour(games.filter((g) => !busy.has(g.id)), options)
  if (busy.size) console.log(`[robot] Écartés (téléchargement en cours) : ${games.filter((g) => busy.has(g.id)).map((g) => g.name).join(', ')}`)
  const { scenarios, skipped } = remainingScenarios(tourScenarios(plan, options, scale || 1), plan, kept, args.includes('--autonome'))
  kept.push(...skipped)
  return { options, plan, scenarios, running: await runningStores(), args: saved?.args ?? args, reportDir: saved?.reportDir, kept, startedAt: saved?.startedAt ?? Date.now(), tries: saved?.tries ?? {}, places: saved?.places ?? {} }
}

async function main() {
  const accord = process.argv.includes('--accord')
  const [command = 'tester', ...filters] = process.argv.slice(2).filter((a) => a !== '--accord' && a !== '--avant-lancement' && !a.startsWith('--animation='))
  if (command === 'liste') {
    for (const scenario of SCENARIOS) console.log(`${scenario.name.padEnd(34)} ${scenario.title}`)
    return
  }
  // La tournée : le choix des jeux vient de la vraie bibliothèque (lue dans l'appli, qui doit tourner)
  let tour = null
  if (command === 'tournee') {
    tour = await planTourFromApp(filters)
    if (!tour) process.exit(2)
    console.log(describePlan(tour.plan, tour.scenarios, tour.running))
    if (tour.options.list) return // (« tournee liste » : rien n'est touché, pas besoin d'accord)
    if (!tour.scenarios.length && tour.reportDir) {
      // (Reprise après un blocage au tout dernier essai : la tournée est finie, pas en panne)
      writeReport(tour.reportDir, tour.kept)
      console.log(`[robot] Plus rien à faire : tournée finie. Rapport : ${join(tour.reportDir, 'rapport.md')}`)
      return
    }
    if (!tour.scenarios.length) {
      console.error('[robot] Aucun essai à faire avec ces options.')
      process.exit(2)
    }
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
  if (tour) wanted = tour.scenarios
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
  const reportDir = tour?.reportDir ?? join(ROBOT_DIR, 'rapports', stamp)
  mkdirSync(reportDir, { recursive: true })
  if (tour) {
    const ids = tour.plan.flatMap((group) => [...group.installed, ...group.toInstall]).map((g) => g.id)
    tour.save = () => writeFileSync(TOUR_FILE, JSON.stringify({ reportDir, args: tour.args, ids: tour.options.ids ?? ids, startedAt: tour.startedAt, tries: tour.tries, places: tour.places }, null, 2))
    tour.save()
  }
  const guarded = process.argv.includes('--autonome')
  const runStart = Date.now()
  const until = Number(process.argv.find((a) => a.startsWith('--jusqua='))?.slice(9)) || Infinity
  let exit = null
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

  const animationBefore = ANIMATION && (await chooseAnimation(ANIMATION))

  const results = [...(tour?.kept ?? [])]
  if (results.length) console.log(`[robot] Reprise : ${results.length} essai(s) déjà faits, ${wanted.length} à faire`)
  // (Tournée : les magasins ouverts au départ, dits en haut du rapport : ils seront fermés et le resteront)
  const intro = tour && Object.keys(tour.running).length
    ? [`Magasins ouverts au début de la tournée (fermés pendant, et laissés fermés) : ${Object.keys(tour.running).join(', ')}.`, '']
    : []
  const admin = tour?.plan.flatMap((group) => group.admin) ?? []
  if (admin.length) intro.push(`Jeux pas essayés (ils demandent les droits administrateur : à essayer avec le joueur) : ${admin.join(', ')}.`, '')
  try {
    for (const scenario of wanted) {
      if (guarded && (guardStop() || Date.now() >= until)) {
        exit = EXIT_ENOUGH
        break
      }
      // Un jeu qui a refusé de se fermer (ou bloqué Gamer Room deux fois) : ses autres essais sont laissés de côté
      const aside = tour ? whyAside(scenario, results) : null
      if (aside) {
        console.log(`\n⏭ ${scenario.name} — sauté : ${aside}`)
        results.push(setAside(scenario, aside))
        writeReport(reportDir, results, intro)
        continue
      }
      const onPlace = tour && ((id, place) => {
        tour.places[id] = place
        tour.save()
      })
      // (Reprise à la main, peut-être un autre jour : jamais un jeu que le joueur a ouvert entre-temps)
      const tourStart = tour ? (guarded ? tour.startedAt : runStart) : null
      const result = await runScenario(scenario, tools, reportDir, { guarded, tourStart, onPlace }).catch((error) => {
        if (!guarded) throw error
        // (Une erreur du robot ne doit pas arrêter toute la tournée : tout est relancé, l'essai retenté une fois)
        console.log(`  ❌ erreur du robot : ${error.stack}`)
        return { name: scenario.name, title: scenario.title, group: scenario.group, gameName: scenario.gameName, kind: scenario.kind, stopped: 'broken', notRun: true, failures: [`Erreur du robot : ${error.message}`], warnings: [], marks: [] }
      })
      // Un essai qui n'a pas pu se dérouler sera retenté une fois à la reprise (donc pas encore compté)
      if (tour && result.notRun && result.stopped && !(tour.tries[scenario.name] >= 1)) {
        tour.tries[scenario.name] = (tour.tries[scenario.name] ?? 0) + (['bad-start', 'broken'].includes(result.stopped) ? 1 : 0)
        tour.save()
      } else results.push(result)
      writeReport(reportDir, results, intro)
      if (result.stopped) {
        exit = ['player', 'locked'].includes(result.stopped) ? EXIT_ENOUGH : EXIT_BROKEN
        console.log(`\n[robot] Série arrêtée : ${STOP_REASONS[result.stopped]}.`)
        console.log(`[robot] Relancer Gamer Room (onglet Terminal)${tour ? ', puis « tournee --reprendre --accord » pour la suite' : ''}.`)
        break
      }
    }
  } finally {
    witness.kill()
    killFakeProcesses()
    keyboard?.kill()
    if (animationBefore && animationBefore !== ANIMATION) await chooseAnimation(animationBefore).catch(() => {}) // (appli fermée entre-temps)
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
  process.exit(exit ?? (bad.length ? 1 : 0))
}

main().catch((error) => {
  console.error('[robot] Erreur :', error)
  process.exit(2)
})
