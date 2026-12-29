// « C'est dessiné » : confirmation envoyée par une interface (hub, rideau) une fois un nouvel état VRAIMENT
// à l'écran.
//
// Pourquoi ? Une fenêtre qui reçoit un nouvel état met quelques images à se redessiner. Si on la révèle
// (ou si on lève le rideau qui la couvre) avant, on voit l'ancienne image une fraction de seconde : c'est
// exactement le genre de flash qu'on veut éviter. Le processus principal envoie donc un numéro avec l'état,
// l'interface le renvoie deux images plus tard (voir usePaintAck.ts), et on attend ce retour avant de montrer.
// Interface trop lente (ou fenêtre cachée) : on n'attend pas plus de `timeoutMs`.

let nextId = 1
const waiters = new Map<number, (complete: boolean) => void>()

/**
 * Prépare une demande : `id` à envoyer avec l'état, `done` se résout quand l'interface a dessiné. Elle dit alors VRAI si TOUT y est ; faux
 * si elle n'a pas répondu à temps, ou s'il manque quelque chose (la photo du jeu, illisible).
 */
export function newPaintRequest(timeoutMs = 400): { id: number; done: Promise<boolean> } {
  const id = nextId++
  const done = new Promise<boolean>((resolve) => {
    const finish = (complete: boolean): void => {
      clearTimeout(timer)
      waiters.delete(id)
      resolve(complete)
    }
    const timer = setTimeout(() => finish(false), timeoutMs)
    waiters.set(id, finish)
  })
  return { id, done }
}

/** L'interface confirme que l'état numéro `id` est à l'écran. */
export function onPainted(id: number, complete = true): void {
  waiters.get(id)?.(complete)
}
