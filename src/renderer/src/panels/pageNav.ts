// Se déplacer dans une page (panels/), à la manette et au clavier : la navigation de toutes les fenêtres (input/focusNav.ts),
// plus les valeurs qui tournent avec gauche / droite (bricks.tsx, Turn). Et ce qui est choisi quand un niveau arrive.
import type { NavAction } from '../input/actions'
import { focusOptions, handleModalNav } from '../input/focusNav'

export function navigatePage(root: HTMLElement | null, action: NavAction): boolean {
  const at = document.activeElement instanceof HTMLElement && root?.contains(document.activeElement) ? document.activeElement : null
  if (at && (action === 'left' || action === 'right') && at.dataset.turns !== undefined) {
    at.dispatchEvent(new CustomEvent('turn', { detail: action === 'right' ? 1 : -1 }))
    return true
  }
  if (at && action === 'confirm' && at.getAttribute('role') === 'button') {
    at.click()
    return true
  }
  return handleModalNav(root, action)
}

/** Choisit la ligne où l'on était (`kept`, son `data-k`), sinon la première. */
export function takeFirst(root: HTMLElement | null, kept: string | null): void {
  if (!root) return
  const before = kept ? root.querySelector<HTMLElement>(`[data-k="${CSS.escape(kept)}"]`) : null
  const first = before ?? root.querySelector<HTMLElement>('.is-first') ?? root.querySelector<HTMLElement>('button:not(.gm-back), input, [tabindex="0"]')
  first?.focus(focusOptions())
}

/** Un PC occupé peut mettre plus d'une seconde à montrer la première page (ms). */
const PATIENCE = 4000

/**
 * La même chose, pour une page qui entre à peine à l'écran : un bouton encore caché ne peut rien prendre, on réessaie à
 * chaque image tant que rien n'est choisi dans `box`. La souris, elle, ne choisit rien d'avance.
 */
export function takeFirstSoon(box: () => HTMLElement | null, byMouse: () => boolean, root: HTMLElement | null, kept: string | null): void {
  if (byMouse()) return
  const until = performance.now() + PATIENCE
  const taken = (): boolean => !!box()?.contains(document.activeElement)
  const again = (): void => {
    if (byMouse() || !root?.isConnected || taken()) return
    takeFirst(root, kept)
    if (!taken() && performance.now() < until) requestAnimationFrame(again)
  }
  takeFirst(root, kept)
  again()
}
