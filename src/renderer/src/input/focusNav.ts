// Navigation à la manette (et aux flèches) à l'intérieur d'une fenêtre (Modifier, Paramètres, Jeux de ce PC,
// Gérer, Jaquette, Rechercher…). Ça permet d'utiliser toutes les fenêtres sans souris.
//
// Navigation « spatiale » : haut / bas / gauche / droite vont à l'élément le plus proche DANS CETTE DIRECTION
// à l'écran (comme sur une console), pas juste « l'élément suivant » dans le code. Une rangée de boutons
// se parcourt avec gauche / droite, une liste avec haut / bas.
// Si rien n'est à gauche / à droite sur la même ligne, on prend l'élément précédent / suivant.
//
// Selon l'élément choisi, A (confirmer) et gauche / droite font autre chose :
//  - jauge (curseur)       : gauche / droite changent sa valeur ;
//  - liste déroulante      : gauche / droite (ou A) passent au choix précédent / suivant ;
//  - champ de texte        : A ouvre le clavier virtuel (voir virtualKeyboard.ts) ;
//  - bouton, case à cocher : A clique dessus.
// LB / RB changent d'onglet. (La fenêtre Paramètres a sa propre navigation, qui s'appuie sur celle-ci :
// components/SettingsPanel.tsx.)

import type { NavAction } from './actions'
import { isTextField, openVirtualKeyboard } from './virtualKeyboard'
import { getInputMode } from './inputMode'

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href], [tabindex="0"]'

type Direction = 'up' | 'down' | 'left' | 'right'

/** Les éléments qu'on peut choisir dans la fenêtre (ceux qui sont affichés). */
function focusables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => {
    const rect = el.getBoundingClientRect()
    return rect.width > 0 && rect.height > 0
  })
}

/**
 * Les options pour donner le focus. À la manette, on demande à Chromium de TOUJOURS dessiner le cadre de
 * sélection (`focusVisible`) : sinon, après un clic de souris, il ne le dessine plus (`:focus-visible`) jusqu'à
 * la prochaine touche du clavier, et la manette déplaçait une sélection invisible (« la manette ne répond plus »).
 * Au clavier et à la souris, Chromium décide comme d'habitude.
 */
export function focusOptions(preventScroll = true): FocusOptions {
  return getInputMode() === 'pad' ? { preventScroll, focusVisible: true } : { preventScroll }
}

/** Donne le focus à un élément et fait défiler la fenêtre juste assez pour le voir. */
export function focusElement(el: HTMLElement): void {
  el.focus(focusOptions())
  el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
}

/** Écart entre deux segments [a1, a2] et [b1, b2] (0 s'ils se chevauchent). */
function gap(a1: number, a2: number, b1: number, b2: number): number {
  return Math.max(0, Math.max(a1, b1) - Math.min(a2, b2))
}

/** L'élément le plus proche de `from` dans une direction, ou null s'il n'y en a pas. */
function nearest(items: HTMLElement[], from: HTMLElement, direction: Direction): HTMLElement | null {
  const a = restingRect(from)
  const ax = (a.left + a.right) / 2
  const ay = (a.top + a.bottom) / 2
  const found: { el: HTMLElement; distance: number; offset: number }[] = []
  for (const el of items) {
    if (el === from) continue
    const b = restingRect(el)
    const bx = (b.left + b.right) / 2
    const by = (b.top + b.bottom) / 2
    let distance: number // distance dans la direction voulue
    let offset: number // décalage sur le côté
    if (direction === 'down' || direction === 'up') {
      const below = by > ay + 2 && b.bottom > a.bottom
      const above = by < ay - 2 && b.top < a.top
      if (direction === 'down' ? !below : !above) continue
      distance = direction === 'down' ? Math.max(0, b.top - a.bottom) : Math.max(0, a.top - b.bottom)
      offset = gap(a.left, a.right, b.left, b.right) + Math.abs(bx - ax) * 0.05
    } else {
      // Gauche / droite : seulement sur la même ligne
      if (gap(a.top, a.bottom, b.top, b.bottom) > 4) continue
      const right = bx > ax + 2 && b.right > a.right
      const left = bx < ax - 2 && b.left < a.left
      if (direction === 'right' ? !right : !left) continue
      distance = direction === 'right' ? Math.max(0, b.left - a.right) : Math.max(0, a.left - b.right)
      offset = Math.abs(by - ay)
    }
    found.push({ el, distance, offset })
  }
  if (found.length === 0) return null
  // Haut / bas : d'abord la rangée la plus proche (sinon une liste à gauche était sautée pour un bouton
  // aligné à droite plus loin), puis dans cette rangée l'élément le plus proche sur le côté
  if (direction === 'up' || direction === 'down') {
    const closest = Math.min(...found.map((f) => f.distance))
    const row = found.filter((f) => f.distance <= closest + 10)
    return row.reduce((a, b) => (b.offset < a.offset ? b : a)).el
  }
  return found.reduce((a, b) => (b.distance + b.offset * 2 < a.distance + a.offset * 2 ? b : a)).el
}

