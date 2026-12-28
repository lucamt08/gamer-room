// Fenêtres « appelées » : la fenêtre d'un AUTRE programme qu'un launcher ouvre pour que le joueur y fasse quelque
// chose. Exemples : Epic qui ouvre une page de connexion dans le navigateur, un lien « Accepter les conditions »,
// l'appli Xbox qui s'ouvre pour un jeu du Game Pass…
//
// Avant, Gamer Room pensait que le joueur était parti exprès dans cet autre programme : il se rangeait derrière,
// et le joueur se retrouvait hors de Gamer Room, sans manette. Maintenant le panneau (launcherEmbed.ts) EMPRUNTE
// cette fenêtre : il la montre comme celle d'un launcher, puis la remet où elle était (jamais fermée : c'est le
// navigateur du joueur, avec ses onglets).
//
// Ce fichier répond à une seule question : « une fenêtre vient-elle d'être appelée ? ». RÈGLE GÉNÉRALE, sans liste
// de jeux ni de magasins. Gamer Room ne lit pas le contenu des fenêtres, seulement ces deux signes :
//  1. un autre programme PREND LA MAIN alors que le joueur n'a rien fait pour changer de programme (ni Alt+Tab,
//     ni touche Windows, ni clic sur un autre écran). Windows ne laisse un programme prendre la main que si
//     celui qui l'avait l'y autorise : c'est donc bien le launcher montré qui l'a appelé ;
//  2. sa fenêtre CLIGNOTE dans la barre des tâches : Windows lui a refusé la main (pendant un lancement, Gamer
//     Room la verrouille), elle « demande l'attention ». Seulement le navigateur par défaut ou un programme démarré
//     depuis le début : une messagerie qui clignote pour un message n'a rien à voir ;
//  3. une fenêtre d'un NAVIGATEUR du PC APPARAÎT ou CHANGE DE TITRE (un nouvel onglet). Un navigateur déjà ouvert
//     ajoute l'onglet sans prendre la main ni clignoter : aucun des deux premiers signes n'arrive, et le joueur ne
//     voyait rien (« Mes mails » ; la page « autoriser l'accès à ton compte » d'un jeu Epic). Seulement dans deux
//     cas, où le joueur n'est pas en train de se servir de son navigateur : Gamer Room vient d'ouvrir LUI-MÊME une
//     page (expectSummon), ou un LANCEMENT est en cours (il ne voit que l'écran de chargement).
// Jamais : Gamer Room, Windows lui-même (menu Démarrer, Explorateur, Gestionnaire des tâches…), un anti-triche,
// ni une fenêtre que Windows refuse de laisser déplacer (programme lancé en administrateur).

import { basename } from 'node:path'
import type { BrowserWindow } from 'electron'
import * as wm from './windowManager'
import { isAntiCheatExe } from './knownLaunchers'
import { readRegistryTreeAsync } from './pcGames/registry'

/** Le joueur a « changé de programme exprès » s'il a fait le geste il y a moins de ce temps (ms) */
const LEAVING_MS = 2_000
/** Un clignotement compte pendant ce temps (ms) */
const FLASH_MS = 6_000

/**
 * Programmes de Windows dont la fenêtre n'est jamais « appelée » par un launcher : ce sont des noms de fichiers
 * de Windows lui-même, les mêmes sur tous les PC (pas des chemins).
 */
const WINDOWS_SHELL = new Set([
  'explorer.exe',
  'searchhost.exe',
  'searchapp.exe',
  'startmenuexperiencehost.exe',
  'shellexperiencehost.exe',
  'lockapp.exe',
  'textinputhost.exe',
  'taskmgr.exe',
  'consent.exe',
  'dwm.exe',
  'snippingtool.exe',
  'screenclippinghost.exe'
])

/** Quand le joueur a fait un geste pour changer de programme (0 = jamais) */
let leavingAt = 0
/** Fenêtres qui ont clignoté dans la barre des tâches : fenêtre → quand */
const flashes = new Map<bigint, number>()
/**
 * Gamer Room attend une fenêtre qu'il a lui-même demandée (voir expectSummon) : jusqu'à quand, et les fenêtres
 * qui existaient AVANT avec leur titre (pour voir laquelle apparaît ou change).
 */
let expected: { until: number; before: Map<bigint, string> } | null = null

function expecting(): { until: number; before: Map<bigint, string> } | null {
  if (expected && Date.now() >= expected.until) {
    console.log('[appel] La fenêtre attendue n’est jamais apparue')
    expected = null
  }
  return expected
}

/**
 * Gamer Room va ouvrir lui-même une page pour le joueur (« Mes mails », panelMail.ts), à appeler JUSTE AVANT :
 * pendant `ms`, une fenêtre qui clignote est la bonne quel que soit son programme, et une fenêtre du navigateur
 * par défaut qui apparaît ou change de titre aussi (signe 3 de l'en-tête).
 */
