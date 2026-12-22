// Compile les petits programmes du robot testeur (FauxJeu.cs, Espion.cs, Enquete.cs et Garde.cs) dans .robot/bin/.
// Utilise le compilateur C# livré avec Windows (csc.exe du .NET Framework) : rien à installer.
// Usage : node scripts/robot/compiler.mjs

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
export const ROBOT_DIR = join(here, '..', '..', '.robot') // dossier de travail du robot (ignoré par Git)
export const BIN_DIR = join(ROBOT_DIR, 'bin')

/** Le compilateur C# de Windows (dossier Windows lu dans l'environnement : jamais de chemin en dur). */
function findCompiler() {
  const windows = process.env.SystemRoot ?? process.env.windir ?? 'C:\\Windows'
  for (const folder of ['Framework64', 'Framework']) {
    const path = join(windows, 'Microsoft.NET', folder, 'v4.0.30319', 'csc.exe')
    if (existsSync(path)) return path
  }
  throw new Error('Compilateur C# de Windows introuvable (csc.exe du .NET Framework 4).')
}

/** Compile un fichier .cs en .exe, seulement s'il a changé depuis la dernière fois. */
function compile(name, windowed) {
  const source = join(here, `${name}.cs`)
  const exe = join(BIN_DIR, `${name}.exe`)
  if (existsSync(exe) && statSync(exe).mtimeMs > statSync(source).mtimeMs) return exe
  mkdirSync(BIN_DIR, { recursive: true })
  execFileSync(
    findCompiler(),
    [
      '/nologo',
      '/optimize',
      `/target:${windowed ? 'winexe' : 'exe'}`,
      `/out:${exe}`,
      '/r:System.Windows.Forms.dll',
      '/r:System.Drawing.dll',
      source
    ],
    { stdio: 'inherit' }
  )
  console.log(`[robot] ${name}.exe compilé`)
  return exe
}

export function compileTools() {
  return { fakeGame: compile('FauxJeu', true), spy: compile('Espion', false), inquiry: compile('Enquete', false), guard: compile('Garde', false) }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) compileTools()
