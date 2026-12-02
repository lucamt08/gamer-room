// La jaquette qui « voyage » entre l'étagère et la fiche d'un jeu (GameDetails.tsx).
//
// À l'ouverture, la jaquette de la fiche part de la place exacte de la boîte du centre de l'étagère et
// s'agrandit jusqu'à sa place dans la fiche. À la fermeture, elle refait le chemin en sens inverse.
// Comme la boîte de l'étagère est dessinée en WebGL (pas un élément de la page), l'étagère (Shelf.tsx) nous
// dit où elle est à l'écran avec `registerShelfRect`.

export interface ScreenRect {
  left: number
  top: number
  width: number
  height: number
}

let shelfRect: (() => ScreenRect | null) | null = null

/** L'étagère indique comment connaître la place de sa boîte du centre. Renvoie de quoi se désinscrire. */
export function registerShelfRect(provider: () => ScreenRect | null): () => void {
  shelfRect = provider
  return () => {
    if (shelfRect === provider) shelfRect = null
  }
}

/** Jaquettes déjà parties en vol (une seule fois chacune). */
const flying = new WeakSet<HTMLElement>()

const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Mouvement d'un élément, de la place `from` à la place `to` (déplacement + agrandissement). */
function flightFrames(from: ScreenRect, to: ScreenRect): Keyframe[] {
  const dx = from.left - to.left
  const dy = from.top - to.top
  const sx = from.width / to.width
  const sy = from.height / to.height
  return [{ transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` }, { transform: 'none' }]
}

/**
 * Ouverture : `cover` (déjà à sa place dans la fiche) part de la boîte de l'étagère.
 * Renvoie false s'il n'y a pas de boîte d'où partir (la jaquette apparaît alors avec le reste).
 */
export function flyIn(cover: HTMLElement): boolean {
  if (flying.has(cover)) return true // React (mode développement) rejoue l'ouverture : déjà en vol
  flying.add(cover)
  const from = shelfRect?.()
  if (!from || from.width < 10 || reducedMotion()) return false
  cover.style.transformOrigin = '0 0'
  cover
    .animate(flightFrames(from, cover.getBoundingClientRect()), {
      duration: 620,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
    })
    .finished.then(
      () => (cover.style.transformOrigin = ''),
      () => (cover.style.transformOrigin = '')
    )
  return true
}

/** Fermeture : `cover` (la copie inerte de la jaquette) retourne vers la boîte de l'étagère. */
export function flyOut(cover: HTMLElement): void {
  const to = shelfRect?.()
  if (!to || to.width < 10 || reducedMotion()) return
  cover.style.transformOrigin = '0 0'
  const [back] = flightFrames(to, cover.getBoundingClientRect())
  // Elle s'efface à l'arrivée : la vraie boîte de l'étagère est juste dessous
  cover.animate(
    [
      { transform: 'none', opacity: 1 },
      { transform: back.transform as string, opacity: 1, offset: 0.85 },
      { transform: back.transform as string, opacity: 0 }
    ],
    { duration: 440, easing: 'cubic-bezier(0.5, 0, 0.2, 1)', fill: 'forwards' }
  )
}
