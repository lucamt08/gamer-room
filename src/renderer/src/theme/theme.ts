// Applique la palette choisie (shared/palettes.ts) à toute l'interface.
//  - Les couleurs deviennent des variables CSS (--accent, --glass-rgb…) lues par styles.css.
//  - La lampe à lave (lava/) et le halo de l'étagère (shelf3d/) sont prévenus pour changer leurs couleurs.
// La palette est aussi retenue dans le localStorage : au démarrage (et dans le rideau, qui est une autre
// fenêtre de la même appli), elle est appliquée tout de suite, sans attendre settings.json.

import { paletteById, hexToRgb, type Palette } from '@shared/palettes'

const STORAGE_KEY = 'palette'

let current: Palette = paletteById(readStored())
const listeners = new Set<(palette: Palette) => void>()

function readStored(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

/** Met les couleurs de la palette dans les variables CSS de la page. */
function writeCssVariables(palette: Palette): void {
  const style = document.documentElement.style
  style.setProperty('--bg', palette.background)
  style.setProperty('--accent', palette.accent)
  style.setProperty('--accent-2', palette.accent2)
  style.setProperty('--accent-rgb', hexToRgb(palette.accent).join(', '))
  style.setProperty('--accent-2-rgb', hexToRgb(palette.accent2).join(', '))
  style.setProperty('--glass-rgb', hexToRgb(palette.glass).join(', '))
}

/** Palette actuelle. */
export function currentPalette(): Palette {
  return current
}

/** Choisit la palette (identifiant de settings.json) et prévient tout le monde. */
export function applyPalette(id: string): void {
  const palette = paletteById(id)
  try {
    localStorage.setItem(STORAGE_KEY, palette.id)
  } catch {
    // localStorage indisponible : tant pis, la palette sera appliquée quand settings.json sera lu
  }
  if (palette.id === current.id) return
  current = palette
  writeCssVariables(palette)
  listeners.forEach((listener) => listener(palette))
}

/** Appelle `listener` à chaque changement de palette. Renvoie de quoi arrêter d'écouter. */
export function onPaletteChange(listener: (palette: Palette) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// Dès le chargement de la page : la dernière palette connue
writeCssVariables(current)
