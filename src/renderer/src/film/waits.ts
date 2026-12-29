// Les attentes des animations de lancement (hub et rideau).

export const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms))

/** Attend que ce soit vrai. Rend faux si ça ne l'est toujours pas après `most` ms. */
export async function until(ready: () => boolean, most: number): Promise<boolean> {
  const end = performance.now() + most
  while (!ready()) {
    if (performance.now() > end) return false
    await wait(8)
  }
  return true
}

/** Deux images de l'écran : ce qui vient d'être posé est vraiment dessiné. */
export const drawn = (): Promise<void> => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
