// Suit un journal qui grandit (celui de Steam, d'Epic, de Riot) : à chaque fois, seulement les lignes nouvelles.
// La première fois, seulement la fin du fichier : il peut faire plusieurs Mo.
// Rien de ce qui est lu ici n'est recopié ailleurs : ces journaux contiennent des identifiants de compte.

import { closeSync, openSync, readSync, statSync } from 'node:fs'

export class LogTail {
  private path = ''
  private offset = 0
  /** Le début d'une ligne pas encore finie d'écrire */
  private unfinished = ''

  /** `firstBytes` : combien on relit de la fin du journal la première fois. */
  constructor(private readonly firstBytes: number) {}

  /** Les lignes ajoutées depuis la dernière fois ([] : rien de neuf, ou journal illisible). */
  newLines(path: string): string[] {
    let fd: number | null = null
    try {
      const { size } = statSync(path)
      // Un autre journal (le magasin a redémarré), ou le même recommencé depuis le début
      if (path !== this.path || size < this.offset) {
        this.path = path
        this.offset = Math.max(0, size - this.firstBytes)
        this.unfinished = ''
      }
      if (size === this.offset) return []
      const buffer = Buffer.alloc(size - this.offset)
      fd = openSync(path, 'r')
      const read = readSync(fd, buffer, 0, buffer.length, this.offset)
      this.offset += read
      const lines = (this.unfinished + buffer.toString('utf8', 0, read)).split(/\r?\n/)
      this.unfinished = lines.pop() ?? ''
      return lines
    } catch {
      return []
    } finally {
      if (fd !== null) closeSync(fd)
    }
  }
}
