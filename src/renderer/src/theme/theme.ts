// Applique les couleurs choisies (shared/palettes.ts) à toute l'interface.
//  - Elles deviennent des variables CSS : --accent, --glass-rgb… (lues par tous les styles), et une couleur par rôle,
//    --c-act, --c-price… (theme/roles.css les donne à --accent, endroit par endroit).
//  - Le fond animé (lava/) et l'étagère (shelf3d/) sont prévenus pour changer leurs couleurs.
// Les deux choix sont aussi retenus dans le localStorage : au démarrage ils sont appliqués tout de suite, sans attendre
// settings.json. Les autres fenêtres de l'appli (rideau, menu en jeu, notifications) sont prévenues par l'évènement
// « storage » du navigateur, envoyé quand le localStorage change ailleurs.

import { useEffect, useState } from 'react'
import {
  COLOR_ROLES,
  DEFAULT_COLORS,
  colorsFromOldPalette,
  deeper,
  hexToRgb,
  paletteOf,
  type ColorChoice,
  type Palette
} from '@shared/palettes'

const STORAGE_KEY = 'colors'
/** L'ancienne clé (une seule palette pour tout) : lue une dernière fois après la mise à jour. */
const OLD_STORAGE_KEY = 'palette'

let current: Palette = paletteOf(readStored())
const listeners = new Set<(palette: Palette) => void>()

function readStored(): ColorChoice {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      const [buttonColor, backgroundColor] = stored.split('/')
      return { buttonColor, backgroundColor: backgroundColor ?? '' }
    }
    const old = localStorage.getItem(OLD_STORAGE_KEY)
    if (old) return colorsFromOldPalette(old)
  } catch {
    // localStorage indisponible : les couleurs du départ en attendant settings.json
  }
  return DEFAULT_COLORS
}

/** Pose une couleur dans une variable CSS, et la même en « r, g, b » (pour les transparences). */
function writeColor(name: string, hex: string): void {
  const style = document.documentElement.style
  style.setProperty(name, hex)
  style.setProperty(`${name}-rgb`, hexToRgb(hex).join(', '))
}

/** Met les couleurs dans les variables CSS de la page. */
function writeCssVariables(palette: Palette): void {
  const style = document.documentElement.style
  style.setProperty('--bg', palette.background)
  style.setProperty('--glass-rgb', hexToRgb(palette.glass).join(', '))
  writeColor('--accent', palette.accent)
  writeColor('--accent-2', palette.accent2)
  for (const role of COLOR_ROLES) {
    writeColor(`--c-${role}`, palette.roles[role])
    writeColor(`--c-${role}-2`, deeper(palette.roles[role]))
  }
  // Le fond des DA de test, et les couleurs du fond animé (pour les petits aperçus des Paramètres)
  writeColor('--wash', palette.wash)
  writeColor('--wash-2', deeper(palette.wash))
  palette.lava.forEach((color, i) => writeColor(`--lava-${i + 1}`, color))
  // Le rond d'un interrupteur allumé : clair, sauf sur un interrupteur blanc (on ne le verrait plus)
  const on = hexToRgb(palette.roles.on)
  style.setProperty('--on-knob', Math.max(...on) - Math.min(...on) < 26 ? '#17171b' : '#f4efe9')
}

/** Les couleurs du moment. */
export function currentPalette(): Palette {
  return current
}

function setCurrent(palette: Palette): void {
  if (palette.id === current.id) return
  current = palette
  writeCssVariables(palette)
  listeners.forEach((listener) => listener(palette))
}

/** Applique les deux couleurs choisies (settings.json) ici, et les retient (les autres fenêtres sont prévenues). */
export function applyColors(choice: ColorChoice): void {
  const palette = paletteOf(choice)
  try {
    localStorage.setItem(STORAGE_KEY, palette.id)
  } catch {
    // localStorage indisponible : tant pis, les couleurs seront appliquées quand settings.json sera lu
  }
  setCurrent(palette)
}

/** Appelle `listener` à chaque changement de couleurs. Renvoie de quoi arrêter d'écouter. */
export function onPaletteChange(listener: (palette: Palette) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Les couleurs du moment, à jour (pour un composant React). */
export function usePalette(): Palette {
  const [palette, setPalette] = useState(current)
  useEffect(() => {
    setPalette(current)
    return onPaletteChange(setPalette)
  }, [])
  return palette
}

// Une autre fenêtre de l'appli a changé les couleurs (le hub, dans les Paramètres)
window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEY && event.newValue) setCurrent(paletteOf(readStored()))
})

// Dès le chargement de la page : les dernières couleurs connues
writeCssVariables(current)
