// Lecture du TEXTE d'une image (OCR) avec le lecteur intégré à Windows 10 / 11 (Windows.Media.Ocr) : il marche
// sans Internet et sans rien installer, dans les langues installées dans Windows (français, anglais…).
// Sert à « traduire » la fenêtre d'un launcher en boutons de Gamer Room (windowReader.ts) : on lit ce qui est
// ÉCRIT dans la fenêtre, comme le ferait le joueur, quelle que soit la façon dont le launcher est fabriqué
// (page web, WPF…).
//
// Comme pour windowButtons.ts : ce lecteur s'utilise depuis .NET, pas depuis Node. On garde un petit
// PowerShell caché ouvert en arrière-plan ; on lui donne une image (fichier BMP temporaire, effacé tout de
// suite après) et il répond avec les lignes de texte lues et leur place dans l'image.
//
// Vie privée : l'image ne quitte pas le PC et n'est gardée que le temps de la lecture (≈ 50 ms).

import { spawn, type ChildProcessWithoutNullStreams } from 'child_process'
import { unlink, writeFile } from 'fs/promises'
import { join } from 'path'
import { app } from 'electron'

/** Un mot lu, et sa place dans l'image (pixels). */
export interface OcrWord {
  text: string
  x: number
  y: number
  width: number
  height: number
}

/** Une ligne de texte lue : son texte, sa place dans l'image (pixels), et ses mots. */
export interface OcrLine extends OcrWord {
  words: OcrWord[]
}

/** La ligne refaite à partir de ses mots (texte, et rectangle qui les contient tous). */
export function lineFromWords(words: OcrWord[]): OcrLine {
  const left = Math.min(...words.map((w) => w.x))
  const top = Math.min(...words.map((w) => w.y))
  const right = Math.max(...words.map((w) => w.x + w.width))
  const bottom = Math.max(...words.map((w) => w.y + w.height))
  return { text: words.map((w) => w.text).join(' '), x: left, y: top, width: right - left, height: bottom - top, words }
}

/** Au-delà, PowerShell est bloqué : on le relance */
const REQUEST_TIMEOUT = 8_000

// Le script PowerShell : une demande par ligne ({ id, path }), une réponse par ligne ({ id, lines | error }).
// (PowerShell 5 attend les opérations WinRT avec AsTask : c'est le bout « Await ».)
const SCRIPT = `
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function Await($op, $type) { $t = $asTaskGeneric.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(-1) | Out-Null; $t.Result }
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($line -eq $null) { break }
  $out = @{ id = 0; lines = @() }
  $stream = $null
  try {
    $req = $line | ConvertFrom-Json
    $out.id = $req.id
    if ($engine -eq $null) { throw 'Aucune langue de lecture (OCR) installée dans Windows' }
    $file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($req.path)) ([Windows.Storage.StorageFile])
    $stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
    $decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
    $bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
    $result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
    $list = @()
    foreach ($l in $result.Lines) {
      $words = @()
      foreach ($w in $l.Words) {
        $b = $w.BoundingRect
        $words += @{ text = $w.Text; x = [int]$b.X; y = [int]$b.Y; width = [int]$b.Width; height = [int]$b.Height }
      }
      $list += @{ words = $words }
    }
    $out.lines = $list
  } catch {
    $out.error = $_.Exception.Message
  } finally {
    if ($stream -ne $null) { $stream.Dispose() }
  }
  [Console]::Out.WriteLine((ConvertTo-Json -InputObject $out -Compress -Depth 4))
  [Console]::Out.Flush()
}
`

/** (PowerShell 5 écrit un tableau d'un seul élément comme l'élément tout seul) */
type OneOrMany<T> = T[] | T | undefined

interface Reply {
  id: number
  lines?: OneOrMany<{ words?: OneOrMany<OcrWord> }>
  error?: string
}

function asList<T>(value: OneOrMany<T>): T[] {
  return Array.isArray(value) ? value : value ? [value] : []
}

let child: ChildProcessWithoutNullStreams | null = null
let nextId = 1
const waiting = new Map<number, { resolve: (reply: Reply | null) => void; timer: NodeJS.Timeout }>()
/** Une lecture à la fois (le fichier temporaire est le même) */
let queue: Promise<unknown> = Promise.resolve()

/**
 * Lit le texte d'une image (4 octets par pixel : bleu, vert, rouge, - ; lignes de haut en bas, comme
 * wm.captureWindow). Renvoie null si la lecture est impossible (pas de langue OCR, PowerShell bloqué…).
 */
export function readImageText(image: { width: number; height: number; pixels: Buffer }): Promise<OcrLine[] | null> {
  const run = queue.then(() => readNow(image))
  queue = run.catch(() => undefined)
  return run
}

async function readNow(image: { width: number; height: number; pixels: Buffer }): Promise<OcrLine[] | null> {
  const path = join(app.getPath('temp'), `gamer-room-ocr-${process.pid}.bmp`)
  try {
    await writeFile(path, toBmp(image))
    const reply = await request(path)
    if (!reply) return null
    if (reply.error) {
      console.warn(`[ocr] Lecture impossible : ${reply.error}`)
      return null
    }
    return asList(reply.lines)
      .map((l) => asList(l?.words).filter((w) => typeof w?.text === 'string'))
      .filter((words) => words.length > 0)
      .map(lineFromWords)
  } catch (error) {
    console.warn('[ocr] Lecture impossible', error)
    return null
  } finally {
    await unlink(path).catch(() => undefined)
  }
}

/** Une image BMP 32 bits (lignes de haut en bas), que Windows sait ouvrir. Pixels rendus opaques. */
export function toBmp(image: { width: number; height: number; pixels: Buffer }): Buffer {
  const pixels = Buffer.from(image.pixels)
  for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255
  const header = Buffer.alloc(54)
  header.write('BM', 0, 'ascii')
  header.writeUInt32LE(54 + pixels.length, 2)
  header.writeUInt32LE(54, 10)
  header.writeUInt32LE(40, 14)
  header.writeInt32LE(image.width, 18)
  header.writeInt32LE(-image.height, 22) // négatif = lignes de haut en bas
  header.writeUInt16LE(1, 26)
  header.writeUInt16LE(32, 28)
  header.writeUInt32LE(pixels.length, 34)
  return Buffer.concat([header, pixels])
}

function request(path: string): Promise<Reply | null> {
  const ps = ensureChild()
  if (!ps) return Promise.resolve(null)
  const id = nextId++
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      console.warn('[ocr] Le lecteur ne répond plus : relancé')
      waiting.delete(id)
      resolve(null)
      stopChild()
    }, REQUEST_TIMEOUT)
    waiting.set(id, { resolve, timer })
    ps.stdin.write(JSON.stringify({ id, path }) + '\n')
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
    ps.stderr.on('data', (text: string) => console.warn(`[ocr] ${text.trim()}`))
    ps.on('exit', () => {
      if (child === ps) child = null
      for (const [id, entry] of waiting) {
        clearTimeout(entry.timer)
        entry.resolve(null)
        waiting.delete(id)
      }
    })
    ps.on('error', (error) => console.warn('[ocr] PowerShell indisponible', error))
    return ps
  } catch (error) {
    console.warn('[ocr] PowerShell indisponible', error)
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
