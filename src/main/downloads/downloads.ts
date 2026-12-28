// Le suivi des téléchargements, tous magasins confondus : chaque seconde quand il se passe quelque chose, toutes les 5 s sinon,
// on demande à chaque magasin où il en est (un fichier par magasin dans ce dossier). Gamer Room ne télécharge rien lui-même.
//
//  - l'interface reçoit la liste (pourcentage, temps qui reste…) à chaque changement : renderer/src/downloads/ ;
//  - l'écran de chargement et le lancement d'un jeu ne regardent que le pourcentage (une mise à jour avant de jouer) ;
//  - fini : l'état « installé » du jeu est relu tout de suite, et une petite notification le dit (installedNotice.ts).
//
// Une mise à jour que le magasin garde pour plus tard est dite sous son jeu (« Mise à jour à faire »), pas dans les listes. Le
// joueur la met en route ou en pause depuis Gamer Room (openStoreDownloads.ts) : elle y va, comme une installation, jusqu'à la fin.

import type { Download, DownloadOrder, Downloads, ReadyNotice } from '@shared/downloads'
import type { Game, InstallProgress } from '@shared/types'
import { getHub, onHubVisible } from '../hub'
import { getGame, getGames } from '../library'
import { checkSteamInstalls } from '../steamInstalls'
import { checkEpicInstalls } from '../pcGames/epicInstalls'
import { checkBattleNetInstalls } from '../pcGames/battleNetInstalls'
import { checkRiotInstalls } from '../pcGames/riotInstalls'
import { readBattleNetDownloads } from './battleNetDownloads'
import { DownloadMeter } from './downloadMeter'
import { readEpicDownloads } from './epicDownloads'
import { readRiotDownloads } from './riotDownloads'
import { isSteamUpToDate, readSteamDownloads } from './steamDownloads'
import type { AskedInstall, DownloadReader, StoreDownload } from './storeDownload'

const BUSY_MS = 1_000
const IDLE_MS = 5_000
/** Installation acceptée par le magasin, et toujours rien : on n'affiche « Préparation… » que ce temps-là (ms) */
const PREPARING_MS = 90_000
/** Fenêtre d'un magasin ouverte pour installer : on regarde chaque seconde s'il commence, pendant ce temps-là (ms) */
const WATCHED_MS = 10 * 60_000
/** Téléchargement fini, mais le jeu pas encore vu installé : on laisse ce temps au magasin (ms) */
const SETTLING_MS = 20_000

const READERS: Record<string, DownloadReader> = {
  Steam: readSteamDownloads,
  Epic: readEpicDownloads,
  'Battle.net': readBattleNetDownloads,
  Riot: readRiotDownloads
}

export interface DownloadHandlers {
  /** La liste à montrer dans l'interface a changé */
  onDownloads: (downloads: Downloads) => void
  /** Le pourcentage de chaque téléchargement a changé, mises à jour en attente comprises (lancement d'un jeu) */
  onProgress: (progress: InstallProgress) => void
  /** Un jeu dont on a vu l'installation est prêt ; ou sa mise à jour, demandée depuis Gamer Room, est faite */
  onReady: (notice: ReadyNotice) => void
}

let handlers: DownloadHandlers | null = null
let timer: NodeJS.Timeout | null = null
/** Tout ce qui est en cours, mises à jour en attente comprises */
let current: Downloads = {}
let sentDownloads = '{}'
let sentProgress = '{}'
const asked = new Map<string, AskedInstall>()
const meters = new Map<string, DownloadMeter>()
/** Jeux dont l'installation a été vue ou demandée depuis que Gamer Room est ouvert : eux seuls ont leur notification à la fin */
const followed = new Set<string>()
/** Les mises à jour que le joueur a mises en route, ou en pause, depuis Gamer Room (pareil : leur notification à la fin) */
const askedUpdates = new Set<string>()
/** Téléchargement disparu : le jeu est peut-être fini, son magasin est en train de le noter (numéro → depuis quand) */
const settling = new Map<string, number>()
/** Le jeu qui se lance : l'écran de chargement montre où en est sa mise à jour (watchLaunch) */
let launching: string | null = null

/** Pendant une partie, le hub est caché : on suit plus doucement, et on ne lui envoie rien (il aura tout en revenant) */
const isHubShown = (): boolean => getHub()?.isVisible() ?? false

/** Une mise à jour n'a sa place dans les listes que pendant qu'elle avance (Steam en a souvent une dizaine en attente) */
const isMoving = (state: Download['state']): boolean => state === 'downloading' || state === 'finishing'

/** Les téléchargements à montrer dans l'interface (`quiet` : sous leur jeu seulement). */
export function getDownloads(): Downloads {
  return current
}

