// Quels jeux demandent les DROITS ADMINISTRATEUR ? (tournée des vrais jeux, voir tournee.mjs)
//
// Un tel jeu fait apparaître « Voulez-vous autoriser cette application… ? » : seul le joueur peut répondre. Et une fois
// ouvert, Windows interdit au robot (qui n'a pas ces droits) de le fermer. La tournée autonome les laisse donc de côté.
// Un programme le dit de deux façons, lues ici sans jamais le lancer :
//  - dans son « manifeste », un petit texte rangé dans les ressources du .exe (requestedExecutionLevel) ;
//  - dans le registre, quand « Exécuter en tant qu'administrateur » est coché dans ses propriétés (RUNASADMIN).

import { execFileSync } from 'node:child_process'
import { closeSync, openSync, readSync, readdirSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'

/** Programmes rangés avec un jeu qui ne sont pas le jeu : leurs droits ne disent rien de lui. */
const NOT_THE_GAME = /unins|setup|install|redist|dxweb|dotnet|crash|report|update|service|prereq|support|cleanup|touchup/i

let forced = null
/** Les .exe cochés « Exécuter en tant qu'administrateur » (chemins en minuscules). */
function forcedByPlayer() {
  if (forced) return forced
  forced = new Set()
  for (const root of ['HKCU', 'HKLM']) {
    try {
      const out = execFileSync('reg', ['query', `${root}\\Software\\Microsoft\\Windows NT\\CurrentVersion\\AppCompatFlags\\Layers`], { encoding: 'latin1', stdio: ['ignore', 'pipe', 'ignore'] })
      for (const line of out.split(/\r?\n/)) {
        const match = line.match(/^\s+(.+\.exe)\s+REG_SZ\s+.*RUNASADMIN/i)
        if (match) forced.add(match[1].toLowerCase())
      }
    } catch {
      // (aucune entrée)
    }
  }
  return forced
}

/** Le manifeste de ce .exe demande-t-il les droits administrateur ? (seules ses ressources sont lues) */
function manifestAsks(path) {
  let file
  try {
    file = openSync(path, 'r')
    const read = (at, size) => {
      const buffer = Buffer.alloc(size)
      return buffer.subarray(0, readSync(file, buffer, 0, size, at))
    }
    const head = read(0, 4096)
    const pe = head.readUInt32LE(0x3c)
    if (head.toString('latin1', pe, pe + 2) !== 'PE') return false
    const sections = head.readUInt16LE(pe + 6)
    const table = pe + 24 + head.readUInt16LE(pe + 20)
    for (let i = 0; i < sections; i++) {
      const at = table + i * 40
      if (!head.toString('latin1', at, at + 8).startsWith('.rsrc')) continue
      const text = read(head.readUInt32LE(at + 20), Math.min(head.readUInt32LE(at + 16), 64 * 1024 * 1024)).toString('latin1')
      // (Sans les commentaires : le modèle de Visual Studio y cite « requireAdministrator » en exemple, ex. LariLauncher)
      return /requestedExecutionLevel[^>]*level\s*=\s*["'](requireAdministrator|highestAvailable)/i.test(text.replace(/<!--[\s\S]*?-->/g, ''))
    }
    return false
  } catch {
    return false // (illisible : on ne sait pas, le jeu est essayé quand même)
  } finally {
    if (file !== undefined) closeSync(file)
  }
}

function exesIn(folder, depth) {
  let entries
  try {
    entries = readdirSync(folder, { withFileTypes: true })
  } catch {
    return []
  }
  return entries.flatMap((e) => {
    if (e.isDirectory()) return depth > 0 ? exesIn(join(folder, e.name), depth - 1) : []
    return /\.exe$/i.test(e.name) && !NOT_THE_GAME.test(e.name) ? [join(folder, e.name)] : []
  })
}

/** Le programme de ce jeu qui demande les droits administrateur (son nom), ou null. */
export function adminProgram(game) {
  // Son vrai .exe s'il est connu (ou celui du joueur) ; sinon, tous ceux du haut de son dossier
  const own = ['store', 'steam'].includes(game.launchKind) ? null : game.exePath
  const known = [game.realExePath, own].filter(Boolean)
  const programs = known.length ? known : game.gameFolder ? exesIn(game.gameFolder, 2) : []
  // (Coché dans les propriétés d'un AUTRE programme du dossier : le jeu le démarre peut-être, ex. The Last of Us)
  const folder = (game.gameFolder ?? (own ? dirname(own) : null))?.toLowerCase()
  const found = [...forcedByPlayer()].find((path) => known.some((k) => k.toLowerCase() === path) || (folder && path.startsWith(`${folder}\\`))) ?? programs.find(manifestAsks)
  return found ? basename(found) : null
}
