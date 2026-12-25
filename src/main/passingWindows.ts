// Battle.net ouvre des fenêtres de PASSAGE en démarrant (« Chargement… ») : elles se ferment toutes seules, 1 à 2 secondes après. Gamer
// Room ne lit jamais une fenêtre qui peut se fermer d'un instant à l'autre (pourquoi : windowReader/index.ts) : il attend de voir si
// elle reste.

/** Encore là après ce temps : elle n'est pas de passage (ms) */
const PASSING_MS = 2_500

export class PassingWindows {
  /** Quand on a vu chaque fenêtre pour la première fois */
  private readonly seen = new Map<bigint, number>()

  /** Cette fenêtre vient-elle d'arriver ? (À demander dès qu'on la voit : le temps compte à partir de là.) */
  has(hwnd: bigint): boolean {
    const at = this.seen.get(hwnd) ?? Date.now()
    this.seen.set(hwnd, at)
    return Date.now() - at < PASSING_MS
  }
}
