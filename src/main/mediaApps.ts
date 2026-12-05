// Menu « Musique et vocal » : les applis de musique (Spotify, Deezer, Apple Music…) et de discussion vocale
// (Discord) installées sur ce PC. Gamer Room les trouve, les ouvre DANS le panneau (launcherEmbed.ts, comme
// toute fenêtre d'un autre programme) et pilote la musique avec les touches multimédia (windowManager.ts).
// Ce qui joue en ce moment : nowPlaying.ts.
//
// Trouver les applis sans chemin en dur : on lit la liste des applis du menu Démarrer de Windows (Get-StartApps).
// Elle contient aussi bien les applis classiques (.exe) que celles du Microsoft Store (Apple Music, Spotify du
// Store…), avec un identifiant (AppID) qui permet de les ouvrir : `explorer.exe shell:AppsFolder\<AppID>`
// (c'est ce que fait Windows quand on clique dans le menu Démarrer).

import { execFile } from 'node:child_process'
import { basename } from 'node:path'
import { shell } from 'electron'
import type { MediaApp } from '@shared/types'
import * as wm from './windowManager'

/** Une appli connue : comment la reconnaître dans le menu Démarrer, à ses processus et dans Windows (lecture). */
interface KnownMediaApp {
  id: string
  name: string
  kind: 'music' | 'voice'
  /** Nom de l'appli dans le menu Démarrer */
  startName: RegExp
  /** Ses .exe (en minuscules) : pour savoir si elle est ouverte et trouver ses fenêtres */
  exes: string[]
  /** Nom du programme qui joue, d'après Windows (nowPlaying.ts : « Spotify.exe », « SpotifyAB.SpotifyMusic_… ») */
  source: RegExp
}

const KNOWN: KnownMediaApp[] = [
  { id: 'spotify', name: 'Spotify', kind: 'music', startName: /^spotify$/i, exes: ['spotify.exe'], source: /spotify/i },
  { id: 'deezer', name: 'Deezer', kind: 'music', startName: /^deezer$/i, exes: ['deezer.exe'], source: /deezer/i },
  {
    id: 'applemusic',
    name: 'Apple Music',
    kind: 'music',
    // Apple Music (Microsoft Store), ou l'ancien iTunes
    startName: /^(apple music|itunes)$/i,
    exes: ['applemusic.exe', 'itunes.exe'],
    source: /apple|itunes/i
  },
  { id: 'tidal', name: 'TIDAL', kind: 'music', startName: /^tidal$/i, exes: ['tidal.exe'], source: /tidal/i },
  {
    id: 'amazonmusic',
    name: 'Amazon Music',
    kind: 'music',
    startName: /^amazon music$/i,
    exes: ['amazon music.exe'],
    source: /amazon/i
  },
  {
    id: 'discord',
    name: 'Discord',
    kind: 'voice',
    startName: /^discord( ptb| canary)?$/i,
    exes: ['discord.exe', 'discordptb.exe', 'discordcanary.exe'],
    source: /discord/i
  }
]

/** Les applis du menu Démarrer (nom → AppID), relues au plus toutes les minutes (PowerShell met ~0,5 s). */
let startApps: { at: number; apps: Map<string, string> } | null = null
const START_APPS_TTL = 10 * 60_000

/** Lit la liste du menu Démarrer, sans bloquer Gamer Room (programme à part, voir « Points fragiles »). */
function readStartApps(): Promise<Map<string, string>> {
  if (startApps && Date.now() - startApps.at < START_APPS_TTL) return Promise.resolve(startApps.apps)
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        '[Console]::OutputEncoding = [Text.Encoding]::UTF8; Get-StartApps | Select-Object Name, AppID | ConvertTo-Json -Compress'
      ],
      { windowsHide: true, timeout: 15_000, maxBuffer: 8 * 1024 * 1024 },
      (error, stdout) => {
        const apps = new Map<string, string>()
        if (!error) {
          try {
            const parsed = JSON.parse(stdout) as { Name?: string; AppID?: string } | { Name?: string; AppID?: string }[]
            for (const entry of Array.isArray(parsed) ? parsed : [parsed]) {
              // Espaces « spéciaux » remplacés par des normaux : Apple écrit « Apple Music » avec une espace
              // insécable (caractère 160), que la recherche par nom ne reconnaissait pas
              if (entry.Name && entry.AppID) apps.set(entry.Name.replace(/\s+/g, ' ').trim(), entry.AppID)
            }
          } catch {
            // Réponse illisible : liste vide (aucune appli trouvée)
          }
        } else {
          console.warn('[media] Liste du menu Démarrer illisible :', error.message)
        }
        startApps = { at: Date.now(), apps }
        resolve(apps)
      }
    )
  })
}

