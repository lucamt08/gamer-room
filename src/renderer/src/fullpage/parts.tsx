// Ce que toutes les pages en plein écran ont en commun : leur grand titre, et deux colonnes où l'on passe de l'une à l'autre.
import { useEffect, useRef, type ReactElement, type ReactNode, type RefObject } from 'react'
import { t } from '@shared/i18n'
import { Icon } from '../gamemenu/icons'
import { focusOptions, moveFocus } from '../input/focusNav'
import { useFrameOf, usePageKeys } from '../panels/frame'
import { takeFirst } from '../panels/pageNav'

/** Le nom de la page. À la souris, sa flèche (dans la marge) ramène d'où l'on vient. */
export function PageHead({ title, about, children }: { title: string; about?: ReactNode; children?: ReactNode }): ReactElement {
  const { leave } = useFrameOf()
  return (
    <header className="fp-head">
      <button type="button" className="gm-back fp-back-arrow" tabIndex={-1} aria-label={t('Revenir')} onClick={leave}>
        <Icon name="left" />
      </button>
      <h1>{title}</h1>
      {about && <p>{about}</p>}
      {children}
    </header>
  )
}

/** Gauche et droite règlent cet élément (une jauge, une valeur qui tourne) : elles ne servent pas à se déplacer. */
export const turnsHere = (at: Element | null): boolean =>
  at instanceof HTMLElement && (at.dataset.turns !== undefined || (at instanceof HTMLInputElement && at.type === 'range'))

interface Columns {
  left: RefObject<HTMLElement | null>
  right: RefObject<HTMLElement | null>
  /** Où l'on retombe à gauche (son `data-k`). */
  back: () => string | null
  /** « Retour », dans la colonne de droite : il revient à gauche, sauf si cette fonction s'en occupe. */
  stepBack?: () => boolean
  /** Valider, à gauche : vrai s'il faut entrer à droite. */
  enters?: (row: HTMLElement) => boolean
}

/** Quelqu'un à côté, sur la MÊME ligne ? Sinon, gauche et droite changent de colonne (jamais un saut vers une autre ligne). */
function hasNeighbour(column: HTMLElement, at: HTMLElement, way: 1 | -1): boolean {
  const mine = at.getBoundingClientRect()
  return [...column.querySelectorAll<HTMLElement>('button, input, [tabindex="0"]')].some((one) => {
    if (one === at || one.contains(at) || at.contains(one) || !one.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false
    const rect = one.getBoundingClientRect()
    const sameLine = Math.min(mine.bottom, rect.bottom) - Math.max(mine.top, rect.top) > Math.min(mine.height, rect.height) * 0.5
    return sameLine && (way > 0 ? rect.left >= mine.right - 2 : rect.right <= mine.left + 2)
  })
}

/** Deux colonnes : haut et bas restent dans la sienne, gauche et droite passent de l'une à l'autre. */
export function useColumns({ left, right, back, stepBack, enters }: Columns): { toRight: () => void; toLeft: () => void } {
  const { climb, byMouse } = useFrameOf()
  const inside = (column: RefObject<HTMLElement | null>): boolean => !!column.current?.contains(document.activeElement)
  /** On était à droite. Ce qui y était choisi peut disparaître (un formulaire envoyé, un ami retiré) : on ne change pas de colonne pour ça. */
  const onRight = useRef(false)
  useEffect(() => {
    const note = (): void => {
      if (inside(left) || inside(right)) onRight.current = inside(right)
    }
    document.addEventListener('focusin', note)
    return () => document.removeEventListener('focusin', note)
  }, [])
  /** Dans sa colonne ; tout en haut, encore « haut » mène aux mots du bandeau (jamais à l'autre colonne). */
  const move = (column: HTMLElement, at: HTMLElement, action: 'up' | 'down' | 'left' | 'right'): true => {
    if (!moveFocus(column, at, action, false) && action === 'up') climb?.()
    return true
  }
  const toLeft = (): void => {
    const k = back()
    const row = k ? left.current?.querySelector<HTMLElement>(`[data-k="${CSS.escape(k)}"]`) : null
    if (!row) return takeFirst(left.current, null)
    row.focus(focusOptions())
    row.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }
  const toRight = (): void => {
    takeFirst(right.current, null)
    // (la page avait défilé : son premier choix est peut-être plus haut)
    if (inside(right)) document.activeElement?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }
  usePageKeys(null, (action) => {
    const here = document.activeElement
    const at = here instanceof HTMLElement && (inside(left) || inside(right)) ? here : null
    const arrow = action === 'up' || action === 'down' || action === 'left' || action === 'right'
    if (at && left.current && inside(left)) {
      if (action === 'right' && !turnsHere(at)) {
        if (!hasNeighbour(left.current, at, 1) || !moveFocus(left.current, at, 'right', false)) toRight()
        return true
      }
      if (action === 'confirm' && enters?.(at)) {
        toRight()
        return true
      }
      return arrow && !turnsHere(at) ? move(left.current, at, action) : false
    }
    if (!right.current || (!at && !onRight.current)) return false
    // (B recule d'un cran, vers la colonne de gauche ; à la souris il n'y a pas de cran : Échap ferme)
    if (action === 'back') {
      if (stepBack?.()) return true
      if (byMouse()) return false
      toLeft()
      return true
    }
    // (ce qui était choisi n'est plus là : ce qui a pris sa place, et s'il n'y a plus rien, la liste)
    if (!at) {
      if (!arrow && action !== 'confirm') return false
      toRight()
      if (!inside(right)) toLeft()
      return true
    }
    if ((action === 'left' || action === 'right') && turnsHere(at)) return false
    if (action === 'left') {
      if (!hasNeighbour(right.current, at, -1) || !moveFocus(right.current, at, 'left', false)) toLeft()
      return true
    }
    return arrow && move(right.current, at, action)
  })
  return { toRight, toLeft }
}
