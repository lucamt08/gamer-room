// Les GRANDES IMAGES des jeux dont la carte n'en a pas (clés d'Instant Gaming, promos de GOG) : cherchées chez Steam par
// le processus principal (main/shop/steamPictures.ts), et gardées ici tant que Gamer Room est ouvert.
//
// Elles sont demandées À L'AVANCE, quelques-unes à la fois, dès que les lignes du Magasin arrivent (preparePictures) :
// l'image est déjà connue quand on s'arrête sur le jeu. Le jeu regardé passe devant les autres (useSteamPicture).
import { useEffect, useSyncExternalStore } from 'react'
import type { ShopGame } from '@shared/types'

/** Combien de jeux par demande */
const BATCH = 6

/** Nom du jeu → sa grande image (null : il n'en a pas) */
const found = new Map<string, string | null>()
/** Les noms à demander, le plus pressé d'abord, et ceux dont on attend la réponse */
let queue: string[] = []
let asking: string[] = []
const listeners = new Set<() => void>()

const missing = (game: ShopGame): boolean => !game.hero && !game.steamAppId && !found.has(game.name) && !asking.includes(game.name)

async function work(): Promise<void> {
  if (asking.length) return
  while (queue.length) {
    asking = queue.splice(0, BATCH)
    // (pas de réponse : rien n'est noté, on redemandera quand le joueur s'arrêtera sur le jeu)
    const pictures = await window.api.shopPictures(asking).catch(() => ({}))
    asking = []
    for (const [name, url] of Object.entries(pictures)) found.set(name, url)
    listeners.forEach((listener) => listener())
  }
}

/** Demande à l'avance les grandes images qui manquent à ces jeux. */
export function preparePictures(games: ShopGame[]): void {
  queue = [...new Set([...queue, ...games.filter(missing).map((game) => game.name)])]
  void work()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** La grande image de ce jeu trouvée chez Steam, ou null (pas encore arrivée, ou il n'en a pas). */
export function useSteamPicture(game: ShopGame | null): string | null {
  const picture = useSyncExternalStore(subscribe, () => (game && found.get(game.name)) ?? null)
  useEffect(() => {
    if (!game || !missing(game)) return
    queue = [game.name, ...queue.filter((name) => name !== game.name)]
    void work()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.id, game?.steamAppId, game?.hero])
  return picture
}
