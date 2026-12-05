// « Ce qui joue en ce moment » (menu Musique et vocal) : titre, artiste, lecture ou pause.
// Windows le sait déjà : c'est la petite fenêtre qui s'affiche au-dessus du volume quand on appuie sur une
// touche multimédia (« Global System Media Transport Controls »). Spotify, Deezer, Apple Music, un navigateur…
// la remplissent tous : pas besoin de compte ni de clé pour chaque service.
//
// Node ne peut pas lire cette info directement : un petit PowerShell la lit chaque seconde et écrit une ligne
// (JSON) quand elle change. Il ne tourne QUE pendant que le menu est ouvert (watchNowPlaying), et se ferme tout
// seul si Gamer Room disparaît (il surveille son numéro de processus).

import { spawn, type ChildProcess } from 'node:child_process'
import type { NowPlaying } from '@shared/types'
import { mediaAppOfSource } from './mediaApps'

const SCRIPT = (parentPid: number): string => `
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function Await($op, $type) { $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(-1) | Out-Null; $t.Result }
$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$last = ''
while (Get-Process -Id ${parentPid} -ErrorAction SilentlyContinue) {
  $line = 'null'
  try {
    $s = $mgr.GetCurrentSession()
    if ($s) {
      $p = Await ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
      $line = @{ source = [string]$s.SourceAppUserModelId; title = [string]$p.Title; artist = [string]$p.Artist; status = [string]$s.GetPlaybackInfo().PlaybackStatus } | ConvertTo-Json -Compress
    }
  } catch { $line = 'null' }
  if ($line -ne $last) { [Console]::Out.WriteLine($line); [Console]::Out.Flush(); $last = $line }
  Start-Sleep -Milliseconds 1000
}
`

let child: ChildProcess | null = null
let current: NowPlaying | null = null
let listener: ((state: NowPlaying | null) => void) | null = null

/** Transforme une ligne du PowerShell en NowPlaying (null = rien ne joue). */
function parseLine(line: string): NowPlaying | null {
  try {
    const raw = JSON.parse(line) as { source?: string; title?: string; artist?: string; status?: string } | null
    if (!raw || !raw.title) return null
    const source = raw.source ?? ''
    return {
      appId: mediaAppOfSource(source),
      source,
      title: raw.title,
      artist: raw.artist ?? '',
      playing: raw.status === 'Playing'
    }
  } catch {
    return null
  }
}

/**
 * Commence (onChange donné) ou arrête (null) de suivre ce qui joue. onChange reçoit tout de suite le dernier
 * état connu, puis chaque changement.
 */
export function watchNowPlaying(onChange: ((state: NowPlaying | null) => void) | null): void {
  listener = onChange
  if (!onChange) {
    child?.kill()
    child = null
    return
  }
  onChange(current)
  if (child) return
  // -EncodedCommand : le script passe tel quel (guillemets, accents), en UTF-16 encodé en base64
  const encoded = Buffer.from(SCRIPT(process.pid), 'utf16le').toString('base64')
  const started = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], {
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'ignore']
  })
  child = started
  let buffer = ''
  started.stdout?.setEncoding('utf8')
  started.stdout?.on('data', (chunk: string) => {
    buffer += chunk
    let newline: number
    while ((newline = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, newline).trim()
      buffer = buffer.slice(newline + 1)
      if (!line) continue
      current = parseLine(line)
      listener?.(current)
    }
  })
  started.on('exit', () => {
    if (child === started) child = null
  })
  started.on('error', (error) => {
    console.warn('[media] Lecture de « ce qui joue » impossible :', error.message)
    if (child === started) child = null
  })
}

/** Gamer Room se ferme : on arrête le PowerShell tout de suite (il le ferait sinon dans la seconde). */
export function stopNowPlaying(): void {
  watchNowPlaying(null)
}
