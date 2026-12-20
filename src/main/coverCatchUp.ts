// Rattrapage des jaquettes manquantes.
//
// La jaquette d'un jeu est cherchée quand on l'ajoute (voir autoCover dans steamgriddb.ts). Mais sur un
// nouveau PC, on importe souvent ses jeux AVANT d'avoir mis la clé SteamGridDB : leur recherche a répondu
// « pas de clé », et rien ne la relançait (ticket #52). Ici, on repasse sur tous les jeux sans jaquette :
//  - quand la clé est enregistrée (ipc.ts) ;
//  - au démarrage s'il y a une clé ou le serveur des jaquettes (index.ts), pour rattraper aussi une recherche ratée
//    (pas d'internet...). Avec le serveur, c'est ce qui donne ses jaquettes à un joueur sans clé dès le démarrage.
// Les jeux sont traités un par un, en arrière-plan : l'interface reçoit chaque jaquette dès qu'elle est trouvée.
// Si plusieurs jeux SteamGridDB correspondent au nom, on ne demande rien (ce serait une fenêtre par jeu) :
// la boîte générique reste, et le joueur peut choisir avec le bouton « Jaquette ».

import type { Game } from '@shared/types'
import { getGame, getGames } from './library'
import { autoCover, canFetchArt, isFatalArtError } from './steamgriddb'

/** Un rattrapage est-il en cours ? (on n'en lance jamais deux en même temps) */
let running = false
/** Demandé pendant un rattrapage (ex. clé changée) : on en refait un juste après. */
let again = false

/** Cherche la jaquette de chaque jeu qui n'en a pas. `onUpdated` prévient l'interface. */
export async function fillMissingCovers(onUpdated: (game: Game) => void): Promise<void> {
  if (running) {
    again = true
    return
  }
  running = true
  try {
    do {
      again = false
      await fillOnce(onUpdated)
    } while (again)
  } finally {
    running = false
  }
}

async function fillOnce(onUpdated: (game: Game) => void): Promise<void> {
  if (!canFetchArt()) return
  const missing = getGames().filter((game) => !game.coverFile)
  if (missing.length === 0) return
  console.log(`[jaquettes] Rattrapage : ${missing.length} jeu(x) sans jaquette`)

  for (const { id } of missing) {
    // Le jeu a pu être supprimé, ou recevoir sa jaquette autrement, pendant qu'on traitait les autres
    const game = getGame(id)
    if (!game || game.coverFile) continue
    const result = await autoCover(id)
    if (result.status === 'applied') onUpdated(result.game)
    // Plus de clé, clé refusée ou serveur des jaquettes en panne : inutile d'essayer les jeux suivants
    if (result.status === 'no-key') return
    if (result.status === 'error') {
      console.warn(`[jaquettes] "${game.name}" : ${result.message}`)
      if (isFatalArtError(result.message)) return
    }
  }
}
