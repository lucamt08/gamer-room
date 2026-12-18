// Clavier virtuel de la manette : QUEL champ de texte il remplit, et comment il écrit dedans.
// L'affichage (les touches, le curseur qu'on déplace au stick) est dans components/VirtualKeyboard.tsx.
//
// Il s'ouvre quand on appuie sur A (manette) sur un champ de texte (voir focusNav.ts), ou tout de suite
// à l'ouverture de « Rechercher » à la manette. À la souris et au vrai clavier, il ne s'ouvre jamais.
//
// Écrire dans un champ géré par React : on ne peut pas juste faire `input.value = …` (React ne verrait
// rien et remettrait l'ancien texte). On passe par le « setter » d'origine du navigateur, puis on envoie
// l'événement `input` que React écoute : c'est comme si on avait tapé au clavier.
//
// Attributs à mettre sur un champ pour changer ce que fait la touche « OK » :
//  - data-vk-submit : OK envoie aussi le formulaire (ex. « Rechercher » de la fenêtre Jaquette) ;
//  - data-vk-next   : OK passe ensuite à l'élément en dessous (ex. la liste des résultats de recherche).
// Il remplit aussi les zones de texte sur plusieurs lignes (<textarea>, ex. l'avis sur un jeu du carnet) : il leur
// faut tabIndex={0} pour qu'on puisse les choisir à la manette (focusNav.ts).

type Listener = () => void

/** Un champ que le clavier virtuel sait remplir : une ligne (<input>) ou plusieurs (<textarea>). */
export type TextField = HTMLInputElement | HTMLTextAreaElement

let target: TextField | null = null
const listeners = new Set<Listener>()

function notify(): void {
  for (const listener of listeners) listener()
}

/** Le champ que le clavier virtuel remplit en ce moment (null = clavier fermé). */
export function keyboardTarget(): TextField | null {
  // Champ disparu (fenêtre fermée à la souris…) : le clavier se ferme
  if (target && !target.isConnected) {
    target = null
    notify()
  }
  return target
}

/** Prévenir quand le clavier s'ouvre ou se ferme (renvoie de quoi arrêter d'écouter). */
export function onKeyboardChange(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Les champs qu'on remplit avec le clavier virtuel (pas les cases à cocher, jauges…). */
export function isTextField(element: Element | null): element is TextField {
  if (element instanceof HTMLTextAreaElement) return true
  return element instanceof HTMLInputElement && ['text', 'password', 'search', 'number', ''].includes(element.type)
}

/** Ouvre le clavier virtuel sur ce champ. */
export function openVirtualKeyboard(input: TextField): void {
  target = input
  input.focus({ preventScroll: true })
  input.scrollIntoView({ block: 'nearest' })
  moveCaretToEnd(input)
  notify()
}

/** Ferme le clavier virtuel (le champ garde le focus et ce qui a été tapé). */
export function closeVirtualKeyboard(): void {
  if (!target) return
  target = null
  notify()
}

/** Remplace tout le texte du champ, comme si on l'avait tapé (React est prévenu). */
function setValue(input: TextField, value: string): void {
  const prototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

/**
 * Où est le curseur de texte. Les champs « nombre » ne le disent pas (selectionStart = null) :
 * on écrit alors toujours à la fin.
 */
function selection(input: TextField): { start: number; end: number } {
  const length = input.value.length
  return { start: input.selectionStart ?? length, end: input.selectionEnd ?? length }
}

/** Place le curseur de texte (impossible dans un champ « nombre » : on ignore l'erreur). */
function setCaret(input: TextField, position: number): void {
  try {
    input.setSelectionRange(position, position)
  } catch {
    // champ « nombre » : pas de curseur
  }
}

function moveCaretToEnd(input: TextField): void {
  setCaret(input, input.value.length)
}

/** Position du curseur de texte, pour l'afficher dans le clavier. */
export function caretPosition(input: TextField): number {
  return selection(input).start
}

/** Tape du texte à l'endroit du curseur (remplace la partie sélectionnée s'il y en a une). */
export function typeText(text: string): void {
  const input = keyboardTarget()
  if (!input) return
  const { start, end } = selection(input)
  const value = input.value
  setValue(input, value.slice(0, start) + text + value.slice(end))
  setCaret(input, start + text.length)
}

/** Efface la lettre avant le curseur. Renvoie false si le champ était déjà vide. */
export function backspace(): boolean {
  const input = keyboardTarget()
  if (!input || input.value.length === 0) return false
  const { start, end } = selection(input)
  if (start === end && start === 0) return true // curseur au début : rien à effacer, mais le champ n'est pas vide
  const from = start === end ? start - 1 : start
  setValue(input, input.value.slice(0, from) + input.value.slice(end))
  setCaret(input, from)
  return true
}

/** Déplace le curseur de texte d'une lettre (-1 = à gauche, +1 = à droite). */
export function moveCaret(step: -1 | 1): void {
  const input = keyboardTarget()
  if (!input) return
  const position = Math.min(input.value.length, Math.max(0, selection(input).start + step))
  setCaret(input, position)
  input.dispatchEvent(new Event('select')) // pour que l'affichage du clavier suive
}
