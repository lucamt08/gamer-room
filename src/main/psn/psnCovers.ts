// Jaquettes des jeux PlayStation de la Collection.
//  1. SteamGridDB (si le joueur a mis sa clé) : la vraie jaquette en hauteur, comme pour les jeux du PC ;
//  2. sinon l'icône CARRÉE du jeu chez Sony (la boîte la dessine alors autrement : coverIsSquare).
// Les images vont dans le même cache que les autres jaquettes (covers.ts), servies par « cover:// ».
// Un jeu à la fois, en arrière-plan : la Collection s'affiche tout de suite, les jaquettes arrivent ensuite.

import type { PsnGame } from '@shared/types'
import { cleanPsnName } from '@shared/collection'
import { downloadCover } from '../covers'
import { getSettings } from '../settings'
import { getGrids, smartSearch } from '../steamgriddb'
import { isSameName, pickBest } from '../gameNames'

let running = false

/** Une jaquette SteamGridDB pour ce nom, ou null. */
async function fromSteamGridDb(name: string): Promise<string | null> {
  const { results } = await smartSearch(name)
  const exact = results.filter((r) => isSameName(r.name, name))
  const match = exact.length === 1 ? exact[0] : pickBest(name, results)
  if (!match) return null
  const grids = await getGrids(match.id)
  return grids[0]?.url ?? null
}

/** Cherche les jaquettes qui manquent. `onFound` reçoit chaque jaquette dès qu'elle est enregistrée. */
export async function fetchMissingCovers(
  games: PsnGame[],
  icons: Map<string, string | null>,
  onFound: (titleId: string, coverFile: string, square: boolean) => void
): Promise<void> {
  if (running) return
  running = true
  try {
    const withKey = !!getSettings().steamGridDbApiKey.trim()
    for (const game of games) {
      const id = `psn-${game.titleId.replace(/[^A-Za-z0-9_]/g, '')}`
      try {
        const grid = withKey ? await fromSteamGridDb(cleanPsnName(game.name)).catch(() => null) : null
        if (grid) {
          onFound(game.titleId, await downloadCover(grid, id), false)
          continue
        }
        const icon = icons.get(game.titleId)
        // (seulement une image de Sony : jamais une adresse venue d'ailleurs)
        if (icon && /^https:\/\/[a-z0-9.-]+\.playstation\.(net|com)\//i.test(icon)) {
          onFound(game.titleId, await downloadCover(icon, id), true)
        }
      } catch (error) {
        console.warn(`[psn] Jaquette introuvable pour ${game.name} :`, (error as Error).message)
      }
    }
  } finally {
    running = false
  }
}
