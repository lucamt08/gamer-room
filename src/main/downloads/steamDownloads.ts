// Les téléchargements de Steam : installations, et mises à jour des jeux installés.
//  - quels jeux : ceux dont le fichier appmanifest dit qu'il reste à télécharger (tous relus toutes les 5 s par steamInstalls.ts ;
//    ici, seulement ceux-là, chaque seconde) ;
//  - combien : steamDownloadEstimate.ts (en direct) ;
//  - ce que Steam en fait (en route, en attente, en pause) : steamDownloadLog.ts.

import type { Download } from '@shared/downloads'
import { findSteamFolder, isSteamRunning, readManifest, type SteamManifest } from '../steamLibrary'
import { readSteamActivities, type SteamActivity } from '../steamDownloadLog'
import { estimateProgress } from '../steamDownloadEstimate'
import type { DownloadReader, StoreDownload } from './storeDownload'

/** Il reste quelque chose à télécharger pour ce jeu (installation, ou mise à jour pas encore arrivée en entier) */
function isIncomplete(m: SteamManifest): boolean {
  if (!m.installed) return m.bytesToDownload > 0
  return m.updateRequired && m.bytesToDownload > 0 && m.bytesDownloaded < m.bytesToDownload
}

let incomplete: number[] = []

/** Tous les fichiers de Steam viennent d'être relus (steamInstalls.ts) : on retient les jeux qui téléchargent. */
export function noteSteamManifests(manifests: Iterable<SteamManifest>): void {
  incomplete = [...manifests].filter(isIncomplete).map((m) => m.appId)
}

/** `activity` : undefined quand le journal de Steam ne parle pas de ce jeu (on ne se fie alors qu'à son fichier). */
function stateOf(m: SteamManifest, activity: SteamActivity | undefined, started: boolean): Download['state'] {
  if (activity ? activity.suspended : m.paused) return 'paused'
  if (activity && !activity.running) return 'queued'
  if (m.bytesToDownload === 0 || (activity?.phase === 'preparing' && !started)) return 'preparing'
  return activity?.phase === 'finishing' ? 'finishing' : 'downloading'
}

export const readSteamDownloads: DownloadReader = (games, asked) => {
  const steamGames = new Map(games.flatMap((g) => (g.steamAppId ? [[g.steamAppId, g] as const] : [])))
  // Les installations qu'on vient de demander : regardées tout de suite, sans attendre la prochaine lecture complète
  const waited = [...steamGames].filter(([, game]) => asked.has(game.id) && game.installed === false).map(([appId]) => appId)
  const ids = [...new Set([...incomplete.filter((id) => steamGames.has(id)), ...waited])]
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
    if (m.installed && !isIncomplete(m)) continue // (fini)
    const accepted = asked.get(game.id)?.accepted
    // Rien à télécharger encore : seulement si Steam s'y prépare vraiment (il laisse de vieux fichiers vides derrière lui)
    if (!isIncomplete(m) && !accepted && !(running && activity?.running)) continue
    const { done, total } = progress.get(m.appId) ?? { done: 0, total: 0 }
    const state = running ? stateOf(m, activity, done > 0) : 'paused'
    found.push({ gameId: game.id, state, done: total ? done : null, total: total || null, update: m.installed })
  }
  return found
}
