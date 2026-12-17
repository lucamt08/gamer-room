// L'« allure » du hub : quelle DA est choisie (Paramètres → Apparence → Style du hub) et quel fond pour cette DA.
//  - Elle est posée en classes sur <html> : « da-pop », « bg-light »… Tous les styles d'une DA sont écrits sous sa
//    classe (cinema/cinema.css, pop/pop.css, theme/da-windows.css, theme/da-surfaces.css, theme/da-curtain.css,
//    theme/da-classic.css pour la DA principale).
//  - La DA principale a aussi deux « versions au choix » (Paramètres → Apparence) : la forme des fenêtres et
//    l'allure du menu en jeu. Elles sont posées pareil, en classes « dav-… » (« dav-win-side », « dav-ov-rail »…).
//  - Elle est retenue dans le localStorage, comme la palette (theme.ts) : au démarrage elle est appliquée tout de
//    suite, sans attendre settings.json.
//  - Le RIDEAU (CurtainApp.tsx) est une autre fenêtre de la même appli, qui ne se recharge jamais : il est prévenu
//    par l'évènement « storage » du navigateur (envoyé aux AUTRES fenêtres quand le localStorage change). C'est
//    comme ça qu'il sait quelle DA et quelle palette afficher pendant un lancement.

import { useEffect, useState } from 'react'
import type { Settings } from '@shared/types'
import { DEFAULT_CLASSIC_BACKGROUND } from '@shared/backgrounds'
import { applyPalette } from './theme'

const STORAGE_KEY = 'look'
const PALETTE_KEY = 'palette' // (la clé de theme.ts)

export interface Look {
  /** La DA choisie. */
  style: Settings['homeStyle']
  /** Le fond choisi pour cette DA (ex. 'light' pour Pop ; pour la DA d'origine, son fond animé : 'lava', 'waves'…). */
  background: string
  /** DA principale : la forme des fenêtres ('side' = volet à droite, 'full' = plein écran). Absent pour les autres. */
  windowForm?: Settings['classicWindowForm']
  /** DA principale : le menu en jeu ('words' = grands mots, 'rail' = rail d'icônes). Absent pour les autres. */
  overlayLayout?: Settings['classicOverlayLayout']
}

const DEFAULT_LOOK: Look = { style: 'classic', background: DEFAULT_CLASSIC_BACKGROUND, windowForm: 'side', overlayLayout: 'words' }

/** L'allure que donnent ces réglages. */
export function lookOf(
  settings: Pick<
    Settings,
    | 'homeStyle'
    | 'classicBackground'
    | 'classicWindowForm'
    | 'classicOverlayLayout'
    | 'consoleBackground'
    | 'cinemaBackground'
    | 'popBackground'
  >
): Look {
  switch (settings.homeStyle) {
    case 'console':
      return { style: 'console', background: settings.consoleBackground }
    case 'cinema':
      return { style: 'cinema', background: settings.cinemaBackground }
    case 'pop':
      return { style: 'pop', background: settings.popBackground }
    default:
      return {
        style: 'classic',
        background: settings.classicBackground,
        windowForm: settings.classicWindowForm ?? 'side',
        overlayLayout: settings.classicOverlayLayout ?? 'words'
      }
  }
}

function readStored(): Look {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<Look> | null
    if (stored && typeof stored.style === 'string') {
      const look: Look = { style: stored.style, background: String(stored.background ?? '') }
      if (stored.style === 'classic') {
        look.windowForm = stored.windowForm === 'full' ? 'full' : 'side'
        look.overlayLayout = stored.overlayLayout === 'rail' ? 'rail' : 'words'
      }
      return look
    }
  } catch {
    // (rien de retenu, ou illisible : la DA d'origine en attendant settings.json)
  }
  return DEFAULT_LOOK
}

let current: Look = readStored()
const listeners = new Set<(look: Look) => void>()

// TOUTES les fenêtres qui montrent quelque chose suivent la DA : le hub, le rideau, mais aussi le menu en jeu
// (« #overlay »), le masque posé sur la fenêtre d'un autre programme (« #panel-mask ») et la notification de la
// partie vocale (« #toast »). Leur habillage par DA est dans theme/da-surfaces.css. Ces trois-là ont une fenêtre
// transparente : les classes ne changent que l'allure de ce qu'elles dessinent, jamais leur fond.
// (Seule la fenêtre de la voix, « #voice », n'affiche rien.)
const FOLLOWS_LOOK = window.location.hash !== '#voice'

/** Pose les classes de l'allure sur <html> (en retirant celles de l'allure d'avant). */
function writeClasses(look: Look): void {
  if (!FOLLOWS_LOOK) return
  const root = document.documentElement
  for (const name of Array.from(root.classList)) {
    if (name.startsWith('da-') || name.startsWith('bg-') || name.startsWith('dav-')) root.classList.remove(name)
  }
  root.classList.add(`da-${look.style}`)
  if (look.background) root.classList.add(`bg-${look.background}`)
  if (look.windowForm) root.classList.add(`dav-win-${look.windowForm}`)
  if (look.overlayLayout) root.classList.add(`dav-ov-${look.overlayLayout}`)
}

function setCurrent(look: Look): void {
  if (
    look.style === current.style &&
    look.background === current.background &&
    look.windowForm === current.windowForm &&
    look.overlayLayout === current.overlayLayout
  ) {
    return
  }
  current = look
  writeClasses(look)
  listeners.forEach((listener) => listener(look))
}

/** L'allure actuelle. */
export function currentLook(): Look {
  return current
}

/** Applique une allure ici, et la retient (les autres fenêtres de l'appli, comme le rideau, sont prévenues). */
export function applyLook(look: Look): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(look))
  } catch {
    // localStorage indisponible : tant pis, l'allure reste appliquée dans cette fenêtre
  }
  setCurrent(look)
}

/**
 * Montre une allure SANS la retenir : l'aperçu dans les Paramètres, avant « Enregistrer » (le fond de la DA
 * affichée change tout de suite, comme la palette). `null` : on revient à l'allure retenue.
 */
export function previewLook(look: Look | null): void {
  setCurrent(look ?? readStored())
}

/** L'allure actuelle, à jour (pour un composant React). */
export function useLook(): Look {
  const [look, setLook] = useState(current)
  useEffect(() => {
    setLook(current)
    listeners.add(setLook)
    return () => {
      listeners.delete(setLook)
    }
  }, [])
  return look
}

// Une autre fenêtre de l'appli a changé l'allure ou la palette (le hub, quand on enregistre les Paramètres)
window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEY) setCurrent(readStored())
  if (event.key === PALETTE_KEY && event.newValue) applyPalette(event.newValue)
})

// Dès le chargement de la page : la dernière allure connue
writeClasses(current)
