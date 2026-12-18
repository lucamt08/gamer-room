// Avec quoi joue-t-on en ce moment : la manette, ou le clavier / la souris ?
// Les légendes des contrôles (components/ControlHints.tsx) n'affichent QUE les contrôles de cet appareil, et le
// hub cache les boutons faits pour la souris quand on est à la manette (App.tsx).
//
// Qui décide :
//  - un bouton de manette → « pad » (via pointerVisibility.ts, qui cache aussi la flèche de la souris) ;
//  - la vraie souris bouge ou clique → « keyboard » (la flèche revient) ;
//  - une vraie touche du clavier → « keyboard » aussi, mais la flèche reste cachée (inutile au clavier).
// Le mode manette est partagé entre les fenêtres (main/padMode.ts) ; le passage au clavier, lui, reste dans la
// fenêtre où on tape.

import { useSyncExternalStore } from 'react'

export type InputMode = 'pad' | 'keyboard'

let mode: InputMode = 'keyboard'
const listeners = new Set<() => void>()
let listening = false

/** Change le mode (et prévient les composants qui l'affichent). */
export function setInputMode(next: InputMode): void {
  listen()
  if (next === mode) return
  mode = next
  for (const listener of listeners) listener()
}

/** Une vraie touche (pas une lettre « tapée » par le clavier virtuel) : on passe au clavier. */
function listen(): void {
  if (listening) return
  listening = true
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.isTrusted) setInputMode('keyboard')
    },
    true
  )
}

function subscribe(listener: () => void): () => void {
  listen()
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Le mode actuel, hors d'un composant React (ex. focusNav.ts). */
export function getInputMode(): InputMode {
  return mode
}

/** Le mode actuel, pour un composant React (il se redessine quand le mode change). */
export function useInputMode(): InputMode {
  return useSyncExternalStore(subscribe, () => mode)
}
