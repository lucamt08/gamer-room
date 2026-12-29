// pas-a-traduire: tout le fichier (ses phrases vont seulement dans le journal)
// Mettre un téléchargement de Steam en route, ou en pause, depuis Gamer Room (la carte « Mise à jour », UpdateCard.tsx).
//
// Steam n'a pas de lien « steam:// » pour ça : seul le gros bouton de la PAGE DU JEU le fait (« Mettre à jour », « Mettre en pause »,
// « Reprendre »…). Gamer Room ouvre donc cette page derrière lui, appuie dessus à la place du joueur, vérifie dans le journal de
// Steam qu'il l'a fait, puis range la fenêtre comme il l'a trouvée. Rien ne se voit.
//  - Jamais sur la page d'un autre jeu : son nom doit être écrit sur la ligne du bouton (windowNodes.ts, `beside`).
//  - Entièrement cachée derrière nous, sa page s'endormirait et ne dirait plus rien d'elle : on la garde éveillée, le temps de la
//    lire seulement (wm.keepAwakeBehind).
//  - Steam n'obéit pas (un mot changé par une de ses mises à jour, personne de connecté, disque plein…) : faux. Le joueur voit alors
//    sa vraie page (openStoreDownloads.ts) : c'est lui qui appuie.

import { shell, type BrowserWindow } from 'electron'
import type { DownloadOrder } from '@shared/downloads'
import type { Game } from '@shared/types'
import { getCurtainWindow, isCurtainCovering } from '../curtain'
import { bringHubToFront, getHub, keepBehindHubAwake } from '../hub'
import { namesOf } from '../installCard/boxGame'
import { STEAM_GO, STEAM_PAUSE } from '../installCard/storeWords'
import { isSteamClientExe } from '../knownLaunchers'
import { isPanelOpen } from '../launcherEmbed'
import { isSteamRunning } from '../steamLibrary'
import { findInWindow, pressNode, whenReaderRests } from '../windowReader'
import * as wm from '../windowManager'
import { isSteamUpToDate, isSteamWorkingOn } from './steamDownloads'

const WORDS: Record<DownloadOrder, string[]> = { go: STEAM_GO, pause: STEAM_PAUSE }

/** On regarde sa page tous les … ms */
const LOOK_MS = 200
/** Le bouton est là depuis ce temps : la page a fini de se dessiner (ms) */
const STILL_MS = 400
/** Appuyé, et toujours rien dans son journal après ce temps : on réessaie (ms), TRIES fois au plus */
const RETRY_MS = 2_500
const TRIES = 3
/** Au-delà, le joueur voit la vraie page (ms) : Steam ouvert, et Steam qu'il faut d'abord démarrer */
const ANSWER_MAX_MS = 10_000
const STARTING_MAX_MS = 45_000
/** Steam qu'on vient de démarrer ouvre encore ses fenêtres (« Offres spéciales »…) : le hub reste devant ce temps-là (ms) */
const STARTING_GUARD_MS = 15_000
const HOLD_MS = 80

/** Où est la page de Steam pour ce jeu (son gros bouton). */
export const steamGamePage = (game: Game): string => `steam://nav/games/details/${game.steamAppId}`

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

const isSteamPid = (pid: number): boolean => pid !== process.pid && isSteamClientExe(wm.getProcessPath(pid))

/** Les fenêtres de Steam, et si elles sont réduites. */
function steamWindows(): Map<bigint, 'open' | 'minimized'> {
  const found = new Map<bigint, 'open' | 'minimized'>()
  for (const { hwnd, pid } of wm.listTitledWindows()) {
    if (isSteamPid(pid)) found.set(BigInt(hwnd), wm.isMinimized(hwnd) ? 'minimized' : 'open')
  }
  return found
}

/** Steam travaille derrière nous (workBehindUs) */
interface Backstage {
  /** Ses nouvelles fenêtres, juste derrière la nôtre : derrière un navigateur agrandi, elles s'endormiraient quand même */
  tuck: () => void
  /** Plus rien à lire : elles peuvent s'endormir */
  sleep: () => void
  /** Plus rien à tenir */
  release: () => void
}

/** Prépare la place, derrière le hub ou derrière l'écran de chargement (lui est déjà au-dessus de tout : rien d'autre à tenir). */
function workBehindUs(): Backstage {
  const loading = isCurtainCovering()
  const window = loading ? getCurtainWindow() : getHub()
  if (!window || !window.isVisible() || window.isMinimized() || isPanelOpen()) return { tuck: () => {}, sleep: () => {}, release: () => {} }
  const ours = wm.hwndFromBuffer(window.getNativeWindowHandle())
  const awake = (on: boolean): void => {
    if (!wm.windowExists(ours) || (!on && isPanelOpen())) return // (un panneau vient de s'ouvrir : c'est lui qui en décide)
    if (loading) wm.keepAwakeBehind(ours, on)
    else keepBehindHubAwake(on)
  }
  const tucked = new Set<bigint>()
  awake(true)
  const letHubGo = loading ? () => {} : holdHub(window, ours)
  return {
    tuck: () => {
      for (const [w, state] of steamWindows()) {
        if (state === 'minimized' || tucked.has(w)) continue
        tucked.add(w)
        wm.tuckBehindOurs(w, ours)
      }
    },
    sleep: () => awake(false),
    release: () => {
      // Ses fenêtres d'abord tout en bas, PUIS le hub n'est plus « toujours au-dessus » (dans l'autre ordre, elles passaient devant lui)
      if (!isPanelOpen()) for (const [w, state] of steamWindows()) if (state === 'open') wm.sendToBack(w)
      letHubGo()
    }
  }
}

