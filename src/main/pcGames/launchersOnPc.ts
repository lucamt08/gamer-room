// Les magasins de jeux (launchers) présents sur ce PC, pour la page « Tes magasins » du premier démarrage (renderer
// firstRun/StoresStep.tsx), et leur ouverture DANS LE PANNEAU (launcherEmbed.ts) pour s'y connecter : jamais une
// fenêtre ouverte « à l'ancienne » par-dessus Gamer Room.
// Chaque launcher est cherché là où il note lui-même son emplacement (comme les autres modules de pcGames/) :
// aucun chemin en dur.
import { spawn } from 'node:child_process'
import { dirname } from 'node:path'
import { shell } from 'electron'
import type { LauncherId, LauncherOnPc } from '@shared/types'
import { findSteamExe } from '../steamLibrary'
import { isEpicInstalled } from './epicSources'
import { findBattleNetClient } from './battleNetGames'
import { findRiotClient, readUninstallEntriesAsync } from './riotGames'
import { isWindowExeOfStore } from '../knownLaunchers'
import { openAppPanel, openStorePagePanel } from '../launcherEmbed'

/** Nom de chaque launcher, le même que storeName() (shared/launch.ts) et STORE_PROGRAMS (knownLaunchers.ts). */
const NAMES: Record<LauncherId, string> = {
  steam: 'Steam',
  epic: 'Epic Games',
  battlenet: 'Battle.net',
  riot: 'Riot Client'
}

/** Le programme à démarrer pour Battle.net et Riot (Steam et Epic s'ouvrent par leur lien). */
async function clientExe(id: LauncherId): Promise<string | null> {
  if (id === 'battlenet') return findBattleNetClient()
  if (id === 'riot') return findRiotClient(await readUninstallEntriesAsync())
  return null
}

export async function listLaunchersOnPc(): Promise<LauncherOnPc[]> {
  const installed: Record<LauncherId, boolean> = {
    steam: !!findSteamExe(),
    epic: isEpicInstalled(),
    battlenet: !!(await clientExe('battlenet')),
    riot: !!(await clientExe('riot'))
  }
  return (Object.keys(NAMES) as LauncherId[]).map((id) => ({ id, name: NAMES[id], installed: installed[id] }))
}

/** Démarre un programme sans l'attacher à Gamer Room (il continue si Gamer Room se ferme). */
function startProgram(exe: string): void {
  const child = spawn(exe, [], { cwd: dirname(exe), detached: true, stdio: 'ignore' })
  child.once('error', (error) => console.warn('[magasins] Ouverture impossible :', error.message))
  child.unref()
}

/** Ouvre la fenêtre d'un launcher dans le panneau du hub (pour s'y connecter, voir ses jeux…). */
export async function openLauncherInPanel(id: LauncherId): Promise<void> {
  const store = NAMES[id]
  if (!store) return
  if (id === 'steam') return openStorePagePanel('Steam', () => shell.openExternal('steam://open/main'))
  const exe = await clientExe(id)
  await openAppPanel(
    store,
    (path) => isWindowExeOfStore(store, path),
    async () => {
      if (id === 'epic') await shell.openExternal('com.epicgames.launcher://store')
      else if (exe) startProgram(exe)
    }
  )
}
