// La jaquette qui « voyage » entre l'étagère et la fiche d'un jeu (GameDetails.tsx).
//
// À l'ouverture, la jaquette de la fiche part de la place exacte de la boîte du centre de l'étagère et
// s'agrandit jusqu'à sa place dans la fiche, en tournant deux fois sur elle-même (de plus en plus lentement).
// À la fermeture, elle refait le chemin en sens inverse (sans tourner).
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

/** Nombre de tours de la jaquette sur elle-même pendant son voyage vers la fiche (à l'ouverture). */
const OPEN_SPINS = 2
/** Durée du voyage à l'ouverture : assez longue pour que les tours restent doux. */
const OPEN_DURATION = 1100

/**
 * Le voyage de l'ouverture, avec en plus la jaquette qui TOURNE sur elle-même (autour de son axe vertical,
 * comme une boîte qu'on fait pivoter) et ralentit jusqu'à se poser bien droite, face à nous.
 * La rotation se fait autour du CENTRE de la jaquette (« translate(centre) … translate(-centre) ») alors que le
 * déplacement part du coin en haut à gauche (transformOrigin 0 0). Les deux images ont la même liste de
 * fonctions : le navigateur passe de l'une à l'autre nombre par nombre, sans à-coup.
 */
function spinningFlightFrames(from: ScreenRect, to: ScreenRect): Keyframe[] {
  const dx = from.left - to.left
  const dy = from.top - to.top
  const sx = from.width / to.width
  const sy = from.height / to.height
  const cx = to.width / 2
  const cy = to.height / 2
  const spin = (translate: string, scale: string, angle: number): string =>
    `${translate} ${scale} translate(${cx}px, ${cy}px) perspective(1400px) rotateY(${angle}deg) translate(${-cx}px, ${-cy}px)`
  return [
    { transform: spin(`translate(${dx}px, ${dy}px)`, `scale(${sx}, ${sy})`, -360 * OPEN_SPINS) },
    { transform: spin('translate(0px, 0px)', 'scale(1, 1)', 0) }
  ]
}

/**
 * Ouverture : `cover` (déjà à sa place dans la fiche) part de la boîte de l'étagère, en tournant sur elle-même.
 * Renvoie false s'il n'y a pas de boîte d'où partir (la jaquette apparaît alors avec le reste).
 */
export function flyIn(cover: HTMLElement): boolean {
  if (flying.has(cover)) return true // React (mode développement) rejoue l'ouverture : déjà en vol
  flying.add(cover)
  const from = shelfRect?.()
  if (!from || from.width < 10 || reducedMotion()) return false
  cover.style.transformOrigin = '0 0'
  cover
    .animate(spinningFlightFrames(from, cover.getBoundingClientRect()), {
      duration: OPEN_DURATION,
      // (ralentit doucement jusqu'à l'arrêt : les derniers degrés du dernier tour sont lents)
      easing: 'cubic-bezier(0.25, 1, 0.4, 1)'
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
