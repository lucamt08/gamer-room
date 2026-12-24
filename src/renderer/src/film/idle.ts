// LES TEMPS MORTS. Entre deux images, la page a souvent quelques millisecondes de libres : un long travail fait par petits
// morceaux dans ces moments-là ne se voit pas. Une animation en cours ne saute donc pas d'image pendant qu'on prépare la suite.

/** Au plus d'un coup (ms) : si le joueur appuie sur un bouton à cet instant, il ne doit rien sentir. */
const MOST_MS = 12
/** La page n'a jamais de temps libre (PC très occupé) : on avance quand même, d'un morceau de cette durée (ms). */
const LATE_MS = 5
/** Pressé, au plus d'un coup (ms) : voir `hurry`. */
const HURRIED_MS = 120

/** Rien ne joue dans cette fenêtre et personne ne la regarde (le rideau, rangé) : pas besoin d'attendre, on avance d'une traite. */
export const nobody = { looks: (): boolean => false }

/**
 * Le joueur attend la suite (il vient de choisir « Jouer ») : ce qui reste à faire se fait sans attendre de temps mort. PC lent,
 * où chaque image prend déjà longtemps : on travaille alors deux fois plus longtemps que ce qu'elle a pris, sinon on n'en
 * finirait pas.
 */
let hurried = false
export const hurry = (on: boolean): void => void (hurried = on)

/** Attend le prochain temps mort. Rend sa durée (ms). */
export const idle = (): Promise<number> =>
  new Promise((ready) => {
    if (hurried || nobody.looks()) {
      const asked = performance.now()
      setTimeout(() => ready(Math.min(HURRIED_MS, Math.max(MOST_MS, 2 * (performance.now() - asked)))))
    } else requestIdleCallback((free) => ready(free.didTimeout ? LATE_MS : Math.min(MOST_MS, free.timeRemaining())), { timeout: 60 })
  })

/** Fait `step(0)`, `step(1)`… jusqu'à `count`, seulement dans les temps morts. */
export async function inPieces(count: number, step: (i: number) => void): Promise<void> {
  let end = 0
  for (let i = 0; i < count; i++) {
    if (performance.now() >= end) {
      const free = await idle()
      end = performance.now() + free
    }
    step(i)
  }
}
