// Spotify et Apple Music « sur le web », sans rien installer ni inscrire : le site officiel (open.spotify.com,
// music.apple.com) dans un navigateur que Gamer Room démarre LUI-MÊME, montré dans le panneau. Le joueur s'y
// connecte une fois avec son compte habituel ; la musique continue quand le panneau se ferme (la fenêtre est rangée
// derrière le hub, pas fermée).
// Apple Music depuis le Lecteur : démarré EN ARRIÈRE-PLAN (startWebPlayerHidden), sa fenêtre n'est jamais montrée.
// Le Lecteur le pilote (appleMusicWeb.ts) ; la page n'est montrée que s'il faut s'y connecter.
//
// Pourquoi pas DANS Gamer Room, comme YouTube Music ? Ces deux sites protègent leur musique (Widevine), et Electron
// n'a pas ce module : la page s'afficherait mais rien ne jouerait. Les navigateurs (Chrome, Edge…) l'ont.
//
// Pourquoi un navigateur À PART (son propre profil, dans le dossier de Gamer Room), et pas celui du joueur ?
//  - le curseur « Musique » règle son volume dans le mélangeur de Windows (musicVolume.ts) : avec le navigateur du
//    joueur, il aurait aussi baissé ses vidéos, ses autres onglets ;
//  - Gamer Room le pilote par un tuyau (cdpPipe.ts) : il lit ce qui joue, les playlists, et appuie sur les boutons
//    dans la page (appleMusicWeb.ts). Chrome refuse ce pilotage sur le profil normal du joueur, et c'est très bien ;
//  - ses fenêtres sont à coup sûr les siennes (jamais une autre fenêtre du joueur prise par erreur).
// Le joueur doit donc se connecter UNE fois dans Gamer Room (même s'il l'est déjà dans son navigateur) ; ensuite le
// profil s'en souvient. Gamer Room ne voit jamais le mot de passe : c'est la page d'Apple / de Spotify.
//
// Le navigateur : celui de la famille Chrome que le joueur a choisi pour les liens (Chrome, Edge, Brave…), sinon Edge
// (toujours là sur Windows 10 / 11). La page s'ouvre en FENÊTRE D'APPLI (--app) : sans onglets ni barre d'adresse.
// Sa fenêtre fait partie de Gamer Room : pas de bouton dans la barre des tâches (keepOffTaskbar).
// Gamer Room fermé, le tuyau est coupé et ce navigateur se ferme tout seul (la musique s'arrête avec lui) ; quand
// Gamer Room se ferme normalement, il le ferme d'abord proprement (closeWebPlayers) : la connexion est bien enregistrée.

import { spawn, type ChildProcess } from 'node:child_process'
import { basename, join } from 'node:path'
import { existsSync, mkdirSync } from 'node:fs'
import type { Readable, Writable } from 'node:stream'
import { app, shell } from 'electron'
import * as wm from './windowManager'
import { readRegistryTreeAsync } from './pcGames/registry'
import { isPanelOpen, openAppPanel, openBrowserPagePanel } from './launcherEmbed'
import { bringHubToFront, getHub } from './hub'
import { CdpPipe } from './cdpPipe'
import { t } from '@shared/i18n'

export type WebPlayerId = 'spotify' | 'applemusic'

export const WEB_PLAYERS: Record<WebPlayerId, { name: string; url: string }> = {
  spotify: { name: 'Spotify', url: 'https://open.spotify.com/' },
  applemusic: { name: 'Apple Music', url: 'https://music.apple.com/' }
}

/** Les navigateurs qui savent ouvrir une « fenêtre d'appli » (--app) et se laisser piloter par un tuyau */
const APP_WINDOW_BROWSERS = new Set(['chrome.exe', 'msedge.exe', 'brave.exe', 'vivaldi.exe', 'chromium.exe'])

interface Instance {
  child: ChildProcess
  pid: number
  pipe: CdpPipe
}