/** AppID du menu Démarrer de cette appli, ou null si elle n'est pas installée. */
async function appIdOf(app: KnownMediaApp): Promise<string | null> {
  for (const [name, appId] of await readStartApps()) {
    if (app.startName.test(name)) return appId
  }
  return null
}

/** Noms des .exe qui tournent en ce moment (en minuscules). */
function runningExes(): Set<string> {
  const names = new Set<string>()
  for (const process of wm.snapshotProcesses().values()) names.add(process.exeName.toLowerCase())
  return names
}

/** Toutes les applis connues, avec « installée » et « ouverte ». */
export async function listMediaApps(): Promise<MediaApp[]> {
  const running = runningExes()
  const result: MediaApp[] = []
  for (const app of KNOWN) {
    const isRunning = app.exes.some((exe) => running.has(exe))
    // Ouverte = forcément installée (même si le menu Démarrer ne la montre pas, ex. version portable)
    const installed = isRunning || (await appIdOf(app)) !== null
    result.push({ id: app.id, name: app.name, kind: app.kind, installed, running: isRunning })
  }
  const found = result.filter((a) => a.installed).map((a) => a.name)
  console.log(
    `[media] ${startApps?.apps.size ?? 0} applis dans le menu Démarrer ; installées : ${found.join(', ') || 'aucune'}`
  )
  return result
}

export function findMediaApp(id: string): KnownMediaApp | null {
  return KNOWN.find((app) => app.id === id) ?? null
}

/** Ce chemin de .exe est-il un programme de cette appli ? (pour trouver ses fenêtres) */
export function isExeOfMediaApp(app: KnownMediaApp, path: string | null): boolean {
  return !!path && app.exes.includes(basename(path).toLowerCase())
}

/** L'appli qui correspond au nom de programme donné par Windows (nowPlaying.ts), ou null. */
export function mediaAppOfSource(source: string): string | null {
  return KNOWN.find((app) => app.source.test(source))?.id ?? null
}

/**
 * Appli pas installée : la page du Microsoft Store où on la télécharge (recherche par son nom : toutes ces
 * applis y sont, et une recherche ne casse pas si le Store change le numéro d'une appli).
 * La fenêtre du Store appartient à ApplicationFrameHost.exe (le cadre des applis du Store), titre « Microsoft Store ».
 */
export function openStoreSearch(app: KnownMediaApp): Promise<void> {
  // Lien de programme : jamais avec explorer.exe (voir CLAUDE.md)
  return shell.openExternal(`ms-windows-store://search/?query=${encodeURIComponent(app.name)}`)
}

/** Cette fenêtre est-elle celle du Microsoft Store ? */
export function isStoreWindow(path: string | null, title: string): boolean {
  return !!path && basename(path).toLowerCase() === 'applicationframehost.exe' && /microsoft store/i.test(title)
}

/** Relit la liste du menu Démarrer la prochaine fois (une appli vient peut-être d'être installée). */
export function forgetStartApps(): void {
  startApps = null
}

/**
 * Ouvre l'appli (ou remontre sa fenêtre si elle est déjà ouverte, cachée près de l'horloge) : comme un clic
 * dans le menu Démarrer. Renvoie false si elle n'est pas installée.
 */
export async function startMediaApp(app: KnownMediaApp): Promise<boolean> {
  const appId = await appIdOf(app)
  if (!appId) return false
  // shell:AppsFolder\<AppID> : le dossier « Applications » de Windows (pas un lien xxx://, voir CLAUDE.md)
  execFile('explorer.exe', [`shell:AppsFolder\\${appId}`], { windowsHide: true }, () => {
    // explorer.exe renvoie souvent un code d'erreur même quand tout va bien : on l'ignore
  })
  return true
}

/** Ce .exe (nom seul, ex. « Spotify.exe ») est-il une appli de MUSIQUE ? (pas Discord : musicVolume.ts) */
export function isMusicExe(exeName: string): boolean {
  const lower = exeName.toLowerCase()
  return KNOWN.some((app) => app.kind === 'music' && app.exes.includes(lower))
}
