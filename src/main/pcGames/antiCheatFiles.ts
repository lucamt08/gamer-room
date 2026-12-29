// « Ce jeu a-t-il un anti-triche ? », d'après les fichiers de son dossier.
//
// Sert avant de sauter un launcher dès la première fois (steamLauncherSkip.ts) : c'est parfois lui qui démarre la protection
// du jeu, et on ne la saute JAMAIS. AUCUNE LISTE DE JEUX ici : on reconnaît l'anti-triche lui-même.

import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { isAntiCheatExe } from '../knownLaunchers'

/**
 * Ce qui trahit un anti-triche : « anticheat » dans un nom (EasyAntiCheat, AntiCheatExpert…), le dossier d'un anti-triche connu, ou
 * un pilote Windows (.sys) : un jeu normal n'en apporte pas.
 */
const ANTI_CHEAT_NAME = /anti[-_ ]?cheat|^(battleye|gameguard|xigncode\d*|punkbuster|equ8|hackshield)$|\.sys$/i

/** Nombre de dossiers lus au plus (un jeu en a presque toujours moins de 300, lus en 50 ms). */
const MAX_FOLDERS = 4_000

/**
 * Cherche dans tout le dossier du jeu, niveau par niveau : Neverness to Everness range le sien 6 dossiers plus bas. Un dossier à la
 * fois, sans bloquer Gamer Room. Dans le doute (dossier illisible ou trop grand), la réponse est oui.
 */
export async function hasAntiCheat(folder: string): Promise<boolean> {
  let level = [folder]
  let read = 0
  while (level.length > 0) {
    const next: string[] = []
    for (const dir of level) {
      const entries = ++read > MAX_FOLDERS ? null : await readdir(dir, { withFileTypes: true }).catch(() => null)
      if (!entries || entries.some((entry) => ANTI_CHEAT_NAME.test(entry.name) || isAntiCheatExe(entry.name))) return true
      next.push(...entries.filter((entry) => entry.isDirectory()).map((entry) => join(dir, entry.name)))
    }
    level = next
  }
  return false
}