/** Le navigateur de chaque site, pendant qu'il tourne */
const instances = new Map<WebPlayerId, Instance>()
/** Prévenus quand un navigateur démarre ou se ferme (appleMusicWeb.ts) */
const listeners = new Set<(id: WebPlayerId, running: boolean) => void>()

/** Le premier chemin de .exe écrit dans les valeurs d'une clé du registre */
async function exePathUnder(key: string): Promise<string | null> {
  const tree = await readRegistryTreeAsync(key).catch(() => null)
  for (const values of tree?.values() ?? []) {
    for (const text of Object.values(values)) {
      const exe = /^"([^"]+\.exe)"|^(\S+\.exe)/i.exec(String(text).trim())
      const path = exe?.[1] ?? exe?.[2]
      if (path && existsSync(path)) return path
    }
  }
  return null
}

/** Le navigateur à démarrer : celui du joueur s'il est de la famille Chrome, sinon Edge, sinon aucun */
async function appWindowBrowser(): Promise<string | null> {
  const base = 'HKCU\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\'
  for (const key of ['https\\UserChoiceLatest', 'https\\UserChoice']) {
    const choice = await readRegistryTreeAsync(base + key).catch(() => null)
    const progId = choice ? [...choice.values()].map((values) => values['progid']).find(Boolean) : undefined
    if (!progId) continue
    const path = await exePathUnder(`HKCR\\${progId}\\shell\\open\\command`)
    if (path && APP_WINDOW_BROWSERS.has(basename(path).toLowerCase())) return path
    break // (navigateur choisi, mais pas de la famille Chrome : on prend Edge)
  }
  return exePathUnder('HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\msedge.exe')
}

/**
 * L'adresse de départ. Apple Music montre sinon le catalogue américain, en anglais, à qui n'est pas encore connecté :
 * on demande celui du pays de Windows (« fr », « be »…). Une fois connecté, c'est celui du compte.
 */
function startUrl(id: WebPlayerId): string {
  const country = app.getLocaleCountryCode().toLowerCase()
  if (id === 'applemusic' && /^[a-z]{2}$/.test(country)) return `https://music.apple.com/${country}/home`
  return WEB_PLAYERS[id].url
}

/** Démarre le navigateur de ce site (profil à part, piloté par un tuyau). */
function startInstance(id: WebPlayerId, browser: string): void {
  const profile = join(app.getPath('userData'), 'lecteur-web', id)
  mkdirSync(profile, { recursive: true })
  const child = spawn(
    browser,
    [
      `--user-data-dir=${profile}`,
      '--remote-debugging-pipe',
      '--no-first-run',
      '--no-default-browser-check',
      '--hide-crash-restore-bubble',
      // (dans la langue de Windows, sans la bulle « Traduire cette page ? » : le profil est neuf)
      `--lang=${app.getLocale()}`,
      `--accept-lang=${app.getPreferredSystemLanguages().join(',') || app.getLocale()}`,
      // La fenêtre est presque toujours CACHÉE derrière le hub : sans ça, Chrome endort la page (minuteries ralenties
      // à une fois par minute, dessin arrêté) et Apple Music ne répond plus aux boutons de Gamer Room (« jouer cette
      // playlist » restait sans réponse). Même raison que CalculateNativeWinOcclusion coupé pour le hub (index.ts).
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      '--disable-background-timer-throttling',
      '--disable-features=Translate,CalculateNativeWinOcclusion,IntensiveWakeUpThrottling',
      // (la musique peut partir d'un bouton de Gamer Room, sans clic dans la page)
      '--autoplay-policy=no-user-gesture-required',
      `--app=${startUrl(id)}`
    ],
    { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] }
  )
  if (!child.pid) {
    console.warn(`[web] ${WEB_PLAYERS[id].name} : navigateur impossible à démarrer`)
    return
  }
  const stopped = (): void => {
    if (instances.get(id)?.child !== child) return
    instances.delete(id)
    console.log(`[web] ${WEB_PLAYERS[id].name} fermé`)
    for (const listener of listeners) listener(id, false)
  }
  const pipe = new CdpPipe(child.stdio[3] as Writable, child.stdio[4] as Readable, stopped)
  child.on('exit', stopped)
  child.on('error', stopped)
  instances.set(id, { child, pid: child.pid, pipe })
  console.log(`[web] ${WEB_PLAYERS[id].name} démarré (${basename(browser)}, profil de Gamer Room)`)
  keepOffTaskbar()
  for (const listener of listeners) listener(id, true)
}

