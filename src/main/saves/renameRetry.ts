// Renommer un fichier ou un dossier des sauvegardes, en réessayant un peu si Windows refuse « pour l'instant ».
//
// Juste après qu'on a écrit des fichiers, l'antivirus (Windows Defender…) ou l'indexation de Windows les lit souvent
// pendant une fraction de seconde : renommer leur dossier échoue alors (EPERM, EACCES, EBUSY), puis marche un instant
// plus tard. Arrivé en vrai au premier essai d'un point de fin de partie. On réessaie donc pendant ~3 s au plus ;
// une autre erreur (fichier absent, disque plein…) est rendue tout de suite.

import { rename } from 'node:fs/promises'

const BUSY = new Set(['EPERM', 'EACCES', 'EBUSY'])
const TRIES = 12

export async function renameRetry(from: string, to: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await rename(from, to)
      return
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? ''
      if (!BUSY.has(code) || attempt >= TRIES) throw error
      await new Promise((resolve) => setTimeout(resolve, 40 * attempt)) // 40 ms, 80 ms… (~3 s en tout)
    }
  }
}
