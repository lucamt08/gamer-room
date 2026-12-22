// Les MAGASINS (Steam, Epic, Battle.net, Riot, GOG) et les launchers des éditeurs (Ubisoft Connect, EA app…), vus
// par le robot testeur : lesquels tournent, s'ils téléchargent, et comment les fermer COMPLÈTEMENT. Pas seulement
// leur fenêtre (ils se rangent alors près de l'horloge) : tous leurs programmes, comme après un redémarrage du PC.
//
// Pourquoi : la tournée (tournee.mjs) commence chaque essai magasin fermé. C'est le cas le plus difficile pour Gamer
// Room : le magasin démarre en même temps que le jeu (ou que « Installer »), et ouvre en chemin des fenêtres de
// passage (sa mise à jour, « Connexion… », sa grande fenêtre).
//
// ⚠️ Jamais pendant un téléchargement : avant de fermer un magasin, le robot regarde s'il écrit beaucoup sur le
//    disque. Si oui, il ne le ferme pas (les essais de ce magasin sont sautés, le rapport le dit).
// Les services de Windows (Steam Client Service, Vanguard de Riot…) ne sont jamais touchés : seulement les
// programmes du joueur.

import { execFile, spawn } from 'node:child_process'

/**
 * Les programmes de chaque magasin. `exes` : noms des .exe ; `folder` : seulement s'ils sont dans un dossier qui
 * contient ce texte (pour un nom trop courant, comme Agent.exe). `graceful` : sa propre commande pour se quitter.
 */
const STORES = [
  { name: 'Steam', exes: /^(steam|steamwebhelper)\.exe$/i, graceful: ['-shutdown'] },
  { name: 'Epic Games', exes: /^(epicgameslauncher|epicwebhelper)\.exe$/i },
  { name: 'Battle.net', exes: /^battle\.net\.exe$/i },
  { name: 'Battle.net', exes: /^agent\.exe$/i, folder: /[\\/]battle\.net[\\/]agent[\\/]/i },
  { name: 'Riot Client', exes: /^(riotclientservices|riot client|riotclientux|riotclientuxrender|riotclientcrashhandler)\.exe$/i },
  { name: 'GOG', exes: /^(galaxyclient|galaxyclient helper|gog galaxy notifications renderer)\.exe$/i },
  // Les launchers des éditeurs : fermés avec n'importe quel magasin (un jeu Steam ou Epic peut passer par eux)
  { name: 'Ubisoft Connect', exes: /^(ubisoftconnect|upc|uplaywebcore|ubisoftgamelauncher(64)?)\.exe$/i, publisher: true },
  { name: 'EA app', exes: /^(eadesktop|eacefsubprocess)\.exe$/i, publisher: true },
  { name: 'Rockstar Games Launcher', exes: /^(launcher|launcherpatcher|rockstarservice)\.exe$/i, folder: /[\\/]rockstar games[\\/]/i, publisher: true }
]

/** Les noms des magasins qu'on sait fermer (pour la tournée : « Jeux du PC » n'en a pas). */
export const STORE_NAMES = ['Steam', 'Epic Games', 'Battle.net', 'Riot Client', 'GOG']

/** Un magasin qui écrit plus que ça sur le disque en DOWNLOAD_SAMPLE_MS télécharge sûrement (octets) */
const DOWNLOAD_BYTES = 8 * 1024 * 1024
const DOWNLOAD_SAMPLE_MS = 3_000

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Les programmes qui tournent : [{ pid, nom, chemin, ecrit }] (`ecrit` : octets écrits depuis leur démarrage). */
function listProcesses() {
  const script =
    'Get-CimInstance Win32_Process -Property ProcessId,Name,ExecutablePath,WriteTransferCount | ' +
    'Select-Object ProcessId,Name,ExecutablePath,WriteTransferCount | ConvertTo-Json -Compress'
  return new Promise((resolve) => {
    execFile('powershell', ['-NoProfile', '-Command', script], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, windowsHide: true }, (error, out) => {
      if (error) return resolve([])
      try {
        const list = [JSON.parse(out)].flat()
        resolve(list.map((p) => ({ pid: p.ProcessId, nom: p.Name ?? '', chemin: p.ExecutablePath ?? '', ecrit: Number(p.WriteTransferCount) || 0 })))
      } catch {
        resolve([])
      }
    })
  })
}

