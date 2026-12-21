// Où le launcher Epic note ses jeux : TOUS les endroits connus, lus ensemble.
//
// Epic a changé de launcher (décembre 2026) : l'ancien notait chaque jeu installé dans un fichier de
// C:\ProgramData\Epic\EpicGamesLauncher\Data\Manifests ; le nouveau a VIDÉ ce dossier et note tout ailleurs.
// Gamer Room ne lisait que l'ancien endroit : tous les jeux Epic sont passés « Non installé » d'un coup.
// D'où la règle de ce fichier : on lit chaque endroit connu, sans en préférer un, et on réunit ce qu'on y trouve.
// Un endroit absent ou illisible ne compte pas, il ne « vide » jamais la liste. Epic change encore de place ?
// Ajouter ici une fonction de lecture de plus, rien d'autre à toucher.
//
//  Jeux installés
//   1. ancien launcher : …\ProgramData\Epic\EpicGamesLauncher\Data\Manifests\<…>.item (un JSON par jeu)
//   2. nouveau launcher : %LOCALAPPDATA%\com.epicgames.eglv2\installations.jsonl (une ligne de JSON par jeu ;
//      pas de nom du jeu dedans : il vient du catalogue)
//  Catalogue (la bibliothèque du compte : nom, jeu ou logiciel, identifiants)
//   1. ancien : …\EpicGamesLauncher\Data\Catalog\catcache.bin (du JSON en Base64)
//   2. nouveau : …\com.epicgames.eglv2\cache\prod\catalog-cache.json
//  Jamais lus : les fichiers du COMPTE du nouveau launcher (dossier auth).

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, normalize } from 'node:path'

/** Un jeu (ou logiciel) qu'Epic dit avoir installé. */
export interface EpicInstall {
  /** Identifiant du jeu chez Epic (« AppName », appelé « artifactId » par le nouveau launcher) */
  appName: string
  namespace: string
  itemId: string
  /** Dossier d'installation */
  folder: string
  /** Le .exe à lancer, relatif au dossier ('' = pas indiqué) */
  exe: string
  /** Nom affiché ('' = pas indiqué ici : voir le catalogue) */
  name: string
  /** Est-ce un jeu ? null = pas indiqué ici (voir le catalogue) */
  isGame: boolean | null
  /** Téléchargement terminé ? */
  complete: boolean
  sizeBytes: number | null
}

/** Un produit de la bibliothèque du compte Epic. */
export interface EpicCatalogItem {
  title: string
  namespace: string
  itemId: string
  /** AppName de sa version Windows */
  appName: string
  isGame: boolean
}

const programData = (): string => process.env['ProgramData'] ?? 'C:\\ProgramData'
/** Dossier de l'ancien launcher */
const oldData = (): string => join(programData(), 'Epic', 'EpicGamesLauncher', 'Data')
/** Dossier du nouveau launcher ('' si Windows ne dit pas où est LOCALAPPDATA) */
const newData = (): string => (process.env['LOCALAPPDATA'] ? join(process.env['LOCALAPPDATA'], 'com.epicgames.eglv2') : '')

const str = (value: unknown): string => (typeof value === 'string' ? value : '')

// --- Jeux installés ---------------------------------------------------------------------------------------

/** Ancien launcher : un fichier .item par jeu. */
function fromManifests(): EpicInstall[] {
  const folder = join(oldData(), 'Manifests')
  const found: EpicInstall[] = []
  let files: string[] = []
  try {
    files = readdirSync(folder).filter((f) => f.toLowerCase().endsWith('.item'))
  } catch {
    return found
  }
  for (const file of files) {
    try {
      const item = JSON.parse(readFileSync(join(folder, file), 'utf8')) as Record<string, unknown>
      const categories = Array.isArray(item['AppCategories']) ? (item['AppCategories'] as unknown[]) : null
      found.push({
        appName: str(item['AppName']),
        namespace: str(item['CatalogNamespace']),
        itemId: str(item['CatalogItemId']),
        folder: str(item['InstallLocation']),
        exe: str(item['LaunchExecutable']),
        name: str(item['DisplayName']),
        isGame: categories ? categories.includes('games') : null,
        complete: item['bIsIncompleteInstall'] !== true,
        sizeBytes: Number(item['InstallSize']) || null
      })
    } catch {
      // fichier illisible : on passe au suivant
    }
  }
  return found
}

/** Nouveau launcher : une ligne de JSON par jeu (la première ligne est un en-tête, sans dossier). */
function fromInstallations(): EpicInstall[] {
  const found: EpicInstall[] = []
  if (!newData()) return found
  let lines: string[] = []
  try {
    lines = readFileSync(join(newData(), 'installations.jsonl'), 'utf8').split(/\r?\n/)
  } catch {
    return found
  }
  for (const line of lines) {
    if (!line.trim()) continue
    try {
      const item = JSON.parse(line) as Record<string, unknown>
      if (!str(item['dir'])) continue // (l'en-tête)
      if (str(item['platform']) && str(item['platform']) !== 'Windows') continue
      found.push({
        appName: str(item['artifactId']),
        namespace: str(item['namespace']),
        itemId: str(item['itemId']),
        folder: str(item['dir']),
        exe: str(item['launchExecutable']),
        name: '',
        isGame: null,
        complete: item['complete'] !== false,
        sizeBytes: null
      })
    } catch {
      // ligne illisible (fichier en cours d'écriture) : on passe à la suivante
    }
  }
  return found
}