export function expectSummon(ms: number): void {
  expected = { until: Date.now() + ms, before: snapshotTitles() }
  browserReadAt = 0 // (le navigateur par défaut a pu changer : on le relit tout de suite)
  void refreshDefaultBrowser()
}
/** Les navigateurs de ce PC : noms de leurs .exe en minuscules (voir refreshDefaultBrowser) */
let browserExes = new Set<string>()
let browserReadAt = 0

/** Le joueur vient de faire un geste pour aller dans un autre programme (clic sur un autre écran…). */
export function noteLeavingGesture(): void {
  leavingAt = Date.now()
}

/** À appeler souvent (toutes les 16 ms pendant un panneau) : regarde les touches qui changent de programme. */
export function watchSwitchKeys(): void {
  if (wm.isSwitchKeyDown()) leavingAt = Date.now()
}

/** Le joueur vient-il de partir exprès dans un autre programme ? */
export function leftOnPurpose(): boolean {
  return Date.now() - leavingAt < LEAVING_MS
}

/**
 * Écoute « une fenêtre clignote dans la barre des tâches » grâce à une fenêtre de Gamer Room (le hub).
 * À appeler pour chaque nouveau hub (il peut être fermé puis recréé).
 */
export function listenForFlashes(window: BrowserWindow): void {
  try {
    const message = wm.registerShellMessages(wm.hwndFromBuffer(window.getNativeWindowHandle()))
    if (!message) return console.warn('[appel] Windows refuse de prévenir des fenêtres qui clignotent')
    window.hookWindowMessage(message, (wParam, lParam) => {
      try {
        if (wParam.readUInt32LE(0) !== wm.SHELL_FLASH) return
        const hwnd = lParam.readBigUInt64LE(0)
        if (flashes.size > 200) flashes.clear()
        flashes.set(hwnd, Date.now())
      } catch (error) {
        console.error('[appel] Erreur en lisant un clignotement', error)
      }
    })
  } catch (error) {
    console.warn('[appel] Écoute des fenêtres qui clignotent indisponible', error)
  }
  void refreshDefaultBrowser()
}

/** Le joueur a vu cette fenêtre (ou en revient) : son clignotement d'avant ne compte plus, et on l'arrête. */
export function forgetFlash(hwnd: wm.Hwnd): void {
  flashes.delete(BigInt(hwnd))
  wm.stopFlashing(hwnd)
}

/** Cette fenêtre a-t-elle clignoté depuis `since` (heure, comme Date.now()) ? */
export function flashedSince(hwnd: wm.Hwnd, since: number): boolean {
  const at = flashes.get(BigInt(hwnd))
  return at !== undefined && at > since && Date.now() - at < FLASH_MS
}

/** Les .exe cités dans les commandes d'une partie du registre (noms en minuscules). */
async function exesUnder(key: string): Promise<string[]> {
  const tree = await readRegistryTreeAsync(key).catch(() => null)
  if (!tree) return []
  const found: string[] = []
  for (const values of tree.values()) {
    for (const text of Object.values(values)) {
      const exe = /^"([^"]+\.exe)"|^(\S+\.exe)/i.exec(String(text).trim())
      if (exe) found.push(basename(exe[1] ?? exe[2]).toLowerCase())
    }
  }
  return found
}

/**
 * Relit quels sont les NAVIGATEURS du PC (au plus une fois par minute), sans bloquer l'appli. Tous, pas seulement
 * « le navigateur par défaut » : sur le PC d'Isaac, un lien ouvert par Gamer Room allait dans Chrome et la page de
 * permission d'un jeu Epic dans Edge (Windows 11 note le choix à deux endroits, « UserChoiceLatest » et l'ancien
 * « UserChoice », et les programmes ne lisent pas tous le même). Windows tient la liste des navigateurs installés
 * (« StartMenuInternet ») : on la prend entière, plus les programmes choisis pour les liens http / https.
 */
export async function refreshDefaultBrowser(): Promise<void> {
  if (Date.now() - browserReadAt < 60_000) return
  browserReadAt = Date.now()
  try {
    const found = new Set<string>()
    for (const root of ['HKLM\\SOFTWARE', 'HKLM\\SOFTWARE\\WOW6432Node', 'HKCU\\SOFTWARE']) {
      for (const exe of await exesUnder(`${root}\\Clients\\StartMenuInternet`)) found.add(exe)
    }
    const base = 'HKCU\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\'
    for (const key of ['https\\UserChoiceLatest', 'https\\UserChoice', 'http\\UserChoiceLatest', 'http\\UserChoice']) {
      const choice = await readRegistryTreeAsync(base + key).catch(() => null)
      const progId = choice ? [...choice.values()].map((values) => values['progid']).find(Boolean) : undefined
      if (progId) for (const exe of await exesUnder(`HKCR\\${progId}\\shell\\open\\command`)) found.add(exe)
    }
    if (found.size === 0) return
    const list = [...found].sort().join(', ')
    if (list !== [...browserExes].sort().join(', ')) console.log(`[appel] Navigateurs de ce PC : ${list}`)
    browserExes = found
  } catch (error) {
    console.warn('[appel] Navigateurs introuvables', error)
  }
}

function exeName(path: string | null): string {
  return path ? basename(path).toLowerCase() : ''
}

