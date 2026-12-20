// Fil à part qui lit la liste de Ludusavi (manifest.yaml, ≈ 18 Mo) et n'en garde que les jeux demandés.
//
// Pourquoi un fil séparé ? Lire un si gros fichier prend quelques secondes : dans le processus principal, l'interface
// ne recevrait plus ni la manette ni la souris pendant ce temps (règle « processus principal = souris et clavier »,
// CLAUDE.md). Ici, rien d'autre ne tourne ; le fil s'arrête dès qu'il a répondu, et sa mémoire est rendue.
//
// Reçoit (workerData) : { file, queries: ManifestQuery[] }. Répond (postMessage) : { games: { [gameId]: ManifestGame } }
// ou { error }. Démarré par manifest.ts.

import { readFileSync } from 'node:fs'
import { parentPort, workerData } from 'node:worker_threads'
import { load } from 'js-yaml'
import { gameKey } from '@shared/duplicates'
import type { ManifestGame, ManifestPath, ManifestQuery, ManifestWhen } from './manifestEntry'

/** Une entrée de la liste telle qu'elle est écrite dans le fichier (seulement ce qu'on lit). */
interface RawEntry {
  files?: Record<string, { tags?: string[]; when?: ManifestWhen[] } | null>
  installDir?: Record<string, unknown>
  steam?: { id?: number }
  gog?: { id?: number }
  id?: { steamExtra?: number[]; gogExtra?: number[] }
  cloud?: Record<string, boolean>
  alias?: string
}

function compact(title: string, raw: RawEntry): ManifestGame {
  const files: ManifestPath[] = Object.entries(raw.files ?? {}).map(([path, info]) => ({
    path,
    tags: Array.isArray(info?.tags) ? info.tags.map(String) : [],
    when: Array.isArray(info?.when) ? info.when.map((w) => ({ os: w?.os, store: w?.store })) : []
  }))
  return {
    title,
    files,
    installDirs: Object.keys(raw.installDir ?? {}),
    cloud: Object.entries(raw.cloud ?? {})
      .filter(([, on]) => on)
      .map(([store]) => store)
  }
}

function run(): void {
  const { file, queries } = workerData as { file: string; queries: ManifestQuery[] }
  const manifest = load(readFileSync(file, 'utf-8')) as Record<string, RawEntry> | null
  if (!manifest || typeof manifest !== 'object') throw new Error('Liste de Ludusavi illisible')

  // Index : numéro Steam → nom, numéro GOG → nom, nom simplifié → nom (gameKey : majuscules, ™, ponctuation)
  const bySteam = new Map<number, string>()
  const byGog = new Map<number, string>()
  const byName = new Map<string, string>()
  for (const [title, entry] of Object.entries(manifest)) {
    if (!entry || typeof entry !== 'object') continue
    if (typeof entry.steam?.id === 'number' && !bySteam.has(entry.steam.id)) bySteam.set(entry.steam.id, title)
    for (const extra of entry.id?.steamExtra ?? []) if (!bySteam.has(extra)) bySteam.set(extra, title)
    if (typeof entry.gog?.id === 'number' && !byGog.has(entry.gog.id)) byGog.set(entry.gog.id, title)
    for (const extra of entry.id?.gogExtra ?? []) if (!byGog.has(extra)) byGog.set(extra, title)
    const key = gameKey(title)
    if (key && !byName.has(key)) byName.set(key, title)
  }

  const games: Record<string, ManifestGame> = {}
  for (const q of queries) {
    let title =
      (q.steamAppId !== null ? bySteam.get(q.steamAppId) : undefined) ??
      (q.gogId !== null ? byGog.get(q.gogId) : undefined) ??
      byName.get(gameKey(q.name))
    // Un « alias » renvoie vers le vrai nom du jeu dans la liste (une seule fois, jamais en boucle)
    const alias = title ? manifest[title]?.alias : undefined
    if (alias && manifest[alias]) title = alias
    if (title && manifest[title]) games[q.gameId] = compact(title, manifest[title])
  }
  parentPort?.postMessage({ games })
}

try {
  run()
} catch (error) {
  parentPort?.postMessage({ error: error instanceof Error ? error.message : String(error) })
}
