// Les boutons d'une fenêtre d'un autre programme (« Oui », « Non », « Installer », « Annuler »…), lus avec
// UI Automation : l'outil d'accessibilité de Windows (celui des lecteurs d'écran). Sert au panneau des
// fenêtres (panelGamepad.ts) : Gamer Room affiche ces boutons en gros, façon console, et les « appuie » pour
// le joueur à la manette.
//
// Deux façons de lire :
//  - boîte de dialogue classique de Windows (« Oui / Non ») : ses boutons sont de petites fenêtres Windows,
//    lues directement (windowManager.listWin32Buttons) et cliquées avec BM_CLICK ;
//  - fenêtre « web » (Steam, Epic, Battle.net…) : UI Automation.
//
// UI Automation est simple à utiliser depuis .NET, pas depuis Node. On garde donc UN petit
// PowerShell ouvert en arrière-plan (caché) : on lui envoie une demande par ligne (JSON), il répond par une
// ligne (JSON). Il n'est démarré qu'à la première demande, et fermé avec Gamer Room.
//
// Sécurité : seulement le NOM des boutons, jamais le texte tapé dans la fenêtre (mot de passe…).
// Limites : les programmes lancés en administrateur ne se laissent pas lire ; les pages web de Steam / Epic
// montrent parfois beaucoup de boutons (on en garde MAX_BUTTONS) ou aucun.

import { spawn, type ChildProcessWithoutNullStreams } from 'child_process'
import { app } from 'electron'
import { isLoginTitle } from './loginTitles'
import * as wm from './windowManager'
import type { Hwnd } from './windowManager'

/** Un bouton lu dans la fenêtre. `key` le retrouve au moment de l'appuyer (identifiant UI Automation). */
export interface WindowButton {
  name: string
  key: string
}

/** Au-delà, PowerShell est bloqué (ex. un bouton qui ouvre une autre fenêtre et attend) : on le relance. */
const REQUEST_TIMEOUT = 5_000
const MAX_BUTTONS = 8
const MAX_NAME_LENGTH = 40

// Le script PowerShell : lit une demande par ligne, répond une ligne.
//  - list  : les boutons visibles et actifs de la fenêtre (pas ceux de la barre de titre : _, □, ×) ;
//  - press : appuie sur le bouton `key` (InvokePattern) ; s'il ne sait pas, lui donne la main au clavier
//            (needEnter : Gamer Room tape alors Entrée).
const SCRIPT = `
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$A = [System.Windows.Automation.AutomationElement]
$T = [System.Windows.Automation.ControlType]
$walker = [System.Windows.Automation.TreeWalker]::ControlViewWalker
$cond = New-Object System.Windows.Automation.PropertyCondition($A::ControlTypeProperty, $T::Button)
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($line -eq $null) { break }
  $out = @{ id = 0; buttons = @() }
  try {
    $req = $line | ConvertFrom-Json
    $out.id = $req.id
    $root = $A::FromHandle([IntPtr][Int64]$req.hwnd)
    $found = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $cond)
    $list = @()
    foreach ($el in $found) {
      $c = $el.Current
      if ($c.IsOffscreen -or -not $c.IsEnabled) { continue }
      $name = ($c.Name -replace '\\s+', ' ').Trim()
      if ($name.Length -eq 0 -or $name.Length -gt ${MAX_NAME_LENGTH}) { continue }
      $parent = $walker.GetParent($el)
      if ($parent -ne $null -and $parent.Current.ControlType -eq $T::TitleBar) { continue }
      $key = ($el.GetRuntimeId() -join '.')
      if ($req.cmd -eq 'press') {
        if ($key -ne $req.key) { continue }
        $pattern = $null
        if ($el.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern, [ref]$pattern)) {
          $pattern.Invoke()
          $out.pressed = $true
        } else {
          $el.SetFocus()
          $out.needEnter = $true
        }
        break
      }
      $list += @{ name = $name; key = $key }
      if ($list.Count -ge ${MAX_BUTTONS}) { break }
    }
    $out.buttons = $list
  } catch {
    $out.error = $_.Exception.Message
  }
  [Console]::Out.WriteLine((ConvertTo-Json -InputObject $out -Compress -Depth 4))
  [Console]::Out.Flush()
}
`

interface Reply {
  id: number
  buttons?: WindowButton[] | WindowButton
  pressed?: boolean
  needEnter?: boolean
  error?: string
}

let child: ChildProcessWithoutNullStreams | null = null
let nextId = 1
const waiting = new Map<number, { resolve: (reply: Reply | null) => void; timer: NodeJS.Timeout }>()

/** Préfixe des boutons Windows classiques (voir listWindowButtons) */
const WIN32_PREFIX = 'w32:'