/** Un navigateur de ce PC ? */
export function isBrowserExe(path: string | null): boolean {
  return browserExes.has(exeName(path))
}

/**
 * Les titres des fenêtres à un instant donné : pour voir ensuite laquelle APPARAÎT ou CHANGE DE TITRE (signe 3).
 * À prendre au début d'un lancement, et à reprendre quand le joueur revient d'une page (son titre a changé
 * pendant qu'il la regardait : ce n'est pas un nouvel appel).
 */
export function snapshotTitles(): Map<bigint, string> {
  return new Map(wm.listTitledWindows().map((w) => [BigInt(w.hwnd), w.title]))
}

/** Une fenêtre que le panneau a le droit d'emprunter ? (voir l'en-tête : jamais Windows, un anti-triche…) */
function canBeSummoned(hwnd: wm.Hwnd, path: string | null, allowMinimized: boolean): boolean {
  if (!wm.isWindowShown(hwnd) || wm.isToolWindow(hwnd)) return false
  if (!path || WINDOWS_SHELL.has(exeName(path)) || isAntiCheatExe(path)) return false
  if (wm.isMinimized(hwnd)) return allowMinimized
  const rect = wm.getWindowScreenRect(hwnd)
  return rect.right - rect.left >= 200 && rect.bottom - rect.top >= 150
}

/** Ce qu'il faut savoir pour chercher une fenêtre appelée. */
export interface SummonSearch {
  /** Début du panneau ou du lancement : un programme démarré après « fait partie de l'histoire » */
  since: number
  /** Les clignotements d'avant cette heure ne comptent plus (le joueur est déjà revenu de cette fenêtre) */
  flashesAfter: number
  /** Fenêtre déjà connue du panneau (celle d'un launcher, déjà appelée…) ou à ne pas reprendre tout de suite */
  skip: (hwnd: bigint) => boolean
  /** Chemin du .exe d'un programme */
  pathOf: (pid: number) => string | null
  /** false : pas le signe 1. Pendant un lancement sans panneau, personne « n'a la main » pour appeler */
  foreground: boolean
  /**
   * Les titres des fenêtres au début (snapshotTitles) : donné pendant un LANCEMENT sans panneau, pour le signe 3.
   * Le joueur ne voit que l'écran de chargement : un navigateur dont une fenêtre apparaît ou change de titre à ce
   * moment-là vient de recevoir une page du jeu ou de son launcher (connexion, permission à donner…).
   */
  titlesBefore?: Map<bigint, string>
}

/**
 * La fenêtre d'un autre programme qui vient d'être appelée, ou null. Voir l'en-tête pour la règle.
 * Windows doit accepter qu'on la déplace (sinon : programme lancé en administrateur, on n'y touche pas).
 */
export function findSummonedWindow(search: SummonSearch): { hwnd: wm.Hwnd; why: 'main' | 'clignote' | 'attendue' | 'page' } | null {
  const usable = (hwnd: wm.Hwnd, allowMinimized: boolean): boolean => {
    if (search.skip(BigInt(hwnd))) return false
    const pid = wm.getWindowPid(hwnd)
    if (!pid || pid === process.pid) return false
    return canBeSummoned(hwnd, search.pathOf(pid), allowMinimized)
  }
  // 1. Un autre programme a pris la main, et le joueur n'a rien fait pour y aller
  const foreground = search.foreground ? wm.getForegroundWindow() : null
  if (foreground !== null && !leftOnPurpose() && usable(foreground, false) && wm.setTopmost(foreground, false)) {
    expected = null // (si Gamer Room attendait une page, c'est elle : on ne la cherche plus)
    return { hwnd: foreground, why: 'main' }
  }
  // 2. Une fenêtre demande l'attention (elle clignote) : le navigateur par défaut, ou un programme tout neuf
  for (const [hwnd, at] of flashes) {
    if (at <= search.flashesAfter || Date.now() - at > FLASH_MS || !usable(hwnd, true)) continue
    const pid = wm.getWindowPid(hwnd)
    const started = wm.getProcessStartTime(pid)
    const related = !!expecting() || isBrowserExe(search.pathOf(pid)) || (started !== null && started >= search.since)
    if (related && wm.setTopmost(hwnd, false)) {
      expected = null
      return { hwnd, why: 'clignote' }
    }
  }
  // 3. Une page vient d'arriver dans un navigateur : sa fenêtre apparaît ou change de titre. Seulement quand Gamer
  //    Room a ouvert lui-même une page, ou pendant un lancement (le joueur ne voit que l'écran de chargement)
  const wanted = expecting()
  const before = wanted?.before ?? search.titlesBefore
  if (before) {
    for (const w of wm.listTitledWindows()) {
      if (before.get(BigInt(w.hwnd)) === w.title || !isBrowserExe(search.pathOf(w.pid))) continue
      if (!usable(w.hwnd, true) || !wm.setTopmost(w.hwnd, false)) continue
      expected = null
      return { hwnd: w.hwnd, why: wanted ? 'attendue' : 'page' }
    }
  }
  return null
}