/**
 * Les fenêtres de ces navigateurs n'ont pas de bouton dans la barre des tâches : elles font partie de Gamer Room (on
 * les rouvre depuis le Lecteur). Windows remet parfois le bouton (fenêtre qui réapparaît, nouvelle fenêtre comme
 * celle de la connexion d'Apple) : on regarde souvent juste après le démarrage, puis toutes les 1,5 s.
 */
let taskbarTimer: NodeJS.Timeout | null = null
/** Fenêtres déjà signalées dans le journal (une ligne par fenêtre, pas à chaque tour) */
const offTaskbar = new Set<bigint>()
function keepOffTaskbar(): void {
  if (taskbarTimer) clearTimeout(taskbarTimer)
  const startedAt = Date.now()
  const tick = (): void => {
    taskbarTimer = null
    if (instances.size === 0) return
    const pids = new Set([...instances.values()].map((instance) => instance.pid))
    for (const w of [...wm.listAppWindows(true), ...wm.listMinimizedAppWindows()]) {
      if (!pids.has(w.pid)) continue
      const removed = wm.removeTaskbarButton(w.hwnd)
      const key = BigInt(w.hwnd)
      if (!offTaskbar.has(key)) {
        offTaskbar.add(key)
        console.log(`[web] ${removed ? 'Bouton de la barre des tâches retiré' : 'Bouton de la barre des tâches impossible à retirer'}`)
      }
    }
    taskbarTimer = setTimeout(tick, Date.now() - startedAt < 15_000 ? 150 : 1_500)
  }
  tick()
}

/** « Ouvrir Spotify » / « Ouvrir Apple Music » (sur le web), dans le panneau du hub. Déjà ouvert : remontré tel quel. */
export async function openWebPlayer(id: WebPlayerId): Promise<void> {
  const player = WEB_PLAYERS[id]
  const title = t('{name} · sur le web', { name: player.name })
  const browser = await appWindowBrowser()
  if (!browser) {
    // (aucun navigateur de la famille Chrome, même pas Edge : un onglet du navigateur du joueur, emprunté comme
    // « Mes mails ». Pas de curseur Musique ni de playlists dans ce cas)
    console.log(`[web] ${player.name} ouvert dans un onglet (pas de navigateur de la famille Chrome)`)
    openBrowserPagePanel(title, () => void shell.openExternal(player.url))
    return
  }
  console.log(`[web] ${player.name} ${instances.has(id) ? 'déjà ouvert : remontré' : 'ouvert'} dans le panneau`)
  await openAppPanel(
    title,
    // (seulement les fenêtres de CE navigateur-là : jamais une autre fenêtre du joueur)
    (_path, _title, pid) => instances.get(id)?.pid === pid,
    async () => {
      if (!instances.has(id)) startInstance(id, browser)
    },
    { keepWindow: true, noSummons: true }
  )
}

/** Temps laissé au navigateur pour ouvrir sa fenêtre, en arrière-plan (ms) */
const HIDDEN_START_MS = 20_000
/** Une fois sa fenêtre là, le hub la garde encore derrière lui un moment : Chrome repasse parfois devant (ms) */
const HIDDEN_GUARD_MS = 6_000

/**
 * Démarre le navigateur de ce site EN ARRIÈRE-PLAN : le Lecteur le pilote, la page n'a pas besoin d'être vue. Sa
 * fenêtre naît DERRIÈRE le hub et y reste (comme après la fermeture du panneau). Pour qu'elle ne se voie jamais,
 * même un instant par-dessus lui, le hub est « toujours au-dessus » le temps qu'elle arrive, puis il reprend la main.
 * Déjà ouvert : rien ne change. false : pas de navigateur de la famille Chrome (la page doit alors être montrée).
 */