/** Les boutons de la fenêtre (liste vide si on ne peut pas la lire). */
export async function listWindowButtons(hwnd: Hwnd): Promise<WindowButton[]> {
  // 1. Boîte de dialogue classique de Windows : ses boutons se lisent directement (rapide, sans PowerShell).
  //    (Le UI Automation de PowerShell, lui, ne les reconnaît pas comme boutons.)
  const win32 = wm.listWin32Buttons(hwnd)
  if (win32.length > 0) {
    return win32
      .filter((b) => b.name.length <= MAX_NAME_LENGTH)
      .slice(0, MAX_BUTTONS)
      .map((b) => ({ name: b.name, key: WIN32_PREFIX + String(b.hwnd) }))
  }
  if (isLoginTitle(wm.getWindowTitle(hwnd))) return [] // (« Se connecter » à Battle.net : jamais lue, voir loginTitles.ts)
  // 2. Sinon (pages web de Steam, Epic…) : UI Automation, avec PowerShell
  const reply = await request({ cmd: 'list', hwnd: String(hwnd) })
  if (!reply || reply.error) return []
  // (PowerShell 5 écrit un tableau d'un seul élément comme l'élément tout seul)
  const buttons = Array.isArray(reply.buttons) ? reply.buttons : reply.buttons ? [reply.buttons] : []
  return buttons.filter((b) => typeof b?.name === 'string' && typeof b?.key === 'string')
}

/** Attend que plus aucune fenêtre ne soit lue ici, avant d'en fermer une (pourquoi : windowReader/index.ts). */
export async function whenButtonsRest(maxMs = 500): Promise<void> {
  const end = Date.now() + maxMs
  while (waiting.size > 0 && Date.now() < end) await new Promise((resolve) => setTimeout(resolve, 15))
}

/** Les boutons d'une fenêtre sont-ils en train d'être lus ? */
export const isReadingButtons = (): boolean => waiting.size > 0

/**
 * Appuie sur un bouton de la fenêtre. Renvoie 'pressed' (fait), 'needEnter' (le bouton a la main au clavier :
 * il reste à taper Entrée) ou 'failed' (bouton disparu, fenêtre illisible…).
 */
export async function pressWindowButton(hwnd: Hwnd, key: string): Promise<'pressed' | 'needEnter' | 'failed'> {
  if (key.startsWith(WIN32_PREFIX)) {
    const button = BigInt(key.slice(WIN32_PREFIX.length))
    return wm.windowExists(button) && wm.clickWin32Button(button) ? 'pressed' : 'failed'
  }
  const reply = await request({ cmd: 'press', hwnd: String(hwnd), key })
  if (reply?.pressed) return 'pressed'
  if (reply?.needEnter) return 'needEnter'
  if (reply?.error) console.warn(`[boutons] Appui impossible : ${reply.error}`)
  return 'failed'
}

function request(payload: Record<string, string>): Promise<Reply | null> {
  const ps = ensureChild()
  if (!ps) return Promise.resolve(null)
  const id = nextId++
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      console.warn('[boutons] UI Automation ne répond plus : relancé')
      waiting.delete(id)
      resolve(null)
      stopChild()
    }, REQUEST_TIMEOUT)
    waiting.set(id, { resolve, timer })
    ps.stdin.write(JSON.stringify({ id, ...payload }) + '\n')
  })
}

function ensureChild(): ChildProcessWithoutNullStreams | null {
  if (child) return child
  try {
    // -EncodedCommand : le script en base64 (UTF-16), pas de fichier à écrire ni de guillemets à échapper
    const encoded = Buffer.from(SCRIPT, 'utf16le').toString('base64')
    const ps = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
      { windowsHide: true }
    )
    child = ps
    let buffer = ''
    ps.stdout.setEncoding('utf8')
    ps.stdout.on('data', (chunk: string) => {
      buffer += chunk
      let index: number
      while ((index = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, index).trim()
        buffer = buffer.slice(index + 1)
        if (line) onReply(line)
      }
    })
    ps.stderr.setEncoding('utf8')
    ps.stderr.on('data', (text: string) => console.warn(`[boutons] ${text.trim()}`))
    ps.on('exit', () => {
      if (child === ps) child = null
      for (const [id, entry] of waiting) {
        clearTimeout(entry.timer)
        entry.resolve(null)
        waiting.delete(id)
      }
    })
    ps.on('error', (error) => console.warn('[boutons] PowerShell indisponible', error))
    return ps
  } catch (error) {
    console.warn('[boutons] PowerShell indisponible', error)
    return null
  }
}

function onReply(line: string): void {
  let reply: Reply
  try {
    reply = JSON.parse(line.replace(/^﻿/, '')) as Reply
  } catch {
    return // (une ligne qui n'est pas pour nous)
  }
  const entry = waiting.get(reply.id)
  if (!entry) return
  clearTimeout(entry.timer)
  waiting.delete(reply.id)
  entry.resolve(reply)
}

function stopChild(): void {
  const ps = child
  child = null
  if (ps && !ps.killed) ps.kill()
}

app.on('will-quit', stopChild)