/**
 * Tout ce qu'Epic dit avoir installé, tous endroits réunis (un jeu noté aux deux endroits n'est rendu qu'une fois,
 * ses renseignements complétés l'un par l'autre). Dossiers au format de Windows.
 */
export function readEpicInstalls(): EpicInstall[] {
  const byApp = new Map<string, EpicInstall>()
  for (const install of [...fromManifests(), ...fromInstallations()]) {
    if (!install.appName || !install.folder) continue
    const entry = { ...install, folder: normalize(install.folder) }
    const known = byApp.get(entry.appName)
    if (!known) {
      byApp.set(entry.appName, entry)
      continue
    }
    byApp.set(entry.appName, {
      ...known,
      namespace: known.namespace || entry.namespace,
      itemId: known.itemId || entry.itemId,
      exe: known.exe || entry.exe,
      name: known.name || entry.name,
      isGame: known.isGame ?? entry.isGame,
      complete: known.complete && entry.complete,
      sizeBytes: known.sizeBytes ?? entry.sizeBytes
    })
  }
  return [...byApp.values()]
}

/** Le launcher Epic est-il sur ce PC (l'ancien ou le nouveau : leurs dossiers de données) ? */
export function isEpicInstalled(): boolean {
  return existsSync(oldData()) || (!!newData() && existsSync(newData()))
}

// --- Catalogue --------------------------------------------------------------------------------------------

/** Un produit du catalogue (même forme dans l'ancien et le nouveau), ou null s'il n'a pas de version Windows. */
function catalogItem(raw: unknown): EpicCatalogItem | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const categories = Array.isArray(item['categories']) ? (item['categories'] as { path?: string }[]).map((c) => c?.path) : []
  const releases = Array.isArray(item['releaseInfo']) ? (item['releaseInfo'] as { appId?: string; platform?: string[] }[]) : []
  const release = releases.find((r) => r?.appId && (!Array.isArray(r.platform) || r.platform.includes('Windows')))
  const title = str(item['title']).replace(/[®™©]/g, '').trim()
  if (!title || !release?.appId || !str(item['namespace']) || !str(item['id'])) return null
  return { title, namespace: str(item['namespace']), itemId: str(item['id']), appName: release.appId, isGame: categories.includes('games') }
}

/** Ancien catalogue : une liste de produits, en JSON encodé en Base64. */
function parseOldCatalog(text: string): EpicCatalogItem[] {
  const items = JSON.parse(Buffer.from(text.trim(), 'base64').toString('utf8')) as unknown
  return Array.isArray(items) ? items.map(catalogItem).filter((i): i is EpicCatalogItem => i !== null) : []
}

/** Nouveau catalogue : { items: { <id>: { item: {…} } } }. */
function parseNewCatalog(text: string): EpicCatalogItem[] {
  const root = JSON.parse(text) as { items?: Record<string, { item?: unknown }> }
  if (!root.items || typeof root.items !== 'object') return []
  return Object.values(root.items)
    .map((entry) => catalogItem(entry?.item))
    .filter((i): i is EpicCatalogItem => i !== null)
}

/** Les catalogues déjà lus (gros fichiers, relus toutes les 10 s par le suivi : on ne les relit que s'ils ont changé) */
const catalogCache = new Map<string, { stamp: string; items: EpicCatalogItem[] }>()

function readCatalogFile(file: string, parse: (text: string) => EpicCatalogItem[]): EpicCatalogItem[] {
  try {
    const stat = statSync(file)
    const stamp = `${stat.mtimeMs}:${stat.size}`
    const known = catalogCache.get(file)
    if (known?.stamp === stamp) return known.items
    const items = parse(readFileSync(file, 'utf8'))
    catalogCache.set(file, { stamp, items })
    return items
  } catch {
    return catalogCache.get(file)?.items ?? [] // absent, ou en cours d'écriture : ce qu'on savait déjà
  }
}

/** La bibliothèque du compte Epic, tous catalogues réunis (un produit par AppName ; le nouveau catalogue d'abord). */
export function readEpicCatalog(): EpicCatalogItem[] {
  const byApp = new Map<string, EpicCatalogItem>()
  const sources = [
    ...(newData() ? [readCatalogFile(join(newData(), 'cache', 'prod', 'catalog-cache.json'), parseNewCatalog)] : []),
    readCatalogFile(join(oldData(), 'Catalog', 'catcache.bin'), parseOldCatalog)
  ]
  for (const items of sources) for (const item of items) if (!byApp.has(item.appName)) byApp.set(item.appName, item)
  return [...byApp.values()]
}
