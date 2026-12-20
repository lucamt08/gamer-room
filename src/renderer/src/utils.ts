// Petites fonctions utilitaires pour l'interface.

/**
 * Les erreurs renvoyées par le main arrivent sous la forme
 * "Error invoking remote method 'xxx': Error: message". On garde juste "message".
 */
export function cleanError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  return message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
}

/**
 * Combien de jaquettes on cherche EN MÊME TEMPS après un import (« + Jeux de ce PC »). Une par une, 186 jeux prenaient
 * 5 minutes ; plus de 4 à la fois dépasserait la limite du serveur des jaquettes (server/jaquettes/wrangler.jsonc).
 */
export const COVER_SEARCHES_AT_ONCE = 4

/**
 * Fait `task` pour chaque élément, `howMany` à la fois : pas un par un (trop lent), pas tous d'un coup (des centaines
 * de demandes en même temps). Dès qu'une tâche finit, la suivante démarre.
 */
export async function forEachFewAtATime<T>(
  items: T[],
  howMany: number,
  task: (item: T) => Promise<void>
): Promise<void> {
  let next = 0
  const worker = async (): Promise<void> => {
    while (next < items.length) await task(items[next++])
  }
  await Promise.all(Array.from({ length: Math.min(howMany, items.length) }, worker))
}

/** Nombre de colonnes de la grille (nombre de boîtes sur la première ligne). */
export function countColumns(grid: HTMLElement | null): number {
  if (!grid || grid.children.length === 0) return 1
  const firstTop = (grid.children[0] as HTMLElement).offsetTop
  let columns = 0
  for (const child of Array.from(grid.children)) {
    if ((child as HTMLElement).offsetTop !== firstTop) break
    columns++
  }
  return Math.max(1, columns)
}