/** Le téléchargement de ce jeu (installation ou mise à jour), s'il en a un. */
export function getDownload(gameId: string): Download | undefined {
  return current[gameId]
}

/** Le pourcentage de chaque téléchargement (ceux qui en ont un). */
export function getInstallProgress(): InstallProgress {
  return Object.fromEntries(Object.entries(current).flatMap(([id, d]) => (d.percent === null ? [] : [[id, d.percent] as const])))
}

/** Le téléchargement de ce jeu, en %, ou undefined si rien n'est en cours (gameLauncher.ts : il se met à jour, il n'est pas bloqué). */
export function getDownloadPercent(gameId: string): number | undefined {
  return current[gameId]?.percent ?? undefined
}

/**
 * « Installer » vient d'être demandé pour ce jeu. `accepted` : le magasin l'a accepté (carte « Installer ») ; sinon, seule sa
 * fenêtre a été ouverte.
 */
export function noteInstallAsked(gameId: string, accepted: boolean, diskBytes: number | null = null): void {
  const now = Date.now()
  asked.set(gameId, { at: now, openedAt: (accepted && asked.get(gameId)?.openedAt) || now, accepted, diskBytes })
  followed.add(gameId)
  if (accepted) check()
  else schedule()
}

/** Le joueur s'occupe de ce téléchargement depuis Gamer Room (mis en route, en pause…) : une mise à jour est alors suivie jusqu'au bout. */
export function noteOrder(game: Game): void {
  if (game.installed !== false) askedUpdates.add(game.id)
  check()
}

/** Un jeu se lance (null : il est là, ou plus rien ne se lance). S'il vient d'un magasin, on regarde de près où en est sa mise à jour. */
export function watchLaunch(gameId: string | null): void {
  const game = gameId ? getGame(gameId) : undefined
  const next = game && (game.steamAppId || game.source) ? game.id : null
  if (next === launching) return
  launching = next
  if (handlers) schedule()
}

/** Un jeu a changé (les suivis steamInstalls.ts, epicInstalls.ts…). Prêt, et on l'a vu s'installer : c'est fini. */
export function noteGameUpdated(game: Game): void {
  if (game.installed === false || !followed.delete(game.id)) return
  asked.delete(game.id)
  settling.delete(game.id)
  handlers?.onReady({ game, update: false })
  // Le bandeau et la jaquette n'ont plus à parler de lui (tout de suite, pas à la prochaine seconde ; mais après la
  // vérification en cours, si c'est elle qui vient de le voir installé)
  if (timer) clearTimeout(timer)
  timer = setTimeout(check, 0)
}

/** Relit tout de suite si ce jeu est installé (sans attendre le prochain passage de son suivi). */
function checkInstalled(game: Game): void {
  if (game.steamAppId) checkSteamInstalls()
  else if (game.source === 'epic') checkEpicInstalls()
  else if (game.source === 'battlenet') checkBattleNetInstalls()
  else if (game.source === 'riot') checkRiotInstalls()
}

function toDownload(found: StoreDownload, now: number): Download {
  const { state, done, total, update } = found
  let meter = meters.get(found.gameId)
  if (!meter) meters.set(found.gameId, (meter = new DownloadMeter()))
  const percent = found.percent ?? (done !== null && total ? (done / total) * 100 : null)
  // (Le magasin qui ne donne qu'un pourcentage : le temps se calcule aussi bien avec)
  if (state === 'downloading' && percent !== null) meter.note(done ?? percent, now)
  else meter.reset()
  return {
    state,
    percent: percent === null ? null : Math.max(0, Math.min(99, Math.floor(percent))),
    doneBytes: done,
    totalBytes: total,
    secondsLeft: state === 'downloading' ? meter.secondsLeft(total ?? (percent === null ? null : 100), now) : null,
    update,
    quiet: update && !isMoving(state) && !askedUpdates.has(found.gameId),
    playable: found.playable ?? false
  }
}

/** Demandé, et le magasin n'en parle pas encore. */
const PREPARING: Download = {
  state: 'preparing',
  percent: null,
  doneBytes: null,
  totalBytes: null,
  secondsLeft: null,
  update: false,
  quiet: false,
  playable: false
}

/** Cette mise à jour n'est plus là : est-elle faite ? (Sinon, elle a été annulée dans le magasin.) */
function isUpdateDone(game: Game, before: Download): boolean {
  if (game.steamAppId && !simulated) return isSteamUpToDate(game.steamAppId)
  return before.state === 'finishing' || (before.percent ?? 0) >= 90
}