/** Le hub est-il tenu devant ce que Steam ouvre ? (La garde d'après annulation, qui le tient aussi, le laisse alors faire) */
let holding = false
export const isHubHeld = (): boolean => holding

/**
 * Le hub reste devant ce que Steam ouvre, et garde la main (comme dans webPlayers.ts). Le joueur passe dans un autre programme, ou un
 * panneau s'ouvre : on n'y touche plus.
 */
function holdHub(hub: BrowserWindow, hwnd: wm.Hwnd): () => void {
  let held = true
  holding = true
  wm.setTopmost(hwnd, true)
  wm.lockForeground(true)
  const letGo = (): void => {
    if (!held) return
    held = holding = false
    clearInterval(timer)
    wm.lockForeground(false)
  }
  const look = (): void => {
    // (Le panneau s'en occupe maintenant, ou un jeu se lance : « toujours au-dessus » est à eux)
    if (hub.isDestroyed() || !hub.isVisible() || isPanelOpen('hub')) return letGo()
    if (!wm.isTopmost(hwnd)) wm.setTopmost(hwnd, true)
    const foreground = wm.getForegroundWindow()
    const pid = foreground === null ? process.pid : wm.getWindowPid(foreground)
    if (foreground === null || pid === process.pid) return
    if (!isSteamPid(pid)) {
      wm.stepBehind(hwnd, foreground)
      return letGo()
    }
    for (const [w, state] of steamWindows()) if (state === 'open') wm.tuckBehindOurs(w, hwnd)
    bringHubToFront()
  }
  const timer = setInterval(() => {
    try {
      look()
    } catch (error) {
      console.error('[steam] Erreur en gardant le hub devant', error)
      letGo()
    }
  }, HOLD_MS)
  return () => {
    if (!held) return
    letGo()
    if (wm.windowExists(hwnd)) wm.setTopmost(hwnd, false)
  }
}

/** Une demande à la fois : Steam n'a qu'une page. */
let last: Promise<unknown> = Promise.resolve()

/**
 * Demande à Steam de mettre ce téléchargement en route (ou en pause). Vrai : il l'a fait. `cancelled` : le joueur a changé d'avis.
 */
export function orderSteam(game: Game, order: DownloadOrder, cancelled: () => boolean = () => false): Promise<boolean> {
  const turn = last.then(() => !cancelled() && ask(game, order, cancelled))
  last = turn.catch(() => false)
  return turn
}

async function ask(game: Game, order: DownloadOrder, cancelled: () => boolean): Promise<boolean> {
  const appId = game.steamAppId
  if (!appId) return false
  const obeyed = (): boolean => (order === 'pause' ? !isSteamWorkingOn(appId) : isSteamWorkingOn(appId) || isSteamUpToDate(appId))
  if (obeyed()) return true

  const before = steamWindows()
  const starting = !isSteamRunning()
  const behind = workBehindUs()
  const names = namesOf(game)
  const startedAt = Date.now()
  let page: bigint | null = null
  let seenAt = 0
  let pressedAt = 0
  let presses = 0
  let done = false
  try {
    await shell.openExternal(steamGamePage(game))
    while (!done && Date.now() - startedAt < (starting ? STARTING_MAX_MS : ANSWER_MAX_MS)) {
      await sleep(LOOK_MS)
      if (cancelled() || isPanelOpen()) break
      done = obeyed()
      if (done) break
      behind.tuck()
      const button = await findButton(WORDS[order], names)
      if (!button) {
        seenAt = 0
        continue
      }
      page = button.hwnd
      seenAt ||= Date.now()
      const ready = Date.now() - seenAt >= STILL_MS && Date.now() - pressedAt >= RETRY_MS
      if (!ready || !button.enabled || cancelled()) continue
      if (presses >= TRIES) break
      presses++
      pressedAt = Date.now()
      await pressNode(button.hwnd, button.node)
    }
    const what = order === 'go' ? 'mise en route' : 'mise en pause'
    if (done) console.log(`[steam] "${game.name}" : ${what} en ${Date.now() - startedAt} ms`)
    else if (!cancelled()) console.warn(`[steam] "${game.name}" : ${what} impossible (${presses ? 'le bouton ne répond pas' : 'bouton pas trouvé'})`)
    return done
  } finally {
    behind.sleep()
    // (Il n'a pas obéi : sa page reste où elle est, derrière. Elle va être montrée au joueur… sauf si un jeu se lance)
    if (done || cancelled() || isCurtainCovering()) await tidy(page, before)
    if (done && starting) setTimeout(behind.release, STARTING_GUARD_MS)
    else behind.release()
  }
}

/** Le bouton qui dit un de ces mots, sur la page de ce jeu, ou null. */
async function findButton(words: string[], names: string[]): Promise<{ hwnd: bigint; node: number; enabled: boolean } | null> {
  for (const [hwnd, state] of steamWindows()) {
    if (state === 'minimized') continue
    const box = (await findInWindow(hwnd, { buttonSaying: words, beside: names }))?.boxes[0]
    if (box) return { hwnd, node: box[0].id, enabled: box[0].enabled }
  }
  return null
}

/** La fenêtre de Steam comme on l'a trouvée : fermée (il reste près de l'horloge), réduite, ou ouverte derrière nous. */
async function tidy(page: bigint | null, before: Map<bigint, 'open' | 'minimized'>): Promise<void> {
  await whenReaderRests() // (jamais fermer une fenêtre pendant qu'elle est lue)
  if (page !== null && !before.has(page) && wm.isWindowShown(page)) wm.requestCloseWindow(page)
  for (const [hwnd, state] of before) if (state === 'minimized' && wm.isWindowShown(hwnd) && !wm.isMinimized(hwnd)) wm.minimizeWithoutFocus(hwnd)
}