/** Ce programme appartient-il à cette entrée de STORES ? */
function belongs(entry, p) {
  return entry.exes.test(p.nom) && (!entry.folder || entry.folder.test(p.chemin))
}

/** Les programmes d'un magasin (par son nom, ex. 'Steam'), ou de tous les launchers d'éditeurs (`'éditeurs'`). */
function programsOf(name, processes) {
  const entries = STORES.filter((e) => (name === 'éditeurs' ? e.publisher : e.name === name))
  return processes.filter((p) => entries.some((e) => belongs(e, p)))
}

/** État de chaque magasin connu : { 'Steam': ['steam.exe', …] } (seulement ceux qui tournent). */
export async function runningStores() {
  const processes = await listProcesses()
  const running = {}
  for (const entry of STORES) {
    const names = processes.filter((p) => belongs(entry, p)).map((p) => p.nom)
    if (names.length) running[entry.name] = [...new Set([...(running[entry.name] ?? []), ...names])]
  }
  return running
}

/** Le magasin télécharge-t-il (il écrit beaucoup sur le disque en ce moment) ? */
async function isDownloading(name) {
  const written = (list) => programsOf(name, list).reduce((sum, p) => sum + p.ecrit, 0)
  const before = await listProcesses()
  if (programsOf(name, before).length === 0) return false
  await sleep(DOWNLOAD_SAMPLE_MS)
  const after = await listProcesses()
  return written(after) - written(before) > DOWNLOAD_BYTES
}

function forceKill(pids) {
  if (!pids.length) return Promise.resolve()
  const args = pids.flatMap((pid) => ['/PID', String(pid)])
  return new Promise((resolve) => execFile('taskkill', ['/F', '/T', ...args], { windowsHide: true }, () => resolve()))
}

/**
 * Ferme complètement un magasin et tous les launchers d'éditeurs. Renvoie :
 *  - { ferme: ['Steam', …] } : ce qui a été fermé (vide s'il n'y avait rien) ;
 *  - { refus: 'raison', telecharge: true } : rien n'a été fermé (le magasin télécharge) ;
 *  - { refus: 'raison' } : il est toujours là, même fermé de force.
 * Steam se quitte par sa propre commande (`steam.exe -shutdown`), comme le joueur avec « Quitter » ; s'il traîne,
 * et pour les autres (qui n'en ont pas), le programme est fermé directement par Windows.
 */
export async function closeStoreCompletely(name) {
  const processes = await listProcesses()
  const mine = name && STORE_NAMES.includes(name) ? programsOf(name, processes) : []
  const publishers = programsOf('éditeurs', processes)
  if (!mine.length && !publishers.length) return { ferme: [] }
  if (mine.length && (await isDownloading(name))) return { refus: `${name} télécharge quelque chose en ce moment (il n'a pas été fermé)`, telecharge: true }
  const closed = []
  if (mine.length) {
    const entry = STORES.find((e) => e.name === name)
    const exe = mine.find((p) => /^steam\.exe$/i.test(p.nom))?.chemin
    if (entry.graceful && exe) {
      spawn(exe, entry.graceful, { stdio: 'ignore', detached: true }).unref()
      for (let i = 0; i < 30 && programsOf(name, await listProcesses()).length; i++) await sleep(1_000)
    }
    await forceKill(programsOf(name, await listProcesses()).map((p) => p.pid))
    closed.push(name)
  }
  if (publishers.length) {
    await forceKill(publishers.map((p) => p.pid))
    closed.push(...new Set(STORES.filter((e) => e.publisher && publishers.some((p) => belongs(e, p))).map((e) => e.name)))
  }
  // (On attend qu'ils soient vraiment partis : un magasin à moitié fermé ne démarre pas comme un magasin fermé)
  let left = []
  for (let i = 0; i < 20; i++) {
    const now = await listProcesses()
    left = [...programsOf(name, now), ...programsOf('éditeurs', now)]
    if (!left.length) break
    // (Un programme du magasin en a relancé un autre : fermé de force une 2e fois)
    if (i === 8) await forceKill(left.map((p) => p.pid))
    await sleep(500)
  }
  if (left.length) return { refus: `${[...new Set(left.map((p) => p.nom))].join(', ')} refuse de se fermer, même de force` }
  await sleep(1_500)
  return { ferme: closed }
}