/** Les téléchargements imités par le robot testeur, au lieu des vrais (testBridge.ts). */
let simulated: StoreDownload[] | null = null
export function simulateDownloads(downloads: StoreDownload[] | null): void {
  simulated = downloads
  check()
}
/** … le magasin imité obéit : vrai (rien n'est demandé au vrai). */
export function simulateOrder(gameId: string, order: DownloadOrder): boolean {
  if (!simulated) return false
  simulated = simulated.map((d) => (d.gameId === gameId ? { ...d, state: order === 'go' ? 'downloading' : 'paused' } : d))
  const game = getGame(gameId)
  if (game) noteOrder(game)
  return true
}

function readStores(): StoreDownload[] {
  if (simulated) return simulated
  const games = getGames()
  return Object.entries(READERS).flatMap(([store, read]) => {
    try {
      return read(games, asked)
    } catch (error) {
      console.error(`[telechargements] ${store} : lecture impossible`, error) // pas-a-traduire
      return []
    }
  })
}

/** Une vérification complète. */
function look(): void {
  const now = Date.now()
  const found = readStores()
  const next: Downloads = Object.fromEntries(found.map((d) => [d.gameId, toDownload(d, now)]))

  // Accepté par le magasin, mais il n'en parle pas encore
  for (const [id, { at, accepted }] of asked) {
    if (next[id]) continue
    if (!accepted) {
      if (now - at > WATCHED_MS) asked.delete(id)
      continue
    }
    if (current[id] && current[id].state !== 'preparing') continue // (il en a parlé, et n'en parle plus : voir plus bas)
    if (now - at > PREPARING_MS || getGame(id)?.installed !== false) asked.delete(id)
    else next[id] = PREPARING
  }

  // Disparu : fini, ou annulé dans le magasin. On relit tout de suite l'état du jeu ; en attendant, il « se range ».
  for (const [id, before] of Object.entries(current)) {
    if (next[id]) continue
    const game = getGame(id)
    if (before.update) {
      if (askedUpdates.delete(id) && game && isUpdateDone(game, before)) handlers?.onReady({ game, update: true })
      continue
    }
    if (before.state === 'preparing' || !game || game.installed !== false) continue
    const since = settling.get(id) ?? now
    settling.set(id, since)
    checkInstalled(game)
    const almostDone = before.state === 'finishing' || (before.percent ?? 100) >= 90
    if (getGame(id)?.installed === false && almostDone && now - since < SETTLING_MS) {
      next[id] = { ...before, state: 'finishing', secondsLeft: null }
    } else {
      settling.delete(id)
      if (getGame(id)?.installed === false) {
        asked.delete(id)
        followed.delete(id)
        console.log(`[telechargements] "${game.name}" : arrêté avant la fin`) // pas-a-traduire
      }
    }
  }

  for (const [id, d] of Object.entries(next)) {
    if (!current[id]) console.log(`[telechargements] "${getGame(id)?.name}" : ${d.update ? 'mise à jour' : 'installation'} (${d.state})`) // pas-a-traduire
    if (!d.update) followed.add(id)
  }
  for (const id of meters.keys()) if (!next[id]) meters.delete(id)
  current = next
  send()
}

/** Prévient l'écran de chargement et l'interface, seulement si quelque chose a changé. */
function send(): void {
  const progress = getInstallProgress()
  const progressText = JSON.stringify(progress)
  if (progressText !== sentProgress) {
    sentProgress = progressText
    handlers?.onProgress(progress)
  }
  if (!isHubShown()) return
  const downloads = getDownloads()
  // (les octets changent à chaque seconde : ils partent avec le reste, pas tout seuls, sinon tout le hub se redessinerait)
  const text = JSON.stringify(Object.entries(downloads).map(([id, d]) => [id, d.state, d.percent, d.secondsLeft, d.totalBytes, d.quiet, d.playable]))
  if (text !== sentDownloads) {
    sentDownloads = text
    handlers?.onDownloads(downloads)
  }
}

function schedule(): void {
  if (timer) clearTimeout(timer)
  const busy = Object.values(current).some((d) => d.state !== 'queued' && d.state !== 'paused') || asked.size > 0
  timer = setTimeout(check, launching || (busy && isHubShown()) ? BUSY_MS : IDLE_MS)
}

function check(): void {
  if (!handlers) return
  try {
    look()
  } catch (error) {
    console.error('[telechargements] Erreur pendant le suivi', error) // pas-a-traduire
  }
  schedule()
}

/** Démarre le suivi (une seule fois, au démarrage, après les suivis « installé ou non »). */
export function startDownloads(on: DownloadHandlers): void {
  if (handlers) return
  handlers = on
  onHubVisible((visible) => visible && check())
  check()
}
