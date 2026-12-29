// Les téléchargements de Steam : installations, et mises à jour des jeux installés.
//  - quels jeux : ceux dont le fichier appmanifest dit qu'il reste à télécharger (tous relus toutes les 5 s par steamInstalls.ts ;
//    ici, seulement ceux-là, chaque seconde) ;
//  - combien : steamDownloadEstimate.ts (en direct) ;
//  - ce que Steam en fait (en route, en attente, en pause) : steamDownloadLog.ts.

import type { Download } from '@shared/downloads'
import { shouldSkipLauncher } from '@shared/launch'
import { findSteamFolder, isSteamRunning, readManifest, type SteamManifest } from '../steamLibrary'
import { readSteamActivities, type SteamActivity } from '../steamDownloadLog'
import { estimateProgress } from '../steamDownloadEstimate'
import type { DownloadReader, StoreDownload } from './storeDownload'

/** Steam a quelque chose à faire pour ce jeu : l'installer, ou le mettre à jour (il ne sait pas toujours d'avance combien d'octets) */
const isUnfinished = (m: SteamManifest): boolean => (m.installed ? m.updateRequired : m.bytesToDownload > 0)
/** Tout est arrivé : il ne reste à Steam qu'à ranger les fichiers */
const hasArrived = (m: SteamManifest): boolean => m.installed && m.bytesToDownload > 0 && m.bytesDownloaded >= m.bytesToDownload
/** Il reste des octets à télécharger, et on sait combien */
const isIncomplete = (m: SteamManifest): boolean => isUnfinished(m) && m.bytesToDownload > 0 && !hasArrived(m)

let unfinished: number[] = []

/** Tous les fichiers de Steam viennent d'être relus (steamInstalls.ts) : on retient les jeux dont il s'occupe. */
export function noteSteamManifests(manifests: Iterable<SteamManifest>): void {
  unfinished = [...manifests].filter(isUnfinished).map((m) => m.appId)
}

/** Steam s'occupe-t-il de ce jeu EN CE MOMENT ? (Il le note aussitôt dans son journal.) */
export function isSteamWorkingOn(appId: number): boolean {
  const folder = findSteamFolder()
  return !!folder && !!readSteamActivities(folder).get(appId)?.running
}

/** Ce jeu est-il installé, sans mise à jour à faire ? (Faux aussi quand son fichier ne se lit pas : on ne sait pas.) */
export function isSteamUpToDate(appId: number): boolean {
  const folder = findSteamFolder()
  const m = folder ? readManifest(folder, appId) : null
  return !!m && m.installed && !m.updateRequired
}

/** `activity` : undefined quand le journal de Steam ne parle pas de ce jeu (on ne se fie alors qu'à son fichier). */
function stateOf(m: SteamManifest, activity: SteamActivity | undefined, started: boolean): Download['state'] {
  if (activity ? activity.suspended : m.paused) return 'paused'
  // (Une mise à jour dont le journal ne dit rien n'a pas commencé : elle attend)
  if (activity ? !activity.running : m.installed) return 'queued'
  if (m.bytesToDownload === 0 || (activity?.phase === 'preparing' && !started)) return 'preparing'
  return activity?.phase === 'finishing' || hasArrived(m) ? 'finishing' : 'downloading'
}

export const readSteamDownloads: DownloadReader = (games, asked) => {
  const steamGames = new Map(games.flatMap((g) => (g.steamAppId ? [[g.steamAppId, g] as const] : [])))
  // Les installations qu'on vient de demander : regardées tout de suite, sans attendre la prochaine lecture complète
  const waited = [...steamGames].filter(([, game]) => asked.has(game.id) && game.installed === false).map(([appId]) => appId)
  const ids = [...new Set([...unfinished.filter((id) => steamGames.has(id)), ...waited])]
  if (ids.length === 0) return []
  const folder = findSteamFolder()
  if (!folder) return []

  const running = isSteamRunning()
  const activities = readSteamActivities(folder)
  const manifests = ids.map((id) => readManifest(folder, id)).filter((m) => m !== null)
  const downloading = manifests.filter(isIncomplete)
  const known = downloading.some((m) => activities.has(m.appId))
  const active = downloading.find((m) => activities.get(m.appId)?.running)
  const progress = estimateProgress(folder, downloading, !running ? null : known ? (active?.appId ?? null) : undefined)

  const found: StoreDownload[] = []
  for (const m of manifests) {
    const game = steamGames.get(m.appId)!
    const activity = activities.get(m.appId)
    const working = running && !!activity?.running
    if (m.installed && (!isUnfinished(m) || (hasArrived(m) && !working))) continue // (fini)
    const accepted = asked.get(game.id)?.accepted
    // Rien à télécharger encore : seulement si Steam s'y prépare vraiment (il laisse de vieux fichiers vides derrière lui)
    if (!m.installed && !isIncomplete(m) && !accepted && !working) continue
    const { done, total } = progress.get(m.appId) ?? { done: m.bytesDownloaded, total: m.bytesToDownload }
    const state = running ? stateOf(m, activity, done > 0) : 'paused'
    found.push({
      gameId: game.id,
      state,
      done: total ? done : null,
      total: total || null,
      update: m.installed,
      // (Lancé par son vrai .exe, Steam ouvert, il démarre tel qu'il est. Par Steam, la mise à jour passe toujours d'abord.
      //  Pas pendant que Steam remplace ses fichiers.)
      playable: m.installed && running && state !== 'finishing' && shouldSkipLauncher(game)
    })
  }
  return found
}