export async function startWebPlayerHidden(id: WebPlayerId): Promise<boolean> {
  if (instances.has(id)) return true
  const browser = await appWindowBrowser()
  if (!browser) return false
  if (instances.has(id)) return true // (deux clics pendant la recherche du navigateur)
  const hub = getHub()
  const hubHwnd = hub && hub.isVisible() ? wm.hwndFromBuffer(hub.getNativeWindowHandle()) : null
  if (hubHwnd !== null) wm.setTopmost(hubHwnd, true)
  startInstance(id, browser)
  console.log(`[web] ${WEB_PLAYERS[id].name} démarré en arrière-plan (fenêtre derrière le hub, jamais montrée)`)
  keepBehindHub(id, hubHwnd)
  return true
}

/**
 * Pendant le démarrage en arrière-plan : si la fenêtre du navigateur prend la main, elle repasse derrière le hub et
 * le hub reprend la main (clavier, manette). Le hub cesse d'être « toujours au-dessus » à la fin. Si le panneau
 * s'ouvre entre-temps (il faut se connecter), c'est lui qui s'occupe de tout : on s'arrête sans rien toucher.
 */
function keepBehindHub(id: WebPlayerId, hubHwnd: wm.Hwnd | null): void {
  const startedAt = Date.now()
  let seenAt = 0
  const tick = (): void => {
    if (isPanelOpen('hub')) return
    const instance = instances.get(id)
    const now = Date.now()
    const over = !instance || now - startedAt > HIDDEN_START_MS || (seenAt > 0 && now - seenAt > HIDDEN_GUARD_MS)
    if (over) {
      // D'ABORD ses fenêtres tout au fond de la pile, PUIS le hub n'est plus « toujours au-dessus ». Dans l'autre
      // ordre, Windows remettait la fenêtre du navigateur DEVANT le hub au moment où il lâchait sa place : la page
      // d'Apple Music apparaissait 6 s après le clic.
      if (instance) for (const w of wm.listAppWindows(true)) if (w.pid === instance.pid) wm.sendToBack(w.hwnd)
      if (hubHwnd !== null && wm.windowExists(hubHwnd)) wm.setTopmost(hubHwnd, false)
      return
    }
    const own = wm.listAppWindows(true).filter((w) => w.pid === instance.pid)
    if (own.length > 0 && seenAt === 0) seenAt = now
    const foreground = wm.getForegroundWindow()
    if (foreground !== null && wm.getWindowPid(foreground) === instance.pid) {
      if (hubHwnd !== null) for (const w of own) wm.placeBehind(w.hwnd, hubHwnd)
      bringHubToFront()
    }
    setTimeout(tick, 100)
  }
  tick()
}

/** La télécommande du navigateur de ce site, s'il tourne */
export function webPlayerPipe(id: WebPlayerId): CdpPipe | null {
  const instance = instances.get(id)
  return instance && !instance.pipe.isClosed ? instance.pipe : null
}

export function isWebPlayerRunning(id: WebPlayerId): boolean {
  return instances.has(id)
}

/** Prévient `listener` quand un navigateur démarre ou se ferme. */
export function onWebPlayerChange(listener: (id: WebPlayerId, running: boolean) => void): void {
  listeners.add(listener)
}

/** Tous les programmes de ces navigateurs (le son vient de l'un d'eux) : pour le curseur Musique (musicVolume.ts). */
export function webPlayerPids(processes: Map<number, wm.ProcessInfo>): Set<number> {
  const pids = new Set<number>()
  for (const instance of instances.values()) for (const pid of wm.getProcessTree(instance.pid, processes)) pids.add(pid)
  return pids
}

/** Gamer Room se ferme : on ferme proprement ces navigateurs (sinon ils se ferment quand le tuyau est coupé). */
export function closeWebPlayers(): void {
  for (const instance of instances.values()) void instance.pipe.send('Browser.close').catch(() => undefined)
}