/**
 * La place d'un élément SANS son propre petit déplacement (une carte choisie ou survolée se soulève de 3 px :
 * `transform: translateY(-3px)`). Sinon ses voisines de la même rangée semblaient « plus bas » qu'elle, et Bas
 * allait à gauche au lieu de descendre (Magasin, Nouveautés).
 */
function restingRect(el: HTMLElement): DOMRect {
  const rect = el.getBoundingClientRect()
  const transform = getComputedStyle(el).transform
  if (!transform || transform === 'none') return rect
  const m = new DOMMatrixReadOnly(transform)
  return new DOMRect(rect.x - m.e, rect.y - m.f, rect.width, rect.height)
}

/**
 * Déplace le focus dans une direction à partir de `from`. Renvoie false si rien n'a bougé.
 * (Aussi utilisé par le clavier virtuel : « OK » sur la recherche descend dans les résultats.)
 * `lineFallback` : rien à gauche / à droite sur la même ligne = élément précédent / suivant. Sans (Paramètres),
 * gauche au bord renvoie false : la fenêtre revient alors d'un cran (SettingsPanel.tsx).
 */
export function moveFocus(root: HTMLElement, from: HTMLElement, direction: Direction, lineFallback = true): boolean {
  const items = focusables(root)
  let next = nearest(items, from, direction)
  // Rien sur la même ligne : gauche / droite = élément précédent / suivant (comme avant)
  if (!next && lineFallback && (direction === 'left' || direction === 'right')) {
    const index = items.indexOf(from)
    next = items[index + (direction === 'right' ? 1 : -1)] ?? null
  }
  if (!next) return false
  focusElement(next)
  return true
}

/** Change la valeur d'une liste déroulante (comme si on l'avait choisie à la souris). */
function stepSelect(select: HTMLSelectElement, step: -1 | 1, wrap: boolean): void {
  const count = select.options.length
  if (count === 0) return
  let index = select.selectedIndex + step
  if (wrap) index = (index + count) % count
  if (index < 0 || index >= count) return
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set
  setter?.call(select, select.options[index].value)
  select.dispatchEvent(new Event('change', { bubbles: true }))
}

/** Onglet précédent / suivant (s'il y a des onglets dans la fenêtre). */
function switchTab(root: HTMLElement, step: -1 | 1): boolean {
  const tabs = Array.from(root.querySelectorAll<HTMLElement>('[role="tab"]'))
  if (tabs.length === 0) return false
  const current = tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true')
  const next = tabs[(current + step + tabs.length) % tabs.length]
  next.click()
  focusElement(next)
  return true
}

export function handleModalNav(root: HTMLElement | null, action: NavAction): boolean {
  if (!root) return false
  if (action === 'prevLibrary' || action === 'nextLibrary') return switchTab(root, action === 'nextLibrary' ? 1 : -1)

  const focused = document.activeElement instanceof HTMLElement && root.contains(document.activeElement) ? document.activeElement : null
  const isMove = action === 'up' || action === 'down' || action === 'left' || action === 'right'

  // Rien de choisi dans la fenêtre (ex. l'élément choisi a disparu) : on prend le premier
  if (!focused || focused === root) {
    if (!isMove && action !== 'confirm') return false
    const first = focusables(root)[0]
    if (first) focusElement(first)
    return !!first
  }

  // Jauge : gauche / droite changent sa valeur
  if (focused instanceof HTMLInputElement && focused.type === 'range' && (action === 'left' || action === 'right')) {
    if (action === 'left') focused.stepDown()
    else focused.stepUp()
    // On prévient React que la valeur a changé (sinon l'affichage ne suit pas)
    focused.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  }

  // Liste déroulante : on ne peut pas ouvrir sa liste à la manette, alors gauche / droite / A changent le choix
  if (focused instanceof HTMLSelectElement) {
    if (action === 'left' || action === 'right') {
      stepSelect(focused, action === 'left' ? -1 : 1, false)
      return true
    }
    if (action === 'confirm') {
      stepSelect(focused, 1, true)
      return true
    }
  }

  if (isMove) {
    moveFocus(root, focused, action)
    return true
  }

  if (action === 'confirm') {
    // Champ de texte : le clavier virtuel
    if (isTextField(focused)) openVirtualKeyboard(focused)
    else focused.click()
    return true
  }
  return false
}
