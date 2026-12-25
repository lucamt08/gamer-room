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
//  Dossier où Epic installe d'habitude (carte « Installer », installCard/places.ts)
//   1. nouveau : …\com.epicgames.eglv2\settings\app-settings.json (defaultInstallDir)
//   2. ancien : %LOCALAPPDATA%\EpicGamesLauncher\Saved\Config\Windows*\GameUserSettings.ini (DefaultAppInstallLocation)
//  Téléchargement en cours (downloads/epicDownloads.ts), nouveau launcher seulement :
//   …\com.epicgames.eglv2\download\queue.json (sa file d'attente), logs\EpicGamesLauncher_<date>.log (ce qu'il en fait),
//   cache\prod\whole-build-size-cache.json (la place que prendra chaque jeu)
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
  /** Quand Epic a écrit cette ligne, à la seconde près (ms ; 0 = pas indiqué). Nouveau launcher seulement */
  writtenAt?: number
}

/** Un produit de la bibliothèque du compte Epic. */
export interface EpicCatalogItem {
  title: string
  namespace: string
  itemId: string
  /** AppName de sa version Windows */
  appName: string
  isGame: boolean
  /** Epic le confie au launcher de son éditeur (« UbisoftConnect »…) : c'est lui qui l'installe. null = Epic s'en occupe */
  managedBy: string | null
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

/**
 * Nouveau launcher : une ligne de JSON par jeu (la première ligne est un en-tête). Il ne corrige jamais une ligne : il en ajoute
 * une à chaque étape (« complete: false » quand une installation ou une mise à jour commence, puis « true »), et une ligne sans
 * dossier quand le jeu est désinstallé. La DERNIÈRE ligne d'un jeu dit donc vrai.
 */
function fromInstallations(): EpicInstall[] {
  const found = new Map<string, EpicInstall>()
  if (!newData()) return []
  let lines: string[] = []
  try {
    lines = readFileSync(join(newData(), 'installations.jsonl'), 'utf8').split(/\r?\n/)
  } catch {
    return []
  }
  for (const line of lines) {
    if (!line.trim()) continue
    try {
      const item = JSON.parse(line) as Record<string, unknown>
      const id = str(item['installationId']) || str(item['artifactId'])
      if (!str(item['dir'])) {
        found.delete(id) // (désinstallé ; l'en-tête, lui, n'a pas de numéro)
        continue
      }
      if (str(item['platform']) && str(item['platform']) !== 'Windows') continue
      found.set(id, {
        appName: str(item['artifactId']),
        namespace: str(item['namespace']),
        itemId: str(item['itemId']),
        folder: str(item['dir']),
        exe: str(item['launchExecutable']),
        name: '',
        isGame: null,
        complete: item['complete'] !== false,
        sizeBytes: null,
        writtenAt: Date.parse(str(item['writtenAt'])) || 0
      })
    } catch {
      // ligne illisible (fichier en cours d'écriture) : on passe à la suivante
    }
  }
  return [...found.values()]
}

/**
 * Tout ce qu'Epic dit avoir installé, tous endroits réunis (un jeu noté aux deux endroits n'est rendu qu'une fois,
 * ses renseignements complétés l'un par l'autre ; pour son dossier et « fini ou pas », c'est le nouveau launcher qui sait).
 * Dossiers au format de Windows.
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
      folder: entry.folder,
      complete: entry.complete,
      sizeBytes: known.sizeBytes ?? entry.sizeBytes
    })
  }
  // (Le nouveau launcher ne note pas la taille dans sa liste, mais il l'a calculée en ouvrant sa boîte « Installer »)
  return [...byApp.values()].map((i) => (i.sizeBytes ? i : { ...i, sizeBytes: readEpicInstallSize(i.appName) }))
}

/**
 * Quand Epic a-t-il commencé à installer ce jeu (ms, à la seconde près) ? null : pas depuis `since`, ou il a fini. (Le nouveau
 * launcher ajoute une ligne à sa liste dès le début, avec « complete: false ».)
 * ⚠️ C'est la date de SA ligne qui compte, jamais celle du fichier : World War Z, abandonné trois semaines plus tôt et resté « pas
 * fini », « se téléchargeait » dès que Control ajoutait sa ligne (Isaac, le 24/12/2026).
 */
export function epicStartedAt(appName: string, since: number): number | null {
  if (!newData() || !appName) return null
  try {
    if (statSync(join(newData(), 'installations.jsonl')).mtimeMs < since) return null // (rien de neuf : inutile de tout relire)
  } catch {
    return null
  }
  const install = fromInstallations().find((i) => i.appName === appName)
  const at = install?.writtenAt ?? 0
  return install && !install.complete && at >= since - 1_000 ? at : null
}

/** Le dossier où Epic installe ce jeu (ou a commencé à l'installer), ou null. */
export function epicFolderOf(appName: string): string | null {
  return fromInstallations().find((i) => i.appName === appName)?.folder ?? null
}

// --- Téléchargement en cours -------------------------------------------------------------------------------

/** Les jeux dans la file d'attente d'Epic (téléchargement en cours, en attente ou en pause) : leur AppName → en pause ? */
export function readEpicQueue(appNames: string[]): Map<string, boolean> {
  const queued = new Map<string, boolean>()
  try {
    const queue = JSON.parse(readFileSync(join(newData(), 'download', 'queue.json'), 'utf8')) as { operations?: unknown }
    for (const operation of Array.isArray(queue.operations) ? (queue.operations as unknown[]) : []) {
      // (On ne connaît pas toutes ses cases : on y cherche le jeu, et le mot « paused »)
      const text = JSON.stringify(operation)
      const name = appNames.find((n) => text.includes(`"${n}"`) || text.includes(`:${n}"`))
      if (name) queued.set(name, /"paused(ByUser)?":true|:"paused"/i.test(text))
    }
  } catch {
    // (pas le nouveau launcher, ou file en cours d'écriture)
  }
  return queued
}

/** La place que prendra ce jeu, en octets, si Epic l'a déjà calculée (il le fait en ouvrant sa boîte « Installer »). */
export function readEpicInstallSize(appName: string): number | null {
  try {
    const sizes = JSON.parse(readFileSync(join(newData(), 'cache', 'prod', 'whole-build-size-cache.json'), 'utf8')) as {
      entries?: Record<string, { installSize?: unknown }>
    }
    const entry = Object.entries(sizes.entries ?? {}).find(([id]) => id.endsWith(`:${appName}`))
    return Number(entry?.[1]?.installSize) || null
  } catch {
    return null
  }
}

/** Le journal du nouveau launcher (le plus récent), ou null. */
export function findEpicLog(): string | null {
  if (!newData()) return null
  const folder = join(newData(), 'logs')
  try {
    // (leur nom contient la date : le dernier par ordre alphabétique est le plus récent)
    const name = readdirSync(folder)
      .filter((f) => /^EpicGamesLauncher_.+\.log$/i.test(f))
      .sort()
      .at(-1)
    return name ? join(folder, name) : null
  } catch {
    return null
  }
}

/** Le launcher à qui Epic confie ce jeu (« UbisoftConnect », « Origin »…), ou null : Epic s'en occupe lui-même. */
export function epicGameManager(appName: string): string | null {
  return readEpicCatalog().find((item) => item.appName === appName)?.managedBy ?? null
}

/** Le dossier où Epic installe ses jeux d'habitude (réglé dans Epic), ou null s'il ne l'a noté nulle part. */
export function readEpicDefaultFolder(): string | null {
  const isFolder = (path: string): boolean => /^[a-z]:[\\/]/i.test(path)
  try {
    const settings = JSON.parse(readFileSync(join(newData(), 'settings', 'app-settings.json'), 'utf8')) as Record<string, unknown>
    const folder = str(settings['defaultInstallDir'])
    if (isFolder(folder)) return normalize(folder)
  } catch {
    // (pas le nouveau launcher)
  }
  const config = join(process.env['LOCALAPPDATA'] ?? '', 'EpicGamesLauncher', 'Saved', 'Config')
  for (const edition of ['Windows', 'WindowsEditor']) {
    try {
      const text = readFileSync(join(config, edition, 'GameUserSettings.ini'), 'utf8')
      const folder = /^DefaultAppInstallLocation=(.+)$/m.exec(text)?.[1].trim() ?? ''
      if (isFolder(folder)) return normalize(folder)
    } catch {
      // (pas l'ancien non plus)
    }
  }
  return null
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
  const attributes = (item['customAttributes'] ?? {}) as Record<string, { value?: unknown } | undefined>
  return {
    title,
    namespace: str(item['namespace']),
    itemId: str(item['id']),
    appName: release.appId,
    isGame: categories.includes('games'),
    managedBy: str(attributes['ThirdPartyManagedProvider']?.value) || str(attributes['ThirdPartyManagedApp']?.value) || null
  }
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
