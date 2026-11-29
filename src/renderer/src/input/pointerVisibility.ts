// La flèche de la souris disparaît dès qu'on utilise la manette (comme sur une console), et revient dès
// qu'on bouge la vraie souris. Utilisé par useGamepad.ts (hub, écran de chargement…).
//
// Comment : une classe sur <html> (styles.css : .pad-mode → cursor: none partout).

/** Windows envoie parfois un « mouvement » sans que la souris ait bougé : on exige un vrai déplacement */
const MIN_MOVE = 3

let hidden = false
let listening = false
let last: { x: number; y: number } | null = null

/** La manette vient de servir : plus de flèche. */
export function hidePointerForGamepad(): void {
  listen()
  if (hidden) return
  hidden = true
  last = null
  document.documentElement.classList.add('pad-mode')
}

function listen(): void {
  if (listening) return
  listening = true
  window.addEventListener('mousemove', (event) => {
    if (!hidden) return
    // Premier mouvement vu : on note la position (la souris n'a peut-être pas vraiment bougé)
    if (!last) {
      last = { x: event.screenX, y: event.screenY }
      return
    }
    if (Math.abs(event.screenX - last.x) + Math.abs(event.screenY - last.y) < MIN_MOVE) return
    hidden = false
    document.documentElement.classList.remove('pad-mode')
  })
  // Un clic de la vraie souris aussi
  window.addEventListener('mousedown', () => {
    if (!hidden) return
    hidden = false
    document.documentElement.classList.remove('pad-mode')
  })
}
