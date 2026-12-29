// LES PAGES EN PLEIN ÉCRAN du hub (Musique, Amis, Son, Paramètres, les réglages d'un jeu…) : ouverte ou non, et laquelle. Un bouton du
// hub l'ouvre ; le menu sur le côté, lui, reste pour ce qui se fait à la volée. Ce qu'on y voit : FullPage.tsx.
//
// Le hub s'efface d'abord, vite, puis la page arrive sur une place libre ; en partant, l'inverse. Une fenêtre du hub (Rechercher, Mes
// manettes…) prend l'écran de la même façon. Tout se joue avec des classes « fp-… » sur <html> (fullPage.css).
import { useSyncExternalStore } from 'react'
import type { PageRequest } from '@shared/pages'
import { getInputMode } from '../input/inputMode'
import type { PageKeys } from '../panels/frame'

export interface ShownPage extends PageRequest {
  /** Le rang de cette ouverture : la même page, redemandée, repart d'en haut. */
  count: number
}

interface State {
  /** Ce qu'elle montre (gardé le temps qu'elle s'en aille). */
  page: ShownPage | null
  /** Elle est là (faux : elle s'en va, ou il n'y en a pas). */
  open: boolean
  /** À la manette, on est remonté sur les mots du bandeau. */
  onWords: boolean
  /** Une fenêtre du hub est ouverte, en plein écran elle aussi. */
  inWindow: boolean
  /** Le hub reste caché, entre une page et une fenêtre. */
  kept: boolean
  /** « Voir mon hub » : la page s'efface un instant. */
  peeking: boolean
}
let state: State = { page: null, open: false, onWords: false, inWindow: false, kept: false, peeking: false }
const listeners = new Set<() => void>()
function change(next: Partial<State>): void {
  state = { ...state, ...next }
  for (const listener of [...listeners]) listener()
}
function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const useFullPage = (): State => useSyncExternalStore(subscribe, () => state)

/** Les touches de la page ouverte : App.tsx les lui passe (null : elle n'est pas encore construite). */
export const pageKeys: { current: PageKeys | null } = { current: null }

/** Demandée, pas encore construite (le hub commence déjà à s'effacer). */
let awaited: ShownPage | null = null
export const isPageOpen = (): boolean => state.open || !!awaited
export const isOnWords = (): boolean => state.onWords
export const pageShown = (): ShownPage | null => awaited ?? (state.open ? state.page : null)
/** Le hub est caché derrière : comme pour le Carnet et le Magasin, le fond animé reste, aux couleurs « Nuit », et l'image du jeu s'efface. */
export const useHubHidden = (): boolean => useSyncExternalStore(subscribe, () => !state.peeking && (state.open || state.kept || state.inWindow))

const root = document.documentElement.classList

/** Une page et une fenêtre se suivent : la place est déjà libre, la deuxième arrive sans attendre (fullPage.css, morph.ts). */
let following = 0
function follows(): void {
  window.clearTimeout(following)
  root.add('fp-next')
  following = window.setTimeout(() => root.remove('fp-next'), 900)
}
/** Ce qui était devant s'en va d'abord, vite ; le hub ne revient que sur une place libre. */
let comingBack = 0
function comeBackSoftly(): void {
  window.clearTimeout(comingBack)
  root.add('fp-back')
  comingBack = window.setTimeout(() => root.remove('fp-back'), 560)
}

let count = 0
let leaving = 0
export function showPage(request: PageRequest): void {
  window.clearTimeout(leaving)
  window.clearTimeout(comingBack)
  root.remove('fp-back', 'fp-peek')
  root.add('fp-open')
  const page: ShownPage = { ...request, count: ++count }
  const show = (): void => {
    awaited = null
    change({ page, open: true, onWords: false, peeking: false })
  }
  if (state.open || state.kept) return show()
  // (la toute première fois, une page met un instant à se construire : le hub s'efface sans l'attendre, le clic répond tout de suite)
  awaited = page
  const soon = (): void => {
    if (awaited === page) show()
  }
  requestAnimationFrame(() => setTimeout(soon))
  setTimeout(soon, 80)
}

/** `keep` : une fenêtre du hub prend sa place, il reste caché. Répond quand elle est partie. */
export async function closePage(keep = false): Promise<void> {
  if (!isPageOpen()) return
  awaited = null
  if (keep) {
    root.add('fp-kept')
    follows()
  } else comeBackSoftly()
  root.remove('fp-open', 'fp-peek', 'fp-full')
  change({ open: false, onWords: false, peeking: false, kept: keep || state.kept })
  window.clearTimeout(leaving)
  leaving = window.setTimeout(() => change({ page: null }), 240)
  await new Promise((done) => setTimeout(done, 170))
}

/** Le hub reste caché entre deux (une fenêtre qui prend la place de la page, ou la page qui revient) : il ne clignote jamais. */
export function keepHubHidden(yes: boolean): void {
  if (!yes && state.kept && !state.open) comeBackSoftly()
  root.toggle('fp-kept', yes)
  if (yes) follows()
  if (yes !== state.kept) change({ kept: yes })
}

/** Une fenêtre du hub s'ouvre ou se ferme : elle aussi prend tout l'écran, sous le bandeau. */
export function noteWindow(open: boolean): void {
  if (open === state.inWindow) return
  if (!open && !state.open && !state.kept) comeBackSoftly()
  root.toggle('fp-window', open)
  change({ inWindow: open })
}

export const goToWords = (yes: boolean): void => change({ onWords: yes })

/** « Voir mon hub » (Peek.tsx) : App.tsx ramène alors le hub sur les jeux. */
export function peekAtHub(yes: boolean): void {
  root.toggle('fp-peek', yes)
  change({ peeking: yes })
}

/** Le lecteur de musique prend vraiment tout l'écran : le bandeau s'efface. */
export const fillScreen = (yes: boolean): void => void root.toggle('fp-full', yes)

// Souris, ou touches ? (Une page ouverte d'un clic n'allume rien d'avance ; à la manette et au clavier, son premier choix l'est.)
let mouse = true
addEventListener('pointerdown', () => (mouse = true), true)
addEventListener(
  'pointermove',
  (event) => {
    if (event.movementX || event.movementY) mouse = true
  },
  true
)
addEventListener('keydown', () => (mouse = false), true)
export const byMouseNow = (): boolean => mouse && getInputMode() !== 'pad'
