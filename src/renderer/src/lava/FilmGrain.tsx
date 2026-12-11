// Un grain très léger et des coins d'écran un peu assombris, posés par-dessus la lampe à lave ET l'étagère du hub.
//
// Pourquoi : la lave et l'étagère sont deux dessins différents (deux moteurs, deux façons de dessiner). En les
// faisant passer à travers le même « filtre », comme une photo, elles ont la même matière et ne font qu'une image.
// Le grain est une petite image de points clairs et sombres presque invisibles, fabriquée une fois au démarrage et
// répétée sur tout l'écran. Elle ne bouge pas (un grain qui scintille fatigue les yeux).
// Le style (place, coins assombris) est dans styles.css : `.hub-grain`.
//
// C'est une option (Paramètres → Apparence, case « Grain ») : le calque est toujours là, mais il ne se voit que si
// <html> porte la classe « film-grain ». Comme la palette, la case se voit tout de suite dans le hub pendant qu'on
// règle (`previewFilmGrain`), et n'est gardée qu'avec « Enregistrer ».

import type { CSSProperties } from 'react'

/** Taille de la petite image de grain (px). Assez grande pour qu'on ne voie pas qu'elle se répète. */
const TILE = 192
/** Opacité maximale d'un point de grain (sur 255) : à peine visible. */
const STRENGTH = 15

let grainUrl: string | null = null

/** L'image de grain (fabriquée la première fois, gardée ensuite). */
function grain(): string {
  if (grainUrl) return grainUrl
  const canvas = document.createElement('canvas')
  canvas.width = TILE
  canvas.height = TILE
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(TILE, TILE)
  for (let i = 0; i < image.data.length; i += 4) {
    // Un point sur deux est clair, l'autre sombre, avec une opacité au hasard : en moyenne, l'image ne change pas
    const value = Math.random() < 0.5 ? 0 : 255
    image.data[i] = value
    image.data[i + 1] = value
    image.data[i + 2] = value
    image.data[i + 3] = Math.random() * STRENGTH
  }
  ctx.putImageData(image, 0, 0)
  grainUrl = `url(${canvas.toDataURL('image/png')})`
  return grainUrl
}

/** Le réglage enregistré (ce qui revient quand on ferme les Paramètres sans enregistrer). */
let savedGrain = true

/** Réglage lu au démarrage ou enregistré : montre ou cache le grain. */
export function setFilmGrain(on: boolean): void {
  savedGrain = on
  document.documentElement.classList.toggle('film-grain', on)
}

/** Aperçu pendant qu'on règle (case des Paramètres) ; null = on revient au réglage enregistré. */
export function previewFilmGrain(on: boolean | null): void {
  document.documentElement.classList.toggle('film-grain', on ?? savedGrain)
}

export default function FilmGrain() {
  return <div className="hub-grain" aria-hidden="true" style={{ '--grain': grain() } as CSSProperties} />
}
