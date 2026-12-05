// La flèche de la souris disparaît dès qu'on utilise la manette (comme sur une console), et revient dès
// qu'on bouge la vraie souris. Utilisé par useGamepad.ts (hub, écran de chargement…).
//
// Comment : une classe sur <html> (styles.css : .pad-mode → cursor: none partout).
// Ce « mode manette » est PARTAGÉ entre toutes les fenêtres de Gamer Room (voir main/padMode.ts) : sinon, à
// la manette dans le hub, la souris réapparaissait sur le rideau pendant les chargements (autre fenêtre,
// qui ne savait pas qu'on était à la manette).

import { setInputMode } from './inputMode'

/** Windows envoie parfois un « mouvement » sans que la souris ait bougé : on exige un vrai déplacement */
const MIN_MOVE = 3

let hidden = false
let listening = false
let last: { x: number; y: number } | null = null

/** La manette vient de servir : plus de flèche (dans toutes les fenêtres de Gamer Room). */
export function hidePointerForGamepad(): void {
  listen()
  // (même si la flèche est déjà cachée : on a pu passer au clavier entre-temps, les légendes reviennent à la manette)
  setInputMode('pad')
  if (hidden) return
  apply(true)
  window.api.setPadMode(true)
}

/** La vraie souris a servi : la flèche revient (dans toutes les fenêtres). */
function showPointer(): void {
  if (!hidden) return
  apply(false)
  window.api.setPadMode(false)
}

/** Change l'affichage de CETTE fenêtre, sans prévenir les autres. */
function apply(on: boolean): void {
  hidden = on
  last = null
  document.documentElement.classList.toggle('pad-mode', on)
  setInputMode(on ? 'pad' : 'keyboard') // les légendes des contrôles suivent (inputMode.ts)
}

function listen(): void {
  if (listening) return
  listening = true
  window.addEventListener('mousemove', (event) => {
    if (!hidden) return
    // Premier mouvement vu : on note la position (la souris n'a peut-être pas vraiment bougé : Windows en
    // envoie un quand une fenêtre apparaît sous elle, ex. le rideau)
    if (!last) {
      last = { x: event.screenX, y: event.screenY }
      return
    }
    if (Math.abs(event.screenX - last.x) + Math.abs(event.screenY - last.y) < MIN_MOVE) return
    showPointer()
  })
  // Un clic de la vraie souris aussi
  window.addEventListener('mousedown', () => showPointer())
}

/** Au démarrage de chaque fenêtre : on prend le mode actuel, puis on suit les changements des autres fenêtres. */
export function initPointerVisibility(): void {
  listen()
  window.api.onPadMode((on) => {
    if (on !== hidden) apply(on)
  })
  void window.api.getPadMode().then((on) => {
    if (on !== hidden) apply(on)
  })
}
