// Montrer « Couleurs du jeu » quand aucun jeu n'est choisi : au premier démarrage, le vrai fond animé prend, l'une
// après l'autre, les couleurs des jaquettes qui passent dans sa pastille (components/GameColorsSwatch.tsx).
// Une petite boîte aux lettres entre les deux : la pastille y pose les couleurs, LavaBackground.tsx les lit.
import { useEffect, useState } from 'react'
import type { Rgb } from './lavaColors'

let current: Rgb[] | null = null
const listeners = new Set<(colors: Rgb[] | null) => void>()

/** Le fond animé prend ces couleurs (4, comme coverPalette.ts), ou null : il reprend les siennes. */
export function showDemoColors(colors: Rgb[] | null): void {
  if (colors === current) return
  current = colors
  listeners.forEach((listener) => listener(colors))
}

export function useDemoColors(): Rgb[] | null {
  const [colors, setColors] = useState(current)
  useEffect(() => {
    setColors(current)
    listeners.add(setColors)
    return () => {
      listeners.delete(setColors)
    }
  }, [])
  return colors
}
